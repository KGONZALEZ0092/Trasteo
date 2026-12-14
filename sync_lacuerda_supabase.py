from datetime import datetime, timezone
import os
import re
import time
import unicodedata
from urllib.parse import urljoin, urlparse

import psycopg
import requests
from bs4 import BeautifulSoup, Tag


# ============================================================
# CONFIGURACIÓN
# ============================================================

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "es-ES,es;q=0.9",
}

REQUEST_TIMEOUT = 20
REQUEST_DELAY = 1.5

# Protección frente a extracciones incompletas.
MIN_CONTENT_RATIO = 0.65

SQL_UPSERT = """
INSERT INTO public.songs
    (slug, artist, title, url, fetched_at, raw_content)
VALUES (%s, %s, %s, %s, %s, %s)
ON CONFLICT (url) DO UPDATE SET
    slug = EXCLUDED.slug,
    artist = EXCLUDED.artist,
    title = EXCLUDED.title,
    fetched_at = EXCLUDED.fetched_at,
    raw_content = EXCLUDED.raw_content;
"""

SQL_GET_EXISTING = """
SELECT length(raw_content)
FROM public.songs
WHERE url = %s;
"""


# ============================================================
# DESCARGA HTML
# ============================================================

def get_soup(url: str) -> BeautifulSoup:
    response = requests.get(
        url,
        headers=HEADERS,
        timeout=REQUEST_TIMEOUT
    )

    response.raise_for_status()
    response.encoding = response.apparent_encoding or "utf-8"

    return BeautifulSoup(response.text, "html.parser")


# ============================================================
# DETECCIÓN DE CANCIONES
# ============================================================

def get_artist_song_urls(
    artist_url: str,
    limit: int | None = 20
) -> list[str]:

    soup = get_soup(artist_url)

    base_path = urlparse(artist_url).path.rstrip("/") + "/"
    artist_domain = urlparse(artist_url).netloc

    found = []

    for a in soup.find_all("a", href=True):

        full_url = urljoin(
            artist_url,
            a["href"]
        ).split("#")[0].split("?")[0]

        parsed = urlparse(full_url)

        if parsed.netloc != artist_domain:
            continue

        if not parsed.path.startswith(base_path):
            continue

        slug = parsed.path[len(base_path):].strip("/")

        if not slug or "/" in slug:
            continue

        if full_url not in found:
            found.append(full_url)

            if limit is not None and len(found) >= limit:
                break

    return found


# ============================================================
# LIMPIEZA CONSERVADORA
# ============================================================

def normalize_newlines(text: str) -> str:
    text = text.replace("\r\n", "\n")
    text = text.replace("\r", "\n")
    text = text.replace("\xa0", " ")
    return text


def clean_content(text: str) -> str:
    """
    Limpia caracteres de control sin eliminar
    los espacios iniciales de las líneas.
    """

    text = normalize_newlines(text)

    lines = []

    for line in text.split("\n"):

        line = re.sub(
            r"[\x00-\x08\x0b\x0c\x0e-\x1f]",
            "",
            line
        )

        lines.append(line.rstrip())

    text = "\n".join(lines)

    text = re.sub(r"\n{4,}", "\n\n\n", text)

    return text.strip("\n")


# ============================================================
# EXTRACCIÓN DE LOS BLOQUES DE ACORDES
# ============================================================

def extract_pre_content(pre: Tag) -> str:
    """
    Extrae un PRE conservando los espacios originales.
    Convierte BR en saltos de línea.
    """

    clone_soup = BeautifulSoup(str(pre), "html.parser")
    clone = clone_soup.find("pre")

    if clone is None:
        return ""

    for element in clone.find_all(
        ["script", "style", "noscript"]
    ):
        element.decompose()

    for br in clone.find_all("br"):
        br.replace_with("\n")

    text = clone.get_text(separator="", strip=False)

    return clean_content(text)


def extract_chord_blocks(soup: BeautifulSoup) -> str:
    """
    Recupera todos los bloques PRE de la página,
    evitando duplicados exactos.
    """

    blocks = []
    seen = set()

    for pre in soup.find_all("pre"):

        content = extract_pre_content(pre)

        if not content:
            continue

        if content in seen:
            continue

        seen.add(content)
        blocks.append(content)

    print(f"Bloques PRE encontrados: {len(blocks)}")

    for i, block in enumerate(blocks, start=1):
        print(
            f"  Bloque {i}: "
            f"{len(block)} caracteres, "
            f"{len(block.splitlines())} líneas"
        )

    return "\n\n".join(blocks)


# ============================================================
# EXTRACCIÓN DE LA LETRA COMPLETA
# ============================================================

