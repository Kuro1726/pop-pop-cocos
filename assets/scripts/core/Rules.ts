/**
 * Game rules with no engine imports, so they run in Node for testing.
 * A board is a flat array: 0 is empty, 1..6 is a colour.
 */
export interface Shape {
    cells: [number, number][];
    w: number;
    h: number;
    /** How often the shape is dealt on the 6x6 and on the 8x8 board. */
    weight6: number;
    weight8: number;
}
export interface Piece { shape: number; color: number }
export type Tray = (Piece | null)[];
export interface Spot { x: number; y: number; score: number; lines: number }
export interface Move {
    board: number[];
    placed: number[];
    lines: number[][];
    cleared: number[];
    clearedColors: number[];
}

const SHAPE_TABLE: [string, number, number][] = [
    ['1', 2, 1], ['11', 5, 3], ['1/1', 5, 3], ['111', 6, 5], ['1/1/1', 6, 5],
    ['11/11', 5, 6], ['10/11', 4, 4], ['01/11', 4, 4], ['11/10', 4, 4], ['11/01', 4, 4],
    ['1111', 3, 5], ['1/1/1/1', 3, 5], ['010/111', 2, 4], ['111/010', 2, 4],
    ['10/10/11', 2, 4], ['01/01/11', 2, 4], ['110/011', 0, 3], ['011/110', 0, 3],
    ['11111', 0, 3], ['1/1/1/1/1', 0, 3], ['111/111', 1, 3], ['11/11/11', 1, 3], ['111/111/111', 0, 2],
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
export function play(board: number[], n: number, s: Shape, x: number, y: number, color: number): Move {
    const next = board.slice();
    const placed = s.cells.map(([i, j]) => (y + j) * n + x + i);
    placed.forEach(k => { next[k] = color; });
    const lines = fullLines(next, n);
    const cleared: number[] = [];
    lines.forEach(line => line.forEach(k => { if (cleared.indexOf(k) < 0) cleared.push(k); }));
    const clearedColors = cleared.map(k => next[k]);
    cleared.forEach(k => { next[k] = 0; });
    return { board: next, placed, lines, cleared, clearedColors };
}

/**
 * Points for one move: 5 for every cell placed, 100, 300 or 600 for one, two or three lines at once,
 * multiplied by the combo, and 500 more for an empty board. `combo` is 0 for the first blast of a run.
 */
export function points(cells: number, lines: number, combo: number, emptied: boolean): number {
    return cells * 5 + 50 * lines * (lines + 1) * (combo + 1) + (emptied && lines ? 500 : 0);
}

/** Best place for a shape: clearing lines first, then the snuggest fit. */
export function bestSpot(board: number[], n: number, s: Shape): Spot | null {
    let best: Spot | null = null;
    for (let y = 0; y <= n - s.h; y++) for (let x = 0; x <= n - s.w; x++) {
        if (!fits(board, n, s, x, y)) continue;
        const lines = play(board, n, s, x, y, 1).lines.length;
        let touching = 0;
        for (const [i, j] of s.cells) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const u = x + i + dx, v = y + j + dy;
            if (u < 0 || v < 0 || u >= n || v >= n || board[v * n + u]) touching++;
        }
        const score = lines * 100 + touching;
        if (!best || score > best.score) best = { x, y, score, lines };
    }
    return best;
}

export function canMove(board: number[], n: number, tray: Tray): boolean {
    return tray.some(p => !!p && !!bestSpot(board, n, SHAPES[p.shape]));
}

/**
 * Deals three pieces that can always all be placed, and that usually allow a clear.
 * A small child should see a blast often and never get stuck by bad luck.
 */
export function deal(board: number[], n: number, random: () => number = Math.random): Tray {
    const weights = SHAPES.map(s => (n <= 6 ? s.weight6 : s.weight8));
    const total = weights.reduce((a, b) => a + b, 0);
    const pick = () => { let r = random() * total, i = 0; while ((r -= weights[i]) >= 0) i++; return i; };
    const wantClear = random() < (n <= 6 ? 0.9 : 0.6);
    let chosen: number[] | null = null;
    for (let tries = 0; tries < 40; tries++) {
        const three = [pick(), pick(), pick()];
        if (three[0] === three[1] && three[1] === three[2]) continue;
        let b = board, lines = 0, ok = true;
        for (const shape of three) {
            const spot = bestSpot(b, n, SHAPES[shape]);
            if (!spot) { ok = false; break; }
            const move = play(b, n, SHAPES[shape], spot.x, spot.y, 1);
            b = move.board;
            lines += move.lines.length;
        }
        if (!ok) continue;
        chosen = chosen || three;
        if (lines || !wantClear) { chosen = three; break; }
    }
    const colors = [1, 2, 3, 4, 5, 6];
    return (chosen || [0, 0, 0]).map(shape => ({ shape, color: colors.splice(Math.floor(random() * colors.length), 1)[0] }));
}

/** The first board is two cells short of a full row, so the very first drag ends in a blast. */
export function firstBoard(n: number): { board: number[]; tray: Tray } {
    const board: number[] = [];
    for (let k = 0; k < n * n; k++) board.push(0);
    for (let x = 0; x < n; x++) if (x !== 2 && x !== 3) board[(n - 2) * n + x] = x < 2 ? 1 : 4;
    return { board, tray: [{ shape: 5, color: 5 }, { shape: 1, color: 2 }, { shape: 6, color: 3 }] };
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
