import { Node, tween, UITransform, Vec3 } from 'cc';
import { box, friendFrame, hex, makeNode, onTap, picture, resizeBox, text, U } from '../core/Kit';
import { Layout } from '../core/Layout';
import { LEVELS, starsFor } from '../core/Levels';
import { Save } from '../core/Save';
import { Sound } from '../core/Sound';
import { T } from '../core/Text';
import { Timeline } from '../core/Timeline';
import { Effects } from '../game/Effects';
import { hop } from '../game/Hud';
import { Screen } from './Screen';

const WIDTH = 84 * U;

/** A finished level: up to three stars drop in one by one, then one big button. They also feed the egg. */
export class WinScreen extends Screen {
    /** Taps before this moment are ignored: the last move often ends in a hasty extra tap. */
    private deafUntil = 0;
    private friend!: Node;

    constructor(parent: Node, private effects: Effects, private onNext: () => void, private onMap: () => void) { super(parent, 'win'); }

    open() {
        this.deafUntil = Timeline.now + 700;
        this.appear(0.2);
        Sound.setKey(0);
        Sound.duckMusic(1.9);
        Sound.play('win');
        Timeline.after(1100, () => { if (this.isOpen) Sound.laugh(); });
        this.effects.confetti(0, 10 * U, 90);
        const stars = starsFor(Save.data.tidied);
        for (let i = 0; i < stars; i++) Timeline.after(350 + i * 300, () => {
            if (!this.isOpen) return;
            Sound.bell(5 + i * 2);
            Sound.vibrate(20, 120 + i * 60);
            this.effects.add('ring', { x: (i - 1) * 23 * U, y: 0, color: '#ffd43a', size: 15 * U, life: 420 });
        });
        Timeline.after(500, () => { if (this.isOpen) hop(this.friend, stars, 6 * U); });
        if (stars === 3) for (let i = 0; i < 4; i++) Timeline.after(1300 + i * 240, () => { if (this.isOpen) this.effects.firework(i); });
    }

    protected build() {
        const { friends, level, tidied } = Save.data, tall = 78 * U, stars = starsFor(tidied), calm = Effects.gentle, landed = Timeline.now > this.deafUntil + 600;
        resizeBox(box(this.node, 64, 64, 8, hex('#101a4a'), 160), Layout.width + 40, Layout.height + 40, 8);
        const panel = makeNode(this.node, 'panel', 0, -6 * U), size = 36 * U;
        this.friend = makeNode(panel, 'friend', 0, tall / 2 - 1.5 * U);
        picture(this.friend, friendFrame(Math.max(0, friends - 1)), size).node.setPosition(0, size * 245 / 220 / 2);
        box(panel, WIDTH, tall + 1.4 * U, 7 * U, hex('#e2b56c')).node.setPosition(0, -0.7 * U);
        box(panel, WIDTH, tall, 7 * U, hex('#fffaf0'));
        text(panel, `${T.level} ${level + 1}`, 8 * U, hex('#4a3524')).node.setPosition(0, tall / 2 - 8.5 * U);
        for (let i = 0; i < 3; i++) {
            const x = (i - 1) * 23 * U, y = 5 * U + (i === 1 ? 2 * U : 0), w = (i === 1 ? 25 : 21) * U * 160 / 116;
            picture(panel, 'starEmpty', w).node.setPosition(x, y);
            if (i >= stars) continue;
            const star = picture(panel, 'starFull', w).node;
            star.setPosition(x, y);
            if (landed || calm) continue;
            star.setScale(0, 0);
            tween(star).delay(0.3 + i * 0.3).to(0.01, { scale: new Vec3(2.2, 2.2, 1) }).to(0.16, { scale: new Vec3(0.86, 0.86, 1) }, { easing: 'quadIn' }).to(0.16, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
        }
        const next = this.button(panel, 'next', 50 * U, '#2f9e5f', '#1f7544', () => this.leave(this.onNext));
        next.node.setPosition(12 * U, -25 * U);
        text(next.top, level + 1 < LEVELS.length ? T.next : T.map, 8.5 * U, hex('#ffffff'));
        const map = this.button(panel, 'map', 20 * U, '#f3e3c6', '#d8bf92', () => this.leave(this.onMap));
        map.node.setPosition(-26 * U, -25 * U);
        gridIcon(map.top, 10 * U, '#a0672f');
        if (calm) return;
        tween(next.face).delay(1.4).repeatForever(tween<Node>().to(0.6, { scale: new Vec3(1.05, 1.05, 1) }, { easing: 'sineInOut' }).to(0.6, { scale: new Vec3(1, 1, 1) }, { easing: 'sineInOut' })).start();
        if (landed) return;
        panel.setScale(0.84, 0.84);
        tween(panel).to(0.32, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
    }
    private button(parent: Node, name: string, w: number, color: string, edge: string, tapped: () => void) {
        const node = makeNode(parent, name), h = 19 * U;
        node.getComponent(UITransform)!.setContentSize(w, h);
        const face = makeNode(node, 'face');
        box(face, w, h, 5 * U, hex(edge)).node.setPosition(0, -1.1 * U);
        const top = makeNode(face, 'top');
        box(top, w, h, 5 * U, hex(color));
        onTap(node, () => { if (Timeline.now > this.deafUntil) tapped(); });
        return { node, face, top };
    }
    private leave(next: () => void) {
        this.deafUntil = Infinity;
        Sound.play('tap');
        Sound.vibrate(30);
        this.close();
        next();
    }
}

/** Four little squares: the way to the list of levels. */
export function gridIcon(parent: Node, w: number, color: string) {
    for (let i = 0; i < 4; i++) box(parent, w * 0.44, w * 0.44, w * 0.12, hex(color)).node.setPosition((i % 2 - 0.5) * w * 0.56, (i > 1 ? -0.5 : 0.5) * w * 0.56);
}
