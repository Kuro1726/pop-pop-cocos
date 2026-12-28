import { Label, Node, Sprite, tween, Tween, UITransform, Vec3 } from 'cc';
import { Egg, FRIENDS, friendFrame, hex, makeNode, opacityOf, paint, picture, text } from '../core/Kit';
import { Layout } from '../core/Layout';
import { Save } from '../core/Save';
import { Sound } from '../core/Sound';
import { Timeline } from '../core/Timeline';
import { Effects } from '../game/Effects';
import { hop, starsNeeded } from '../game/Hud';
import { Screen } from './Screen';

/** Three taps crack the egg, the fourth lets a new friend out. It also moves on by itself if nobody taps. */
export class HatchScreen extends Screen {
    private cracks = 0;
    private born = false;
    private leaving = false;
    private friend = 0;
    /** Taps before this moment are ignored, so that a child who hammers the screen still sees the friend. */
    private deafUntil = 0;
    private nextAt = 0;
    private egg!: Egg;
    private eggGlow!: Sprite;
    private pivot!: Node;
    private rays!: Sprite;
    private hand!: Node;
    private label!: Label;
    private background!: Sprite;

    constructor(parent: Node, private effects: Effects, private garden: Node, private done: () => void) { super(parent, 'hatch'); }

    open() {
        this.cracks = 0;
        this.born = this.leaving = false;
        this.friend = Save.data.friends;
        this.deafUntil = Timeline.now + 700;
        this.nextAt = Timeline.now + 4200;
        this.appear(0.35);
        Timeline.after(500, () => Sound.say('tapegg'));
    }
    private get size() { return Math.min(Layout.width * 0.58, Layout.height * 0.38); }
    private get centerY() { return Layout.height * 0.04; }

