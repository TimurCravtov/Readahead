"""Store images as plain RGB PNGs (Google Play takes no alpha channel), as small as Pillow makes them.

Run by compose.mjs: python scripts/store/flatten.py <png> ...
"""
import os
import sys

from PIL import Image

for path in sys.argv[1:]:
    image = Image.open(path)
    if image.mode != 'RGB':
        image = image.convert('RGB')
    image.save(path, optimize=True)
    print(f'  {os.path.relpath(path)}  {image.width}x{image.height}  {os.path.getsize(path) // 1024} KB')
