"""Draws the card backs that are unlocked. Run: python3 apps/web/src/art/source/backs.py (needs Pillow)

The first three (lattice, moon, palm) come from design/art/source/pixel_art.py and are not touched.
19 by 28, like those. Every one is the same upside down, which `turned` sees to: it draws half and turns it.
"""
from math import atan2, pi
from pathlib import Path
from PIL import Image

SPRITES = Path(__file__).resolve().parents[2] / 'assets/sprites'
W, H = 19, 28
CREAM = '#f6ead0'
rgb = lambda c: tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


class Back:
    def __init__(self, edge, field):
        self.im = Image.new('RGBA', (W, H), rgb(edge))
        self.box(1, 1, W - 2, H - 2, field)

    def px(self, c, *points):
        for x, y in points:
            if 0 < x < W - 1 and 0 < y < H - 1:
                self.im.putpixel((x, y), rgb(c))
        return self

    def box(self, x0, y0, x1, y1, c):
        return self.px(c, *((x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)))

    def each(self, colour):
        """`colour(x, y)` for every pixel inside the edge. None leaves it alone."""
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if c := colour(x, y):
                    self.px(c, (x, y))
        return self

    def stamp(self, x, y, rows, colours):
        for j, row in enumerate(rows):
            for i, k in enumerate(row):
                if k in colours:
                    self.px(colours[k], (x + i, y + j))
        return self

    def turned(self):
        """The bottom half becomes the top half, upside down."""
        top = self.im.crop((0, 0, W, H // 2))
        self.im.paste(top.rotate(180), (0, H // 2))
        return self

    def save(self, name):
        for x, y in ((1, 1), (W - 2, 1), (1, H - 2), (W - 2, H - 2)):
            self.px(CREAM, (x, y))
        assert self.im.tobytes() == self.im.rotate(180).tobytes(), f'{name} is not the same upside down'
        self.im.save(SPRITES / f'back-{name}.png', optimize=True)


def harlequin():
    """Tall diamonds, violet on plum, a gold stud where they meet."""
    def colour(x, y):
        aside, up = (x - 1) % 8 - 4, abs(y % 14 - 6.5)
        lit = aside < 0 if y < 14 else aside > 0
        if abs(aside) <= 3 - int(up / 2):
            return '#a97acc' if lit else '#8a5cb0'
    b = Back('#2c1840', '#4c2c6c').each(colour)
    return b.px('#ffd070', *((x, y) for x in (1, 9, 17) for y in (6, 7, 20, 21)))


def pinstripe():
    """A brown suit: thin stripes, and a button in the middle."""
    b = Back('#2e1a16', '#54352a').each(lambda x, y: '#b98f62' if (x - 9) % 4 == 2 else None)
    b.stamp(5, 9, ['..#####..', '.#######.', '#########', '#########', '#########'], {'#': '#2e1a16'})
    b.stamp(6, 10, ['..ooo..', '.ooooo.', 'ooooooo', 'ooooooo'], {'o': '#d9b483'})
    b.px('#2e1a16', (8, 12), (10, 12))
    return b.turned()


def bricks():
    """The wall of the back room."""
    def colour(x, y):
        row = y - 1 if y < 14 else 26 - y
        line, up = divmod(row, 4)
        across = x if y < 14 else 18 - x
        if up == 3 or (across + (line % 2) * 3) % 6 == 3:
            return '#7a3320'
        return '#e08a58' if up == 0 else '#c8643a'
    return Back('#4f1f16', '#c8643a').each(colour)


def koi():
    """Two fish from above, passing each other."""
    b = Back('#0f2a4c', '#1c4a80')
    b.px('#3f7ab4', (11, 3), (12, 3), (13, 3), (14, 5), (15, 5), (10, 7), (11, 7), (2, 18), (3, 18), (3, 20), (4, 20), (5, 20))
    b.px('#3f7ab4', (7, 24), (6, 24), (5, 24), (4, 22), (3, 22), (8, 20), (7, 20), (16, 9), (15, 9), (15, 7), (14, 7), (13, 7))
    fish = [
        '..www..',
        '.woowK.',
        '.Kooww.',
        'wwooowf',
        'fwooowf',
        'f.oooo.',
        '..wooo.',
        '..wwoo.',
        '...wo..',
        '...oo..',
        '...o...',
        '..www..',
        '.ww.ww.',
        '.w...w.',
    ]
    c = {'o': '#f07a3c', 'w': '#fff0d8', 'K': '#1c1226', 'f': '#f2b48a'}
    return b.stamp(2, 3, fish, c).stamp(10, 11, [row[::-1] for row in fish[::-1]], c)


def bamboo():
    """Three canes in the dark, and a few leaves."""
    b = Back('#0a2e20', '#14492f')
    for x, joints in ((3, (4, 11, 18)), (8, (1, 8, 19, 26)), (13, (9, 16, 23))):
        b.box(x, 1, x, 26, '#a5d67c').box(x + 1, 1, x + 1, 26, '#7fbf62').box(x + 2, 1, x + 2, 26, '#4c9148')
        for y in joints:
            b.box(x, y, x + 2, y, '#dcefa4').box(x, y + 1, x + 2, y + 1, '#2c6a3c')
    leaf = '#3f8a4e'
    b.px(leaf, (6, 5), (7, 6), (7, 7), (6, 6), (11, 11), (12, 12), (12, 13), (11, 12), (6, 13), (7, 14), (7, 13))
    return b.turned()


def deco():
    """Gold rays from the middle, as on an old cinema."""
    def colour(x, y):
        dx, dy = x - 9, y - 13.5
        ray = int(((atan2(dy, dx) / pi + 2) * 8) % 2)
        return '#f2b63c' if ray else '#c98a24'
    b = Back('#6e3f12', '#c98a24').each(colour)
    b.stamp(5, 10, ['...###...', '.#######.', '.#######.', '#########'], {'#': '#5a3010'})
    b.stamp(6, 11, ['..ooo..', '.ooooo.', '.ooooo.'], {'o': '#ffe6a0'})
    return b.turned()


def cat():
    """The house cat, twice, on dusty rose."""
    b = Back('#6a2e48', '#c4708a').each(lambda x, y: '#b05c78' if (x + y) % 4 == 0 and (x - y) % 4 == 0 else None)
    b.stamp(3, 3, [
        '.#.........#.',
        '###.......###',
        '####.....####',
        '#############',
        '#############',
        '##oK#####oK##',
        '##oK#####oK##',
        '######p######',
        '.###########.',
        '..#########..',
    ], {'#': '#241629', 'o': '#ffd070', 'K': '#1c1226', 'p': '#f09aa8'})
    return b.turned()


def thirteen():
    """Black lacquer with the stamp from the title, at both ends."""
    b = Back('#0c0812', '#241c30')
    b.box(2, 2, 16, 2, '#a8661f').box(2, 2, 2, 13, '#a8661f').box(16, 2, 16, 13, '#a8661f')
    b.stamp(3, 4, [
        '.###########.',
        '#############',
        '###o#########',
        '###o####ooo##',
        '#ooooo#######',
        '###o####ooo##',
        '###o#########',
        '###o###ooooo#',
        '.###########.',
    ], {'#': '#c42f3a', 'o': CREAM})
    return b.turned()


for draw in (harlequin, pinstripe, bricks, koi, bamboo, deco, cat, thirteen):
    draw().save(draw.__name__)
