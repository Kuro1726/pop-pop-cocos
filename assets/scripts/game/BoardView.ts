import { Color, Label, Node, Sprite, UITransform } from 'cc';
import { Art, box, clamp, hex, makeNode, paint, picture, put, resizeBox, smooth, text, U } from '../core/Kit';
import { Layout } from '../core/Layout';
import { almostFull, colorOf, gemOf, SHAPES } from '../core/Rules';
import type { Piece } from '../core/Rules';
import { Save } from '../core/Save';
import { Timeline } from '../core/Timeline';
import { Effects, force } from './Effects';

export interface BlastTile { k: number; x: number; y: number; color: number; gem: number; at: number; chargeFrom: number; power: number; swell?: number }
export interface Highlight { cells: Set<number>; lines: number[][] }
interface Drop { t: number; dx: number; dy: number; fall: number }
/** A tile that wakes up and jumps: `high` in cells. */
interface Hop { t: number; high: number; life: number }

const FALL = 60;

const greyTint = new Color();
const grey = (k: number) => greyTint.set(255 - 85 * k, 255 - 72 * k, 255 - 45 * k, 255);

/** How full an 8x8 board feels tight. Simulated rounds end between 44% and 72% full, so a higher mark would never show. */
const TIGHT = 0.6;

/** Draws the board every frame from the save data, plus the animations running on top of it. */
export class BoardView {
    readonly node: Node;
    highlight: Highlight | null = null;
    ghost: { piece: Piece; x: number; y: number } | null = null;
    /** 0 when no combo is running. */
    fire = 0;
    /** Moves left before the active combo expires (1..3). */
    fireLeft = 0;
    blasting: BlastTile[] = [];

    private background: Sprite;
    private flames: Sprite[] = [];
    private danger: Sprite;
    private pips: Sprite[] = [];
    private badge: Label;
    private badgeCount = 0;
    private badgeSince = 0;
    private gaps: { fill: Sprite; edge: Sprite }[] = [];
    private lines: Sprite[] = [];
    private tiles: Sprite[] = [];
    private gems: Sprite[] = [];
    private ghosts: Sprite[] = [];
    private dim: Sprite;
    private charging: { tile: Sprite; white: Sprite; gem: Sprite }[] = [];
    private layers: Record<string, Node> = {};
    private drops: Record<number, Drop> = {};
    private waves: { x: number; y: number; t: number; power: number }[] = [];
    private hops: Record<number, Hop> = {};
    private refused: Record<number, number> = {};
    /** Tiles beside the piece the finger holds over the board. They wake up to look. */
    private onlookers = new Set<number>();
    private onlookersFor = '';
    /** When the lost board started to doze off, 0 if it did not. */
    private dozeFrom = 0;
    private nextPeek = 0;
    /** The glowing gaps wait until a new board has landed. */
    private settledAt = 0;
    private dip: { t: number; size: number } | null = null;
    private near = almostFull([], 0);
    private nearBoard: number[] | null = null;
    private filledRatio = 0;

    constructor(parent: Node, private effects: Effects) {
        this.node = makeNode(parent, 'board');
        for (const c of ['#ff4f2e', '#ff9a1f', '#fff07a']) this.flames.push(box(this.node, 100, 100, 20, hex(c)));
        this.danger = box(this.node, 100, 100, 20, hex('#f0301f'), 0);
        this.danger.node.active = false;
        this.background = picture(this.node, 'board6', 100 * U, 102 * U);
        for (const l of ['gaps', 'lines', 'tiles', 'gems', 'ghosts']) this.layers[l] = makeNode(this.node, l);
        this.dim = box(this.node, 90.6 * U, 90.6 * U, 5 * U, hex('#061028'), 0);
        this.layers.blast = makeNode(this.node, 'blast');
        for (let i = 0; i < 3; i++) {
            const pip = picture(this.node, 'dot', 3.6 * U);
            pip.node.active = false;
            this.pips.push(pip);
        }
        this.badge = text(this.node, '', 6 * U, hex('#ffffff'));
        this.badge.enableOutline = true;
        this.badge.outlineColor = hex('#a3260f');
        this.badge.outlineWidth = 8;
        this.badge.node.active = false;
    }

