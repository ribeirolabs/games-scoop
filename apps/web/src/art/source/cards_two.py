"""Makes cards-two.png from cards.png. Run: python3 apps/web/src/art/source/cards_two.py (needs Pillow)

Clubs take the spades' colours and diamonds the hearts'. Colours are from design/art/source/pixel_art.py.
"""
from pathlib import Path
from PIL import Image

SPRITES = Path(__file__).resolve().parents[2] / 'assets/sprites'
CELL = 62
# number and symbol, its dark edge, then clothes: main, shade, light
S = ['#2a2036', '#120b1a', '#51456e', '#332a4c', '#7d70a0']
H = ['#c42f3a', '#7f1a2c', '#c42f3a', '#861f30', '#e8625c']
D = ['#2562b8', '#173c7c', '#2a68c0', '#1a3f82', '#5f98e4']
C = ['#1f7a4a', '#0f4a2e', '#23824f', '#125232', '#54b078']
rgb = lambda c: tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (255,)

im = Image.open(SPRITES / 'cards.png').convert('RGBA')
p = im.load()
for row, old, new in ((2, D, H), (3, C, S)):
    swap = {rgb(a): rgb(b) for a, b in zip(old, new)}
    for y in range(row * CELL, (row + 1) * CELL):
        for x in range(im.width):
            p[x, y] = swap.get(p[x, y], p[x, y])
im.save(SPRITES / 'cards-two.png', optimize=True)
