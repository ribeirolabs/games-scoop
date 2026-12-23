"""Cuts the backdrop away from the three friends on the home screen.
Run: python3 apps/web/src/art/source/friends.py (needs Pillow)
"""
from pathlib import Path
from PIL import Image

ASSETS = Path(__file__).resolve().parents[2] / 'assets'
(ASSETS / 'home').mkdir(exist_ok=True)
for name in ('marina', 'teo', 'bia'):
    im = Image.open(ASSETS / f'sprites/player-{name}.png').convert('RGBA')
    p = im.load()
    backdrop = {p[0, 0], p[0, 27]}
    for y in range(im.height):
        for x in range(im.width):
            if p[x, y] in backdrop:
                p[x, y] = (0, 0, 0, 0)
    im.save(ASSETS / f'home/{name}.png', optimize=True)
