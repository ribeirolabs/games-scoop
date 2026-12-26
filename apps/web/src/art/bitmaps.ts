/**
 * Small drawings, one character per pixel. '.' is empty, every other letter is a colour in `ink`.
 * Taken pixel for pixel from design/screens/source, except the ones marked new.
 */
export interface Bitmap { rows: readonly string[]; ink: Readonly<Record<string, string>> }

const art = <K extends string>(all: Record<K, Bitmap>) => all;

export const BITMAPS = art({
  /** The arrow before Back and Leave. */
  back: {
    ink: { '#': '#ffd070' },
    rows: [
      '...#',
      '..##',
      '.##.',
      '##..',
      '.##.',
      '..##',
      '...#',
    ],
  },
  /** Beside the clock. */
  hourglass: {
    ink: { '#': '#f6ead0', 'a': '#f2b63c' },
    rows: [
      '#########',
      '.#.....#.',
      '.#aaaaa#.',
      '..#aaa#..',
      '...#a#...',
      '..#.a.#..',
      '.#..a..#.',
      '.#.aaa.#.',
      '.#aaaaa#.',
      '#########',
    ],
  },
  /** On the leader. */
  crown: {
    ink: { '#': '#ffd070', 'a': '#c42f3a', 'b': '#a8661f' },
    rows: [
      '#...#...#',
      '##.###.##',
      '#########',
      '#a##a##a#',
      'bbbbbbbbb',
    ],
  },
  /** One point. */
  coin: {
    ink: { '#': '#f2b63c', 'a': '#ffd070', 'b': '#a8661f' },
    rows: [
      '...######...',
      '..########..',
      '.###aaaa###.',
      '.##a#######.',
      '##a##bb#####',
      '##a#bbb#####',
      '##a##bb#####',
      '##a##bb#####',
      'b###bbbb###b',
      '.##########.',
      '.b########b.',
      '..b######b..',
      '...bbbbbb...',
    ],
  },
  /** One chip. */
  chip: {
    ink: { '#': '#d98f2a', 'a': '#96571a', 'b': '#f6ead0', 'c': '#f2b63c' },
    rows: [
      '.cc######cc.',
      'cc########cc',
      'ccc######ccc',
      '#bb######bb#',
      'aaaaaaaaaaaa',
      '.aaaaaaaaaa.',
    ],
  },
  /** A pile of chips. */
  chips: {
    ink: { '#': '#7a55a0', 'a': '#4c3268', 'b': '#f6ead0', 'c': '#d98f2a', 'd': '#96571a', 'e': '#f2b63c' },
    rows: [
      '.eeccccccee.',
      'eeccccccccee',
      'eeecccccceee',
      'cbbccccccbbc',
      'dddddddddddd',
      'ccccbbbbcccc',
      'dddddddddddd',
      'cbbccccccbbc',
      'dddddddddddd',
      '####bbbb####',
      'aaaaaaaaaaaa',
      '#bb######bb#',
      'aaaaaaaaaaaa',
      '.aaaaaaaaaa.',
    ],
  },
  /** A drink. */
  glass: {
    ink: { '#': '#c9d4dc', 'a': '#f6ead0', 'b': '#d98f2a', 'c': '#a8561f' },
    rows: [
      '#########',
      '#.......#',
      '#.aa....#',
      '#baabaab#',
      '#bbbbaab#',
      '#bcbbbbb#',
      '#bccbbbb#',
      '#########',
    ],
  },
  /** Full bars. */
  signal: {
    ink: { '#': '#ffd070' },
    rows: [
      '.................',
      '.................',
      '.................',
      '.........##......',
      '.........##......',
      '......##.##......',
      '......##.##......',
      '...##.##.##......',
      '...##.##.##......',
      '##.##.##.##......',
      '##.##.##.##......',
      '.................',
    ],
  },
  /** Bars with a cross. */
  signalLost: {
    ink: { '#': '#ff9a7a', 'a': '#4c3764' },
    rows: [
      '............#...#',
      '.............#.#.',
      '..............#..',
      '.........aa..#.#.',
      '.........aa.#...#',
      '......aa.aa......',
      '......aa.aa......',
      '...aa.aa.aa......',
      '...aa.aa.aa......',
      'aa.aa.aa.aa......',
      'aa.aa.aa.aa......',
      '.................',
    ],
  },
  /** Beside a big number. */
  sparkle: {
    ink: { '#': '#fff2c4' },
    rows: [
      '..#..',
      '..#..',
      '##.##',
      '..#..',
      '..#..',
    ],
  },
  sparkleSmall: {
    ink: { '#': '#ffd070' },
    rows: [
      '.#.',
      '#.#',
      '.#.',
    ],
  },
  /** The FOUL stamp. */
  foul: {
    ink: { '#': '#3a0f1c', 'a': '#ff7a5c' },
    rows: [
      '.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.',
      'a###############################a',
      'a###############################a',
      'a##aaaaaa##aaaa##aa##aa#aa######a',
      'a##aa#####aa##aa#aa##aa#aa######a',
      'a##aa#####aa##aa#aa##aa#aa######a',
      'a##aaaaa##aa##aa#aa##aa#aa######a',
      'a##aa#####aa##aa#aa##aa#aa######a',
      'a##aa#####aa##aa#aa##aa#aa######a',
      'a##aa######aaaa###aaaa##aaaaaa##a',
      'a###############################a',
      'a###############################a',
      '.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.',
    ],
  },
  /** 十三, thirteen. */
  stamp: {
    ink: { '#': '#c42f3a', 'a': '#e0545a', 'b': '#f6ead0' },
    rows: [
      '.##########.###.',
      '################',
      '##a#############',
      '#######bb#######',
      '#######bb######.',
      '#######bb######.',
      '#######bb#######',
      '###bbbbbbbbbb###',
      '###bbbbbbbbbb###',
      '.######bb#######',
      '#######bb#######',
      '#######bb#######',
      '#######bb#######',
      '################',
      '#############a##',
      '################',
      '################',
      '####bbbbbbbb####',
      '####bbbbbbbb####',
      '################',
      '############a###',
      '#####bbbbbb#####',
      '.####bbbbbb#####',
      '################',
      '################',
      '###bbbbbbbbbb###',
      '###bbbbbbbbbb###',
      '###a############',
      '################',
      '.#####.########.',
    ],
  },
  spade: {
    ink: { '#': '#2a2036' },
    rows: [
      '.....#.....',
      '....###....',
      '...#####...',
      '..#######..',
      '.#########.',
      '###########',
      '###########',
      '####.#.####',
      '.##..#..##.',
      '....###....',
      '...#####...',
    ],
  },
  heart: {
    ink: { '#': '#c42f3a' },
    rows: [
      '..##...##..',
      '.####.####.',
      '###########',
      '###########',
      '###########',
      '.#########.',
      '..#######..',
      '...#####...',
      '....###....',
      '.....#.....',
    ],
  },
  club: {
    ink: { '#': '#1f7a4a' },
    rows: [
      '....###....',
      '...#####...',
      '...#####...',
      '....###....',
      '.###.#.###.',
      '###########',
      '###########',
      '.###.#.###.',
      '.....#.....',
      '....###....',
      '...#####...',
    ],
  },
  diamond: {
    ink: { '#': '#2562b8' },
    rows: [
      '.....#.....',
      '....###....',
      '...#####...',
      '..#######..',
      '.#########.',
      '###########',
      '.#########.',
      '..#######..',
      '...#####...',
      '....###....',
      '.....#.....',
    ],
  },
  /** Over the showdown. */
  lampSmall: {
    ink: { '#': '#5a2c1c', 'a': '#a35a2a', 'b': '#ffe9a8' },
    rows: [
      '....##....',
      '....##....',
      '..aaaaaa..',
      '.aaaaaaaa.',
      'aaaaaaaaaa',
      'bbbbbbbbbb',
    ],
  },
  /** The lamp over the table. */
  lamp: {
    ink: { '#': '#5a2c1c', 'a': '#a35a2a', 'b': '#6e3519', 'c': '#ffd97a', 'd': '#fff2c4' },
    rows: [
      '...............##...............',
      '...............##...............',
      '...............##...............',
      '...............##...............',
      '...............##...............',
      '............aaaaaaab............',
      '..........aaaaaaaaabbb..........',
      '.........aaaaaaaaaaabbb.........',
      '.......aaaaaaaaaaaaabbbbb.......',
      '.....aaaaaaaaaaaaaaaabbbbbb.....',
      '...aaaaaaaaaaaaaaaaaabbbbbbbb...',
      '..aaaaaaaaaaaaaaaaaaaabbbbbbbb..',
      'cccccccccccccccccccccccccccccccc',
      '.........dddddddddddddd.........',
    ],
  },
  /** The cat, asleep. */
  cat: {
    ink: { '#': '#8a4a1a', 'a': '#c9742c', 'b': '#efa85c', 'c': '#2a1410', 'd': '#e88f70' },
    rows: [
      '.............##aa##aa##.........',
      '.a.......aaaa##aa##aa##aaaa.....',
      '.aa....aaaaaa##aa##aa##aaaaaa...',
      '.aaaaaaaaaaaa##aa##aa##aaaaaaa..',
      '.aaaaaaaaaaaaaaaaaaaaaaaa######.',
      '.aaabbbbaaaaaaaaaaaaaaaaa#######',
      'aaaaaaaaaaaaaaaaaaaaaaaaa#######',
      'aaaaaaaaaaaaaaaaaaaaaaaaa#######',
      'aaaccaaaccaaaaaaaaaaaaaaa######.',
      'aaaaaadaaaaaaaaaaaaaaaaaa#######',
      '.aaaabbbaaaaaaaaaaaaaaaaa#######',
      '..aaaaaabbbbbbb#################',
      '....aaaabbbbbbb#################',
    ],
  },
  mug: {
    ink: { '#': '#3a2014', 'a': '#2f8f8a', 'b': '#54b8ae', 'c': '#1c5c5c' },
    rows: [
      '#########...',
      'abaaaaacc...',
      'abaaaaaccaaa',
      'abaaaaacc..a',
      'abaaaaacc..a',
      'abaaaaacc..a',
      'abaaaaacc..a',
      'abaaaaaccccc',
      'aaaaaaacc...',
      'aaaaaaacc...',
    ],
  },
  steam: {
    ink: { '#': '#8a7a9a' },
    rows: [
      '.#.',
      '.#.',
      '#..',
      '#..',
      '.#.',
      '..#',
      '..#',
      '.#.',
    ],
  },
  spadeSmall: {
    ink: { '#': '#2a2036' },
    rows: [
      '...#...',
      '..###..',
      '.#####.',
      '#######',
      '#######',
      '#.###.#',
      '..###..',
    ],
  },
  heartSmall: {
    ink: { '#': '#c42f3a' },
    rows: [
      '.##.##.',
      '#######',
      '#######',
      '#######',
      '.#####.',
      '..###..',
      '...#...',
    ],
  },
  clubSmall: {
    ink: { '#': '#1f7a4a' },
    rows: [
      '..###..',
      '..###..',
      '#######',
      '#######',
      '##.#.##',
      '...#...',
      '..###..',
    ],
  },
  diamondSmall: {
    ink: { '#': '#2562b8' },
    rows: [
      '...#...',
      '..###..',
      '.#####.',
      '#######',
      '.#####.',
      '..###..',
      '...#...',
    ],
  },
  /** Less of something. Lines up with plus. */
  minus: {
    ink: { '#': '#a8505f' },
    rows: [
      '........',
      '........',
      '........',
      '########',
      '########',
      '........',
      '........',
      '........',
    ],
  },
  /** An open seat. */
  plus: {
    ink: { '#': '#a8505f' },
    rows: [
      '...##...',
      '...##...',
      '...##...',
      '########',
      '########',
      '...##...',
      '...##...',
      '...##...',
    ],
  },
  /** New: next step, and rows that lead somewhere. */
  forward: {
    ink: { '#': '#ffd070' },
    rows: [
      '#...',
      '##..',
      '.##.',
      '..##',
      '.##.',
      '##..',
      '#...',
    ],
  },
  /** Sound, in the settings. */
  note: {
    ink: { '#': '#ffd070' },
    rows: [
      '...######',
      '...######',
      '...#....#',
      '...#....#',
      '...#....#',
      '...#..###',
      '.###.####',
      '####..##.',
      '.##......',
    ],
  },
  /** New: copy the invite link. */
  copy: {
    ink: { '#': '#1c1226' },
    rows: [
      '######...',
      '#....#...',
      '#..######',
      '#..#....#',
      '#..#....#',
      '#..#....#',
      '####....#',
      '...#....#',
      '...#....#',
      '...######',
    ],
  },
  /** New: share the invite link. */
  share: {
    ink: { '#': '#1c1226' },
    rows: [
      '....#....',
      '...###...',
      '..#.#.#..',
      '....#....',
      '###.#.###',
      '#...#...#',
      '#.......#',
      '#.......#',
      '#.......#',
      '#########',
    ],
  },
  /** New: ready, copied. */
  check: {
    ink: { '#': '#ffd070' },
    rows: [
      '.......##',
      '......##.',
      '#....##..',
      '##..##...',
      '.####....',
      '..##.....',
    ],
  },
  /** New: close a window. */
  close: {
    ink: { '#': '#f6ead0' },
    rows: [
      '##...##',
      '###.###',
      '.#####.',
      '..###..',
      '.#####.',
      '###.###',
      '##...##',
    ],
  },
  /** New: everything back to the hand. */
  /** Three lines: the menu. */
  home: {
    ink: { '#': '#f6ead0' },
    rows: [
      '....#....',
      '...###...',
      '..#####..',
      '.#######.',
      '#########',
      '.#######.',
      '.###.###.',
      '.###.###.',
      '.###.###.',
    ],
  },
  menu: {
    ink: { '#': '#f6ead0' },
    rows: [
      '########',
      '........',
      '........',
      '########',
      '........',
      '........',
      '########',
    ],
  },
  /** The four suits, in the colours of the cards. */
  suits: {
    ink: { s: '#1c1226', h: '#c42f3a', d: '#2f62c0', c: '#1f8a4c' },
    rows: [
      '...s......hh.hh.',
      '..sss....hhhhhhh',
      '.sssss...hhhhhhh',
      'sssssss...hhhhh.',
      'ss.s.ss....hhh..',
      '..sss.......h...',
      '................',
      '...d.......ccc..',
      '..ddd......ccc..',
      '.ddddd...ccccccc',
      '.ddddd...ccccccc',
      '..ddd.......c...',
      '...d.......ccc..',
    ],
  },
  /** The same with two colours. */
  suitsTwo: {
    ink: { s: '#1c1226', h: '#c42f3a', d: '#c42f3a', c: '#1c1226' },
    rows: [
      '...s......hh.hh.',
      '..sss....hhhhhhh',
      '.sssss...hhhhhhh',
      'sssssss...hhhhh.',
      'ss.s.ss....hhh..',
      '..sss.......h...',
      '................',
      '...d.......ccc..',
      '..ddd......ccc..',
      '.ddddd...ccccccc',
      '.ddddd...ccccccc',
      '..ddd.......c...',
      '...d.......ccc..',
    ],
  },
  /** Ace to two. */
  aceToTwo: {
    ink: { '#': '#1c1226' },
    rows: [
      '.###....#...####.',
      '#...#....#.....#.',
      '#####.#####.####.',
      '#...#....#..#....',
      '#...#...#...####.',
    ],
  },
  reset: {
    ink: { '#': '#f6ead0' },
    rows: [
      '##..####...',
      '##.######..',
      '####...###.',
      '###.....##.',
      '#####....##',
      '#####....##',
      '.........##',
      '##......##.',
      '###....###.',
      '.########..',
      '...####....',
    ],
  },
});
export type BitmapName = keyof typeof BITMAPS;

/** Every run of one colour, left to right and top to bottom. */
export function eachRun({ rows, ink }: Bitmap, tell: (x: number, y: number, length: number, colour: string) => void): void {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const from = x, key = row[x]!;
      while (row[x] === key) x++;
      if (key !== '.') tell(from, y, x - from, ink[key]!);
    }
  });
}