def html_to_text(soup: BeautifulSoup) -> str:
    """
    Convierte el HTML a texto conservando los saltos
    de línea de BR y los límites de los bloques.
    """

    clone = BeautifulSoup(str(soup), "html.parser")

    for element in clone.find_all(
        ["script", "style", "noscript", "nav", "footer"]
    ):
        element.decompose()

    # Los saltos BR deben convertirse en saltos reales.
    for br in clone.find_all("br"):
        br.replace_with("\n")

    # Separar bloques sin insertar saltos entre nodos inline.
    block_tags = [
        "p", "div", "section", "article",
        "h1", "h2", "h3", "h4",
        "ul", "ol", "li", "pre"
    ]

    for tag in clone.find_all(block_tags):
        tag.insert_before("\n")
        tag.insert_after("\n")

    text = clone.get_text(separator="", strip=False)

    return normalize_newlines(text)


def extract_lyrics_section(
    soup: BeautifulSoup,
    title: str
) -> str:
    """
    Localiza 'Letra de [título]' y recupera su contenido
    hasta 'Video de [título]' o el siguiente bloque de navegación.
    """

    page_text = html_to_text(soup)

    # Primero intentamos localizar el encabezado exacto.
    title_pattern = re.escape(title.strip())

    heading_regex = re.compile(
        r"Letra\s+de\s+" + title_pattern,
        re.IGNORECASE
    )

    match = heading_regex.search(page_text)

    if not match:
        # Alternativa por si LaCuerda cambia el texto del encabezado.
        match = re.search(
            r"Letra\s+de\s+[^\n]+",
            page_text,
            re.IGNORECASE
        )

    if not match:
        print("AVISO: No se encontró el encabezado 'Letra de'.")
        return ""

    lyrics = page_text[match.end():]

    # Cortar antes de la sección de vídeos.
    stop_patterns = [
        r"Video\s+de\s+",
        r"Otras\s+canciones",
        r"Artistas\s+Sugeridos",
        r"Otras\s+canciones\s+de\s+interés",
    ]

    stop_positions = []

    for pattern in stop_patterns:
        stop = re.search(pattern, lyrics, re.IGNORECASE)

        if stop:
            stop_positions.append(stop.start())

    if stop_positions:
        lyrics = lyrics[:min(stop_positions)]

    lyrics = clean_content(lyrics)

    # Eliminar líneas vacías iniciales y finales.
    lyrics = lyrics.strip()

    print(
        f"Letra completa localizada: "
        f"{len(lyrics)} caracteres, "
        f"{len(lyrics.splitlines())} líneas"
    )

    return lyrics


# ============================================================
# COMPARACIÓN Y ELIMINACIÓN DE SOLAPAMIENTOS
# ============================================================

def normalize_match_line(line: str) -> str:
    """
    Normaliza una línea para comparar letras aunque
    tengan diferencias de mayúsculas, tildes o puntuación.
    """

    line = unicodedata.normalize("NFD", line.lower())

    line = "".join(
        char for char in line
        if unicodedata.category(char) != "Mn"
    )

    return re.sub(r"[^a-z0-9]", "", line)


def append_missing_lyrics(
    chord_content: str,
    lyrics_content: str
) -> tuple[str, bool]:
    """
    El bloque de acordes contiene normalmente el comienzo
    de la canción. Busca ese comienzo dentro de la letra
    completa y añade únicamente lo que viene después.

    Devuelve el contenido combinado y si encontró solapamiento.
    """

    if not chord_content:
        return lyrics_content, False

    if not lyrics_content:
        return chord_content, False

    chord_lines = chord_content.splitlines()
    lyric_lines = lyrics_content.splitlines()

    chord_normalized = [
        normalize_match_line(line)
        for line in chord_lines
        if normalize_match_line(line)
    ]

    # Conservamos los índices originales para no perder
    # los saltos de línea de la letra.
    lyric_normalized = []
    lyric_original_indexes = []

    for index, line in enumerate(lyric_lines):

        normalized = normalize_match_line(line)

        if normalized:
            lyric_normalized.append(normalized)
            lyric_original_indexes.append(index)

    if not chord_normalized or not lyric_normalized:
        return chord_content + "\n\n" + lyrics_content, False

    # Buscar el mayor prefijo de la letra que ya aparece
    # de forma consecutiva dentro del bloque de acordes.
    max_overlap = min(
        len(chord_normalized),
        len(lyric_normalized)
    )

    overlap = 0

    for size in range(max_overlap, 1, -1):

        prefix = lyric_normalized[:size]

        found = False

        for start in range(
            len(chord_normalized) - size + 1
        ):

            if chord_normalized[start:start + size] == prefix:
                found = True
                break

        if found:
            overlap = size
            break

    if overlap == 0:
        print(
            "AVISO: No se ha detectado solapamiento "
            "entre acordes y letra."
        )

        return chord_content + "\n\n" + lyrics_content, False

    # Cortar la letra justo después de la parte ya incluida.
    last_original_index = lyric_original_indexes[overlap - 1]

    missing_part = "\n".join(
        lyric_lines[last_original_index + 1:]
    ).strip("\n")

    print(
        f"Solapamiento detectado: {overlap} líneas."
    )

    if not missing_part:
        return chord_content, True

    combined = (
        chord_content.rstrip()
        + "\n\n"
        + missing_part
    )

    return clean_content(combined), True


# ============================================================
# SCRAPING DE UNA CANCIÓN
# ============================================================

