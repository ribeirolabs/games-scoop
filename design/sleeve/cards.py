"""Draws the special cards, 42 by 62 like the playing cards: python3 design/sleeve/cards.py <folder> (needs Pillow)"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
W, H = 42, 62
INK, CREAM, SAND, GOLD, LIT, DARK = '#1c1226', '#f6ead0', '#c9a97c', '#f2b63c', '#ffd070', '#a8661f'
RED, BLUE, GREEN, WOOD, LILAC, SHADE = '#c42f3a', '#2f62c0', '#1f8a4c', '#a35a2a', '#cdb9d8', '#8d7aa0'
RIM = {'common': (WOOD, '#5a2c1c'), 'medium': ('#cdb9d8', '#7d6a90'), 'rare': (GOLD, DARK)}
FACE, FACE2 = '#24382f', '#2d463b'
DIGITS = {'1': ['.##.', '###.', '.##.', '.##.', '.##.', '####'], '3': ['####', '..##', '.###', '..##', '..##', '####'], '5': ['####', '##..', '####', '..##', '..##', '####'],
          '2': ['####', '..##', '####', '##..', '##..', '####'], '+': ['....', '.#..', '###.', '.#..', '....', '....'], 'x': ['....', '#.#.', '.#..', '#.#.', '....', '....']}


def base(rare):
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im); rim, low = RIM[rare]
    d.rectangle((0, 0, W - 1, H - 1), fill=low); d.rectangle((0, 0, W - 1, H - 2), fill=rim)
    d.rectangle((2, 2, W - 3, H - 4), fill=INK); d.rectangle((3, 3, W - 4, H - 5), fill=FACE)
    for x, y in ((3, 3), (W - 4, 3), (3, H - 5), (W - 4, H - 5)): d.point((x, y), INK)
    # A lighter floor, so the drawing stands on something.
    d.rectangle((3, 47, W - 4, H - 5), fill=FACE2)
    return im, d


def number(d, text, x=5, y=5, c=CREAM):
    for ch in text:
        for j, row in enumerate(DIGITS[ch]):
            for i, p in enumerate(row):
                if p == '#': d.rectangle((x + i, y + j, x + i, y + j), fill=c)
        x += 5 if ch.isdigit() else 4


def little(size=(15, 21), suit=None, back=False):
    """A playing card, small."""
    w, h = size; im = Image.new('RGBA', size); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, w - 1, h - 1), fill=INK); d.rectangle((1, 1, w - 2, h - 2), fill=CREAM); d.line((1, h - 2, w - 2, h - 2), fill=SAND)
    if back:
        d.rectangle((3, 3, w - 4, h - 5), fill='#7a2946')
        for y in range(3, h - 4):
            for x in range(3, w - 3):
                if (x + y) % 4 == 0: d.point((x, y), '#c9788f')
    if suit == 'heart':
        for y, row in enumerate(['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...']):
            for x, p in enumerate(row):
                if p == '#': d.point((x + (w - 7) // 2, y + (h - 6) // 2), RED)
    if suit == 'spade':
        for y, row in enumerate(['...#...', '..###..', '.#####.', '#######', '##.#.##', '..###..']):
            for x, p in enumerate(row):
                if p == '#': d.point((x + (w - 7) // 2, y + (h - 6) // 2), INK)
    return im


def turned(im, by): return im.rotate(by, Image.NEAREST, expand=True)


def doubt():
    im, d = base('common')  # scales, tipping
    d.rectangle((20, 14, 21, 46), fill=GOLD); d.rectangle((21, 14, 21, 46), fill=DARK)
    d.rectangle((18, 11, 23, 14), fill=LIT); d.rectangle((13, 46, 28, 48), fill=GOLD); d.rectangle((13, 49, 28, 49), fill=DARK)
    for i in range(12): d.rectangle((20 - i, 17 + i // 3, 20 - i, 18 + i // 3), fill=GOLD); d.rectangle((21 + i, 16 - i // 3, 21 + i, 17 - i // 3), fill=GOLD)
    for cx, top in ((9, 21), (32, 13)):
        for i in range(11): d.point((cx - i // 2, top + i), LILAC); d.point((cx + i // 2, top + i), LILAC)
        d.rectangle((cx - 5, top + 11, cx + 5, top + 12), fill=LIT); d.rectangle((cx - 4, top + 13, cx + 4, top + 14), fill=GOLD); d.rectangle((cx - 2, top + 15, cx + 2, top + 15), fill=DARK)
    im.alpha_composite(little((7, 9)), (6, 23)); d.rectangle((8, 26, 10, 28), fill=RED)
    return im


def look():
    im, d = base('rare')  # round spectacles over a card
    im.alpha_composite(little((23, 31), 'spade'), (9, 7))
    for cx in (12, 29):
        d.ellipse((cx - 8, 26, cx + 7, 41), fill=INK); d.ellipse((cx - 7, 27, cx + 6, 40), fill=LIT); d.ellipse((cx - 5, 29, cx + 4, 38), fill='#9fd0e6')
        d.line((cx - 3, 34, cx, 31), fill='#ffffff'); d.line((cx - 1, 35, cx + 1, 33), fill='#ffffff')
    d.rectangle((19, 32, 21, 33), fill=LIT)
    return im


def swap(d, x, y, c=LIT):
    for r, row in enumerate(['...#......', '..##......', '.########.', '..##......', '...#..#...', '......##..', '.########.', '......##..', '......#...']):
        for i, p in enumerate(row):
            if p == '#': d.point((x + i, y + r), c)


def loose():
    im, d = base('common'); number(d, '1')
    im.alpha_composite(turned(little((17, 25), 'heart'), -14), (10, 13)); swap(d, 16, 47); return im


def change():
    im, d = base('medium'); number(d, '3')
    for cx, cy in ((13, 34), (28, 36), (21, 23)):  # three coins
        d.ellipse((cx - 8, cy - 7, cx + 8, cy + 9), fill=INK); d.ellipse((cx - 7, cy - 5, cx + 7, cy + 8), fill=DARK); d.ellipse((cx - 7, cy - 6, cx + 7, cy + 6), fill=GOLD); d.ellipse((cx - 5, cy - 4, cx + 5, cy + 4), outline=LIT)
        d.polygon([(cx, cy - 3), (cx + 2, cy), (cx, cy + 3), (cx - 2, cy)], fill=DARK)
    swap(d, 16, 48); return im


def sweep():
    im, d = base('rare'); number(d, '5')
    for i in range(26): d.rectangle((32 - i // 2, 6 + i, 34 - i // 2, 6 + i), fill=WOOD); d.point((34 - i // 2, 6 + i), '#5a2c1c')
    d.polygon([(16, 30), (24, 33), (23, 36), (14, 33)], fill=RED)
    for i in range(12):
        a, b = 12 - i // 2, 23 + i // 6
        d.rectangle((a, 34 + i, b, 34 + i), fill=GOLD)
        for x in range(a, b, 3): d.point((x, 34 + i), DARK)
    im.alpha_composite(turned(little((9, 12), 'x'), 25), (24, 35)); im.alpha_composite(turned(little((8, 11), back=True), -35), (27, 23))
    swap(d, 16, 48); return im


def more():
    im, d = base('medium'); number(d, '+2')
    im.alpha_composite(turned(little((16, 23), back=True), 16), (5, 17)); im.alpha_composite(turned(little((16, 23), back=True), -12), (17, 20)); return im


def double():
    im, d = base('rare'); number(d, 'x2')
    for x, y, pips in ((7, 27, ((3, 3), (7, 7), (11, 11), (3, 11), (11, 3))), (20, 14, ((3, 3), (11, 11), (7, 7)))):
        d.rectangle((x - 1, y - 1, x + 16, y + 17), fill=INK); d.rectangle((x, y, x + 15, y + 15), fill=RED); d.rectangle((x, y + 14, x + 15, y + 16), fill='#7d1c2a'); d.rectangle((x, y, x + 15, y), fill='#e8606a')
        for a, b in pips: d.rectangle((x + a, y + b - 1, x + a + 1, y + b), fill=CREAM)
    return im


def back():
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W - 1, H - 1), fill=DARK); d.rectangle((0, 0, W - 1, H - 2), fill=GOLD); d.rectangle((2, 2, W - 3, H - 4), fill=INK); d.rectangle((3, 3, W - 4, H - 5), fill=FACE)
    for y in range(5, H - 6):
        for x in range(5, W - 5):
            if (x + y) % 6 == 0 or (x - y) % 6 == 0: d.point((x, y), '#3c5c4d')
    d.polygon([(20, 17), (32, 30), (20, 43), (9, 30)], fill=INK); d.polygon([(20, 19), (30, 30), (20, 41), (11, 30)], fill=GOLD)
    d.polygon([(20, 23), (26, 30), (20, 37), (15, 30)], fill=FACE); d.rectangle((19, 28, 22, 32), fill=LIT)
    return im


def blank():
    im, d = base('common'); d.line((15, 31, 26, 31), fill='#4d6a5c'); return im


# Open face has its own.
def arrow_back(d, cx, cy, r, c=LIT, low=DARK):
    """A round arrow, going back."""
    for col, o in ((INK, 1), (low, 0)): d.arc((cx - r - o, cy - r + 1 - o, cx + r + o, cy + r + 1 + o), 300, 200, fill=col, width=3 + 2 * o)
    d.arc((cx - r, cy - r, cx + r, cy + r), 300, 200, fill=c, width=3)
    x, y = cx - r, cy - 4
    d.polygon([(x - 5, y - 2), (x + 7, y - 2), (x + 1, y + 6)], fill=INK); d.polygon([(x - 3, y - 1), (x + 5, y - 1), (x + 1, y + 4)], fill=c)


def rewind():
    im, d = base('rare')  # a clock hand between two cards, going back
    im.alpha_composite(little((13, 19), 'heart'), (15, 19)); arrow_back(d, 21, 28, 14); return im


def found():
    im, d = base('medium')  # a card coming back out of the pile
    for k in range(3): im.alpha_composite(little((21, 9), back=True), (10, 42 - k * 3))
    d.rectangle((12, 37, 28, 38), fill=INK); im.alpha_composite(turned(little((17, 24), 'spade'), 8), (12, 10))
    for x in (6, 34): d.rectangle((x, 22, x + 1, 32), fill=LIT); d.point((x - 1, 23), LIT); d.point((x + 2, 23), LIT); d.point((x - 2, 24), LIT); d.point((x + 3, 24), LIT)
    return im


def slip():
    im, d = base('common'); number(d, '1')  # one card leaving its spot for another
    for i in range(5, 19, 4): d.rectangle((i, 22, i + 1, 22), fill=SHADE); d.rectangle((i, 42, i + 1, 42), fill=SHADE)
    for i in range(22, 43, 4): d.rectangle((5, i, 5, i + 1), fill=SHADE); d.rectangle((18, i, 18, i + 1), fill=SHADE)
    im.alpha_composite(little((15, 21), 'heart'), (22, 22))
    for y, row in enumerate(['......#...', '......##..', '#########.', '......##..', '......#...']):
        for x, p in enumerate(row):
            if p == '#': d.point((16 + x, 49 + y), LIT)
    return im


def fresh():
    im, d = base('medium'); number(d, '3')
    for x, by, s in ((4, 14, None), (18, -14, None), (13, 0, 'spade')): im.alpha_composite(turned(little((15, 22), s, back=not s), by), (x, 18 if by else 15))
    swap(d, 16, 48); return im


for f in (doubt, look, loose, change, sweep, more, double, back, blank, rewind, found, slip, fresh): f().save(out / f'{f.__name__}.png')
