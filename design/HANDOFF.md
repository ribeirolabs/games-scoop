# Scoop: design handoff

Approved 23 December 2026. Working from a phone-first set of screens and a playable animation test.

## What is in here

| Folder | What it is | How to use it |
|---|---|---|
| `docs/` | Rules, screens, motion and sound, online play, build plan | Read the one you need |
| `rules/` | Working rules and scoring, with 200 test rounds | Port to TypeScript, keep the tests |
| `feel/` | The playable animation test. Open `index.html` | The reference for motion and sound. `page.html` is the readable source |
| `screens/images/` | A picture of every screen | What it should look like |
| `screens/source/` | The markup behind each picture | For exact sizes, colours and SVG paths. It uses a design-tool format, so copy values from it, not code |
| `choose-game/` | Choosing a game in Play alone: three options and the approved mix of 26 December 2026 | Built. `README.md` says how it works |
| `settings-menu/` | Pictures of three ways to arrange Settings. B was chosen on 25 December 2026 | For the record |
| `art/sprites/` | PNG sprites at 1 pixel per pixel | Scale by whole numbers with smoothing off |
| `hand-labels/` | The first options for naming the hand in a row. The game does it another way, see "Names of the hands" in `docs/2-screens.md` | For the record |
| `environments/` | The prototype of the eight places, approved 24 December 2026. The game's own version is newer | For the record |
| `art/source/` | The Python that drew the art | For the record, and for the exact pixel data. Not a build you need to run |

## Decisions already made

- **Name:** Scoop, with a red 十三 ("thirteen") stamp beside the title.
- **Look:** pixel art, dark wine table, one suit symbol per card, simple faces on court cards.
- **Home screen:** the back room with friends around a lamp.
- **Playing:** cards go from a hand into spots on the table (3, 5, 5).
- **On a phone:** arrange, tap **Set hand**, see the others while you wait, tap **Edit hand** to go back.
- **Motion:** the "Punchy" setting. "Calm" became the Less motion option.
- **Cards:** 15 dealt by default, 13 placed. 13 and 17 are options, and four players always get 13. Asked for by Igor after the pictures and the feel test were made, so those still show 13.
- **Online clock:** 1:30 by default, 0:30 to 5:00 in steps of 15 seconds. Asked for by Igor, so the pictures still show three choices.
- **Places:** eight, unlocked with experience. The back room is the first. Tried out in `environments/`, built in `apps/web/src/rooms`.
- **No help** while arranging. Only the name of the hand that already lies in a row, asked for by Igor on 25 December 2026. The pictures and the feel test do not show it.

## Where the test and the real game differ

The feel test is a prototype of motion, so it cuts corners. The real game must not:

1. Opponents never foul in the test.
2. If you foul in the test, opponents' bonuses do not count against you. In the real rules they do.
3. The test has a "Fill it in" button and "More moments" previews. Neither belongs in the game. The game has a button of its own that fills and then sets: see "Behaviour worth knowing" in `docs/2-screens.md`.
4. The test deals some picked hands, so big moments show up early.
5. Everything runs in the browser, with no server.
6. The test deals 13. The game deals up to 17 and places 13: see "How many cards" in `docs/1-rules.md`.
7. In the test a card lifts the moment it is touched. In the game nothing moves until the finger slides or lets go, because it may be a hold.
8. In the test a tap sends a card to the next free spot. In the game a tap selects it, and a tap on a row moves all selected cards there: see "Behaviour worth knowing" in `docs/2-screens.md`.
9. The test shows your score against others only. A real round also scores every other pair.

## Still open

| Question | Working answer |
|---|---|
| How long is a lost player's seat held? | 1 minute. Confirmed |
| Not back when the clock ends? | They sit that round out, no points either way |
| When are they gone for good? | Never. After the minute they are away, greyed out, and the game goes on. "I'm back" deals them in next round. Confirmed |
| One player left at the table? | The match stops and asks them: wait, end it or leave. Asked for by Igor |
| A round cut short by that? | It counts with two finished hands, otherwise it is called off |
| Is A-2-3-4-5 the lowest straight? | Yes. Some tables rank it second highest |
| Two pairs in the middle or bottom, any bonus? | No |
| Row names on the table | None on a computer. The pictures still show them. Asked for by Igor |
| Clock in solo | None, with one hand or two. The pictures still show one. Asked for by Igor |
| The cards a player left out, shown at the showdown? | No. Never sent |
| More time with 17 cards? | No, same clocks |
| Language | Screens are in English. Keep all text in one file so Portuguese is easy to add |
| Which Scoop moment, A (slam) or B (rake)? | A, with the sweep from B, as in the feel test |
| Music | The promo's tune as a loop, during games only. See "Music" in `docs/3-motion-and-sound.md`. How loud it is on a real phone is Igor's to confirm |

The second and the last are Igor's to confirm. Bonus values may still be tuned, so keep them in one table.

## Not drawn yet

- Tablet versions of the menus (use the computer layout, and stack it below about 900px wide)
- Phone versions of the last 10 seconds and the foul (the feel test shows both)
- "Table settings" from the waiting room, and "Change" for name and face in Settings
- Friends arriving in the waiting room, and beating your own record, as animations
- App icon (the 十三 stamp is the obvious start)
