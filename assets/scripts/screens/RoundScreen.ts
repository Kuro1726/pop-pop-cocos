import { Label, Node, Sprite, tween, UITransform, Vec3 } from 'cc';
import { box, crown, friendFrame, hex, makeNode, onTap, picture, resizeBox, text, U } from '../core/Kit';
import { Layout } from '../core/Layout';
import { Save } from '../core/Save';
import { Sound } from '../core/Sound';
import { formatNumber, T } from '../core/Text';
import { Timeline } from '../core/Timeline';
import { Effects } from '../game/Effects';
import { hop } from '../game/Hud';
import { Screen } from './Screen';

const WIDTH = 84 * U, COUNT_SECONDS = 0.9;

/** End of a round on the 8x8 board: the score counts up, then one free continue or a new game. */
export class RoundScreen extends Screen {
    private record = false;
    /** How much of the score has been counted, 0 to 1. */
    private counted = 0;
    private nextTick = 0;
    /** Taps before this moment are ignored: the last move often ends in a hasty extra tap. */
    private deafUntil = 0;
    private number!: Label;
    private friend!: Node;

    constructor(parent: Node, private effects: Effects, private onContinue: () => void, private onNew: () => void) { super(parent, 'round'); }

    open() {
        this.record = Save.data.score > Save.data.target;
        this.counted = this.nextTick = 0;
        this.deafUntil = Timeline.now + 700;
        this.appear(0.25);
        Sound.play('hatch', 0.6);
    }

    protected build() {
        const data = Save.data, mayContinue = !data.continued, tall = (mayContinue ? 88 : 68.5) * U, top = tall / 2 - 8 * U;
        resizeBox(box(this.node, 64, 64, 8, hex('#101a4a'), 175), Layout.width + 40, Layout.height + 40, 8);
        this.friend = makeNode(this.node, 'friend', 0, top - 1.5 * U);
        const size = 32 * U;
        picture(this.friend, data.friends ? friendFrame(data.friends - 1) : 'ga0', size).node.setPosition(0, size * 245 / 220 / 2);
        const panel = makeNode(this.node, 'panel', 0, -8 * U);
        box(panel, WIDTH, tall + 1.4 * U, 7 * U, hex('#e2b56c')).node.setPosition(0, -0.7 * U);
        box(panel, WIDTH, tall, 7 * U, hex('#fffaf0'));

        let y = tall / 2 - 9.5 * U;
        text(panel, this.record ? T.newBest : T.roundOver, 7 * U, hex(this.record ? '#d9480f' : '#4a3524')).node.setPosition(0, y);
        y -= 15.5 * U;
        this.number = text(panel, '', 16 * U, hex('#ff5a2e'));
        this.number.node.setPosition(0, y);
        this.showNumber();
        y -= 13.5 * U;
        const best = text(panel, formatNumber(data.best), 6 * U, hex('#8a5a1c')), w = formatNumber(data.best).length * 3.5 * U;
        best.node.setPosition(4 * U, y);
        crown(panel, 7 * U).setPosition(-w / 2 - 2 * U, y);

        y -= 15.5 * U;
        if (mayContinue) {
            const b = this.button(panel, 'continue', 19 * U, '#ff7a1a', '#c94f08', () => this.leave(this.onContinue));
            b.setPosition(0, y);
            text(b, T.goOn, 7 * U, hex('#ffffff')).node.setPosition(0, 3 * U);
            text(b, T.goOnNote, 3.6 * U, hex('#ffffff')).node.setPosition(0, -4.6 * U);
            tween(b).delay(1.2).repeatForever(tween<Node>().to(0.65, { scale: new Vec3(1.03, 1.03, 1) }, { easing: 'sineInOut' }).to(0.65, { scale: new Vec3(1, 1, 1) }, { easing: 'sineInOut' })).start();
            y -= 19.5 * U;
        }
        const n = this.button(panel, 'newGame', 15 * U, mayContinue ? '#f3e3c6' : '#2f9e5f', mayContinue ? '#d8bf92' : '#1f7544', () => this.leave(this.onNew));
        n.setPosition(0, y);
        text(n, T.newGame, 6 * U, hex(mayContinue ? '#4a3524' : '#ffffff')).node.setPosition(0, 0);
    }
    private button(parent: Node, name: string, h: number, color: string, edge: string, tapped: () => void): Node {
        const n = makeNode(parent, name), w = WIDTH - 12 * U;
        n.getComponent(UITransform)!.setContentSize(w, h);
        const under: Sprite = box(n, w, h, 5 * U, hex(edge));
        under.node.setPosition(0, -1.1 * U);
        box(n, w, h, 5 * U, hex(color));
        onTap(n, () => { if (Timeline.now > this.deafUntil) tapped(); });
        return n;
    }
    private showNumber() {
        const s = formatNumber(Math.round(Save.data.score * this.counted)), k = Math.min(1, 76 / (s.length * 9.6));
        this.number.string = s;
        this.number.node.setScale(k, k);
    }

    update(dt: number) {
        if (this.counted >= 1 || Timeline.now < this.deafUntil - 400) return;
        this.counted = Math.min(1, this.counted + dt / COUNT_SECONDS);
        this.showNumber();
        this.nextTick -= dt;
        if (this.nextTick <= 0) { this.nextTick = 0.07; Sound.play('tick'); }
        if (this.counted < 1) return;
        const n = this.number.node, k = n.scale.x;
        tween(n).to(0.1, { scale: new Vec3(k * 1.2, k * 1.2, 1) }, { easing: 'sineOut' }).to(0.22, { scale: new Vec3(k, k, 1) }, { easing: 'backOut' }).start();
        Sound.play('star5');
        hop(this.friend, this.record ? 3 : 1, 6 * U);
        if (!this.record) return;
        Sound.play('blast3');
        Sound.say('unstoppable');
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
