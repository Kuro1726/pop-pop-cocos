import { Graphics, Label, Node, tween, UITransform, Vec3 } from 'cc';
import { FRIENDS, hex, makeNode, opacityOf, picture, text } from '../core/Kit';
import { Layout } from '../core/Layout';
import { Save } from '../core/Save';
import { T } from '../core/Text';
import { Screen } from './Screen';

const HOLD = 2;

/** Break time. Only a two-second hold on the lock wakes the friends up again. */
export class SleepScreen extends Screen {
    private held = -1;
    private ring!: Graphics;
    private radius = 40;

    constructor(parent: Node, private onWake: () => void) { super(parent, 'sleep'); }

    open() { this.held = -1; this.appear(0.6); }

    protected build() {
        const { width, height, pixel } = Layout, size = Math.min(width * 0.56, height * 0.34), h = size * 245 / 220;
        picture(this.node, 'sleepBg', width * 1.1, height * 1.1);
        const friend = FRIENDS[Math.max(0, Save.data.friends - 1) % 12].id;
        const pivot = makeNode(this.node, 'sleeper', 0, height * 0.03);
        picture(pivot, `${friend}Sleep`, size).node.setPosition(0, h / 2);
        tween(pivot).repeatForever(tween<Node>().to(1.75, { scale: new Vec3(1.04, 0.96, 1) }, { easing: 'sineInOut' }).to(1.75, { scale: new Vec3(1, 1, 1) }, { easing: 'sineInOut' })).start();
        [0, 1, 2].forEach(i => {
            const z = text(this.node, i < 2 ? 'z' : 'Z', size * (0.16 + i * 0.05), hex('#ffffff')).node, x = size * (0.4 + i * 0.13), y = height * 0.03 + h * (0.86 + i * 0.1), o = opacityOf(z);
            z.setPosition(x, y);
            o.opacity = 64;
            tween(o).delay(i * 0.4).repeatForever(tween(o).to(1.5, { opacity: 255 }, { easing: 'sineInOut' }).to(1.5, { opacity: 64 }, { easing: 'sineInOut' })).start();
            tween(z).delay(i * 0.4).repeatForever(tween<Node>().to(1.5, { position: new Vec3(x, y + 14) }, { easing: 'sineInOut' }).to(1.5, { position: new Vec3(x, y) }, { easing: 'sineInOut' })).start();
        });
        const label = text(this.node, T.sleep, Math.max(18 * pixel, height * 0.022), hex('#ffffff'), Math.min(width * 0.86, Math.max(360 * pixel, height * 0.5)));
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.node.setPosition(0, -height * 0.09);

        this.radius = 42 * pixel;
        const lock = makeNode(this.node, 'lock', 0, -height * 0.34);
        lock.getComponent(UITransform)!.setContentSize(this.radius * 2.6, this.radius * 2.6);
        this.ring = lock.addComponent(Graphics);
        picture(lock, 'iconLock', this.radius);
        lock.on(Node.EventType.TOUCH_START, () => { this.held = 0; });
        const release = () => { this.held = -1; };
        lock.on(Node.EventType.TOUCH_END, release);
        lock.on(Node.EventType.TOUCH_CANCEL, release);
        this.drawRing();
    }
    private drawRing() {
        const g = this.ring, r = this.radius;
        g.clear();
        g.lineWidth = r * 0.2;
        g.strokeColor = hex('#ffffff44');
        g.circle(0, 0, r);
        g.stroke();
        if (this.held <= 0) return;
        g.strokeColor = hex('#ffd43a');
        g.arc(0, 0, r, Math.PI / 2, Math.PI / 2 - Math.min(1, this.held / HOLD) * Math.PI * 1.999, false);
        g.stroke();
    }
    update(dt: number) {
        const was = this.held;
        if (this.held >= 0) this.held += dt;
        if (was >= 0 || this.ring) this.drawRing();
        if (this.held < HOLD) return;
        this.held = -1;
        this.close();
        this.onWake();
    }
}
