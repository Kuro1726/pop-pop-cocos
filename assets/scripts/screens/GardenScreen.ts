import { Node, UITransform } from 'cc';
import { Egg, FRIENDS, friendFrame, makeNode, onTap, picture } from '../core/Kit';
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
        const size = Math.min(w * 0.94, h * 0.96 * 220 / 245), hatched = Save.data.friends;
        FRIENDS.forEach((f, i) => {
            const cell = makeNode(this.node, f.id, (i % columns - (columns - 1) / 2) * w, top - (Math.floor(i / columns) + 1) * h + (h - size * 245 / 220) / 2);
            if (i >= hatched) {
                const egg = new Egg(cell, size * 0.58);
                egg.set(i, 0);
                egg.node.setPosition(0, size * 0.5);
                return;
            }
            // The latest outfit this friend came back in
            picture(cell, friendFrame(i + 12 * Math.floor((hatched - 1 - i) / 12)), size).node.setPosition(0, size * 0.557);
            const touch = makeNode(this.node, 'touch', cell.position.x, cell.position.y + size * 0.55);
            touch.getComponent(UITransform)!.setContentSize(w, h);
            touch.on(Node.EventType.TOUCH_START, () => {
                cell.setPosition(touch.position.x, touch.position.y - size * 0.55);
                hop(cell, 1, size * 0.28);
                Sound.play(`animal${i}`);
                Sound.say(f.id);
                Sound.vibrate(10);
                this.effects.confetti(cell.position.x, cell.position.y + size * 0.8, 8);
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
