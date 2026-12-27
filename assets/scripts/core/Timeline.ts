/** Game time in milliseconds. It stops with the app, and never jumps after a long pause. */
export class Timeline {
    static now = 0;
    private static queue: { at: number; run: () => void }[] = [];

    static get busy() { return this.queue.length > 0; }
    static after(ms: number, run: () => void) { this.queue.push({ at: this.now + ms, run }); }
    static clear() { this.queue.length = 0; }
    static update(dt: number) {
        this.now += Math.min(dt, 0.1) * 1000;
        const due = this.queue.filter(e => e.at <= this.now).sort((a, b) => a.at - b.at);
        if (!due.length) return;
        this.queue = this.queue.filter(e => e.at > this.now);
        due.forEach(e => e.run());
    }
}
