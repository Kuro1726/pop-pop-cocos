import { firstBoard, SHAPES } from './Rules';
import type { Tray } from './Rules';

export interface SaveData {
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
    board: number[];
    tray: Tray;
}
export interface Storage { getItem(key: string): string | null; setItem(key: string, value: string): void }

const KEY = 'poppop-cocos1';
const DEFAULTS: SaveData = {
    size: 6, stars: 0, friends: 0, sound: 2, music: 1, vibrate: 1, gentle: 0,
    restMinutes: 0, playedMs: 0, sleepUntil: 0, board: [], tray: [],
};
const isCount = (v: unknown) => typeof v === 'number' && isFinite(v) && v >= 0;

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
    const boardOk = data.board.length === data.size * data.size && data.board.every(v => isCount(v) && v <= 6 && v % 1 === 0);
    const trayOk = data.tray.length === 3 && data.tray.some(p => !!p)
        && data.tray.every(p => p === null || (!!p && !!SHAPES[p.shape] && p.color >= 1 && p.color <= 6 && p.color % 1 === 0));
    if (!boardOk || !trayOk) Object.assign(data, firstBoard(data.size));
    return { data, fresh: !boardOk };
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
    static newBoard() { Object.assign(this.data, firstBoard(this.data.size)); this.write(); }
    /** Clears progress but keeps the settings the parent chose. */
    static startOver() { Object.assign(this.data, { stars: 0, friends: 0, playedMs: 0, sleepUntil: 0 }); this.newBoard(); }
}
