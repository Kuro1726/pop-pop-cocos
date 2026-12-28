import { isWon, LEVELS, missing, starsFor, withGems } from './Levels';
import type { Level } from './Levels';
import { deal, firstBoard, helpFor, openingBoard, SHAPES } from './Rules';
import type { Tray } from './Rules';

/** The ways to play. The two classic boards go by their size. */
export const EASY = 6, SCORED = 8, ADVENTURE = 1;
/** So many moves without a clear, and the dealer steps in. */
const DRY = 5;
const MODES = [EASY, SCORED, ADVENTURE];

/** A game in progress. */
export interface Round {
    board: number[];
    tray: Tray;
    score: number;
    /** The best score when this round began: the one to beat. */
    target: number;
    /** 1 once the free continue of this round is used. */
    continued: number;
    /** Adventure: gems collected so far, by kind, and how often the board had to be tidied up. */
    got: number[];
    tidied: number;
}
export interface SaveData extends Round {
    mode: number;
    /** Cells along one side of the board now in play. */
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
    /** The record of the 8x8 board. */
    best: number;
    /** The adventure level in play, from 0, and the stars earned on each finished one. */
    level: number;
    levelStars: number[];
    /** The games waiting in the other modes. */
    waiting: Record<string, Round>;
}
export interface Storage { getItem(key: string): string | null; setItem(key: string, value: string): void }

const KEY = 'poppop-cocos1';
const DEFAULTS: SaveData = {
    mode: EASY, size: 6, stars: 0, friends: 0, sound: 2, music: 1, vibrate: 1, gentle: 0,
    restMinutes: 0, playedMs: 0, sleepUntil: 0, board: [], tray: [],
    score: 0, best: 0, target: 0, continued: 0, got: [], tidied: 0, level: 0, levelStars: [], waiting: {},
};
const isCount = (v: unknown): v is number => typeof v === 'number' && isFinite(v) && v >= 0;
const isTile = (v: unknown, gems: boolean) => isCount(v) && v % 1 === 0 && (v === 0 || (v % 10 >= 1 && v % 10 <= 6)) && v < (gems ? 40 : 10);
const boardOk = (b: unknown, n: number, gems: boolean) => Array.isArray(b) && b.length === n * n && b.every(v => isTile(v, gems));
const pieceOk = (p: any) => !!SHAPES[p.shape] && p.color >= 1 && p.color <= 6 && p.color % 1 === 0
    && (!p.gem || ([1, 2, 3].indexOf(p.gem) >= 0 && !!SHAPES[p.shape].cells[p.at]));
const trayOk = (t: unknown) => Array.isArray(t) && t.length === 3 && t.some(p => !!p) && t.every(p => p === null || (!!p && pieceOk(p)));
const countsOk = (list: unknown) => Array.isArray(list) && list.every(isCount);
const sizeOf = (mode: number, level: number) => (mode === ADVENTURE ? LEVELS[level].size : mode);
/** The gem counters have to match the task of the level, which may have changed since the game was saved. */
const gotOk = (got: unknown, level: number) => countsOk(got) && (got as number[]).length === LEVELS[level].goal.length;
const roundOk = (r: Round | null | undefined, mode: number, level: number) => !!r && boardOk(r.board, sizeOf(mode, level), mode === ADVENTURE) && trayOk(r.tray)
    && [r.score, r.target, r.continued].every(isCount) && (mode !== ADVENTURE || (gotOk(r.got, level) && isCount(r.tidied)));

/** The start of a level. */
function levelStart(level: number): Round {
    const { board, size, goal } = LEVELS[level];
    return { board: board.slice(), tray: withGems(deal(board, size, Math.random, { help: 1, boost: true }), board, goal), score: 0, target: 0, continued: 0, got: goal.map(() => 0), tidied: 0 };
}
const classicStart = (mode: number, best: number): Round => ({ ...firstBoard(mode), score: 0, target: best, continued: 0, got: [], tidied: 0 });

