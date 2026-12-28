import { sys } from 'cc';

export const VERSION = '1.5.2';
const KEY = 'poppop-cocos-errors';

/** Keeps the last 10 errors on the device. Nothing is sent anywhere; a parent can copy them into a message. */
export class ErrorLog {
    static read(): string[] {
        try { return JSON.parse(sys.localStorage.getItem(KEY) || '[]'); } catch (e) { return []; }
    }
    static add(message: string, where: string) {
        try {
            const list = this.read(), line = `${VERSION} | ${String(message).slice(0, 160)} | ${where}`;
            if (list[list.length - 1] === line) return;
            list.push(line);
            sys.localStorage.setItem(KEY, JSON.stringify(list.slice(-10)));
        } catch (e) { /* storage blocked */ }
    }
    static listen() {
        if (!sys.isBrowser) return;
        const file = (f?: string) => String(f || '').split('/').pop();
        window.addEventListener('error', e => { if (e.message) this.add(e.message, `${file(e.filename)}:${e.lineno}`); });
        window.addEventListener('unhandledrejection', e => this.add((e.reason && e.reason.message) || e.reason, 'promise'));
    }
}
