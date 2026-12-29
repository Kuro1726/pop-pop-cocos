import { Color, Label, Node, Sprite, sys, tween, Vec3 } from 'cc';
import { Art, clamp, COLORS, crown, hex, makeNode, opacityOf, paint, picture, pickOne, rand, smooth, text, U } from '../core/Kit';
import { Layout } from '../core/Layout';
import { Save } from '../core/Save';
import { Sound } from '../core/Sound';
import { formatNumber } from '../core/Text';
import { Timeline } from '../core/Timeline';

type Kind = 'shard' | 'drop' | 'star' | 'paper' | 'smoke' | 'spark' | 'ember' | 'ring' | 'glow' | 'rays' | 'fly' | 'beam';
interface Options {
    x: number; y: number; vx?: number; vy?: number; size: number; life: number;
    color?: string; frame?: string; delay?: number; angle?: number; spin?: number; vertical?: boolean;
}
interface Particle extends Options { kind: Kind; vx: number; vy: number; angle: number; spin: number; age: number; tint: Color; sprite: Sprite }
export interface Point { x: number; y: number; color: number }

const FRAMES: Partial<Record<Kind, string>> = {
    drop: 'dot', star: 'star', paper: 'px', smoke: 'smoke', spark: 'streak', ember: 'dot', ring: 'ring', glow: 'glow', rays: 'rays', beam: 'beam',
};
/** Drawn under the flying bits. */
const BEHIND: Partial<Record<Kind, 1>> = { smoke: 1, ring: 1, glow: 1, rays: 1, beam: 1 };
const SPINS: Partial<Record<Kind, 1>> = { shard: 1, star: 1, spark: 1, rays: 1, fly: 1, beam: 1 };
/** Dropped first when the device cannot keep up. */
const OPTIONAL: Partial<Record<Kind, 1>> = { drop: 1, star: 1, paper: 1, smoke: 1, spark: 1 };
const FIRE = ['#ffe45c', '#ff9a1f', '#ff4f2e'];
const MAX_PARTICLES = 700;
const WHITE = new Color(255, 255, 255);
/** Font size each shout was drawn at, and its number of lines. */
const SHOUTS: Record<string, [number, number]> = { Boom: [170, 1], Kaboom: [145, 1], Fire: [138, 1], Mega: [150, 2], Unstoppable: [104, 1] };

const calmDevice = sys.isBrowser && 'matchMedia' in window ? matchMedia('(prefers-reduced-motion:reduce)') : null;
/** 0 for a plain line, 1 for the biggest blast. Most clears are small, so the show has to be earned. */
export const force = (power: number) => clamp((power - 1) / 4, 0, 1);
const easeOut = (k: number) => 1 - (1 - k) ** 3;

/** Particles, screen shake, flash and shouts. Everything that makes a blast feel like one. */
export class Effects {
    private back: Node;
    private front: Node;
    private flashSprite: Sprite;
    private shoutNode: Node;
    private numbers: Node;
    private live: Particle[] = [];
    /** Separate pools, so a reused sprite never has to change parent. */
    private pools: { back: Sprite[]; front: Sprite[] } = { back: [], front: [] };
    private frameMs = 16;
    private quality = 1;
    private slowUntil = 0;
    private shakeNow: { t: number; size: number; life: number; dx: number; dy: number } | null = null;
    /** The camera leaning in on one spot before the deciding blast. */
    private focusNow: { t: number; x: number; y: number; ms: number } | null = null;
    private flashNow: { t: number; alpha: number } | null = null;
    private lastFlash = -9999;
    private shoutNow: { t: number; y: number; landed: boolean; force: number } | null = null;

    /** `world` is what shakes. `overlay` stays still. */
    constructor(private world: Node, parent: Node, overlay: Node) {
        this.back = makeNode(parent, 'effectsBack');
        this.front = makeNode(parent, 'effectsFront');
        this.shoutNode = makeNode(parent, 'shout');
        this.numbers = makeNode(parent, 'numbers');
        this.flashSprite = picture(overlay, 'px', 100, 100);
        this.flashSprite.node.active = false;
        // Made up front, so the first blast does not stutter
        for (let i = 0; i < 80; i++) this.pools.back.push(this.newSprite('back'));
        for (let i = 0; i < 320; i++) this.pools.front.push(this.newSprite('front'));
    }