def scrape_song(url: str, artist: str) -> tuple:

    soup = get_soup(url)

    slug = urlparse(url).path.strip("/").split("/")[-1]

    h1 = soup.find("h1")

    title = (
        h1.get_text(" ", strip=True)
        if h1
        else slug
    )

    print(f"\nAnalizando: {title}")

    # 1. Recuperar acordes.
    chord_content = extract_chord_blocks(soup)

    # 2. Recuperar letra completa.
    lyrics_content = extract_lyrics_section(
        soup,
        title
    )

    if not chord_content and not lyrics_content:
        raise ValueError(
            "No se ha podido extraer ni letra ni acordes."
        )

    # 3. Combinar ambos contenidos.
    if chord_content and lyrics_content:

        raw_content, overlap_found = append_missing_lyrics(
            chord_content,
            lyrics_content
        )

        if not overlap_found:
            print(
                "AVISO: Se han combinado ambos bloques "
                "sin eliminar posibles duplicados."
            )

    elif chord_content:
        raw_content = chord_content

    else:
        raw_content = lyrics_content

    raw_content = clean_content(raw_content)

    # 4. Validaciones.
    if len(raw_content) < 100:
        raise ValueError(
            f"Contenido demasiado corto: "
            f"{len(raw_content)} caracteres."
        )

    if len(raw_content.splitlines()) < 5:
        raise ValueError(
            "La canción contiene muy pocas líneas."
        )

    print("\n--- FINAL DE LA EXTRACCIÓN ---")
    print("\n".join(raw_content.splitlines()[-12:]))
    print("------------------------------")

    print(f"Total caracteres: {len(raw_content)}")
    print(f"Total líneas: {len(raw_content.splitlines())}")

    return (
        slug,
        artist,
        title,
        url,
        datetime.now(timezone.utc),
        raw_content,
    )


# ============================================================
# VALIDACIÓN ANTES DE ACTUALIZAR SUPABASE
# ============================================================

def should_update_song(
    cursor,
    url: str,
    new_content: str
) -> tuple[bool, str]:

    cursor.execute(
        SQL_GET_EXISTING,
        (url,)
    )

    result = cursor.fetchone()

    if not result:
        return True, "Canción nueva"

    old_length = result[0] or 0
    new_length = len(new_content)

    if old_length == 0:
        return True, "Contenido anterior vacío"

    ratio = new_length / old_length

    if ratio < MIN_CONTENT_RATIO:

        return (
            False,
            (
                f"Extracción sospechosamente corta: "
                f"{new_length} caracteres frente a "
                f"{old_length} anteriores ({ratio:.0%})."
            )
        )

    return True, "Contenido validado"


# ============================================================
# PROCESO PRINCIPAL
# ============================================================

def main() -> None:

    db_url = os.environ.get("DATABASE_URL")

    if not db_url:
        raise RuntimeError(
            "Falta la variable de entorno DATABASE_URL."
        )

    artist_name = os.environ.get(
        "ARTIST_NAME",
        "Estopa"
    )

    artist_url = os.environ.get(
        "ARTIST_URL",
        "https://acordes.lacuerda.net/estopa/"
    )

    limit_raw = os.environ.get("SONG_LIMIT", "20")

    song_limit = (
        int(limit_raw)
        if limit_raw.isdigit()
        else None
    )

    print("=" * 60)
    print("TRASTEO - SCRAPER DE CANCIONES")
    print("=" * 60)

    song_urls = get_artist_song_urls(
        artist_url,
        limit=song_limit
    )

    print(
        f"Enlaces detectados para {artist_name}: "
        f"{len(song_urls)}"
    )

    processed = 0
    skipped = 0
    errors = 0

    with psycopg.connect(db_url) as conn:

        with conn.cursor() as cur:

            for index, url in enumerate(song_urls, start=1):

                print()
                print(f"[{index}/{len(song_urls)}] {url}")

                try:

                    row = scrape_song(
                        url,
                        artist=artist_name
                    )

                    slug, artist, title, _, fetched_at, content = row

                    valid, message = should_update_song(
                        cur,
                        url,
                        content
                    )

                    if not valid:
                        print(f"OMITIDA: {message}")
                        skipped += 1
                        time.sleep(REQUEST_DELAY)
                        continue

                    cur.execute(
                        SQL_UPSERT,
                        row
                    )

                    conn.commit()

                    processed += 1

                    print(f"OK: {message}")
                    print("Canción sincronizada correctamente.")

                except Exception as exc:

                    conn.rollback()
                    errors += 1

                    print(f"ERROR: {exc}")

                time.sleep(REQUEST_DELAY)

            cur.execute(
                "SELECT COUNT(*) FROM public.songs;"
            )

            total_db = cur.fetchone()[0]

    print()
    print("=" * 60)
    print("RESULTADO FINAL")
    print("=" * 60)

    print(f"Sincronizadas: {processed}")
    print(f"Omitidas:      {skipped}")
    print(f"Errores:       {errors}")
    print(f"Total en DB:   {total_db}")

    print("=" * 60)


if __name__ == "__main__":
    main()