    protected build() {
        const { width, height } = Layout, size = this.size, y = this.centerY;
        this.background = picture(this.node, 'hatchBg', width * 1.1, height * 1.1);
        this.rays = picture(this.node, 'sunburst', Math.max(width, height) * 1.4);
        this.rays.node.setPosition(0, y);
        paint(this.rays, hex('#ffffff'), this.born ? 38 : 0);
        this.eggGlow = picture(this.node, 'glow', size * 1.9);
        this.eggGlow.node.setPosition(0, y);
        this.eggGlow.node.active = !this.born;
        paint(this.eggGlow, hex('#ffe484'), 30 + this.cracks * 55);
        this.pivot = makeNode(this.node, 'pivot', 0, y - size * 0.5);
        if (this.born) this.showFriend(); else {
            this.egg = new Egg(this.pivot, size);
            this.egg.node.setPosition(0, size * 0.5);
            this.egg.set(this.friend, this.cracks);
            if (!this.cracks && !Effects.gentle) {
                this.pivot.setScale(0.65, 0.65);
                tween(this.pivot).to(0.32, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
            }
        }
        this.label = text(this.node, FRIENDS[this.friend % 12].name, Math.min(width * 0.13, height * 0.08), hex('#ffffff'));
        this.label.node.setPosition(0, y - Math.min(width * 0.33, height * 0.23) - Math.min(width * 0.13, height * 0.08) * 0.7);
        this.label.enableOutline = true;
        this.label.outlineColor = hex('#1a2263');
        this.label.outlineWidth = 5;
        opacityOf(this.label.node).opacity = this.born ? 255 : 0;
        this.hand = picture(this.node, 'hand', Math.min(width * 0.17, height * 0.11)).node;
        this.hand.setPosition(size * 0.16, y - size * 0.32);
        this.hand.active = !this.born;
        const touch = makeNode(this.node, 'touch');
        touch.getComponent(UITransform)!.setContentSize(width, height);
        touch.on(Node.EventType.TOUCH_START, () => { if (Timeline.now > this.deafUntil) this.step(); });
    }

    private step() {
        if (this.leaving) return;
        if (this.born) { this.leave(); return; }
        this.cracks++;
        if (this.cracks <= 3) {
            this.egg.set(this.friend, this.cracks);
            Tween.stopAllByTarget(this.pivot);
            this.pivot.angle = 0;
            const swing = 7 + this.cracks * 2;
            tween(this.pivot).to(0.06, { angle: swing, scale: new Vec3(1.08 + this.cracks * 0.02, 0.94 - this.cracks * 0.015, 1) })
                .to(0.075, { angle: -swing }).to(0.075, { angle: swing * 0.6 }).to(0.09, { angle: 0, scale: new Vec3(1, 1, 1) }).start();
            Sound.play(`crack${this.cracks}`);
            Sound.vibrate(25);
            this.effects.confetti(0, this.centerY, 6 + this.cracks * 6);
            this.effects.add('ring', { x: 0, y: this.centerY, color: '#ffe27a', size: this.size * (0.55 + this.cracks * 0.2), life: 420 });
            this.effects.shake(0.6 + this.cracks * 0.3, 200);
            this.nextAt = Timeline.now + 2600;
            return;
        }
        this.born = true;
        this.deafUntil = Timeline.now + 1800;
        this.nextAt = Timeline.now + 5200;
        const data = Save.data;
        data.stars = Math.min(Math.max(0, data.stars - starsNeeded()), 2);
        data.friends++;
        Save.write();
        this.hand.active = false;
        this.eggGlow.node.active = false;
        this.pivot.destroyAllChildren();
        this.showFriend();
        this.pivot.setScale(0.2, 0.2);
        tween(this.pivot).to(0.45, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).delay(0.3).call(() => hop(this.pivot, 2, this.size * 0.25)).start();
        const labelScale = this.label.node.scale.x;
        this.label.node.setScale(labelScale * 0.55, labelScale * 0.55);
        tween(this.label.node).to(0.38, { scale: new Vec3(labelScale, labelScale, 1) }, { easing: 'backOut' }).start();
        tween(opacityOf(this.label.node)).to(0.35, { opacity: 255 }).start();
        Sound.play('hatch');
        Sound.duckMusic(1.6);
        Sound.vibrate([40, 40, 90]);
        this.effects.shake(3, 480);
        if (!Effects.gentle) this.effects.add('rays', { x: 0, y: this.centerY, size: this.size * 2.4, life: 560 });
        this.effects.add('glow', { x: 0, y: this.centerY, size: this.size * 2.6, life: 520 });
        this.effects.add('ring', { x: 0, y: this.centerY, size: this.size * 1.3, life: 600 });
        this.effects.confetti(0, this.centerY, 110);
        Timeline.after(700, () => this.effects.confetti(0, this.centerY - 30, 50));
        const name = FRIENDS[this.friend % 12].id;
        Timeline.after(900, () => Sound.say(name));
        Timeline.after(2200, () => { if (this.isOpen) Sound.laugh('joy'); });
    }
    private showFriend() { picture(this.pivot, friendFrame(this.friend), this.size).node.setPosition(0, this.size * 0.54); }

    /** The friend flies into the garden button. */
    private leave() {
        this.leaving = true;
        Tween.stopAllByTarget(this.pivot);
        for (const n of [this.background.node, this.rays.node, this.label.node]) tween(opacityOf(n)).to(0.25, { opacity: 0 }).start();
        const g = this.garden, k = 90 / this.size;
        tween(this.pivot).to(0.6, { position: new Vec3(g.position.x, g.position.y - 40), scale: new Vec3(k, k, 1) }, { easing: 'cubicInOut' })
            .call(() => { this.close(); this.done(); }).start();
    }

    update(dt: number) {
        if (this.leaving) return;
        const now = Timeline.now, calm = Effects.gentle;
        if (now > this.nextAt) this.step();
        if (!this.isOpen) return;
        this.rays.node.angle -= dt * 9;
        if (this.born) { const o = this.rays.color.a; if (o < 38) paint(this.rays, hex('#ffffff'), Math.min(38, o + dt * 80)); return; }
        // Inner glow and idle rock build up with each crack
        const glowBase = 30 + this.cracks * 55;
        paint(this.eggGlow, hex('#ffe484'), calm ? glowBase : glowBase + 28 * (0.5 + 0.5 * Math.sin(now / 260)));
        const period = 1550 - this.cracks * 240, phase = (now % period) / period;
        this.egg.node.angle = phase < 0.55 ? 0 : Math.sin((phase - 0.55) / 0.45 * Math.PI * 3) * (3.5 + this.cracks * 2) * (calm ? 0.4 : 1) * (1 - (phase - 0.55) / 0.55);
        const beat = 0.5 - 0.5 * Math.cos(now / 1300 * Math.PI * 2), s = 1 - beat * 0.1;
        this.hand.setScale(s, s);
        this.hand.setPosition(this.size * 0.16 + 20 * (1 - beat), this.centerY - this.size * 0.32 - 24 * (1 - beat));
    }
}
