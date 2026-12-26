# Scripts that draw
They write into `apps/web/src/assets` and `apps/web/public/icons`. Run from anywhere, with Python 3 and Pillow:

| Run | Makes |
|---|---|
| `python3 apps/web/src/art/source/faces.py` | the shocked faces for Nina, Rafa, Dona, Kenji and You |
| `python3 apps/web/src/art/source/cards_two.py` | `cards-two.png`, from `cards.png` |
| `python3 apps/web/src/art/source/backs.py` | the eight card backs that are unlocked. Each is the same upside down |
| `python3 apps/web/src/art/source/special_cards.py` | the special cards of a solo run, their back and the blank |
| `python3 apps/web/src/art/source/friends.py` | the three friends on the home screen, without a backdrop |
| `python3 apps/web/src/art/source/app_icons.py` | the app icons |

The small icons, the cat, the mug and the lamp are not drawn by a script. Edit `apps/web/src/art/bitmaps.ts`.