    /** Parents can ask for a calm version: no flash, no shake, fewer particles. */
    static get gentle(): boolean {
        return !!Save.data.gentle || (!!calmDevice && calmDevice.matches);
    }
    get busy() { return this.live.length > 0 || !!this.shoutNow; }
    get shouting() { return !!this.shoutNow; }
    get count() { return this.live.length; }

    clear() {
        this.live.forEach(p => this.release(p));
        this.live.length = 0;
        this.focusNow = this.shakeNow = null;
        this.world.setPosition(0, 0);
        this.world.setScale(1, 1);
        this.world.angle = 0;
        this.shoutNow = null;
        this.shoutNode.destroyAllChildren();
        this.numbers.destroyAllChildren();
    }

    add(kind: Kind, o: Options) {
        if (this.live.length >= MAX_PARTICLES * this.quality) return;
        if (this.quality < 1 && OPTIONAL[kind] && Math.random() > this.quality) return;
        const layer = BEHIND[kind] ? 'back' : 'front', sprite = this.pools[layer].pop() || this.newSprite(layer);
        sprite.spriteFrame = Art.frame(o.frame || FRAMES[kind]!);
        sprite.node.active = !(o.delay && o.delay > 0);
        this.live.push({ vx: 0, vy: 0, angle: 0, spin: 0, ...o, kind, age: -(o.delay || 0), tint: o.color ? hex(o.color) : WHITE, sprite });
    }
    private newSprite(layer: 'back' | 'front') {
        const s = picture(this[layer], 'px', 100, 100);
        s.node.active = false;
        return s;
    }
    private release(p: Particle) {
        p.sprite.node.active = false;
        this.pools[BEHIND[p.kind] ? 'back' : 'front'].push(p.sprite);
    }

    // ---------- Recipes ----------

    /** One tile breaking: four big quarters, crumbs and stars. */
    breakTile(x: number, y: number, color: number, power: number) {
        const o = Layout.cell, f = force(power), speed = o * (6 + f * 13), calm = Effects.gentle;
        this.add('glow', { x, y, size: o * (2.2 + f * 2), life: 220 + f * 80 });
        for (let i = 0; i < 4; i++) {
            const a = Math.atan2(i > 1 ? -1 : 1, i % 2 ? 1 : -1) + rand(-0.45, 0.45), v = speed * rand(0.6, 1.3);
            this.add('shard', { x: x + (i % 2 ? 0.22 : -0.22) * o, y: y - (i > 1 ? 0.22 : -0.22) * o, vx: Math.cos(a) * v, vy: Math.sin(a) * v + o * 4,
                frame: `quarter${color}_${i}`, size: o * rand(0.36, 0.5) * (1 + f * 0.32), life: rand(500, 700) * (1 + f * 0.7), spin: rand(-11, 11) });
        }
        for (let i = 0; i < (calm ? 2 : 2 + f * 7); i++) {
            const a = rand(0, 6.3), v = speed * rand(0.5, 1.8);
            this.add('drop', { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + o * 3, color: COLORS[color][i % 2], size: o * rand(0.14, 0.4) * (0.7 + f * 0.3), life: rand(400, 620) * (1 + f * 0.45) });
        }
        for (let i = 0; i < 1 + f * 2; i++) {
            const a = rand(0, 6.3), v = speed * rand(0.6, 1.6);
            this.add('star', { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + o * 2, color: '#fff3b0', size: o * 0.34, life: 720, angle: rand(0, 6) });
        }
    }

