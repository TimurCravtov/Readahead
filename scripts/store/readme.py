"""The README's screenshots (docs/screenshots/*.webp), from capture.mjs's plain screenshots, with rounded corners.

Run after capture.mjs: python scripts/store/readme.py
"""
import os

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, '.cache', 'raw')
OUT = os.path.join(HERE, '..', '..', 'docs', 'screenshots')

# (screenshot, file in docs/screenshots, width, corner radius)
SHOTS = [
    ('desktop/library.png', 'desktop-library.webp', 1600, 14),
    ('desktop/reading.png', 'desktop-reading.webp', 1600, 14),
    ('desktop/characters.png', 'desktop-characters.webp', 1600, 14),
    ('phone/library.png', 'phone-library.webp', 720, 40),
    ('phone/reading.png', 'phone-reading.webp', 720, 40),
    ('phone/themes.png', 'phone-themes.webp', 720, 40),
]

for src, name, width, radius in SHOTS:
    image = Image.open(os.path.join(RAW, src)).convert('RGBA')
    image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    mask = Image.new('L', image.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, image.width - 1, image.height - 1), radius, fill=255)
    image.putalpha(mask)
    path = os.path.join(OUT, name)
    image.save(path, 'WEBP', quality=86, method=6)
    print(f'  docs/screenshots/{name}  {image.width}x{image.height}  {os.path.getsize(path) // 1024} KB')
