"""The demo library for store screenshots: public-domain classics from Standard Ebooks (CC0), into .cache/books.

Each book's cover, title and author are taken out of its EPUB into books.json beside them, for capture.mjs.
Books already downloaded are kept. Run: python scripts/store/books.py
"""
import json
import os
import re
import sys
import time
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '.cache', 'books')

# Standard Ebooks paths (author/title[/translator]); the order is the library's, most recently read first.
BOOKS = [
    'jane-austen/pride-and-prejudice',
    'charles-dickens/a-tale-of-two-cities',
    'lewis-carroll/alices-adventures-in-wonderland/john-tenniel',
    'leo-tolstoy/anna-karenina/constance-garnett',
    'mary-shelley/frankenstein',
    'charlotte-bronte/jane-eyre',
    'herman-melville/moby-dick',
    'bram-stoker/dracula',
    'charles-dickens/great-expectations',
    'fyodor-dostoevsky/crime-and-punishment/constance-garnett',
    'oscar-wilde/the-picture-of-dorian-gray',
    'arthur-conan-doyle/the-hound-of-the-baskervilles',
]
SITE = 'https://standardebooks.org/ebooks/'
AGENT = {'User-Agent': 'Mozilla/5.0 (store screenshots)'}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=120) as r:
        return r.read()


def download(path, file):
    """The site hands out a file after its "download started" page, which carries a token for it."""
    url = f'{SITE}{path}/downloads/{file}'
    page = get(f'{url}?source=download').decode('utf-8', 'replace')
    token = re.search(r'download-token=([^"&]+)', page)
    data = get(f'{url}?download-token={token.group(1)}' if token else url)
    if not data.startswith(b'PK'):
        sys.exit(f'{file}: not an EPUB (the site may have changed how downloads work)')
    return data


def details(epub):
    z = zipfile.ZipFile(epub)
    opf_path = re.search(r'full-path="([^"]+)"', z.read('META-INF/container.xml').decode()).group(1)
    opf = z.read(opf_path).decode('utf-8')
    title = re.search(r'<dc:title[^>]*>([^<]+)', opf).group(1)
    author = re.search(r'<dc:creator[^>]*>([^<]+)', opf).group(1)
    item = re.search(r'<item[^>]*properties="[^"]*cover-image[^"]*"[^>]*>', opf).group(0)
    href = re.search(r'href="([^"]+)"', item).group(1)
    base = os.path.dirname(opf_path)
    return title, author, z.read(f'{base}/{href}' if base else href), os.path.splitext(href)[1]


def main():
    os.makedirs(OUT, exist_ok=True)
    books = []
    for path in BOOKS:
        file = path.replace('/', '_') + '.epub'
        epub = os.path.join(OUT, file)
        if not os.path.exists(epub):
            print('downloading', file)
            open(epub, 'wb').write(download(path, file))
            time.sleep(1)
        title, author, cover, ext = details(epub)
        cover_file = file[:-5] + ext
        open(os.path.join(OUT, cover_file), 'wb').write(cover)
        books.append({'file': file, 'title': title, 'author': author, 'cover': cover_file})
    json.dump(books, open(os.path.join(OUT, 'books.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(books), 'books in', OUT)


main()
