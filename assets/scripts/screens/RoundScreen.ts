import { Label, Node, Sprite, tween, UITransform, Vec3 } from 'cc';
import { box, crown, friendFrame, hex, makeNode, onTap, opacityOf, picture, resizeBox, text, U } from '../core/Kit';
import { Layout } from '../core/Layout';
import { Save } from '../core/Save';
import { Sound } from '../core/Sound';
import { formatNumber, T } from '../core/Text';
import { Timeline } from '../core/Timeline';
import { Effects } from '../game/Effects';
import { hop } from '../game/Hud';
import { Screen } from './Screen';

const WIDTH = 84 * U, COUNT_SECONDS = 0.9;

/** No room left, on the 8x8 board or in a level: how far it got, then one free continue or a fresh start. */
export class RoundScreen extends Screen {
    private record = false;
    /** How much of the score has been counted, 0 to 1. */
    private counted = 0;
    private shownValue = -1;
    private nextTick = 0;
    /** Taps before this moment are ignored: the last move often ends in a hasty extra tap. */
    private deafUntil = 0;
    private number!: Label;
    private bestRow!: Node;
    private friend!: Node;

    constructor(parent: Node, private effects: Effects, private onContinue: () => void, private onNew: () => void) { super(parent, 'round'); }

    open() {
        this.record = Save.keepsScore && Save.data.score > Save.data.target;
        this.counted = this.nextTick = 0;
        this.shownValue = -1;
        this.deafUntil = Timeline.now + 700;
        this.appear(0.22);
        Sound.play('hatch', 0.6);
    }

