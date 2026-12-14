```python
from datetime import datetime, timezone
import os
import re
import time
from urllib.parse import urljoin, urlparse

import psycopg
import requests
from bs4 import BeautifulSoup, NavigableString, Tag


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

# Si la nueva extracción tiene menos del 65 % del contenido
# anterior, se evita actualizar automáticamente.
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

def get_soup(url: str, timeout: int = REQUEST_TIMEOUT) -> BeautifulSoup:
    response = requests.get(
        url,
        headers=HEADERS,
        timeout=timeout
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

    found = []

    for a in soup.find_all("a", href=True):

        full_url = urljoin(
            artist_url,
            a["href"]
        ).split("#")[0].split("?")[0]

        parsed = urlparse(full_url)

        if parsed.netloc != urlparse(artist_url).netloc:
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
# UTILIDADES DE EXTRACCIÓN
# ============================================================

def normalize_newlines(text: str) -> str:
    """Normaliza finales de línea sin destruir espacios."""

    text = text.replace("\r\n", "\n")
    text = text.replace("\r", "\n")
    text = text.replace("\xa0", " ")

    return text


def extract_pre_content(pre: Tag) -> str:
    """
    Extrae el contenido de PRE respetando los espacios.

    Los <br> se convierten en saltos de línea.
    No se introduce un salto entre cada nodo de texto.
    """

    clone = BeautifulSoup(str(pre), "html.parser").find("pre")

    if clone is None:
        return ""

    for br in clone.find_all("br"):
        br.replace_with("\n")

    # Eliminar scripts y elementos que no forman parte de la letra.
    for element in clone.find_all(
        ["script", "style", "noscript"]
    ):
        element.decompose()

    text = clone.get_text(separator="", strip=False)

    return normalize_newlines(text).strip("\n")


def clean_content(text: str) -> str:
    """
    Limpieza conservadora.

    No elimina espacios iniciales porque pueden indicar
    la posición horizontal de los acordes.
    """

    text = normalize_newlines(text)

    lines = text.split("\n")

    cleaned = []

    for line in lines:
        # Eliminar caracteres de control excepto tabulaciones.
        line = re.sub(
            r"[\x00-\x08\x0b\x0c\x0e-\x1f]",
            "",
            line
        )

        cleaned.append(line.rstrip())

    text = "\n".join(cleaned)

    # Reducir bloques excesivos de líneas vacías.
    text = re.sub(r"\n{4,}", "\n\n\n", text)

    return text.strip("\n")


# ============================================================
# IDENTIFICACIÓN DE BLOQUES DE LETRA
# ============================================================

def get_heading_text(element: Tag) -> str:
    return element.get_text(" ", strip=True).lower()


def find_song_pre_blocks(soup: BeautifulSoup) -> list[Tag]:
    """
    Intenta localizar bloques PRE relacionados con la canción.

    Busca encabezados que contengan:
    - Letra y acordes
    - Letra
    - Acordes

    Si no encuentra encabezados, devuelve todos los PRE
    como alternativa.
    """

    selected = []

    headings = soup.find_all(
        ["h1", "h2", "h3", "h4", "strong", "b"]
    )

    for heading in headings:

        heading_text = get_heading_text(heading)

        if not any(
            term in heading_text
            for term in [
                "letra y acordes",
                "letra",
                "acordes"
            ]
        ):
            continue

        # Buscar el PRE posterior dentro del mismo contenedor.
        parent = heading.parent

        if parent:
            pre = parent.find("pre")

            if pre and pre not in selected:
                selected.append(pre)

        # Buscar también hermanos posteriores.
        sibling = heading.find_next_sibling()

        while sibling:
            if isinstance(sibling, Tag):

                if sibling.name == "pre":
                    if sibling not in selected:
                        selected.append(sibling)
                    break

                pre = sibling.find("pre")

                if pre:
                    if pre not in selected:
                        selected.append(pre)
                    break

            sibling = sibling.find_next_sibling()

    if not selected:
        selected = soup.find_all("pre")

    return selected


# ============================================================
# EXTRACCIÓN DE CANCIÓN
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

    pre_blocks = find_song_pre_blocks(soup)

    extracted_blocks = []

    for pre in pre_blocks:

        content = extract_pre_content(pre)

        content = clean_content(content)

        if content and content not in extracted_blocks:
            extracted_blocks.append(content)

    if not extracted_blocks:
        raise ValueError(
            "No se ha encontrado ningún bloque PRE con contenido."
        )

    # Conservar los bloques originales separados.
    raw_content = "\n\n".join(extracted_blocks)

    raw_content = clean_content(raw_content)

    # Validaciones básicas.
    if len(raw_content) < 100:
        raise ValueError(
            f"Contenido demasiado corto: {len(raw_content)} caracteres."
        )

    if len(raw_content.splitlines()) < 5:
        raise ValueError(
            "El contenido tiene muy pocas líneas."
        )

    return (
        slug,
        artist,
        title,
        url,
        datetime.now(timezone.utc),
        raw_content,
    )


# ============================================================
# VALIDACIÓN ANTES DE ACTUALIZAR
# ============================================================

def should_update_song(
    cursor,
    url: str,
    new_content: str
) -> tuple[bool, str]:

    cursor.execute(SQL_GET_EXISTING, (url,))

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

                    print(f"Título: {title}")
                    print(f"Caracteres: {len(content)}")
                    print(f"Líneas: {len(content.splitlines())}")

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
```
