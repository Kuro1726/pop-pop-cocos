/**
 * Game rules with no engine imports, so they run in Node for testing.
 * A board is a flat array: 0 is empty, 1..6 is a colour. In the adventure a tile can hold a gem: 10 more for
 * the first kind, 20 for the second, 30 for the third.
 */
export interface Shape {
    cells: [number, number][];
    w: number;
    h: number;
    /** How often the shape is dealt on the 6x6 and on the 8x8 board. */
    weight6: number;
    weight8: number;
}
export interface Piece {
    shape: number;
    color: number;
    /** Kind of gem it carries, 1 to 3, and in which of its cells. */
    gem?: number;
    at?: number;
}
export const colorOf = (cell: number) => cell % 10;
export const gemOf = (cell: number) => Math.floor(cell / 10);
export type Tray = (Piece | null)[];
export interface Spot { x: number; y: number; score: number; lines: number }
export interface Move {
    board: number[];
    placed: number[];
    lines: number[][];
    cleared: number[];
    /** What was in the cleared cells, gems included. */
    clearedTiles: number[];
}

const SHAPE_TABLE: [string, number, number][] = [
    ['1', 2, 1], ['11', 5, 3], ['1/1', 5, 3], ['111', 6, 5], ['1/1/1', 6, 5],
    ['11/11', 5, 6], ['10/11', 4, 4], ['01/11', 4, 4], ['11/10', 4, 4], ['11/01', 4, 4],
    ['1111', 3, 5], ['1/1/1/1', 3, 5], ['010/111', 2, 4], ['111/010', 2, 4],
    ['10/10/11', 2, 4], ['01/01/11', 2, 4], ['110/011', 0, 3], ['011/110', 0, 3],
    ['11111', 0, 3], ['1/1/1/1/1', 0, 3], ['111/111', 1, 3], ['11/11/11', 1, 3], ['111/111/111', 0, 2],
    // Diagonals: cells that touch only at the corners. New shapes go at the end, because saves store the position in this list
    ['10/01', 2, 3], ['01/10', 2, 3], ['100/010/001', 0, 3], ['001/010/100', 0, 3],
];

export const SHAPES: Shape[] = SHAPE_TABLE.map(([text, weight6, weight8]) => {
    const rows = text.split('/');
    const cells: [number, number][] = [];
    rows.forEach((row, y) => row.split('').forEach((c, x) => { if (c === '1') cells.push([x, y]); }));
    return { cells, w: rows[0].length, h: rows.length, weight6, weight8 };
});

export function fits(board: number[], n: number, s: Shape, x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x + s.w <= n && y + s.h <= n
        && s.cells.every(([i, j]) => !board[(y + j) * n + x + i]);
}

/** Every full row and column, each as a list of cell indexes. */
export function fullLines(board: number[], n: number): number[][] {
    const found: number[][] = [];
    for (let i = 0; i < n; i++) {
        const row: number[] = [], column: number[] = [];
        for (let j = 0; j < n; j++) { row.push(i * n + j); column.push(j * n + i); }
        if (row.every(k => board[k])) found.push(row);
        if (column.every(k => board[k])) found.push(column);
    }
    return found;
}

/** Places a shape and clears full lines. The input board is left untouched. */
export function play(board: number[], n: number, s: Shape, x: number, y: number, color: number, gem = 0, at = 0): Move {
    const next = board.slice();
    const placed = s.cells.map(([i, j]) => (y + j) * n + x + i);
    placed.forEach((k, i) => { next[k] = color + (gem && i === at ? gem * 10 : 0); });
    const lines = fullLines(next, n);
    const cleared: number[] = [];
    lines.forEach(line => line.forEach(k => { if (cleared.indexOf(k) < 0) cleared.push(k); }));
    const clearedTiles = cleared.map(k => next[k]);
    cleared.forEach(k => { next[k] = 0; });
    return { board: next, placed, lines, cleared, clearedTiles };
}

