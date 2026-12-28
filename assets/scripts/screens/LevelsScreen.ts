import { Node, tween, UITransform, Vec3 } from 'cc';
import { box, clamp, hex, makeNode, onTap, picture, text } from '../core/Kit';
import { Layout } from '../core/Layout';
import { LEVELS } from '../core/Levels';
import { Save } from '../core/Save';
import { Sound } from '../core/Sound';
import { T } from '../core/Text';
import { Effects } from '../game/Effects';
import { Screen } from './Screen';

/** All levels of the adventure with the stars they earned. The one to play next is awake and bounces. */
export class LevelsScreen extends Screen {
    constructor(parent: Node, private onPick: (level: number) => void, private onClose: () => void) { super(parent, 'levels'); }

    open() { this.appear(); }

    protected build() {
        const { width, height, pixel } = Layout, wide = width > height, columns = wide ? 8 : 4, rows = LEVELS.length / columns, calm = Effects.gentle;
        const head = Math.max(84 * pixel, height * 0.11), top = height / 2 - head, w = Math.min(width * 0.94, 1300 * pixel) / columns, h = (top + height / 2 - height * 0.03) / rows;
        const size = Math.min(w * 0.78, h * 0.68);
        text(this.node, T.levels, clamp(30 * pixel, 0, width * 0.08), hex('#4a3524')).node.setPosition(0, height / 2 - 44 * pixel);
        LEVELS.forEach((_, i) => {
            const open = Save.isOpen(i), stars = Save.data.levelStars[i] || 0, here = i === Save.data.level;
            const x = (i % columns - (columns - 1) / 2) * w, y = top - (Math.floor(i / columns) + 0.5) * h;
            const cell = makeNode(this.node, `level${i}`, x, y);
            cell.getComponent(UITransform)!.setContentSize(w, h);
            const face = makeNode(cell, 'face', 0, h * 0.08);
            if (here) box(face, size * 1.16, size * 1.16, size * 0.32, hex('#ffffff'));
            // Tiles without a face, so that the number is easy to read
            if (open) {
                picture(face, 'tileWhite', size).color = hex(['#ff5a45', '#ff9a1f', '#46c65c', '#2ea8f7', '#9b63f5', '#ff72bb'][Math.floor(i / 4)]);
                text(face, String(i + 1), size * 0.5, hex('#ffffff'));
            } else {
                box(face, size * 0.94, size * 0.94, size * 0.24, hex('#ffffff'), 105);
                picture(face, 'iconLock', size * 0.5);
            }
            if (stars) for (let s = 0; s < 3; s++) picture(cell, s < stars ? 'starFull' : 'starEmpty', size * 0.42).node.setPosition((s - 1) * size * 0.31, h * 0.08 - size * 0.62);
            onTap(cell, () => {
                if (!open) { Sound.play('back'); return; }
                Sound.play('tap');
                Sound.vibrate(20);
                this.close();
                this.onPick(i);
            });
            if (here && !calm) tween(face).repeatForever(tween<Node>().to(0.5, { scale: new Vec3(1.07, 1.07, 1) }, { easing: 'sineInOut' }).to(0.5, { scale: new Vec3(1, 1, 1) }, { easing: 'sineInOut' })).start();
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
