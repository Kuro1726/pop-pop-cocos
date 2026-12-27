import { deal, firstBoard, SHAPES } from './Rules';
import type { Tray } from './Rules';

/** A game in progress. */
export interface Round {
    board: number[];
    tray: Tray;
    score: number;
    /** The best score when this round began: the one to beat. */
    target: number;
    /** 1 once the free continue of this round is used. */
    continued: number;
}
export interface SaveData extends Round {
    size: number;
    stars: number;
    friends: number;
    /** 0 off, 1 no voice, 2 everything. */
    sound: number;
    music: number;
    vibrate: number;
    gentle: number;
    /** Minutes of play before the animals fall asleep. 0 turns it off. */
    restMinutes: number;
    playedMs: number;
    sleepUntil: number;
    /** Only the 8x8 board keeps score. */
    best: number;
    /** The game waiting on the board of the other size. */
    parked: Round | null;
}
export interface Storage { getItem(key: string): string | null; setItem(key: string, value: string): void }

const KEY = 'poppop-cocos1';
const DEFAULTS: SaveData = {
    size: 6, stars: 0, friends: 0, sound: 2, music: 1, vibrate: 1, gentle: 0,
    restMinutes: 0, playedMs: 0, sleepUntil: 0, board: [], tray: [],
    score: 0, best: 0, target: 0, continued: 0, parked: null,
};
const isCount = (v: unknown) => typeof v === 'number' && isFinite(v) && v >= 0;
const boardOk = (b: unknown, n: number) => Array.isArray(b) && b.length === n * n && b.every(v => isCount(v) && v <= 6 && v % 1 === 0);
const trayOk = (t: unknown) => Array.isArray(t) && t.length === 3 && t.some(p => !!p)
    && t.every(p => p === null || (!!p && !!SHAPES[p.shape] && p.color >= 1 && p.color <= 6 && p.color % 1 === 0));
const otherSize = (n: number) => (n === 6 ? 8 : 6);

/** Whatever is in storage, returns something playable: a broken save must never leave a child with a blank screen. */
export function repair(raw: unknown): { data: SaveData; fresh: boolean } {
    const data: SaveData = { ...DEFAULTS };
    const from = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, to = data as unknown as Record<string, unknown>;
    for (const key of Object.keys(DEFAULTS)) {
        if (typeof to[key] === 'number') { if (isCount(from[key])) to[key] = from[key]; }
        else if (Array.isArray(from[key])) to[key] = from[key];
    }
    data.stars = Math.floor(data.stars);
    data.friends = Math.floor(data.friends);
    data.sound = Math.min(2, Math.floor(data.sound));
    if (data.size !== 6 && data.size !== 8) data.size = 6;
    const fresh = !boardOk(data.board, data.size);
    if (fresh || !trayOk(data.tray)) Object.assign(data, firstBoard(data.size), { score: 0, continued: 0 });
    data.score = data.size === 8 ? Math.floor(data.score) : 0;
    data.best = Math.max(Math.floor(data.best), data.score);
    data.target = Math.min(Math.floor(data.target), data.best);
    const p = from.parked as Round | null;
    if (p && boardOk(p.board, otherSize(data.size)) && trayOk(p.tray) && [p.score, p.target, p.continued].every(isCount)) data.parked = p;
    return { data, fresh };
}

export class Save {
    static data: SaveData = repair(null).data;
    /** True until the player has made a first move on this device. */
    static fresh = true;
    private static storage: Storage | null = null;

    static load(storage: Storage) {
        this.storage = storage;
        let raw: unknown = null;
        try { raw = JSON.parse(storage.getItem(KEY) || 'null'); } catch (e) { /* unreadable: start clean */ }
        const { data, fresh } = repair(raw);
        this.data = data;
        this.fresh = fresh;
    }
    static write() {
        try { this.storage && this.storage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* storage full or blocked */ }
    }
    static get keepsScore() { return this.data.size === 8; }
    static addPoints(n: number) {
        const d = this.data;
        d.score += n;
        d.best = Math.max(d.best, d.score);
    }
    private static restart(start: { board: number[]; tray: Tray }) {
        Object.assign(this.data, start, { score: 0, continued: 0, target: this.data.best });
        this.write();
    }
    /** Changes the board size. Each size keeps its own game, so looking at the other board loses nothing. */
    static switchTo(size: number) {
        const d = this.data;
        if (size === d.size) return;
        const { board, tray, score, target, continued, parked } = d;
        d.parked = { board, tray, score, target, continued };
        d.size = size;
        if (parked) { Object.assign(d, parked); this.write(); } else this.newBoard();
    }
    static newBoard() { this.restart(firstBoard(this.data.size)); }
    /** After a finished round: an empty board, without the lesson of the first one. */
    static newRound() {
        const n = this.data.size, board = firstBoard(n).board.map(() => 0);
        this.restart({ board, tray: deal(board, n) });
    }
    /** Clears progress but keeps the settings the parent chose. */
    static startOver() { Object.assign(this.data, { stars: 0, friends: 0, best: 0, parked: null, playedMs: 0, sleepUntil: 0 }); this.newBoard(); }
}