/**
 * Points for one move: 5 for every cell placed, 100, 300 or 600 for one, two or three lines at once,
 * multiplied by the combo, and 500 more for an empty board. `combo` is 0 for the first blast of a run.
 */
export function points(cells: number, lines: number, combo: number, emptied: boolean): number {
    return cells * 5 + 50 * lines * (lines + 1) * (combo + 1) + (emptied && lines ? 500 : 0);
}

/** Best place for a shape: clearing lines first, then the snuggest fit. Runs thousands of times per deal, so it makes no copies. */
export function bestSpot(board: number[], n: number, s: Shape): Spot | null {
    const rows: number[] = [], columns: number[] = [], wide: number[] = [], tall: number[] = [];
    for (let i = 0; i < n; i++) {
        rows.push(0); columns.push(0);
        for (let j = 0; j < n; j++) { if (board[i * n + j]) rows[i]++; if (board[j * n + i]) columns[i]++; }
        wide.push(0); tall.push(0);
    }
    for (const [i, j] of s.cells) { wide[j]++; tall[i]++; }
    let best: Spot | null = null;
    for (let y = 0; y <= n - s.h; y++) for (let x = 0; x <= n - s.w; x++) {
        if (!fits(board, n, s, x, y)) continue;
        let lines = 0, touching = 0;
        for (let j = 0; j < s.h; j++) if (rows[y + j] + wide[j] === n) lines++;
        for (let i = 0; i < s.w; i++) if (columns[x + i] + tall[i] === n) lines++;
        for (const [i, j] of s.cells) {
            const u = x + i, v = y + j, k = v * n + u;
            if (u + 1 >= n || board[k + 1]) touching++;
            if (u < 1 || board[k - 1]) touching++;
            if (v + 1 >= n || board[k + n]) touching++;
            if (v < 1 || board[k - n]) touching++;
        }
        const score = lines * 100 + touching;
        if (!best || score > best.score) best = { x, y, score, lines };
    }
    return best;
}

export function canMove(board: number[], n: number, tray: Tray): boolean {
    return tray.some(p => !!p && !!bestSpot(board, n, SHAPES[p.shape]));
}

/** What the dealer knows about the game so far. */
export interface Mood {
    /** Moves left before the running combo goes out. 0 when none is running. */
    comboMoves?: number;
    /** 0 to 1: how often the dealer picks the kindest of many trays instead of the first fair one. */
    help?: number;
    /** The start of a round, or a long time without a clear: look hard for a tray that starts or feeds a combo. */
    boost?: boolean;
}
const TRIES = 40;
/** With few tiles left it searches harder, for a way to empty the board. */
const TRIES_NEARLY_EMPTY = 90, TRIES_BOOST = 110;

/** How much fun a tray can be, when played well from the first piece to the last. Null when the pieces do not all fit. */
function promise(board: number[], n: number, three: number[], comboMoves: number, boost: boolean): { value: number; lines: number } | null {
    let b = board, lines = 0, value = 0;
    for (let i = 0; i < 3; i++) {
        const s = SHAPES[three[i]], spot = bestSpot(b, n, s);
        if (!spot) return null;
        const move = play(b, n, s, spot.x, spot.y, 1), cleared = move.lines.length;
        b = move.board;
        if (!cleared) continue;
        lines += cleared;
        value += 3 + (cleared - 1) * 4;
        // Several clears in a row are what gets a player going, the first one as early as possible
        if (boost) value += 6 + (lines === cleared ? 3 - i : 4);
        // Keeps a running combo alive
        if (comboMoves && lines === cleared && i < comboMoves) value += 5;
        if (b.every(v => !v)) value += 25;
    }
    // A crowded board needs room more than it needs fireworks
    const filled = b.reduce((sum, v) => sum + (v ? 1 : 0), 0) / b.length;
    return { value: value - filled * filled * 30, lines };
}

