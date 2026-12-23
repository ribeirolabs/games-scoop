# poker-hands

Cards, a fair shuffle, and what beats what. No dependencies, and nothing about any particular game: no rows, no bonuses, no fouls. Those belong to the game that uses it.

```ts
import { evaluate, compareHands, parseCards, shuffle, DECK } from 'poker-hands';

evaluate(parseCards('9s 9d 9c 2h 2d')).kind;               // 'full-house'
compareHands(parseCards('As Kd Qc'), parseCards('2s 2d 3c')); // below 0: the pair wins
shuffle(DECK).slice(0, 13);
```

- A card is a string: rank then suit, `'As'`, `'Td'`, `'2c'`.
- Hands are 1 to 5 cards. Straights and flushes need five.
- Suits never break ties. A-2-3-4-5 is the lowest straight.

## Taking it out of this repo
The folder stands alone: its own `package.json`, `tsconfig.json` and tests, and imports from nowhere else. Move it, pick a name, remove `"private"`, and add a build step, since it exports TypeScript directly for now.
