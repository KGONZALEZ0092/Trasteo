from datetime import datetime, timezone
import os
import time
from urllib.parse import urljoin, urlparse
import psycopg
import requests
from bs4 import BeautifulSoup

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "es-ES,es;q=0.9",
}

SQL_UPSERT = """
INSERT INTO public.songs (slug, artist, title, url, fetched_at, raw_content)
VALUES (%s, %s, %s, %s, %s, %s)
ON CONFLICT (url) DO UPDATE SET
    slug = EXCLUDED.slug,
    artist = EXCLUDED.artist,
    title = EXCLUDED.title,
    fetched_at = EXCLUDED.fetched_at,
    raw_content = EXCLUDED.raw_content;
"""


def get_soup(url: str, timeout: int = 15) -> BeautifulSoup:
    resp = requests.get(url, headers=HEADERS, timeout=timeout)
    resp.raise_for_status()
    resp.encoding = resp.apparent_encoding or "utf-8"
    return BeautifulSoup(resp.text, "html.parser")


def get_artist_song_urls(artist_url: str, limit: int | None = 20) -> list[str]:
    soup = get_soup(artist_url)
    base_path = urlparse(artist_url).path.rstrip("/") + "/"
    found: list[str] = []

    for a in soup.find_all("a", href=True):
        full_url = urljoin(artist_url, a["href"]).split("#")[0].split("?")[0]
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


def scrape_song(url: str, artist: str) -> tuple:
    soup = get_soup(url)
    slug = urlparse(url).path.strip("/").split("/")[-1]
    h1 = soup.find("h1")
    title = h1.get_text(" ", strip=True) if h1 else slug

    pre_blocks = [
        pre.get_text("\n", strip=False)
        for pre in soup.find_all("pre")
        if pre.get_text(strip=True)
    ]

    if pre_blocks:
        raw_content = "\n\n---\n\n".join(pre_blocks)
    else:
        raw_content = "\n".join(
            line.rstrip()
            for line in soup.get_text("\n").splitlines()
            if line.strip()
        )

    return (
        slug,
        artist,
        title,
        url,
        datetime.now(timezone.utc),
        raw_content,
    )


def main() -> None:
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        raise RuntimeError("Falta la variable de entorno DATABASE_URL.")

    artist_name = os.environ.get("ARTIST_NAME", "Estopa")
    artist_url = os.environ.get("ARTIST_URL", "https://acordes.lacuerda.net/estopa/")
    limit_raw = os.environ.get("SONG_LIMIT", "20")
    song_limit = int(limit_raw) if limit_raw.isdigit() else None

    song_urls = get_artist_song_urls(artist_url, limit=song_limit)
    print(f"Enlaces detectados para {artist_name}: {len(song_urls)}")

    processed = 0
    with psycopg.connect(db_url) as conn:
        with conn.cursor() as cur:
            for url in song_urls:
                try:
                    row = scrape_song(url, artist=artist_name)
                    cur.execute(SQL_UPSERT, row)
                    conn.commit()
                    processed += 1
                    print(f"Sincronizada: {row[2]}")
                except Exception as exc:
                    conn.rollback()
                    print(f"Error en {url}: {exc}")

                time.sleep(1.5)

            cur.execute("SELECT COUNT(*) FROM public.songs;")
            total_db = cur.fetchone()[0]

    print(f"Finalizado. Sincronizadas en esta ejecución: {processed}. Total en Supabase: {total_db}")


if __name__ == "__main__":
    main()