    refresh() {
        this.background.spriteFrame = Art.frame(`board${Layout.n}`);
        this.background.node.setPosition(0, Layout.boardCenterY - U);
        this.dim.node.setPosition(0, Layout.boardCenterY);
        this.flames.forEach(f => f.node.setPosition(0, Layout.boardCenterY));
        this.danger.node.setPosition(0, Layout.boardCenterY);
        resizeBox(this.danger, 99.4 * U, 99.4 * U, 9.6 * U);
        this.pips.forEach((p, i) => p.node.setPosition((i - 1) * 6 * U, Layout.boardY + 2.2 * U));
        const size = Layout.cell;
        for (const s of [...this.tiles, ...this.ghosts]) s.node.getComponent(UITransform)!.setContentSize(size, size);
        for (const c of this.charging) {
            for (const s of [c.tile, c.white]) s.node.getComponent(UITransform)!.setContentSize(size, size);
            c.gem.node.getComponent(UITransform)!.setContentSize(size * 0.74, size * 0.74);
        }
        for (const g of this.gems) g.node.getComponent(UITransform)!.setContentSize(size * 0.74, size * 0.74);
        for (const g of this.gaps) for (const s of [g.fill, g.edge]) resizeBox(s, size * 0.92, size * 0.92, size * 0.24);
    }
    clear() {
        this.highlight = this.ghost = this.dip = null;
        this.fire = this.fireLeft = 0;
        this.nearBoard = null;
        this.filledRatio = 0;
        this.drops = {};
        this.hops = {};
        this.refused = {};
        this.onlookers.clear();
        this.onlookersFor = '';
        this.dozeFrom = this.settledAt = 0;
        this.waves.length = this.blasting.length = 0;
    }

    /** The placed cells fall from where the finger let go. */
    drop(cells: number[], dx: number, dy: number) { cells.forEach(k => { this.drops[k] = { t: Timeline.now, dx, dy, fall: FALL }; }); }
    /** The tiles of a new board tumble in, the bottom rows first. Returns when the last one is down. */
    arrive(): number {
        const n = Layout.n, o = Layout.cell;
        let last = 0;
        Save.data.board.forEach((tile, k) => {
            if (!tile) return;
            const wait = (n - 1 - Math.floor(k / n)) * 55 + Math.random() * 130, fall = 190;
            this.drops[k] = { t: Timeline.now + wait, dx: (Math.random() - 0.5) * o, dy: o * (2 + Math.random()), fall };
            last = Math.max(last, wait + fall);
        });
        this.settledAt = Timeline.now + last;
        return last;
    }
    private hop(k: number, wait: number, high: number, life = 340) { if (!this.dozeFrom) this.hops[k] = { t: Timeline.now + wait, high: Effects.gentle ? high * 0.4 : high, life }; }
    private besides(cells: number[]): number[] {
        const n = Layout.n, own = new Set(cells), found = new Set<number>();
        for (const k of cells) for (const j of [k % n ? k - 1 : -1, k % n < n - 1 ? k + 1 : -1, k - n, k + n]) if (j >= 0 && j < n * n && !own.has(j) && Save.data.board[j]) found.add(j);
        return [...found];
    }
    /** The neighbours of a landing piece are startled out of their sleep. */
    startle(cells: number[]) { this.besides(cells).forEach(k => this.hop(k, 40 + Math.random() * 50, 0.13)); }
    /** Everybody who is left jumps for joy, column by column, like a crowd in a stadium. */
    cheer(rounds: number) {
        const n = Layout.n;
        Save.data.board.forEach((tile, k) => {
            if (!tile) return;
            for (let i = 0; i < rounds; i++) Timeline.after(i * 560, () => this.hop(k, k % n * 55, 0.42, 400));
        });
    }
    /** These tiles are in the way: they shake their heads. */
    refuse(cells: number[]) { cells.forEach(k => { this.refused[k] = Timeline.now; }); }
    /** The round is lost: the tiles doze off and turn grey, from the bottom up. */
    doze() { this.hops = {}; this.dozeFrom = Timeline.now; }
    awaken() { this.dozeFrom = 0; }
    /** The whole board sinks under a landing piece. */
    sink(size: number) { this.dip = { t: Timeline.now + 55, size }; }
    /** A shock wave that shoves the tiles it passes. */
    wave = (x: number, y: number, power: number, delay = 0) => { this.waves.push({ x, y, t: Timeline.now + delay, power }); };