    /**
     * The main blast. One plain line (power 1) is a crisp pop that stays on the board. Flash and smoke join in at 2, rays,
     * tiles in the face and follow-up explosions at 3, fireworks at 4, so that a long combo has somewhere to grow to. `push` moves the tiles that are still on the board.
     */
    blast(x: number, y: number, power: number, points: Point[], push: (x: number, y: number, power: number) => void) {
        const o = Layout.cell, calm = Effects.gentle, now = Timeline.now, f = force(power), step = Math.floor(power);
        if (!calm) {
            // Flashes are kept apart: a rapid series is unpleasant for small children
            if (step > 1 && now - this.lastFlash > 900) { this.flashNow = { t: now, alpha: 0.06 + (power - 2) * 0.17 }; this.lastFlash = now; }
            this.shake(0.5 + f * 5.6, 220 + f * 750, x, y - Layout.boardCenterY);
            if (step > 2) this.slowUntil = now + 45 + power * 10;
        }
        push(x, y, 0.35 + f * 4.65);
        if (step > 2) this.add('rays', { x, y, size: Layout.height * 2, life: 520, angle: rand(0, 6) });
        this.add('glow', { x, y, size: o * (4 + f * 13), life: 300 + f * 160 });
        this.add('ring', { x, y, size: o * (2.6 + f * 8.4), life: 360 + f * 160 });
        if (step > 1) this.add('ring', { x, y, size: o * (2 + f * 7.5), life: 700, color: '#ffd43a' });
        if (step > 1) this.smoke(x, y, calm ? 4 : f * 31, 1);
        // A few tiles fly straight at the player
        for (let i = 0; i < (calm ? 0 : (step - 2) * 3); i++) {
            const p = pickOne(points), a = rand(0, 6.3), v = Math.min(Layout.width, 100 * U) * 0.75;
            this.add('fly', { x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, frame: `tile${p.color}b`, size: o * rand(2.4, 4), life: rand(620, 880), delay: i * 35, angle: rand(0, 6), spin: rand(-6, 6) });
        }
        // Follow-up explosions
        [130, 250, 380].slice(0, clamp(step - 2, 0, calm ? 1 : 3)).forEach(ms => Timeline.after(ms, () => {
            const p = pickOne(points), X = p.x + rand(-0.5, 0.5) * o, Y = p.y + rand(-0.5, 0.5) * o;
            this.shake(1.5 + power * 0.4, 380);
            push(X, Y, 0.6);
            this.add('glow', { x: X, y: Y, size: o * (4.6 + power * 0.6), life: 380 });
            this.add('ring', { x: X, y: Y, size: o * 2.8, life: 420 });
            this.smoke(X, Y, 6, 0.6);
            for (let j = 0; j < 14; j++) {
                const a = rand(0, 6.3), v = o * rand(6, 17);
                this.add('drop', { x: X, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + o * 5, color: FIRE[j % 3], size: o * rand(0.16, 0.4), life: rand(600, 1000) });
            }
        }));
        for (let i = 0; i < (calm ? Math.min(1, step - 3) : (step - 3) * 3.5); i++) Timeline.after(430 + i * 170, () => this.firework(i));
        Sound.vibrate(step > 2 ? [45, 30, 32, 40, 24] : step > 1 ? 40 : 24, step > 2 ? [255, 0, 170, 0, 90] : step > 1 ? 210 : 140);
    }

    firework(i: number) {
        const x = Layout.left + (8 + (i * 37 + rand(0, 20)) % 84) * U, y = Layout.top - rand(8, 42) * U, color = COLORS[1 + Math.floor(rand(0, 6))][1];
        Sound.play('firework');
        this.add('glow', { x, y, size: 26 * U, life: 300 });
        for (let j = 0; j < 30; j++) {
            const a = j / 30 * 6.283, v = U * (j % 2 ? 95 : 58) * rand(0.9, 1.1);
            this.add('spark', { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: j % 2 ? color : '#fff3b0', size: U * 1.3, life: rand(850, 1100) });
        }
    }

    /** A light that sweeps the whole screen along a cleared line. */
    beam(x: number, y: number, vertical: boolean, power: number) { this.add('beam', { x, y, vertical, size: Layout.cell * (1.3 + force(power) * 1.9), life: 300 + force(power) * 120 }); }

