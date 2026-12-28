import { Node, tween, Tween, UITransform, Vec3 } from 'cc';
import { box, clamp, crown, FRIENDS, friendFrame, hex, makeNode, onTap, opacityOf, paint, picture, text, U } from '../core/Kit';
import { Layout } from '../core/Layout';
import { LEVELS } from '../core/Levels';
import { ADVENTURE, EASY, Save, SCORED } from '../core/Save';
import { Sound } from '../core/Sound';
import { formatNumber, T } from '../core/Text';
import { Effects } from '../game/Effects';
import { hop } from '../game/Hud';
import { Screen } from './Screen';

/** POP POP! falls in letter by letter, friends bounce, one big button. No reading needed. */
export class TitleScreen extends Screen {
    private leaving = false;
    private picked: { mode: number; on: Node; off: Node }[] = [];

    constructor(parent: Node, private effects: Effects, private onPlay: () => void, private onMode: (mode: number) => void) { super(parent, 'title'); }

    open() { this.leaving = false; this.appear(0); }

    protected build() {
        const { width, height, pixel } = Layout, wide = width > height * 1.15, calm = Effects.gentle;
        let playX = 0, playY: number, playSize: number, choiceY: number, choiceW = 30 * U, choiceH = Math.max(15 * U, 48 * pixel);

        if (wide) {
            // Wide/landscape stage: logo and friends on the left, the play button and the board choice on the right
            const leftX = -Math.min(width * 0.19, 68 * U);
            const logoSize = clamp(width * 0.088, 22 * U, 29 * U);
            this.buildLetters(leftX, 24 * U, logoSize);

            playX = Math.min(width * 0.24, 82 * U);
            playY = 6 * U;
            playSize = clamp(width * 0.145, 38 * U, 48 * U);
            choiceH = Math.max(18 * U, 48 * pixel);
            choiceY = -47 * U;

            const palW = clamp(width * 0.085, 24 * U, 29 * U);
            this.buildFriends([-1, 0, 1].map(i => [leftX + i * palW * 1.05, -62 * U]), palW);
        } else {
            playSize = Math.min(34 * U, 210 * pixel);
            const palW = 25 * U, palH = palW * 245 / 220;
            choiceY = -height * 0.465 + choiceH / 2;
            playY = choiceY + choiceH / 2 + 3.5 * U + playSize / 2;
            const palY = playY + playSize / 2 + height * 0.03;
            this.buildLetters(0, (height / 2 - Math.max(80 * pixel, height * 0.1) + palY + palH) / 2, 22 * U);
            this.buildFriends([[-24 * U, palY], [0, palY], [24 * U, palY]], palW);
        }

        // Extra room around the button, because small fingers miss
        const button = makeNode(this.node, 'play', playX, playY), k = playSize / 268;
        button.getComponent(UITransform)!.setContentSize(playSize * 1.25, playSize * 1.25);
        if (!calm) {
            const halo = picture(button, 'rays', playSize * 1.85);
            paint(halo, hex('#fff6c2'), 82);
            tween(halo.node).repeatForever(tween<Node>().by(12, { angle: -360 })).start();
        }
        const glow = picture(button, 'glow', playSize * 1.45);
        paint(glow, hex('#ffe88a'), calm ? 70 : 120);
        const face = picture(button, 'play', 280 * k).node;
        const pulse = calm ? 1.03 : 1.07;
        tween(face).repeatForever(tween<Node>().to(0.65, { scale: new Vec3(pulse, pulse, 1) }, { easing: 'sineInOut' }).to(0.65, { scale: new Vec3(1, 1, 1) }, { easing: 'sineInOut' })).start();
        onTap(button, () => this.play(playX, playY));

        this.picked = [];
        [EASY, ADVENTURE, SCORED].forEach((mode, i) => {
            this.buildChoice(mode, playX + (i - 1) * (choiceW + 2.5 * U), choiceY, choiceW, choiceH);
        });
        this.showMode();
    }

    /** One of the ways to play: smiling tiles for the easy board, gems and the level for the adventure, the crown and the best score for the scored board. */
    private buildChoice(mode: number, x: number, y: number, w: number, h: number) {
        const n = makeNode(this.node, `mode${mode}`, x, y), k = Math.min(h / (15 * U), 1.25), radius = 4.5 * U * k;
        n.getComponent(UITransform)!.setContentSize(w, h);
        const off = makeNode(n, 'off'), on = makeNode(n, 'on');
        box(off, w, h, radius, hex('#ffffff'), 150);
        box(on, w, h, radius, hex('#b56f16')).node.setPosition(0, -0.8 * U);
        box(on, w, h, radius, hex('#ffd452'));
        text(n, mode === ADVENTURE ? T.adventure : `${mode}×${mode}`, 6 * U * k, hex('#4a3524')).node.setPosition(0, 2.9 * U * k);
        const low = -3.6 * U * k;
        if (mode === ADVENTURE) {
            const done = Save.data.levelStars.filter(s => s > 0).length;
            picture(n, 'gem1', 7 * U * k).node.setPosition(-6 * U * k, low);
            text(n, `${done}/${LEVELS.length}`, 4.4 * U * k, hex('#7a4a12')).node.setPosition(3.6 * U * k, low);
        } else if (mode === EASY) [1, 3, 4].forEach((c, i) => picture(n, `tile${c}b`, 5.4 * U * k).node.setPosition((i - 1) * 5.8 * U * k, low));
        else {
            const best = Save.data.best ? formatNumber(Save.data.best) : '', half = best.length * 1.2 * U * k;
            crown(n, 5 * U * k).setPosition(best ? -half - 0.6 * U * k : 0, low);
            if (best) text(n, best, 4.2 * U * k, hex('#7a4a12')).node.setPosition(2.9 * U * k, low);
        }
        this.picked.push({ mode, on, off });
        onTap(n, () => {
            if (this.leaving || Save.data.mode === mode) return;
            Sound.play('place3');
            Sound.vibrate(20);
            this.onMode(mode);
            this.showMode();
        });
    }
    showMode() { this.picked.forEach(p => { p.on.active = Save.data.mode === p.mode; p.off.active = !p.on.active; }); }

