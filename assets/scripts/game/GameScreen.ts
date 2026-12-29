import { EventTouch, Input, input, Node, Sprite, sys } from 'cc';
import { box, clamp, COLORS, hex, makeNode, opacityOf, paint, picture, rand, smooth, U } from '../core/Kit';
import { Layout } from '../core/Layout';
import { bestSpot, canMove, colorOf, fits, gemOf, play, points, SHAPES } from '../core/Rules';
import type { Move, Piece } from '../core/Rules';
import { isWon } from '../core/Levels';
import { Save } from '../core/Save';
import { note, Sound, TOP_KEY } from '../core/Sound';
import { T } from '../core/Text';
import { Timeline } from '../core/Timeline';
import { BoardView } from './BoardView';
import { Effects, force } from './Effects';
import type { Point } from './Effects';
import { Hud, starsNeeded } from './Hud';
import { PieceView } from './PieceView';

/** How big a clear is, from 1 for a plain line to 5. */
const powerOf = (lines: number, combo: number) => Math.min(5, lines + combo * 0.5);
/** Time the full lines spend charging up before they blow. A plain line goes almost at once, a big one builds up. */
const chargeFor = (power: number) => (power < 2 ? 140 : 200 + force(power) * 180);
/** The line that wins a level takes its time. */
const FINAL_CHARGE = 760;
const POPS = 33;
/** A combo survives this many moves without a clear. */
const COMBO_MOVES = 3;

interface Drag {
    slot: number; touch: number; startX: number; startY: number; fingerX: number; fingerY: number;
    x: number; y: number; since: number; moved: boolean; spot: { x: number; y: number } | null; tilt: number; lastX: number; lastY: number; grow: number;
}
/** A star or a gem on its way to the top of the screen. */
interface Flying { x: number; y: number; at: number; wait: number; size: number; to: () => { x: number; y: number; size: number }; landed: () => void; sprite: Sprite }

/** The play loop: dragging, placing, clearing, combos, stars, and the hint hand. */
export class GameScreen {
    readonly node: Node;
    /** Set by Main: false while another screen is on top. */
    active = false;

    private board: BoardView;
    private slots: Sprite[] = [];
    private trayViews: PieceView[] = [];
    private dragView: PieceView;
    private hintView: PieceView;
    private hand: Sprite;
    private starLayer: Node;
    private drag: Drag | null = null;
    private returning: { slot: number; x: number; y: number; since: number }[] = [];
    private appearAt = [0, 0, 0];
    private wobbleAt = [-9999, -9999, -9999];
    private flying: Flying[] = [];
    private hint: { slot: number; x: number; y: number; since: number } | null = null;
    private lastTouch = 0;
    private combo = 0;
    private lastCharge = 0;
    private sinceClear = 9;
    /** Moves in a row without a clear. Unlike `sinceClear` it starts at 0 on a new board. */
    private moved = 0;
    private clearing = false;
    /** The level is won, and its last gems are still in the air. */
    private winning = false;
    private hatching = false;
    private playable: boolean[] = [];
    /** A board nobody has seen yet: its tiles still have to tumble in. */
    private fresh = true;
    private trayPeek = { slot: -1, t: 0, next: 0 };

