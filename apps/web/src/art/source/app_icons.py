"""Draws the app icons: the red stamp made square, with 十三 redrawn thicker for small sizes.
Run: python3 apps/web/src/art/source/app_icons.py (needs Pillow)
"""
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parents[3] / 'public/icons'
OUT.mkdir(parents=True, exist_ok=True)
RED, SPECK, CREAM = '#c42f3a', '#e0545a', '#f6ead0'
SIZE = 32

# x, y, width, height on a 32 x 32 grid. Bars sit on even rows, so they stay sharp at 16.
GLYPH = [(15, 4, 2, 12), (9, 8, 14, 2), (10, 18, 12, 2), (12, 22, 8, 2), (8, 26, 16, 2)]
CHIPS = [(0, 0, 2, 2), (30, 0, 2, 2), (0, 30, 2, 2), (30, 30, 2, 2), (22, 0, 2, 1), (31, 8, 1, 4), (0, 18, 1, 2), (0, 21, 1, 1), (12, 31, 2, 1)]
SPECKS = [(4, 4, 1, 1), (27, 14, 1, 1), (5, 23, 1, 1), (25, 20, 1, 1)]


def rects(im, boxes, colour, by, ox=0, oy=0):
    for x, y, w, h in boxes:
        im.paste(colour, (ox + x * by, oy + y * by, ox + (x + w) * by, oy + (y + h) * by))


def stamp(by):
    """Loose, with chipped edges."""
    im = Image.new('RGBA', (SIZE * by, SIZE * by), RED)
    rects(im, CHIPS, (0, 0, 0, 0), by)
    rects(im, SPECKS, SPECK, by)
    rects(im, GLYPH, CREAM, by)
    return im


def full(size, by):
    """Red to the edges, for systems that cut their own shape."""
    im = Image.new('RGB', (size, size), RED)
    o = (size - SIZE * by) // 2
    rects(im, SPECKS, SPECK, by, o, o)
    rects(im, GLYPH, CREAM, by, o, o)
    return im


stamp(6).save(OUT / 'icon-192.png', optimize=True)
stamp(16).save(OUT / 'icon-512.png', optimize=True)
full(512, 13).save(OUT / 'icon-maskable-512.png', optimize=True)
full(180, 5).save(OUT / 'apple-touch-icon.png', optimize=True)

path = lambda boxes: ''.join(f'M{x} {y}h{w}v{h}h-{w}z' for x, y, w, h in boxes)
solid = []
gone = {(x + i, y + j) for x, y, w, h in CHIPS for i in range(w) for j in range(h)}
for y in range(SIZE):
    xs = [x for x in range(SIZE) if (x, y) not in gone]
    start = xs[0]
    for a, b in zip(xs, xs[1:] + [None]):
        if b != a + 1:
            solid.append((start, y, a - start + 1, 1))
            start = b
(OUT / 'favicon.svg').write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIZE} {SIZE}" shape-rendering="crispEdges">'
    f'<path fill="{RED}" d="{path(solid)}"/><path fill="{SPECK}" d="{path(SPECKS)}"/><path fill="{CREAM}" d="{path(GLYPH)}"/></svg>\n')
