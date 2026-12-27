import { Node, tween, Tween, UITransform, Vec3 } from 'cc';
import { Egg, FRIENDS, friendFrame, makeNode, onTap, opacityOf, picture } from '../core/Kit';
import { Layout } from '../core/Layout';
import { Save } from '../core/Save';
import { Sound } from '../core/Sound';
import { Effects } from '../game/Effects';
import { hop } from '../game/Hud';
import { Screen } from './Screen';

/** All twelve friends. The ones still in their eggs show what is left to find. */
export class GardenScreen extends Screen {
    constructor(parent: Node, private effects: Effects, private onClose: () => void) { super(parent, 'garden'); }

    open() { this.appear(); }

    protected build() {
        const { width, height, pixel } = Layout, wide = width >= height, columns = wide ? 6 : 3, rows = 12 / columns;
        const top = height / 2 - Math.max(84 * pixel, height * 0.12), bottom = -height / 2 + height * 0.03, w = Math.min(width * 0.92, 1560 * pixel) / columns, h = (top - bottom) / rows;
        const size = Math.min(w * 0.94, h * 0.96 * 220 / 245), hatched = Save.data.friends, calm = Effects.gentle;
        FRIENDS.forEach((f, i) => {
            const cellX = (i % columns - (columns - 1) / 2) * w, cellY = top - (Math.floor(i / columns) + 1) * h + (h - size * 245 / 220) / 2;
            const cell = makeNode(this.node, f.id, cellX, cellY);
            const popIn = (target: Node) => {
                if (calm) return;
                target.setScale(0.45, 0.45);
                const o = opacityOf(target);
                o.opacity = 0;
                tween(o).delay(i * 0.03).to(0.18, { opacity: 255 }).start();
                tween(target).delay(i * 0.03).to(0.28, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
            };

            if (i >= hatched) {
                const eggPivot = makeNode(cell, 'eggPivot', 0, size * 0.16);
                const egg = new Egg(eggPivot, size * 0.58);
                egg.set(i, 0);
                egg.node.setPosition(0, size * 0.34);
                popIn(cell);
                const touch = makeNode(this.node, 'touch', cellX, cellY + size * 0.5);
                touch.getComponent(UITransform)!.setContentSize(w, h);
                touch.on(Node.EventType.TOUCH_START, () => {
                    Tween.stopAllByTarget(eggPivot);
                    eggPivot.angle = 0;
                    eggPivot.setScale(1, 1);
                    tween(eggPivot).to(0.06, { angle: 11, scale: new Vec3(1.07, 0.94, 1) }).to(0.075, { angle: -10 })
                        .to(0.075, { angle: 6 }).to(0.09, { angle: 0, scale: new Vec3(1, 1, 1) }).start();
                    Sound.play('crack1', 0.45);
                    Sound.vibrate(8);
                    this.effects.add('star', { x: cellX, y: cellY + size * 0.8, color: f.spots, size: size * 0.16, life: 420 });
                });
                return;
            }
            // The latest outfit this friend came back in; idle breath runs on a child so it composes with tap hops
            const body = makeNode(cell, 'body');
            picture(body, friendFrame(i + 12 * Math.floor((hatched - 1 - i) / 12)), size).node.setPosition(0, size * 0.557);
            popIn(cell);
            if (!calm) {
                const sway = i % 2 ? 2.4 : -2.4, beat = 1.25 + (i % 4) * 0.18;
                tween(body).delay(0.35 + (i % 6) * 0.24).repeatForever(tween<Node>()
                    .to(beat, { scale: new Vec3(1.035, 0.968, 1), angle: sway }, { easing: 'sineInOut' })
                    .to(beat, { scale: new Vec3(0.985, 1.022, 1), angle: -sway }, { easing: 'sineInOut' })).start();
            }
            const touch = makeNode(this.node, 'touch', cellX, cellY + size * 0.55);
            touch.getComponent(UITransform)!.setContentSize(w, h);
            touch.on(Node.EventType.TOUCH_START, () => {
                cell.setPosition(cellX, cellY);
                hop(cell, 1, size * 0.32);
                if (!calm) {
                    const tilt = i % 2 ? -10 : 10;
                    Tween.stopAllByTarget(body);
                    body.setScale(1, 1);
                    tween(body).to(0.09, { angle: tilt }).to(0.14, { angle: -tilt * 0.6 }).to(0.14, { angle: 0 })
                        .repeatForever(tween<Node>()
                            .to(1.35, { scale: new Vec3(1.035, 0.968, 1), angle: 2.4 }, { easing: 'sineInOut' })
                            .to(1.35, { scale: new Vec3(0.985, 1.022, 1), angle: -2.4 }, { easing: 'sineInOut' })).start();
                }
                Sound.play(`animal${i}`);
                Sound.say(f.id);
                Sound.vibrate(12);
                this.effects.add('ring', { x: cellX, y: cellY + size * 0.45, color: f.spots, size: size * 0.52, life: 360 });
                this.effects.confetti(cellX, cellY + size * 0.8, 14);
            });
        });
        const back = makeNode(this.node, 'back', -width / 2 + 46 * pixel, height / 2 - 44 * pixel), k = 60 * pixel / 112;
        picture(back, 'button', 112);
        picture(back, 'iconBack', 72).node.setPosition(0, 5);
        back.getComponent(UITransform)!.setContentSize(140, 140);
        back.setScale(k, k);
        onTap(back, () => this.leave());
    }
    leave() {
        Sound.play('tap');
        this.close();
        this.onClose();
    }
}
