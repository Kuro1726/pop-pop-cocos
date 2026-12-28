import { gemOf, SHAPES } from './Rules';
import type { Tray } from './Rules';

/**
 * The adventure: 24 pictures made of tiles, with gems to collect.
 * `.` is empty, `x` and `o` are tiles in the two colours of the level, `1` to `3` are tiles holding a gem.
 * Levels take turns: one asks for a score, the next for gems. `goal` counts the gems, and those missing from the picture
 * arrive inside the pieces. A level with a score has plain tiles where its picture shows gems.
 */
export interface Level { size: number; points: number; goal: number[]; colors: [number, number]; board: number[] }

const PICTURES: [task: number | number[], colors: [number, number], rows: string][] = [
    // 6x6
    [7000, [2, 3], '....../....../....../....../xx1.1x/x1xx.x'],
    [[24], [4, 3], '....../....../.x11x./....../xx..xx/x1..1x'],
    [8000, [6, 1], '....../.x..x./xx1xx./.x1x../..x.../......'],
    [[28], [3, 5], 'x....x/.1..1./..xx../..xx../.1..1./x....x'],
    [9000, [2, 4], '..x.../..1x../x2xx.x/xx.x2x/..x1../..xx..'],
    [[16, 14], [5, 6], '1....2/xx..xx/....../....../xx..xx/2....1'],
    [10000, [1, 3], '..1.../.xxx../x1x1x./..2.../..x.../.o.o..'],
    [[16, 16], [4, 2], 'xxx.../x1x.../xxx.../...ooo/...o2o/...ooo'],
    // 8x8
    [10000, [6, 1], '......../.xx..xx./x1.xx.1x/x......x/.x1..1x./..x..x../...xx.../........'],
    [[17, 17], [3, 2], '......../..xxxx../.x1..1x./.x....x./.x2..2x./..xxxx../......../........'],
    [11000, [2, 5], 'x......x/.1....1./..x..x../...oo.../...oo.../..x..x../.1....1./x......x'],
    [[19, 19], [4, 3], '......../...xx.../..x11x../.xxxxxx./x2.xx.2x/...oo.../...oo.../...oo...'],
    [12000, [1, 5], 'xx.xx.xx/x1....2x/......../x......x/x......x/......../x2....1x/xx.xx.xx'],
    [[14, 14, 14], [5, 2], '......../.x1xx1x./......../.o2oo2o./......../.x3xx3x./......../........'],
    [13000, [3, 1], '...xx.../..x11x../.x1..1x./xx.oo.xx/xx.oo.xx/.x1..1x./..x11x../...xx...'],
    [[21, 21], [2, 6], '......../......xx/.....x1x/x...xxx./xx.xx2x./.xxxxxx./..x1xx../...oo...'],
    [14000, [4, 1], '......../..xxxx../.x3xx3x./.xxxxxx./...oo.../..1oo2../...oo.../..oooo..'],
    [[23, 23], [6, 3], '.xx..xx./x1x..x1x/xxx..xxx/...oo.../...oo.../xxx..xxx/x2x..x2x/.xx..xx.'],
    [15000, [5, 4], '1.x..x.1/.x.xx.x./x......x/.x.11.x./.x.11.x./x......x/.x.xx.x./1.x..x.1'],
    [[17, 17, 17], [1, 2], 'xxx.xxx./x1x.x2x./xxx.xxx./......../.ooo.xxx/.o3o.x1x/.ooo.xxx/........'],
    [16000, [2, 3], '......../.x....x./..x..x../.xxxxxx./.x1xx1x./xxxxxxx./x.xxxx.x/..2..2..'],
    [[18, 18, 18], [3, 6], '...xx.../..xxxx../.x1xx1x./xxxxxxx./.x2222x./..xxxx../...33.../........'],
    [18000, [6, 5], '.x.xx.x./x1x..x1x/.x.oo.x./x.o11o.x/x.o11o.x/.x.oo.x./x1x..x1x/.x.xx.x.'],
    [[20, 20, 20], [3, 1], '......../x..xx..x/x1.xx.2x/xx3..3xx/.xxxxxx./x1x..x2x/.oooooo./........'],
];

export const LEVELS: Level[] = PICTURES.map(([task, colors, text]) => {
    const points = typeof task === 'number' ? task : 0, goal = typeof task === 'number' ? [] : task;
    const rows = text.split('/'), board: number[] = [];
    rows.forEach(row => row.split('').forEach(c => board.push(c === '.' ? 0 : c === 'o' ? colors[1] : colors[0] + (c === 'x' || points ? 0 : Number(c) * 10))));
    return { size: rows.length, points, goal, colors, board };
});

/** Gems of each kind still to collect. */
export const missing = (level: Level, got: number[]) => level.goal.map((want, i) => Math.max(0, want - (got[i] || 0)));
export const isWon = (level: Level, got: number[], score: number) => score >= level.points && missing(level, got).every(v => !v);

/** Three stars for a clean run, two after one tidy-up, one after more. Finishing always counts. */
export const starsFor = (tidied: number) => Math.max(1, 3 - tidied);

/** Puts gems into fresh pieces, as long as the board and the tray do not already hold enough to finish. */
export function withGems(tray: Tray, board: number[], left: number[], random: () => number = Math.random): Tray {
    const short = left.map((want, i) => want - board.filter(v => gemOf(v) === i + 1).length);
    return tray.map((piece, slot) => {
        if (!piece) return piece;
        const kinds = short.map((want, i) => (want > 0 ? i : -1)).filter(i => i >= 0);
        // The first piece always brings one, the others sometimes
        if (!kinds.length || (slot && random() < 0.4)) return piece;
        const kind = kinds[Math.floor(random() * kinds.length)];
        short[kind]--;
        return { ...piece, gem: kind + 1, at: Math.floor(random() * SHAPES[piece.shape].cells.length) };
    });
}
