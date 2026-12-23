"""Draws the shocked faces from the normal ones. Run: python3 apps/web/src/art/source/faces.py (needs Pillow)

Same recipe as `shock` in design/art/source/scoopkit.py: brows up a pixel, 3 x 3 eyes with a one pixel pupil,
and a 3 x 3 open mouth with a bit of tongue.
"""
from pathlib import Path
from PIL import Image, ImageDraw

SPRITES = Path(__file__).resolve().parents[2] / 'assets/sprites'
INK, WHITE, TONGUE = '#1c1226', '#fff6e4', '#c9503f'
# skin, its shade, inside of the mouth
SKIN = {
    'nina': ('#8a5434', '#623720', '#3a1220'),
    'rafa': ('#edbd90', '#c08a5e', '#5a1c28'),
    'dona': ('#f0c8a4', '#c8926c', '#5a1c28'),
    'kenji': ('#e2ae80', '#b47c50', '#5a1c28'),
    'you': ('#e4ae80', '#b77b52', '#5a1c28'),
}

for name, (skin, shade, mouth) in SKIN.items():
    im = Image.open(SPRITES / f'player-{name}.png').convert('RGBA')
    d = ImageDraw.Draw(im)
    r = lambda x0, y0, x1, y1, c: d.rectangle((x0, y0, x1, y1), fill=c)
    eyes = (8, 13)
    if name == 'dona':
        # The glasses grow a row, so the eyes can.
        r(7, 9, 15, 17, skin)
        r(16, 15, 16, 17, shade)
        for x in (7, 13):
            r(x, 10, x + 4, 14, '#e2a02e')
        r(12, 11, 12, 11, '#e2a02e')
        r(8, 8, 9, 8, '#a8a0b4')
        r(14, 8, 15, 8, '#a8a0b4')
        eyes = (8, 14)
    else:
        brow = {'nina': '#1f1420', 'rafa': '#8a5a1c', 'kenji': '#1c1622', 'you': '#2b1c1a'}[name]
        r(8, 8, 15, 17, skin)
        for x in eyes:
            r(x, 9, x + 2, 9, brow)
    for x in eyes:
        r(x, 11, x + 2, 13, WHITE)
        im.putpixel((x + 1, 12), (0x1c, 0x12, 0x26, 255))
    r(12, 14, 12, 14, shade)
    if name == 'rafa':
        # The moustache jumps too.
        r(7, 15, 15, 18, skin)
        r(16, 16, 16, 18, shade)
        r(8, 14, 15, 15, '#c98a34')
        r(7, 15, 8, 16, '#c98a34')
        r(15, 15, 16, 16, '#c98a34')
        r(12, 13, 12, 13, shade)
    r(11, 16, 13, 18, mouth)
    r(12, 18, 12, 18, TONGUE)
    im.save(SPRITES / f'player-{name}-shocked.png', optimize=True)