    protected build() {
        const data = Save.data, level = Save.adventure, goal = level ? Save.pointsGoal : 0, mayContinue = !data.continued, tall = (mayContinue ? 88 : 68.5) * U, top = tall / 2 - 8 * U, calm = Effects.gentle;
        resizeBox(box(this.node, 64, 64, 8, hex('#101a4a'), 175), Layout.width + 40, Layout.height + 40, 8);
        this.friend = makeNode(this.node, 'friend', 0, top - 1.5 * U);
        const size = 32 * U;
        picture(this.friend, data.friends ? friendFrame(data.friends - 1) : 'ga0', size).node.setPosition(0, size * 245 / 220 / 2);
        const panel = makeNode(this.node, 'panel', 0, -8 * U);
        box(panel, WIDTH, tall + 1.4 * U, 7 * U, hex('#e2b56c')).node.setPosition(0, -0.7 * U);
        box(panel, WIDTH, tall, 7 * U, hex('#fffaf0'));

        if (!calm) {
            panel.setPosition(0, -16 * U);
            panel.setScale(0.84, 0.84);
            tween(panel).to(0.32, { position: new Vec3(0, -8 * U), scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
            this.friend.setPosition(0, top - 9 * U);
            this.friend.setScale(0.4, 0.4);
            tween(this.friend).delay(0.14).to(0.3, { position: new Vec3(0, top - 1.5 * U), scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
        }

        let y = tall / 2 - 9.5 * U;
        text(panel, this.record ? T.newBest : level ? `${T.level} ${data.level + 1}: ${T.roundOver}` : T.roundOver, 7 * U, hex(this.record ? '#d9480f' : '#4a3524')).node.setPosition(0, y);
        y -= 15.5 * U;
        this.number = text(panel, '', 16 * U, hex('#ff5a2e'));
        this.number.node.setPosition(0, y);
        this.number.node.active = !level || goal > 0;
        this.shownValue = -1;
        this.showNumber();
        if (level && !goal) this.gemsRow(makeNode(panel, 'gems', 0, y - 3 * U));
        y -= 13.5 * U;
        this.bestRow = makeNode(panel, 'bestRow', 0, y);
        if (goal) text(this.bestRow, `/ ${formatNumber(goal)}`, 6 * U, hex('#8a5a1c'));
        else if (!level) {
            const best = text(this.bestRow, formatNumber(data.best), 6 * U, hex('#8a5a1c')), w = formatNumber(data.best).length * 3.5 * U;
            best.node.setPosition(4 * U, 0);
            crown(this.bestRow, 7 * U).setPosition(-w / 2 - 2 * U, 0);
        }

        y -= 15.5 * U;
        let delay = 0.22;
        if (mayContinue) {
            const { node: b, face, top: cap } = this.button(panel, 'continue', 19 * U, '#ff7a1a', '#c94f08', () => this.leave(this.onContinue));
            b.setPosition(0, y);
            text(cap, T.goOn, 7 * U, hex('#ffffff')).node.setPosition(0, 3 * U);
            text(cap, level ? T.goOnLevel : T.goOnNote, 3.6 * U, hex('#ffffff')).node.setPosition(0, -4.6 * U);
            // Entrance and pulse run on a child node so they never fight onTap's scale handling
            const pulse = calm ? 1.015 : 1.035;
            const idle = tween<Node>().to(0.65, { scale: new Vec3(pulse, pulse, 1) }, { easing: 'sineInOut' }).to(0.65, { scale: new Vec3(1, 1, 1) }, { easing: 'sineInOut' });
            if (calm) {
                tween(face).delay(1.2).repeatForever(idle).start();
            } else {
                face.setScale(0.76, 0.76);
                const o = opacityOf(face);
                o.opacity = 0;
                tween(o).delay(delay).to(0.18, { opacity: 255 }).start();
                tween(face).delay(delay).to(0.26, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).delay(0.72).repeatForever(idle).start();
            }
            y -= 19.5 * U;
            delay += 0.08;
        }
        const { node: n, face: newFace, top: newCap } = this.button(panel, 'newGame', 15 * U, mayContinue ? '#f3e3c6' : '#2f9e5f', mayContinue ? '#d8bf92' : '#1f7544', () => this.leave(this.onNew));
        n.setPosition(0, y);
        text(newCap, level ? T.retry : T.newGame, 6 * U, hex(mayContinue ? '#4a3524' : '#ffffff')).node.setPosition(0, 0);
        this.popButton(newFace, delay);
    }
    /** The gems of the level, each with how many are still missing. */
    private gemsRow(row: Node) {
        const left = Save.gemsLeft;
        left.forEach((n, i) => {
            const x = (i - (left.length - 1) / 2) * 20 * U;
            picture(row, `gem${i + 1}`, 13 * U).node.setPosition(x, 4 * U);
            if (n) text(row, String(n), 7 * U, hex('#4a3524')).node.setPosition(x, -7 * U);
            else picture(row, 'done', 9 * U).node.setPosition(x, -7 * U);
        });
    }
    private popButton(face: Node, delay: number) {
        if (Effects.gentle) return;
        face.setScale(0.76, 0.76);
        const o = opacityOf(face);
        o.opacity = 0;
        tween(o).delay(delay).to(0.18, { opacity: 255 }).start();
        tween(face).delay(delay).to(0.26, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
    }
    private button(parent: Node, name: string, h: number, color: string, edge: string, tapped: () => void): { node: Node; face: Node; top: Node } {
        const n = makeNode(parent, name), w = WIDTH - 12 * U;
        n.getComponent(UITransform)!.setContentSize(w, h);
        const face = makeNode(n, 'face');
        const under: Sprite = box(face, w, h, 5 * U, hex(edge));
        under.node.setPosition(0, -1.1 * U);
        const top = makeNode(face, 'top');
        box(top, w, h, 5 * U, hex(color));
        const press = (down: boolean) => top.setPosition(0, down ? -0.9 * U : 0);
        n.on(Node.EventType.TOUCH_START, () => press(true));
        n.on(Node.EventType.TOUCH_CANCEL, () => press(false));
        n.on(Node.EventType.TOUCH_END, () => press(false));
        onTap(n, () => { if (Timeline.now > this.deafUntil) tapped(); });
        return { node: n, face, top };
    }
    private showNumber() {
        const eased = 1 - (1 - this.counted) ** 2.6;
        const value = Math.round(Save.data.score * eased);
        if (value === this.shownValue) return;
        this.shownValue = value;
        const s = formatNumber(value), k = Math.min(1, 76 / (s.length * 9.6));
        this.number.string = s;
        this.number.node.setScale(k, k);
    }

    update(dt: number) {
        if (this.counted >= 1 || Timeline.now < this.deafUntil - 400) return;
        this.counted = Save.data.score > 0 ? Math.min(1, this.counted + dt / COUNT_SECONDS) : 1;
        this.showNumber();
        this.nextTick -= dt;
        if (this.nextTick <= 0 && Save.data.score > 0) {
            this.nextTick = 0.055 + this.counted * 0.065;
            Sound.play('tick');
        }
        if (this.counted < 1) return;
        const n = this.number.node, k = n.scale.x;
        tween(n).to(0.1, { scale: new Vec3(k * 1.22, k * 1.22, 1) }, { easing: 'sineOut' }).to(0.22, { scale: new Vec3(k, k, 1) }, { easing: 'backOut' }).start();
        Sound.bell(12);
        hop(this.friend, this.record ? 3 : 1, 6 * U);
        if (!this.record) return;
        tween(this.bestRow).to(0.12, { scale: new Vec3(1.24, 1.24, 1) }, { easing: 'sineOut' }).to(0.24, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
        this.effects.add('ring', { x: 0, y: 10 * U, color: '#ffd43a', size: 32 * U, life: 480 });
        Sound.play('blast3');
        Sound.say('unstoppable');
        Timeline.after(1150, () => { if (this.isOpen) Sound.laugh('joy'); });
        this.effects.confetti(0, 20 * U, 90);
        for (let i = 0; i < 4; i++) Timeline.after(250 + i * 260, () => { if (this.isOpen) this.effects.firework(i); });
    }

    private leave(next: () => void) {
        this.deafUntil = Infinity;
        Sound.play('tap');
        Sound.vibrate(30);
        this.close();
        next();
    }
}