/** Whatever is in storage, returns something playable: a broken save must never leave a child with a blank screen. */
export function repair(raw: unknown): { data: SaveData; fresh: boolean } {
    const data: SaveData = { ...DEFAULTS, waiting: {} };
    const from = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>, to = data as unknown as Record<string, unknown>;
    for (const key of Object.keys(DEFAULTS)) {
        if (typeof to[key] === 'number') { if (isCount(from[key])) to[key] = from[key]; }
        else if (Array.isArray(from[key])) to[key] = from[key];
    }
    data.stars = Math.floor(data.stars);
    data.friends = Math.floor(data.friends);
    data.sound = Math.min(2, Math.floor(data.sound));
    // Saves from before the adventure only knew the board size
    if (from.mode === undefined) data.mode = data.size;
    if (MODES.indexOf(data.mode) < 0) data.mode = EASY;
    data.level = Math.min(LEVELS.length - 1, Math.floor(data.level));
    data.levelStars = countsOk(data.levelStars) ? data.levelStars.slice(0, LEVELS.length).map(v => Math.min(3, Math.floor(v))) : [];
    data.size = sizeOf(data.mode, data.level);
    data.best = Math.floor(data.best);
    const adventure = data.mode === ADVENTURE, fresh = !boardOk(data.board, data.size, adventure);
    if (fresh || !trayOk(data.tray) || (adventure && !gotOk(data.got, data.level))) {
        const { best } = data;
        Object.assign(data, adventure ? levelStart(data.level) : classicStart(data.mode, best), { target: Math.floor(data.target) });
    }
    data.score = data.mode === EASY ? 0 : Math.floor(data.score);
    if (data.mode === SCORED) data.best = Math.max(data.best, data.score);
    data.target = Math.min(Math.floor(data.target), data.best);
    const waiting: Record<string, Round> = { ...(from.waiting && typeof from.waiting === 'object' ? from.waiting : {}) };
    if (from.parked && !waiting[14 - data.mode]) waiting[14 - data.mode] = { got: [], tidied: 0, ...from.parked };
    for (const mode of MODES) if (mode !== data.mode && roundOk(waiting[mode], mode, data.level)) data.waiting[mode] = waiting[mode];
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
    static get keepsScore() { return this.data.mode === SCORED; }
    static get adventure() { return this.data.mode === ADVENTURE; }
    static get level(): Level { return LEVELS[this.data.level]; }
    /** Gems of each kind still to collect. */
    static get gemsLeft() { return missing(this.level, this.data.got); }
    static get levelWon() { return this.adventure && isWon(this.level, this.data.got, this.data.score); }
    /** The score this level asks for, 0 when it asks for gems. */
    static get pointsGoal() { return this.adventure ? this.level.points : 0; }

    static addPoints(n: number) {
        const d = this.data;
        d.score += n;
        if (this.keepsScore) d.best = Math.max(d.best, d.score);
    }
    /** The first stretch of a round. It lasts until something has been achieved, so a slow start gets help for longer. */
    static get opening() {
        const d = this.data, sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
        if (d.mode === EASY) return false;
        if (d.mode === SCORED) return d.score < 1200;
        return this.pointsGoal ? d.score < this.pointsGoal * 0.15 : sum(d.got) < sum(this.level.goal) * 0.15;
    }
    /** Three new pieces that suit the board, the mode and the combo. `dry` counts the moves since the last clear. */
    static dealTray(comboMoves = 0, dry = 0) {
        const d = this.data, boost = this.opening || dry >= DRY, help = d.mode === SCORED ? helpFor(d.score) : d.mode === ADVENTURE ? 1 : 0.9;
        const tray = deal(d.board, d.size, Math.random, { comboMoves, help, boost });
        d.tray = this.adventure ? withGems(tray, d.board, this.gemsLeft) : tray;
    }
    /** Changes the way to play. Each keeps its own game, so looking at another one loses nothing. */
    static switchTo(mode: number) {
        const d = this.data;
        if (mode === d.mode) return;
        const { board, tray, score, target, continued, got, tidied } = d, next = d.waiting[mode];
        d.waiting[d.mode] = { board, tray, score, target, continued, got, tidied };
        delete d.waiting[mode];
        d.mode = mode;
        d.size = sizeOf(mode, d.level);
        if (next) { Object.assign(d, next); this.write(); } else this.newBoard();
    }
    static newBoard() {
        const d = this.data;
        d.size = sizeOf(d.mode, d.level);
        Object.assign(d, this.adventure ? levelStart(d.level) : classicStart(d.mode, d.best));
        this.write();
    }
    /** After a finished round: a board that is ready for a combo, without the lesson of the first one. */
    static newRound() {
        this.newBoard();
        // A level starts again from its own picture
        if (this.adventure) return;
        this.data.board = openingBoard(this.data.size);
        this.dealTray();
        this.write();
    }
    /** Adventure: opens a level from the start. */
    static openLevel(level: number) {
        this.data.level = Math.max(0, Math.min(LEVELS.length - 1, level));
        this.newBoard();
    }
    /** Adventure: writes down the stars of the level just finished and moves on. Returns the stars. */
    static finishLevel(): number {
        const d = this.data, stars = starsFor(d.tidied), at = d.level;
        while (d.levelStars.length <= at) d.levelStars.push(0);
        d.levelStars[at] = Math.max(d.levelStars[at], stars);
        d.stars += stars;
        this.openLevel(at + 1 < LEVELS.length ? at + 1 : 0);
        return stars;
    }
    /** The first level not finished yet is open, and so is everything before it. */
    static isOpen(level: number) { return level === 0 || !!this.data.levelStars[level - 1] || !!this.data.levelStars[level]; }

    /** Clears progress but keeps the settings the parent chose. */
    static startOver() { Object.assign(this.data, { stars: 0, friends: 0, best: 0, level: 0, levelStars: [], waiting: {}, playedMs: 0, sleepUntil: 0 }); this.newBoard(); }
}