    smoke(x: number, y: number, count: number, k: number) {
        const o = Layout.cell;
        for (let i = 0; i < count; i++) {
            const a = rand(0, 6.3), v = o * rand(5, 14) * k;
            this.add('smoke', { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: o * rand(0.8, 1.8) * k, life: rand(560, 940) });
        }
    }

    /** Dust and crumbs under a piece that lands. */
    land(x: number, y: number, color: number) {
        const o = Layout.cell;
        for (const side of [-1, 1]) this.add('smoke', { x: x + side * o * 0.3, y, vx: side * o * 3.5, vy: o * 0.8, size: o * 0.4, life: 340 });
        this.add('drop', { x, y, vx: rand(-4.5, 4.5) * o, vy: o * rand(3, 7), color: COLORS[color][0], size: o * 0.14, life: 420 });
    }

    confetti(x: number, y: number, count: number, lean = 0) {
        for (let i = 0; i < (Effects.gentle ? count / 3 : count); i++) {
            const a = Math.PI / 2 - lean + rand(-0.5, 0.5) * (lean ? 0.9 : 2.6), v = U * (55 + Math.random() * (lean ? 170 : 110));
            this.add(Math.random() < 0.4 ? 'star' : 'paper', { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: COLORS[1 + Math.floor(rand(0, 6))][Math.floor(rand(0, 2))], size: U * rand(1.6, 3), life: rand(1100, 1800), angle: rand(0, 6) });
        }
    }

    /** Flames along the board's frame while a combo is running. */
    ember(level: number) {
        if (Effects.gentle || Math.random() > 0.25 + level * 0.14) return;
        const c = Math.random(), x = Layout.boardX, y = Layout.boardY;
        this.add('ember', { x: c < 0.5 ? x + rand(-4, 92) * U : c < 0.75 ? x - 4 * U : x + 92 * U, y: c < 0.5 ? y + 4 * U : y - rand(0, 90) * U,
            vx: rand(-6, 6) * U, vy: U * rand(20, 50), color: pickOne(FIRE), size: U * rand(1.6, 4), life: rand(600, 1000) });
    }

    /** Leans in on a spot for `ms`, then lets go together with the blast. */
    focus(x: number, y: number, ms: number) { if (!Effects.gentle) this.focusNow = { t: Timeline.now, x, y, ms }; }

    /** Throws the picture towards (x, y), seen from the middle, and springs back. A weaker shake never cuts a stronger one short. */
    shake(size: number, life: number, x = 0, y = -1) {
        if (Effects.gentle) return;
        const s = this.shakeNow, now = Timeline.now, left = s ? s.size * Math.max(0, 1 - (now - s.t) / s.life) ** 2 : 0;
        if (size * U > left) {
            const far = Math.hypot(x, y);
            this.shakeNow = { t: now, size: size * U, life, dx: far > U ? x / far : 0, dy: far > U ? y / far : -1 };
        }
    }

    shout(name: string, combo: number, y: number, power: number) {
        const size = 0.55 + force(power) * 0.45, [fontSize, lines] = SHOUTS[name], node = this.shoutNode;
        node.destroyAllChildren();
        const word = picture(node, `shout${name}`, 100), full = word.spriteFrame!.originalSize;
        const k = size * Math.min(24 * U / fontSize, 90 * U / (full.width - fontSize * 0.5));
        word.node.setScale(full.width * k / 100, full.width * k / 100);
        if (combo > 1) {
            const parts = ['combo', ...String(combo).split('').map(d => `digit${d}`)].map(f => Art.frame(f)), rim = 36;
            let x = -parts.reduce((w, f) => w + f.originalSize.width - rim, 0) / 2;
            for (const f of parts) {
                const w = f.originalSize.width, s = picture(node, f.name.replace('.png', ''), w);
                s.node.setPosition(x + (w - rim) / 2, -(lines * 0.47 + 0.05) * fontSize * k - 8 * U);
                x += w - rim;
            }
        }
        node.angle = 4;
        opacityOf(node).opacity = 0;
        this.shoutNow = { t: Timeline.now, y, landed: false, force: force(power) };
    }