    private sprite(list: Sprite[], i: number, layer: string): Sprite {
        while (list.length <= i) list.push(layer === 'gems' ? picture(this.layers[layer], 'gem1', Layout.cell * 0.74) : picture(this.layers[layer], 'tile1a', Layout.cell));
        list[i].node.active = true;
        return list[i];
    }

    update() {
        const now = Timeline.now, o = Layout.cell, board = Save.data.board;
        this.waves = this.waves.filter(w => now - w.t < 900);
        let sink = 0;
        if (this.dip) {
            const t = Math.max(0, now - this.dip.t);
            sink = -this.dip.size * Math.exp(-t / 90) * Math.sin(t / 32);
            if (t > 600) this.dip = null;
        }
        put(this.node, 0, sink);
        if (this.nearBoard !== board) {
            this.near = almostFull(board, Layout.n);
            this.nearBoard = board;
            let filled = 0;
            for (let i = 0; i < board.length; i++) if (board[i]) filled++;
            this.filledRatio = board.length ? filled / board.length : 0;
        }
        this.updateFlames(now);
        this.updateGapsAndLines(now);

        const lit = this.highlight, ghostKey = this.ghost ? `${this.ghost.piece.shape}/${this.ghost.x}/${this.ghost.y}` : '';
        if (ghostKey !== this.onlookersFor) {
            this.onlookersFor = ghostKey;
            const g = this.ghost;
            this.onlookers = new Set(g ? this.besides(SHAPES[g.piece.shape].cells.map(([i, j]) => (g.y + j) * Layout.n + g.x + i)) : []);
        }
        // A sleeper now and then opens its eyes for a moment, so that a waiting board is not a dead one
        if (now > this.nextPeek) {
            this.nextPeek = now + 900 + Math.random() * 1500;
            const k = Math.floor(Math.random() * board.length);
            if (board[k] && !this.hops[k] && !this.blasting.length) this.hop(k, 0, 0.05, 620);
        }
        let gems = 0;
        board.forEach((tile, k) => {
            const color = colorOf(tile), gem = gemOf(tile);
            const s = this.sprite(this.tiles, k, 'tiles');
            if (!color) { s.node.active = false; return; }
            let x = Layout.cellX(k), y = Layout.cellY(k), sx = 1, sy = 1;
            const d = this.drops[k];
            if (d) {
                const a = (now - d.t) / d.fall, b = now - d.t - d.fall + 5;
                if (a < 0) { s.node.active = false; return; }
                if (a < 1) { const grow = d.fall > FALL ? 0.4 + 0.6 * a : 1; x += d.dx * (1 - a * a); y += d.dy * (1 - a * a); sx = 0.9 * grow; sy = 1.12 * grow; }
                else if (b < 480) { const q = 0.27 * Math.exp(-b / 110) * Math.cos(b / 36); sx = 1 + q; sy = 1 - q; y -= q * o / 2; }
                else delete this.drops[k];
            }
            for (const w of this.waves) {
                const ax = x - w.x, ay = y - w.y, far = Math.hypot(ax, ay) || 1, q = (now - w.t - far / o * 20) / 340;
                if (q <= 0 || q >= 1) continue;
                const a = o * 0.5 * Math.sqrt(w.power) * Math.sin(Math.PI * q) * (1 - q * 0.5) / (1 + far / o * 0.22);
                x += ax / far * a; y += ay / far * a;
            }
            let awake = this.onlookers.has(k);
            const h = this.hops[k];
            if (h) {
                const q = (now - h.t) / h.life;
                if (q >= 1) delete this.hops[k];
                else if (q > 0) { const up = Math.sin(Math.PI * q); awake = true; y += h.high * o * up; sx *= 1 - h.high * 0.3 * up; sy *= 1 + h.high * 0.3 * up; }
            }
            const no = this.refused[k];
            if (no !== undefined) {
                const t = now - no;
                if (t > 420) delete this.refused[k]; else { awake = true; x += Math.sin(t / 24) * o * 0.12 * Math.exp(-t / 150); }
            }
            const on = !!lit && lit.cells.has(k);
            if (on) { const q = Math.sin(now / 90 + k) * 0.035; sx = 1 + q; sy = 1 - q; }
            s.spriteFrame = Art.frame(`tile${color}${!this.dozeFrom && (on || awake || this.near.awake.has(k)) ? 'b' : 'a'}`);
            const doze = this.dozeFrom ? smooth((now - this.dozeFrom - (Layout.n - 1 - Math.floor(k / Layout.n)) * 70) / 240) : 0;
            paint(s, doze ? grey(doze) : no !== undefined ? hex('#ffb0a4') : hex('#ffffff'), 255);
            put(s.node, x, y, sx, sy * (1 - doze * 0.05));
            if (!gem) return;
            const g = this.sprite(this.gems, gems++, 'gems');
            g.spriteFrame = Art.frame(`gem${gem}`);
            put(g.node, x, y, sx, sy);
        });
        for (let i = board.length; i < this.tiles.length; i++) this.tiles[i].node.active = false;
        for (let i = gems; i < this.gems.length; i++) this.gems[i].node.active = false;

        const g = this.ghost, cells = g ? SHAPES[g.piece.shape].cells : [], clears = !!lit;
        const ghostScale = clears ? 1 + 0.03 * Math.sin(now / 95) : 1;
        const ghostAlpha = (clears ? 0.68 + 0.14 * Math.sin(now / 95) : 0.5 + 0.12 * Math.sin(now / 110)) * 255;
        cells.forEach(([i, j], c) => {
            const s = this.sprite(this.ghosts, c, 'ghosts');
            s.spriteFrame = Art.frame(`tile${g!.piece.color}${clears ? 'b' : 'a'}`);
            put(s.node, Layout.boardX + (g!.x + i + 0.5) * o, Layout.boardY - (g!.y + j + 0.5) * o, ghostScale, ghostScale);
            paint(s, hex('#ffffff'), ghostAlpha);
        });
        for (let i = cells.length; i < this.ghosts.length; i++) this.ghosts[i].node.active = false;
        this.updateBlast(now);
    }