    /** The newest friend stands in the middle. Places without a hatched friend go to the ones still to come. */
    private buildFriends(spots: number[][], palW: number) {
        const palH = palW * 245 / 220, calm = Effects.gentle, hatched = Save.data.friends;
        const cast = [1, 0, 2].map(back => (hatched > back ? hatched - 1 - back : back));
        spots.forEach(([x, y], i) => {
            const friend = cast[i] % 12, frame = friendFrame(cast[i]);
            const pivot = makeNode(this.node, 'friend', x, y);
            const body = makeNode(pivot, 'body');
            picture(body, frame, palW).node.setPosition(0, palH / 2);
            const jump = calm ? palH * 0.1 : palH * 0.24;
            const at = (d: number, sx: number, sy: number, up: number) => tween<Node>().to(d, { scale: new Vec3(sx, sy, 1), position: new Vec3(x, y + up) }, { easing: 'sineInOut' });
            tween(pivot).delay(i * 0.38).repeatForever(tween<Node>().sequence(at(0.27, 1.1, 0.88, 0), at(0.55, 0.95, 1.06, jump), at(0.45, 1.06, 0.94, 0), at(0.23, 1, 1, 0))).start();

            const hit = makeNode(this.node, 'friendHit', x, y + palH / 2);
            hit.getComponent(UITransform)!.setContentSize(palW * 0.95, palH * 0.95);
            hit.on(Node.EventType.TOUCH_START, () => {
                if (this.leaving) return;
                body.setPosition(0, 0);
                hop(body, 1, palH * 0.28);
                Sound.play(`animal${friend}`);
                Sound.say(FRIENDS[friend].id);
                Sound.vibrate(10);
                this.effects.confetti(x, y + palH * 0.85, 8);
            });
        });
    }

    private buildLetters(centerX: number, centerY: number, size: number) {
        const gapX = size * 0.073, gapY = size * 0.114, drop = Layout.height * 0.7, calm = Effects.gentle;
        let i = 0;
        [3, 4].forEach((count, row) => {
            for (let c = 0; c < count; c++) {
                const x = centerX + (c - (count - 1) / 2) * (size + gapX), y = centerY + (row ? -1 : 1) * (size + gapY) / 2 - size / 2;
                const pivot = makeNode(this.node, 'letter', x, y + drop), body = makeNode(pivot, 'body'), n = i++;
                const sprite = picture(body, `letter${n}`, 200 * size / 184);
                sprite.node.setPosition(0, size / 2 - 0.09 * size);
                const at = (d: number, sx: number, sy: number, up: number, easing: any = 'sineInOut') => tween<Node>().to(d, { scale: new Vec3(sx, sy, 1), position: new Vec3(x, y + up) }, { easing });
                const idle = tween<Node>().sequence(at(0.24, 1.08, 0.9, 0), at(0.24, 0.96, 1.05, size * (calm ? 0.04 : 0.09)), at(0.24, 1, 1, 0), tween<Node>().delay(1.68));
                tween(pivot).delay(n * 0.09).to(0.34, { position: new Vec3(x, y) }, { easing: 'quadIn' })
                    .call(() => Sound.play(`place${n % 7}`, 0.35))
                    .then(at(0.07, 1.18, 0.78, 0, 'quadOut')).then(at(0.12, 0.95, 1.06, size * 0.06)).then(at(0.09, 1, 1, 0))
                    .delay(0.4).repeatForever(idle).start();

                sprite.node.on(Node.EventType.TOUCH_START, () => {
                    if (this.leaving) return;
                    Tween.stopAllByTarget(body);
                    body.setScale(1, 1);
                    tween(body).to(0.07, { scale: new Vec3(1.22, 0.82, 1) }, { easing: 'quadOut' })
                        .to(0.14, { scale: new Vec3(0.94, 1.1, 1) }, { easing: 'sineOut' })
                        .to(0.12, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
                    Sound.play(`pop${n}`);
                    Sound.vibrate(8);
                    this.effects.add('star', { x, y: y + size * 0.6, color: '#fff3b0', size: size * 0.22, life: 420 });
                });
            }
        });
    }

    private play(x: number, y: number) {
        if (this.leaving) return;
        this.leaving = true;
        Sound.play('blast1');
        Sound.vibrate([60, 20, 40]);
        this.effects.confetti(x, y, 60);
        this.effects.add('ring', { x, y, size: 40 * U, life: 420 });
        this.effects.shake(2, 320);
        tween(opacityOf(this.node)).to(0.32, { opacity: 0 }, { easing: 'quadIn' }).call(() => { this.close(); this.onPlay(); }).start();
        tween(this.node).to(0.32, { scale: new Vec3(1.25, 1.25, 1) }, { easing: 'quadIn' }).start();
    }
}