    /** A line of text that slams in like a shout, with the crown above it. */
    banner(line: string, y: number) {
        const node = this.shoutNode, size = Math.min(16 * U, 88 * U / (line.length * 0.62));
        node.destroyAllChildren();
        this.outlined(text(node, line, size, hex('#ffd43a')));
        crown(node, 20 * U).setPosition(0, size * 0.6 + 9 * U);
        node.angle = 0;
        opacityOf(node).opacity = 0;
        this.shoutNow = { t: Timeline.now, y, landed: false, force: 1 };
    }
    /** "+300" rising from the blast. */
    gain(n: number, x: number, y: number) {
        const big = n >= 300;
        const l = text(this.numbers, `+${formatNumber(n)}`, Math.min(16, 10.5 + n / 150) * U, hex(big ? '#ffe259' : '#ffffff')), node = l.node;
        this.outlined(l);
        const edge = 50 * U - l.string.length * 4.4 * U, px = clamp(x, -edge, edge);
        node.setPosition(px, y);
        node.setScale(0.3, 0.3);
        const at = node.position.clone(), o = opacityOf(node), peak = big ? 1.28 : 1.15;
        tween(node).to(0.16, { scale: new Vec3(peak, peak, 1) }, { easing: 'backOut' }).to(0.1, { scale: new Vec3(1, 1, 1) })
            .to(0.75, { position: new Vec3(at.x, at.y + 9 * U) }, { easing: 'sineOut' }).call(() => node.destroy()).start();
        tween(o).delay(0.75).to(0.25, { opacity: 0 }).start();
        if (big && !Effects.gentle) {
            for (let i = 0; i < 4; i++) {
                const a = rand(0, 6.3), v = U * rand(28, 52);
                this.add('star', { x: px, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + U * 18, color: '#fff3b0', size: U * 2.2, life: 480, angle: rand(0, 6) });
            }
        }
    }
    private outlined(l: Label) {
        l.enableOutline = true;
        l.outlineColor = hex('#5a1245');
        l.outlineWidth = 9;
    }

    // ---------- Every frame ----------

    update(dt: number) {
        const now = Timeline.now;
        if (dt < 0.25) this.frameMs += (dt * 1000 - this.frameMs) * 0.08;
        this.quality = clamp(1 - (this.frameMs - 20) / 26, 0.4, 1);
        this.updateShake(now);
        this.updateFlash(now);
        this.updateShout(now);
        const step = Math.min(dt, 0.04) * (now < this.slowUntil ? 0.15 : 1);
        let kept = 0;
        for (const p of this.live) {
            if (this.step(p, step)) this.live[kept++] = p; else this.release(p);
        }
        this.live.length = kept;
    }