    private updateFlames(now: number) {
        // Grows a little with every step of the combo, up to the ninth
        const level = this.fire ? Math.min(5, 0.5 + this.fire * 0.5) : 0, calm = Effects.gentle, lastChance = level > 0 && this.fireLeft === 1;
        const beat = calm ? 0.82 : lastChance ? 0.6 + 0.4 * Math.sin(now / 145) : 0.75 + 0.25 * Math.sin(now / 120);
        const colors = lastChance ? ['#e63926', '#ff6420', '#ffb84d'] : ['#ff4f2e', '#ff9a1f', '#fff07a'];
        this.flames.forEach((f, i) => {
            f.node.active = level > 0;
            if (!level) return;
            const w = [5, 3, 1.3][i] * U * (0.6 + level * 0.22) * beat;
            resizeBox(f, 96 * U + w, 96 * U + w, 8 * U + w / 2);
            paint(f, hex(colors[i]), [85, 153, 255][i]);
        });
        if (level) this.effects.ember(level);

        // Three small pips on the top bezel show how many moves remain in the combo
        this.pips.forEach((p, i) => {
            p.node.active = level > 0;
            if (!level) return;
            const on = i < this.fireLeft, urgent = lastChance && on;
            const s = urgent ? (calm ? 1.15 : 1.05 + 0.32 * (0.5 + 0.5 * Math.sin(now / 115))) : on ? 1 : 0.72;
            put(p.node, (i - 1) * 6 * U, Layout.boardY + 2.2 * U, s, s);
            paint(p, hex(urgent ? '#e8261c' : on ? '#ff6a1a' : '#8a5a2c'), on ? 255 : 110);
        });

        // How long the combo is, beside the pips. It jumps when it grows and trembles on the last move
        this.badge.node.active = level > 0;
        if (level) {
            if (this.badgeCount !== this.fire) { this.badgeCount = this.fire; this.badgeSince = now; this.badge.string = `COMBO ${this.fire + 1}`; }
            const jump = 1 + 0.55 * Math.exp(-(now - this.badgeSince) / 130), shiver = lastChance && !calm ? Math.sin(now / 28) * 0.35 * U : 0;
            put(this.badge.node, -26 * U + shiver, Layout.boardY + 2.6 * U, jump);
        } else this.badgeCount = 0;

        // A slow red rim when the 8x8 board gets tight on space
        const warn = (Save.keepsScore || Save.adventure) && !level && this.filledRatio >= TIGHT && !this.blasting.length;
        this.danger.node.active = warn;
        if (warn) paint(this.danger, hex('#f0301f'), calm ? 130 : 90 + 120 * (0.5 + 0.5 * Math.sin(now / 520)));
    }