    constructor(parent: Node, private hud: Hud, private effects: Effects, effectsLayer: Node, private onHatch: () => void, private onRoundEnd: () => void, private onWin: () => void) {
        this.node = makeNode(parent, 'game');
        this.board = new BoardView(this.node, effects);
        for (let i = 0; i < 3; i++) this.slots.push(box(this.node, 30 * U, 29 * U, 6 * U, hex('#ffffff'), 112));
        for (let i = 0; i < 3; i++) this.trayViews.push(new PieceView(this.node, `slot${i}`));
        this.hintView = new PieceView(this.node, 'hint', true);
        this.hand = picture(this.node, 'hand', 15 * U);
        this.hand.node.active = false;
        this.dragView = new PieceView(this.node, 'drag', true);
        this.starLayer = makeNode(effectsLayer, 'flyingStars');
        input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.on(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
        input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        input.on(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
        this.layout();
        this.checkPlayable();
    }

    /** True while something is still playing out, so that screens do not cut it off. */
    get busy() { return !!this.drag || this.clearing || this.hatching || this.winning || Timeline.busy || this.board.blasting.length > 0 || this.flying.length > 0; }

    layout() {
        this.board.refresh();
        this.slots.forEach((s, i) => s.node.setPosition(Layout.slotX(i), Layout.slotY));
    }
    newBoard() { Save.newBoard(); this.reset(); }
    /** Shows whatever is in the save, for example after a change of board size. */
    showBoard() { this.reset(); }
    newRound() {
        Save.newRound();
        this.reset();
    }
    /** The free continue: the board blows up, the score stays. */
    continueRound() {
        Save.data.continued = 1;
        this.clearBoard();
    }
    private reset() {
        this.board.clear();
        this.effects.clear();
        Timeline.clear();
        this.flying.forEach(f => f.sprite.node.destroy());
        this.flying = [];
        this.returning = [];
        this.drag = this.hint = null;
        this.combo = this.moved = 0;
        this.sinceClear = 9;
        this.fresh = true;
        this.clearing = this.hatching = this.winning = false;
        Sound.setKey(0);
        this.hud.starsShown = Math.min(Save.data.stars, starsNeeded());
        Layout.refresh();
        this.layout();
        this.hud.layout();
        this.checkPlayable();
    }
    /** Called when the player comes back to the board. Finishes whatever was pending. */
    resume() {
        this.lastTouch = Timeline.now;
        this.hatching = false;
        if (Save.data.stars >= starsNeeded()) this.startHatch(0);
        else if (Save.levelWon) { if (!this.winning) this.win(); }
        else if (!canMove(Save.data.board, Layout.n, Save.data.tray)) this.stuck(500);
    }
    /** A phone call in the middle of a drag: the piece goes home. */
    letGo() { if (this.drag) this.sendHome(this.drag); }

    // ---------- Dragging ----------

    private point(e: EventTouch) { const p = e.getUILocation(); return { x: p.x - Layout.width / 2, y: p.y - Layout.height / 2 }; }

    private onTouchStart(e: EventTouch) {
        this.lastTouch = Timeline.now;
        this.hint = null;
        if (!this.active || this.drag || this.hatching) return;
        const { x, y } = this.point(e);
        if (y > Layout.trayTop + 2 * U) return;
        let slot = -1, near = 17 * U;
        for (let i = 0; i < 3; i++) {
            const d = Math.abs(Layout.slotX(i) - x);
            if (Save.data.tray[i] && d < near) { near = d; slot = i; }
        }
        if (slot < 0) return;
        this.returning = this.returning.filter(r => r.slot !== slot);
        this.drag = { slot, touch: e.getID() || 0, startX: x, startY: y, fingerX: x, fingerY: y, x, y, since: Timeline.now, moved: false, spot: null, tilt: 0, lastX: x, lastY: y, grow: 0 };
        Sound.play('pick');
        Sound.vibrate(12, 80);
    }
    private onTouchMove(e: EventTouch) {
        const d = this.drag;
        if (!d || (e.getID() || 0) !== d.touch) return;
        const { x, y } = this.point(e);
        d.fingerX = x;
        d.fingerY = y;
        this.lastTouch = Timeline.now;
        if (Math.hypot(x - d.startX, y - d.startY) > Layout.cell * 0.5) d.moved = true;
        this.followFinger(d);
    }
    private onTouchEnd(e: EventTouch) {
        const d = this.drag;
        if (!d || (e.getID() || 0) !== d.touch) return;
        this.lastTouch = Timeline.now;
        if (e.type === Input.EventType.TOUCH_END && d.spot) {
            this.drag = null;
            this.board.highlight = null;
            this.place(d.slot, d.spot.x, d.spot.y, d.x, d.y);
        } else {
            const blocked = e.type === Input.EventType.TOUCH_END && d.moved ? this.inTheWay(d) : [];
            this.sendHome(d, blocked.length > 0);
            this.board.refuse(blocked);
        }
    }
    /** The tiles under a piece that was let go where it does not fit. */
    private inTheWay(d: Drag): number[] {
        const s = SHAPES[Save.data.tray[d.slot]!.shape], o = Layout.cell, n = Layout.n;
        const x = Math.round((d.x - Layout.boardX) / o - s.w / 2), y = Math.round((Layout.boardY - d.y) / o - s.h / 2);
        if (x < 0 || y < 0 || x > n - s.w || y > n - s.h) return [];
        return s.cells.map(([i, j]) => (y + j) * n + x + i).filter(k => Save.data.board[k]);
    }
    private sendHome(d: Drag, refused = false) {
        this.drag = null;
        this.board.highlight = null;
        this.returning.push({ slot: d.slot, x: d.x, y: d.y, since: Timeline.now });
        Sound.play(refused ? 'nope' : 'back');
        if (refused) Sound.vibrate([14, 45, 14], 110);
    }

    /** The piece floats above the finger so the finger does not hide it, and snaps to the nearest legal spot. */
    private followFinger(d: Drag) {
        const s = SHAPES[Save.data.tray[d.slot]!.shape], o = Layout.cell, n = Layout.n;
        d.grow = smooth((Timeline.now - d.since) / 130);
        d.x = d.fingerX;
        d.y = d.fingerY + d.grow * (sys.isMobile ? o * 0.9 + s.h * o / 2 : o * 0.2);
        if (!d.moved) { d.spot = null; return; }
        const tx = (d.x - Layout.boardX) / o - s.w / 2, ty = (Layout.boardY - d.y) / o - s.h / 2;
        let best: { x: number; y: number } | null = null, near = n === 6 ? 1.05 : 0.95;
        for (let y = 0; y <= n - s.h; y++) for (let x = 0; x <= n - s.w; x++) {
            const far = Math.hypot(x - tx, y - ty);
            if (far < near && fits(Save.data.board, n, s, x, y)) { near = far; best = { x, y }; }
        }
        const same = best ? !!d.spot && d.spot.x === best.x && d.spot.y === best.y : !d.spot;
        if (same) return;
        d.spot = best;
        this.board.highlight = null;
        if (!best) return;
        const move = play(Save.data.board, n, s, best.x, best.y, 1);
        if (move.lines.length) {
            this.board.highlight = { cells: new Set(move.cleared), lines: move.lines };
            Sound.play('ready');
            Sound.vibrate([12, 30, 14], [70, 0, 120]);
        } else { Sound.play('tick'); Sound.vibrate(8, 45); }
    }

    // ---------- Placing and clearing ----------

    private place(slot: number, x: number, y: number, fromX: number, fromY: number) {
        const data = Save.data, piece = data.tray[slot]!, s = SHAPES[piece.shape], o = Layout.cell;
        const move = play(data.board, Layout.n, s, x, y, piece.color, piece.gem, piece.at), key = Math.min(this.combo, TOP_KEY);
        const cx = Layout.boardX + (x + s.w / 2) * o, cy = Layout.boardY - (y + s.h / 2) * o;
        data.board = move.board;
        data.tray[slot] = null;
        this.board.drop(move.placed, fromX - cx, fromY - cy);
        this.board.sink(U * (1.4 + s.cells.length * 0.22));
        this.board.wave(cx, cy, 0.05 + s.cells.length * 0.022, 55);
        Sound.play(`place${key}`);
        this.board.startle(move.placed);
        Sound.vibrate(18, 130);
        this.sinceClear++;
        this.moved = move.lines.length ? 0 : this.moved + 1;
        Timeline.after(55, () => move.placed.forEach(k => this.effects.land(Layout.cellX(k), Layout.cellY(k) - o * 0.42, piece.color)));
        if (move.lines.length) {
            this.combo = this.sinceClear <= COMBO_MOVES ? this.combo + 1 : 0;
            this.sinceClear = 0;
            this.explode(move);
        } else if (this.combo > 0 && this.sinceClear === COMBO_MOVES) {
            // The combo streak just went out: puff a little smoke along the top rim
            this.combo = 0;
            Sound.setKey(0);
            Sound.play('lost');
            if (!Effects.gentle) {
                for (let i = -1; i <= 1; i++) this.effects.smoke(i * 18 * U, Layout.boardY + 2 * U, 2, 0.45);
            }
        }
        if (Save.keepsScore || Save.pointsGoal) this.score(move);
        if (data.tray.every(p => !p)) {
            Save.dealTray(Math.max(0, COMBO_MOVES - this.sinceClear), this.moved);
            this.dealIn(200);
        }
        if (Save.levelWon) this.win();
        else if (!canMove(data.board, Layout.n, data.tray)) this.stuck(move.lines.length ? 1700 : 700);
        this.checkPlayable();
        Save.write();
    }
    /** A new board: tiles first, then the three pieces. Nothing here blocks the player. */
    private enter() {
        this.fresh = false;
        const ms = this.board.arrive();
        for (let t = 190; t < ms; t += 75) Timeline.after(t, () => Sound.play('tick', 0.7));
        this.dealIn(Math.min(ms, 450) * 0.6 + 100);
    }
    private dealIn(ms: number) {
        for (let i = 0; i < 3; i++) {
            this.appearAt[i] = Timeline.now + ms + i * 110;
            Timeline.after(ms + i * 110, () => {
                Sound.play(`deal${i}`);
                if (!Effects.gentle) this.effects.add('ring', { x: Layout.slotX(i), y: Layout.slotY, color: '#ffffff', size: 12 * U, life: 320 });
            });
        }
    }

    private score(move: Move) {
        const data = Save.data, lines = move.lines.length, before = data.score;
        const gain = points(move.placed.length, lines, this.combo, move.board.every(v => !v));
        Save.addPoints(gain);
        if (!lines) this.hud.pulseScore();
        else {
            let x = 0, y = 0;
            move.placed.forEach(k => { x += Layout.cellX(k) / move.placed.length; y += Layout.cellY(k) / move.placed.length; });
            const charge = this.lastCharge;
            Timeline.after(charge + 200, () => this.effects.gain(gain, x, y));
            // The points travel to where they are counted
            const count = clamp(2 + lines + this.combo, 3, 7), wait = 260;
            this.hud.waitForSparks(charge + wait + 620);
            for (let i = 0; i < count; i++) {
                const a = i / count * 6.283;
                this.flying.push({
                    x: x + Math.cos(a) * 9 * U, y: y + Math.sin(a) * 9 * U, at: Timeline.now + charge + i * 45, wait, size: 5 * U / 100, to: () => ({ ...this.hud.scoreSpot, size: 2.6 * U / 100 }),
                    landed: () => { this.hud.pulseScore(); Sound.play('tick', 0.6); }, sprite: this.flyingSprite('dot', 100, '#ffd43a'),
                });
            }
        }
        if (!data.target || before > data.target || data.score <= data.target) return;
        // The old record falls: once per round, after the shout has left
        Timeline.after(lines ? 1750 : 250, () => {
            this.effects.banner(T.newBest, Layout.boardCenterY + 14 * U);
            Sound.play('hatch');
            Sound.duckMusic(1.4);
            this.effects.confetti(0, Layout.boardCenterY, 80);
            this.board.cheer(2);
            for (let i = 0; i < 4; i++) Timeline.after(200 + i * 220, () => this.effects.firework(i));
        });
    }

    /** This move completes the level. */
    private decides(move: Move): boolean {
        if (!Save.adventure || !move.lines.length) return false;
        const got = Save.data.got.slice();
        move.clearedTiles.forEach(t => { if (gemOf(t)) got[gemOf(t) - 1]++; });
        return isWon(Save.level, got, Save.data.score + points(move.placed.length, move.lines.length, this.combo, move.board.every(v => !v)));
    }

    /** Every gem is home. Waits for the show to finish, then hands over to the winner's screen. */
    private win() {
        this.winning = true;
        if (this.flying.length || this.board.blasting.length || this.effects.shouting || !this.active) { Timeline.after(200, () => this.win()); return; }
        Timeline.after(250, () => {
            if (!this.active) { this.win(); return; }
            this.winning = false;
            this.letGo();
            this.onWin();
        });
    }

    /** No piece fits. On the easy board the game tidies up by itself, everywhere else it is over. */
    private stuck(ms: number) {
        if (this.clearing) return;
        this.clearing = true;
        Timeline.after(ms, () => (Save.keepsScore || Save.adventure ? this.endRound() : this.clearBoard()));
    }
    private endRound() {
        if (this.hatching || !this.active || this.flying.length || this.board.blasting.length || this.effects.shouting) { Timeline.after(300, () => this.endRound()); return; }
        // Show why first: every piece shakes its head
        for (let i = 0; i < 3; i++) if (Save.data.tray[i]) Timeline.after(i * 170, () => { this.wobbleAt[i] = Timeline.now; Sound.play('back'); });
        Sound.vibrate([25, 60, 25], 150);
        // Then the board gives up and dozes off
        Timeline.after(420, () => { this.board.doze(); Sound.play('lost'); });
        Timeline.after(1500, () => (this.active ? this.onRoundEnd() : this.endRound()));
    }

    /** The moment the whole game is about: the lines wake up, swell, glow white, then burst outwards from the last piece. */
    private explode(move: Move) {
        const now = Timeline.now, lines = move.lines.length, combo = this.combo, empty = Save.data.board.every(v => !v), final = this.decides(move), power = empty ? 5 : Math.max(final ? 4 : 0, powerOf(lines, combo)), key = Math.min(combo, TOP_KEY);
        let mx = 0, my = 0;
        move.placed.forEach(k => { mx += Layout.cellX(k) / move.placed.length; my += Layout.cellY(k) / move.placed.length; });
        const tiles = move.cleared.map((k, i) => ({ k, x: Layout.cellX(k), y: Layout.cellY(k), color: colorOf(move.clearedTiles[i]), gem: gemOf(move.clearedTiles[i]) }))
            .sort((a, b) => Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my));
        const light = power < 2, charge = this.lastCharge = final ? FINAL_CHARGE : chargeFor(power);
        const gap = lines > 1 ? 18 : light ? 20 : 30, end = charge + tiles.length * gap;
        tiles.forEach((t, i) => {
            this.board.blasting.push({ ...t, at: now + charge + i * gap, chargeFrom: now, power, swell: final ? FINAL_CHARGE - 160 : 0 });
            Timeline.after(charge + i * gap, () => Sound.play(`pop${Math.min(POPS - 1, key + note(i % 11))}`));
        });
        if (final) {
            // The deciding line: the music holds its breath, the camera leans in
            Sound.duckMusic(charge / 1000 - 0.1, 0);
            this.effects.focus(mx, my, charge);
            Timeline.after(charge - 380, () => Sound.play('charge'));
            Timeline.after(end + 420, () => this.board.cheer(2));
        } else Sound.play(light ? 'chargeShort' : 'charge');
        Timeline.after(end + 60, () => Sound.play(`line${empty ? 3 : clamp(Math.floor(power), 1, 3)}_${key}`));

        Timeline.after(charge, () => {
            Sound.play(`blast${empty ? 6 : Math.floor(power)}`);
            // Music and blast climb together, one semitone for every step of the combo
            Sound.setKey(key);
            if (light) Sound.duckMusic(0.3, 0.55); else Sound.duckMusic(empty ? 1.7 : 0.6 + power * 0.16);
            this.effects.blast(mx, my, power, tiles, this.board.wave);
            for (const line of move.lines) {
                const a = line[0], b = line[line.length - 1];
                this.effects.beam((Layout.cellX(a) + Layout.cellX(b)) / 2, (Layout.cellY(a) + Layout.cellY(b)) / 2, b - a >= Layout.n, power);
            }
            this.hud.bounceEgg();
        });

        const [shout, voice] = final || lines > 2 ? ['Unstoppable', 'unstoppable'] : lines === 2 ? ['Mega', 'mega']
            : combo > 1 && combo % 2 === 0 ? ['Fire', 'onfire'] : Math.random() < 0.5 ? ['Boom', 'boom'] : ['Kaboom', 'kaboom'];
        // A plain line speaks for itself. The first shout comes with the first combo
        const quiet = power <= 1;
        Timeline.after(charge + 170, () => {
            // Shout over the half of the board where nothing is exploding
            if (empty) this.effects.banner('ALL CLEAR!', Layout.boardCenterY);
            else if (!quiet) this.effects.shout(shout, combo > 0 ? combo + 1 : 0, Layout.boardY - (my < Layout.boardY - 44 * U ? 24 : 66) * U, power);
            if (!quiet) Timeline.after(120, () => Sound.say(empty ? 'unstoppable' : voice));
            if (power >= 3) {
                this.effects.confetti(Layout.left + 4 * U, Layout.boardY - 80 * U, 26, 0.5);
                this.effects.confetti(Layout.left + 96 * U, Layout.boardY - 80 * U, 26, -0.5);
            }
            if (empty) {
                this.effects.confetti(0, Layout.boardY - 50 * U, 90);
                for (let i = 0; i < 5; i++) Timeline.after(500 + i * 190, () => this.effects.firework(i));
            }
            this.hud.cheer();
        });

        if (Save.adventure) { if (!Save.pointsGoal) this.sendGems(tiles, now + charge, gap); return; }
        const first = Save.data.stars;
        Save.data.stars += lines;
        move.lines.forEach((line, i) => {
            const a = line[0], b = line[line.length - 1], index = first + i;
            this.flying.push({
                x: (Layout.cellX(a) + Layout.cellX(b)) / 2, y: (Layout.cellY(a) + Layout.cellY(b)) / 2, at: now + end + 420 + i * 130, wait: 520,
                size: Layout.cell * 0.62 / 58, to: () => ({ x: this.hud.starX(index), y: this.hud.starY, size: 2.7 * U / 58 }),
                landed: () => this.starLanded(index), sprite: this.flyingSprite('starFull', 160),
            });
        });
    }
    private flyingSprite(frame: string, w: number, color = '#ffffff') {
        const sprite = picture(this.starLayer, frame, w);
        paint(sprite, hex(color), 255);
        sprite.node.active = false;
        return sprite;
    }
    /** Adventure: gems counted at once, and seen flying to their counters. */
    private sendGems(tiles: { x: number; y: number; gem: number }[], from: number, gap: number) {
        const got = Save.data.got;
        let order = 0;
        tiles.forEach((t, i) => {
            if (!t.gem) return;
            const kind = t.gem - 1, count = ++got[kind], turn = order++;
            this.flying.push({
                x: t.x, y: t.y, at: from + i * gap, wait: 330 + turn * 60, size: Layout.cell * 0.95 / 100, to: () => ({ ...this.hud.gemSpot(kind), size: this.hud.gemSize / 100 }),
                landed: () => {
                    this.hud.showGems(kind, count);
                    Sound.bell(5 + turn);
                    Timeline.after(70, () => Sound.bell(7 + turn, 0.8));
                    this.effects.add('ring', { ...this.hud.gemSpot(kind), color: '#fff3b0', size: 9 * U, life: 380 });
                },
                sprite: this.flyingSprite(`gem${t.gem}`, 100),
            });
        });
    }

    /** The whole board blows up and play goes on. */
    private clearBoard() {
        if (this.hatching) { Timeline.after(500, () => this.clearBoard()); return; }
        this.letGo();
        this.board.awaken();
        const data = Save.data, now = Timeline.now, points: Point[] = [];
        Sound.say('cleanup');
        Sound.setKey(0);
        if (Save.adventure) data.tidied++;
        data.board.forEach((tile, k) => {
            if (!tile) return;
            const color = colorOf(tile);
            const i = points.length, ms = 900 + i * 34, p = { x: Layout.cellX(k), y: Layout.cellY(k), color };
            points.push(p);
            this.board.blasting.push({ ...p, k, gem: gemOf(tile), at: now + ms, chargeFrom: now + ms - 300, power: 1 });
            Timeline.after(ms, () => Sound.play(`pop${note(i % 11)}`));
        });
        const end = 900 + points.length * 34;
        Timeline.after(end, () => {
            Sound.play('blast3');
            Sound.duckMusic(1.3);
            this.effects.blast(0, Layout.boardCenterY, 3, points, this.board.wave);
            this.effects.confetti(0, Layout.boardCenterY, 60);
        });
        data.board = data.board.map(() => 0);
        Save.dealTray();
        for (let i = 0; i < 3; i++) this.appearAt[i] = now + end + 100 + i * 90;
        this.combo = 0;
        this.sinceClear = 9;
        this.checkPlayable();
        Save.write();
        Timeline.after(end + 100, () => { this.clearing = false; this.lastTouch = Timeline.now; });
    }

    private checkPlayable() {
        const prev = this.playable;
        this.playable = Save.data.tray.map((p, i) => {
            const ok = !!p && !!bestSpot(Save.data.board, Layout.n, SHAPES[p.shape]);
            if (p && prev[i] && !ok) this.wobbleAt[i] = Timeline.now;
            return ok;
        });
    }

    private startHatch(ms: number) {
        if (this.hatching) return;
        this.hatching = true;
        Timeline.after(ms, () => { this.letGo(); this.onHatch(); });
    }
    /** After the new friend has flown to the garden. */
    hatchDone() {
        this.hatching = false;
        this.hud.starsShown = Save.data.stars;
        this.hud.refresh();
        this.hud.pulseGarden();
        this.lastTouch = Timeline.now;
        Sound.bell(11);
        if (Save.data.friends % 12) return;
        // All twelve friends found
        Timeline.after(300, () => Sound.say('unstoppable'));
        for (let i = 0; i < 9; i++) Timeline.after(200 + i * 260, () => { Sound.play('firework'); this.effects.confetti(Layout.left + rand(10, 90) * U, Layout.top - rand(20, 80) * U, 26); });
    }

    // ---------- Every frame ----------

    update(dt: number) {
        const now = Timeline.now;
        if (this.fresh && this.active) this.enter();
        if (this.drag) this.followFinger(this.drag);
        const d = this.drag, held = d ? Save.data.tray[d.slot] : null;
        this.board.ghost = d && d.spot && held ? { piece: held, ...d.spot } : null;
        const comboOn = this.combo > 0 && this.sinceClear < COMBO_MOVES;
        this.board.fire = comboOn ? this.combo : 0;
        this.board.fireLeft = comboOn ? COMBO_MOVES - this.sinceClear : 0;
        this.board.update();
        this.updateTray(now);
        this.updateDrag(d, held, dt);
        this.updateHint(now);
        this.updateFlying(now);
    }

    private slotCell(p: Piece) { const s = SHAPES[p.shape]; return Math.min(Layout.cell * 0.56, 24.5 * U / Math.max(s.w, s.h), 9 * U); }

    private updateTray(now: number) {
        // While the player thinks, one of the pieces wakes up and hops: pick me
        if (now > this.trayPeek.next) {
            this.trayPeek = { slot: now - this.lastTouch > 1500 ? Math.floor(rand(0, 3)) : -1, t: now, next: now + rand(1800, 3200) };
            if (!this.playable[this.trayPeek.slot]) this.trayPeek.slot = -1;
        }
        for (let i = 0; i < 3; i++) {
            const p = Save.data.tray[i], view = this.trayViews[i], k = (now - this.appearAt[i]) / 1000;
            const heldHere = !!this.drag && this.drag.slot === i;
            if (!p || k <= 0 || heldHere) {
                paint(this.slots[i], hex('#ffffff'), heldHere ? 64 : 84);
                view.hide();
                continue;
            }
            paint(this.slots[i], hex(this.playable[i] ? '#ffffff' : '#3a4a66'), this.playable[i] ? 118 : 72);
            const small = this.slotCell(p), back = this.returning.find(r => r.slot === i);
            let x = Layout.slotX(i), y = Layout.slotY, size = small * (k > 0.7 ? 1 : 1 - Math.exp(-k * 9) * Math.cos(k * 17));
            if (k < 0.45 && !back) y -= 9 * U * Math.exp(-k * 12);
            const peek = this.trayPeek.slot === i ? (now - this.trayPeek.t) / 640 : 1, up = peek < 1 && !Effects.gentle ? Math.sin(Math.PI * peek) : 0;
            y += up * 1.6 * U;
            const w = now - this.wobbleAt[i];
            if (w < 500) x += Math.sin(w / 24) * U * 2 * Math.exp(-w / 130);
            if (back) {
                const q = smooth((now - back.since) / 240);
                x = back.x + (x - back.x) * q;
                y = back.y + (y - back.y) * q;
                size = Layout.cell + (small - Layout.cell) * q;
                if (q >= 1) { this.returning.splice(this.returning.indexOf(back), 1); this.wobbleAt[i] = now; Sound.play('tick'); }
            }
            view.show(p, peek < 1);
            view.place(x, y, Math.max(1, size), this.playable[i] ? 1 : 0.4);
        }
    }

    /** Position follows the finger exactly. Only tilt and stretch lag behind. */
    private updateDrag(d: Drag | null, p: Piece | null, dt: number) {
        if (!d || !p) { this.dragView.hide(); return; }
        const s = SHAPES[p.shape], o = Layout.cell, small = this.slotCell(p), sec = Math.max(dt, 0.008), t = Timeline.now - d.since;
        const vx = (d.x - d.lastX) / sec, vy = (d.y - d.lastY) / sec, span = Math.min(Layout.width, 100 * U);
        d.lastX = d.x;
        d.lastY = d.y;
        d.tilt += (clamp(vx / (span * 3.5), -1, 1) * 0.3 - d.tilt) * Math.min(1, sec * 14);
        const calm = Effects.gentle, tilt = calm ? 0 : d.tilt, bounce = 0.2 * Math.exp(-t / 110) * Math.sin(t / 34), size = (small + (o - small) * d.grow) * 1.03;
        this.dragView.show(p, true);
        this.dragView.place(d.x, d.y, size);
        this.dragView.node.setScale(size / 100 * (1 + bounce + Math.abs(tilt) * 0.18), size / 100 * (1 - bounce * 0.6 - Math.abs(tilt) * 0.1));
        this.dragView.node.angle = -tilt * 57.3;
        if (!calm && d.moved && Math.hypot(vx, vy) > span * 1.1 && Math.random() < 0.5) {
            this.effects.add('star', { x: d.x + rand(-0.5, 0.5) * s.w * o, y: d.y + rand(-0.5, 0.5) * s.h * o, vx: -vx * 0.08, vy: -vy * 0.08, color: COLORS[p.color][0], size: o * 0.2, life: 420, angle: rand(0, 6) });
        }
    }

    /** A hand that shows a good move, for players who cannot read. */
    private updateHint(now: number) {
        const data = Save.data;
        if (!this.hint && this.active && !this.busy && now - this.lastTouch > (Save.fresh && !data.friends && !data.stars ? 1400 : 8000)) {
            let best = -1;
            data.tray.forEach((p, slot) => {
                const spot = p && bestSpot(data.board, Layout.n, SHAPES[p.shape]);
                if (spot && spot.score > best) { best = spot.score; this.hint = { slot, x: spot.x, y: spot.y, since: now }; }
            });
        }
        const h = this.hint, p = h && data.tray[h.slot], t = h ? (now - h.since) % 2600 : 0, alpha = Math.min(1, t / 250, (2300 - t) / 300);
        if (h && (!p || now - h.since > 7800)) { this.hint = null; this.lastTouch = now; }
        const visible = !!this.hint && !!p && alpha > 0 && this.active;
        this.hand.node.active = visible;
        if (!visible) { this.hintView.hide(); return; }
        const s = SHAPES[p!.shape], o = Layout.cell, go = smooth((t - 450) / 1000), small = this.slotCell(p!), size = small + (o - small) * smooth((t - 450) / 300);
        const x0 = Layout.slotX(h!.slot), y0 = Layout.slotY, x1 = Layout.boardX + (h!.x + s.w / 2) * o, y1 = Layout.boardY - (h!.y + s.h / 2) * o;
        const x = x0 + (x1 - x0) * go, y = y0 + (y1 - y0) * go;
        if (go > 0) { this.hintView.show(p!, true); this.hintView.place(x, y, size, alpha * 0.75); } else this.hintView.hide();
        this.hand.node.setPosition(x + 15 * U * 0.17, y - 8.75 * U - (go > 0 ? s.h * size * 0.3 : 0));
        opacityOf(this.hand.node).opacity = alpha * 255;
    }

    /** Stars and gems pop up big, wait a moment, then fly in an arc to where they are counted. */
    private updateFlying(now: number) {
        this.flying = this.flying.filter(f => {
            const k = now - f.at;
            if (k < 0) return true;
            const show = smooth(k / 260), b = smooth((k - f.wait) / 620), { x: tx, y: ty, size: small } = f.to();
            if (b >= 1) { f.sprite.node.destroy(); f.landed(); return false; }
            const mx = (f.x + tx) / 2 + (f.x < 0 ? -22 : 22) * U, my = (f.y + ty) / 2;
            const x = (1 - b) ** 2 * f.x + 2 * b * (1 - b) * mx + b * b * tx, y = (1 - b) ** 2 * f.y + 2 * b * (1 - b) * my + b * b * ty;
            const size = (f.size + (small - f.size) * b) * show, node = f.sprite.node;
            node.active = true;
            node.setPosition(x, y);
            node.setScale(size, size);
            node.angle = -b * 360;
            if (b > 0 && Math.random() < 0.5) this.effects.add('star', { x, y, color: '#fff3b0', size: 2.4 * U, life: 420 });
            return true;
        });
    }
    private starLanded(index: number) {
        this.hud.starsShown = Math.min(index + 1, starsNeeded());
        this.hud.refresh();
        this.hud.bounceEgg();
        const step = 8 + Math.min(4, index);
        Sound.bell(step);
        Timeline.after(80, () => Sound.bell(step + 2, 0.8));
        this.effects.add('ring', { x: this.hud.starX(index), y: this.hud.starY, color: '#ffe27a', size: 7 * U, life: 380 });
        if (this.hud.starsShown >= starsNeeded()) this.startHatch(650);
    }
}