/**
 * Deals three pieces that can always all be placed. Most of the time it looks at many trays and hands out a good one:
 * one that keeps the combo going, clears several lines, makes room on a crowded board or empties it.
 * The player still has to find the moves, so the credit is theirs.
 */
export function deal(board: number[], n: number, random: () => number = Math.random, mood: Mood = {}): Tray {
    const weights = SHAPES.map(s => (n <= 6 ? s.weight6 : s.weight8));
    const total = weights.reduce((a, b) => a + b, 0);
    const pick = () => { let r = random() * total, i = 0; while ((r -= weights[i]) >= 0) i++; return i; };
    const help = mood.help === undefined ? (n <= 6 ? 0.9 : 0.7) : mood.help, boost = !!mood.boost, kind = boost || random() < help;
    const filled = board.filter(v => v).length, most = boost ? TRIES_BOOST : filled && filled <= n * 1.6 ? TRIES_NEARLY_EMPTY : TRIES;
    let chosen: number[] | null = null, best = -Infinity;
    for (let tries = 0; tries < most; tries++) {
        const three = [pick(), pick(), pick()];
        if (three[0] === three[1] && three[1] === three[2]) continue;
        const found = promise(board, n, three, mood.comboMoves || 0, boost);
        if (!found) continue;
        // A little luck in the choice, so that trays stay varied
        const value = found.value + random() * 4;
        if (value > best) { best = value; chosen = three; }
        if (!kind) break;
    }
    const colors = [1, 2, 3, 4, 5, 6];
    return (chosen || [0, 0, 0]).map(shape => ({ shape, color: colors.splice(Math.floor(random() * colors.length), 1)[0] }));
}
/** On the 8x8 board the dealer is generous at first and slowly lets go, so that a round has an end. */
export const helpFor = (score: number) => Math.max(0.35, 0.85 - score / 40000);

/** The first board is two cells short of a full row, so the very first drag ends in a blast. */
export function firstBoard(n: number): { board: number[]; tray: Tray } {
    const board: number[] = [];
    for (let k = 0; k < n * n; k++) board.push(0);
    for (let x = 0; x < n; x++) if (x !== 2 && x !== 3) board[(n - 2) * n + x] = x < 2 ? 1 : 4;
    return { board, tray: [{ shape: 5, color: 5 }, { shape: 1, color: 2 }, { shape: 6, color: 3 }] };
}

/**
 * A fresh round starts with a few rows that lack two or three cells each, in different places, so that the first moves
 * can already turn into a combo. Half of the time the picture is turned on its side.
 */
export function openingBoard(n: number, random: () => number = Math.random): number[] {
    const board: number[] = [], turned = random() < 0.5, first = 1 + Math.floor(random() * (n - 4)), shift = Math.floor(random() * 3);
    for (let k = 0; k < n * n; k++) board.push(0);
    for (let i = 0; i < 3; i++) {
        const wide = 2 + Math.floor(random() * 2), gap = ((i + shift) % 3) * Math.floor(n / 3), color = 1 + Math.floor(random() * 6);
        for (let j = 0; j < n; j++) if (j < gap || j >= gap + wide) board[turned ? j * n + first + i : (first + i) * n + j] = color;
    }
    return board;
}

/** Lines missing exactly one cell: which tiles should wake up, and which gaps should glow. */
export function almostFull(board: number[], n: number): { awake: Set<number>; gaps: Set<number> } {
    const awake = new Set<number>(), gaps = new Set<number>();
    for (let i = 0; i < 2 * n; i++) {
        const line: number[] = [];
        for (let j = 0; j < n; j++) line.push(i < n ? i * n + j : j * n + i - n);
        const empty = line.filter(k => !board[k]);
        if (empty.length !== 1) continue;
        gaps.add(empty[0]);
        line.forEach(k => { if (k !== empty[0]) awake.add(k); });
    }
    return { awake, gaps };
}