    private updateGapsAndLines(now: number) {
        const o = Layout.cell;
        let i = 0;
        if (now >= this.settledAt) this.near.gaps.forEach(k => {
            const part = (frame: string) => box(this.layers.gaps, o * 0.92, o * 0.92, o * 0.24, hex('#ffe98a'), 255, frame);
            if (!this.gaps[i]) this.gaps.push({ fill: part('round'), edge: part('frame') });
            const g = this.gaps[i++], beat = 0.5 + 0.5 * Math.sin(now / 260);
            for (const s of [g.fill, g.edge]) { s.node.active = true; put(s.node, Layout.cellX(k), Layout.cellY(k)); }
            paint(g.fill, hex('#ffd95a'), 120 + 80 * beat);
            paint(g.edge, hex('#ffe98a'), 200 + 55 * beat);
        });
        for (; i < this.gaps.length; i++) this.gaps[i].fill.node.active = this.gaps[i].edge.node.active = false;
        const lines = this.highlight ? this.highlight.lines : [];
        lines.forEach((line, j) => {
            if (!this.lines[j]) this.lines.push(box(this.layers.lines, 100, 100, 20, hex('#fff096')));
            const s = this.lines[j], a = line[0], b = line[line.length - 1], across = b - a < Layout.n;
            s.node.active = true;
            resizeBox(s, across ? 88 * U : o, across ? o : 88 * U, o * 0.28);
            s.node.setPosition((Layout.cellX(a) + Layout.cellX(b)) / 2, (Layout.cellY(a) + Layout.cellY(b)) / 2);
            paint(s, hex('#fff096'), (0.38 + 0.16 * Math.sin(now / 110)) * 255);
        });
        for (let j = lines.length; j < this.lines.length; j++) this.lines[j].node.active = false;
    }

    /** Charging tiles swell, shake and turn white while the rest of the board goes dark. */
    private updateBlast(now: number) {
        const o = Layout.cell, calm = Effects.gentle, from = this.blasting.reduce((m, b) => Math.min(m, b.chargeFrom), Infinity);
        paint(this.dim, hex('#061028'), this.blasting.length ? (0.08 + 0.47 * force(this.blasting[0].power)) * smooth((now - from - 60) / 220) * 255 : 0);
        this.blasting = this.blasting.filter(b => {
            if (now < b.at) return true;
            this.effects.breakTile(b.x, b.y, b.color, b.power);
            return false;
        });
        this.blasting.forEach((b, i) => {
            while (this.charging.length <= i) this.charging.push({ tile: picture(this.layers.blast, 'tile1b', o), white: picture(this.layers.blast, 'tileWhite', o), gem: picture(this.layers.blast, 'gem1', o * 0.74) });
            const c = this.charging[i], strong = b.power >= 2, k = smooth((now - b.chargeFrom - (strong ? 80 : 40)) / (b.swell || (strong ? 240 : 100))) * (strong ? 1 : 0.6), d = this.drops[b.k], a = d ? clamp((now - d.t) / d.fall, 0, 1) : 1;
            let x = b.x, y = b.y;
            if (d && a < 1) { x += d.dx * (1 - a * a); y += d.dy * (1 - a * a); }
            if (!calm) { x += Math.sin(now / 9 + b.k * 2) * o * 0.09 * k; y += Math.cos(now / 11 + b.k * 3) * o * 0.09 * k; }
            const s = 1 + 0.32 * k;
            for (const p of [c.tile, c.white]) { p.node.active = true; p.node.setPosition(x, y); p.node.setScale(s, s); }
            c.tile.spriteFrame = Art.frame(`tile${b.color}b`);
            c.gem.node.active = b.gem > 0;
            if (b.gem) { c.gem.spriteFrame = Art.frame(`gem${b.gem}`); c.gem.node.setPosition(x, y); c.gem.node.setScale(s, s); }
            paint(c.white, hex('#fffbe6'), k > 0.35 ? (k - 0.35) * 1.35 * 255 : 0);
        });
        for (let i = this.blasting.length; i < this.charging.length; i++) this.charging[i].tile.node.active = this.charging[i].white.node.active = this.charging[i].gem.node.active = false;
    }
}