    private step(p: Particle, dt: number): boolean {
        p.age += dt * 1000;
        const k = p.age / p.life, node = p.sprite.node, o = Layout.cell;
        if (k >= 1) return false;
        if (k < 0) return true;
        node.active = true;
        let w = p.size, h = p.size, alpha = 1;
        switch (p.kind) {
            case 'rays': w = h = p.size * easeOut(Math.min(1, k * 2.5)); p.angle += dt; alpha = (1 - k) ** 1.5 * 0.75; break;
            case 'fly': p.angle += p.spin * dt; w = h = o * 0.5 + p.size * k * k; alpha = (1 - k) * 3; break;
            case 'ring': w = h = o * 0.6 + 2 * p.size * easeOut(k); alpha = (1 - k) * 0.8; break;
            case 'glow': w = h = p.size * (0.5 + 0.5 * easeOut(k)); alpha = 1 - smooth(k); break;
            case 'beam': {
                const fade = 1 - smooth(k);
                w = (p.vertical ? Layout.height : Layout.width) * 1.2 * easeOut(Math.min(1, k * 3)); h = p.size * fade; alpha = fade * 1.3;
                p.angle = p.vertical ? Math.PI / 2 : 0; break;
            }
            case 'smoke': { const drag = Math.exp(-6.3 * dt); p.vx *= drag; p.vy *= drag; w = h = p.size * (1.7 + k * 2.2); alpha = (1 - k) * 0.55; break; }
            case 'spark': {
                const drag = Math.exp(-3.2 * dt); p.vx *= drag; p.vy = p.vy * drag - U * 38 * dt;
                w = Math.hypot(p.vx, p.vy) * 0.07 + p.size; h = p.size * (1 - k * 0.6); p.angle = Math.atan2(p.vy, p.vx); alpha = (1 - k) * 1.8; break;
            }
            case 'ember': p.x += Math.sin(p.age / 90) * U * 14 * dt; w = h = p.size * (1 - k * 0.7); alpha = 1 - k; break;
            case 'shard': p.vy -= o * 26 * dt; p.angle += p.spin * dt; alpha = (1 - k) * 2.5; break;
            case 'drop': p.vy -= o * 26 * dt; w = h = p.size * (1 - k * 0.5); alpha = (1 - k) * 2.5; break;
            default: { // star, paper
                const drag = Math.exp(-0.9 * dt); p.vx *= drag; p.vy = (p.vy - U * 190 * dt) * drag; alpha = (1 - k) * 2.5;
                if (p.kind === 'star') p.angle += dt * 5.5; else w = p.size * Math.abs(Math.cos(p.age / 130 + p.angle)) + 0.5;
            }
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        node.setPosition(p.x, p.y);
        if (SPINS[p.kind]) node.angle = p.angle * 57.3; else if (node.angle) node.angle = 0;
        node.setScale(w / 100, h / 100);
        paint(p.sprite, p.tint, Math.min(1, alpha) * 255);
        return true;
    }

    private updateShake(now: number) {
        const s = this.shakeNow, f = this.focusNow;
        if (f) {
            const t = now - f.t, k = t < f.ms ? smooth(t / f.ms) : 1 - smooth((t - f.ms) / 260), z = 0.065 * k;
            if (t > f.ms + 260) this.focusNow = null;
            if (!s) {
                this.world.angle = 0;
                this.world.setPosition(-f.x * z, -f.y * z);
                this.world.setScale(1 + z, 1 + z);
                return;
            }
        }
        if (!s) return;
        const k = (now - s.t) / s.life, a = Math.max(0, 1 - k) ** 2;
        if (k >= 1) this.shakeNow = null;
        const along = Math.cos(k * 44) * s.size * a, across = Math.sin(k * 37) * s.size * 0.35 * a;
        this.world.setPosition(s.dx * along - s.dy * across, s.dy * along + s.dx * across);
        this.world.angle = Math.sin(k * 31) * s.size / U * 0.22 * a;
        const zoom = 1 + (0.03 + 2.2 * s.size / Layout.width) * a;
        this.world.setScale(zoom, zoom);
    }
    private updateFlash(now: number) {
        const f = this.flashNow, node = this.flashSprite.node;
        if (!f) return;
        const k = (now - f.t) / 200;
        node.active = k < 1;
        if (k >= 1) { this.flashNow = null; return; }
        node.setScale(Layout.width / 100, Layout.height / 100);
        paint(this.flashSprite, hex('#fffbe0'), f.alpha * (1 - k) * 255);
    }
    private updateShout(now: number) {
        const s = this.shoutNow, node = this.shoutNode;
        if (!s) return;
        const t = now - s.t, enter = clamp(t / 120, 0, 1) ** 2, leave = smooth((t - 1050) / 260);
        if (enter >= 1 && !s.landed) {
            s.landed = true;
            if (s.force > 0.2) this.shake(2.4 * s.force, 320);
            this.add('ring', { x: 0, y: s.y, size: (14 + 32 * s.force) * U, life: 380 });
        }
        if (leave >= 1) { this.shoutNow = null; node.destroyAllChildren(); return; }
        const buzz = Effects.gentle ? 0 : Math.max(0, 1 - (t - 120) / 420) * 1.3 * s.force * U, zoom = 1 + (0.6 + 1.6 * s.force) * (1 - enter);
        node.setPosition(Math.sin(t / 13) * buzz, s.y + leave * 8 * U + Math.cos(t / 11) * buzz);
        node.setScale(zoom, zoom);
        opacityOf(node).opacity = 255 * enter * (1 - leave);
    }
}
