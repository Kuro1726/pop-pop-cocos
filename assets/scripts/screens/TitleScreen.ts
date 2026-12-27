import { Node, tween, UITransform, Vec3 } from 'cc';
import { box, crown, friendFrame, hex, makeNode, onTap, opacityOf, picture, text, U } from '../core/Kit';
import { Layout } from '../core/Layout';
import { Save } from '../core/Save';
import { Sound } from '../core/Sound';
import { formatNumber } from '../core/Text';
import { Effects } from '../game/Effects';
import { Screen } from './Screen';

/** POP POP! falls in letter by letter, three friends bounce, one big button. No reading needed. */
export class TitleScreen extends Screen {
    private leaving = false;
    private picked: { size: number; on: Node; off: Node }[] = [];

    constructor(parent: Node, private effects: Effects, private onPlay: () => void, private onSize: (size: number) => void) { super(parent, 'title'); }

    open() { this.leaving = false; this.appear(0); }

    protected build() {
        const { height, pixel } = Layout, playSize = Math.min(34 * U, 210 * pixel), palW = 25 * U, palH = palW * 245 / 220;
        // The board choice sits under the play button, or beside it on a wide window
        const wide = Layout.width > 150 * U, choiceW = 36 * U, choiceH = Math.max(15 * U, 48 * pixel), bottom = -height * (wide ? 0.44 : 0.465);
        const playY = bottom + playSize / 2 + (wide ? 0 : choiceH + 3.5 * U), palY = playY + playSize / 2 + height * 0.03;
        this.buildLetters((height / 2 - Math.max(80 * pixel, height * 0.1) + palY + palH) / 2);

        [2, 1, 3].forEach((back, i) => {
            const pivot = makeNode(this.node, 'friend', (i - 1) * 24 * U, palY);
            const frame = Save.data.friends >= back ? friendFrame(Save.data.friends - back) : ['meo0', 'ga0', 'tho0'][back - 1];
            picture(pivot, frame, palW).node.setPosition(0, palH / 2);
            const at = (d: number, sx: number, sy: number, up: number) => tween<Node>().to(d, { scale: new Vec3(sx, sy, 1), position: new Vec3((i - 1) * 24 * U, palY + up) }, { easing: 'sineInOut' });
            tween(pivot).delay(i * 0.5).repeatForever(tween<Node>().sequence(at(0.27, 1.1, 0.88, 0), at(0.55, 0.95, 1.06, palH * 0.24), at(0.45, 1.06, 0.94, 0), at(0.23, 1, 1, 0))).start();
        });

        // Extra room around the button, because small fingers miss
        const button = makeNode(this.node, 'play', 0, playY), k = playSize / 268;
        button.getComponent(UITransform)!.setContentSize(playSize * 1.25, playSize * 1.25);
        const face = picture(button, 'play', 280 * k).node;
        tween(face).repeatForever(tween<Node>().to(0.65, { scale: new Vec3(1.07, 1.07, 1) }, { easing: 'sineInOut' }).to(0.65, { scale: new Vec3(1, 1, 1) }, { easing: 'sineInOut' })).start();
        onTap(button, () => this.play(playY));

        this.picked = [];
        [6, 8].forEach((size, i) => {
            const side = i ? 1 : -1, x = side * (wide ? playSize * 0.625 + 3 * U + choiceW / 2 : choiceW / 2 + 2 * U);
            this.buildChoice(size, x, wide ? playY : bottom + choiceH / 2, choiceW, choiceH);
        });
        this.showSize();
    }

    /** One of the two boards to pick from: smiling tiles for the easy one, the crown and the best score for the other. */
    private buildChoice(size: number, x: number, y: number, w: number, h: number) {
        const n = makeNode(this.node, `size${size}`, x, y), k = h / (15 * U), radius = 4.5 * U * k;
        n.getComponent(UITransform)!.setContentSize(w, h);
        const off = makeNode(n, 'off'), on = makeNode(n, 'on');
        box(off, w, h, radius, hex('#ffffff'), 150);
        box(on, w, h, radius, hex('#b56f16')).node.setPosition(0, -0.8 * U);
        box(on, w, h, radius, hex('#ffd452'));
        text(n, `${size}×${size}`, 6 * U * k, hex('#4a3524')).node.setPosition(0, 2.9 * U * k);
        const low = -3.6 * U * k;
        if (size === 6) [1, 3, 4].forEach((c, i) => picture(n, `tile${c}b`, 5.4 * U * k).node.setPosition((i - 1) * 5.8 * U * k, low));
        else {
            const best = Save.data.best ? formatNumber(Save.data.best) : '', half = best.length * 1.2 * U * k;
            crown(n, 5 * U * k).setPosition(best ? -half - 0.6 * U * k : 0, low);
            if (best) text(n, best, 4.2 * U * k, hex('#7a4a12')).node.setPosition(2.9 * U * k, low);
        }
        this.picked.push({ size, on, off });
        onTap(n, () => {
            if (this.leaving || Save.data.size === size) return;
            Sound.play('place3');
            Sound.vibrate(20);
            this.onSize(size);
            this.showSize();
        });
    }
    showSize() { this.picked.forEach(p => { p.on.active = Save.data.size === p.size; p.off.active = !p.on.active; }); }

    private buildLetters(centerY: number) {
        const size = 22 * U, gapX = 1.6 * U, gapY = 2.5 * U, drop = Layout.height * 0.7;
        let i = 0;
        [3, 4].forEach((count, row) => {
            for (let c = 0; c < count; c++) {
                const x = (c - (count - 1) / 2) * (size + gapX), y = centerY + (row ? -1 : 1) * (size + gapY) / 2 - size / 2;
                const pivot = makeNode(this.node, 'letter', x, y + drop), n = i++;
                picture(pivot, `letter${n}`, 200 * size / 184).node.setPosition(0, size / 2 - 0.09 * size);
                const at = (d: number, sx: number, sy: number, up: number, easing: any = 'sineInOut') => tween<Node>().to(d, { scale: new Vec3(sx, sy, 1), position: new Vec3(x, y + up) }, { easing });
                const idle = tween<Node>().sequence(at(0.24, 1.08, 0.9, 0), at(0.24, 0.96, 1.05, size * 0.09), at(0.24, 1, 1, 0), tween<Node>().delay(1.68));
                tween(pivot).delay(n * 0.09).to(0.34, { position: new Vec3(x, y) }, { easing: 'quadIn' })
                    .call(() => Sound.play(`place${n % 7}`, 0.35))
                    .then(at(0.07, 1.18, 0.78, 0, 'quadOut')).then(at(0.12, 0.95, 1.06, size * 0.06)).then(at(0.09, 1, 1, 0))
                    .delay(0.4).repeatForever(idle).start();
            }
        });
    }

    private play(y: number) {
        if (this.leaving) return;
        this.leaving = true;
        Sound.play('blast1');
        Sound.vibrate([60, 20, 40]);
        this.effects.confetti(0, y, 60);
        this.effects.add('ring', { x: 0, y, size: 40 * U, life: 420 });
        this.effects.shake(2, 320);
        tween(opacityOf(this.node)).to(0.32, { opacity: 0 }, { easing: 'quadIn' }).call(() => { this.close(); this.onPlay(); }).start();
        tween(this.node).to(0.32, { scale: new Vec3(1.25, 1.25, 1) }, { easing: 'quadIn' }).start();
    }
}
