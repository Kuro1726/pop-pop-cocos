import { Label, Node, Sprite, tween, Tween, UITransform, Vec3 } from 'cc';
import { Art, box, clamp, crown, Egg, FRIENDS, friendFrame, hex, makeNode, onTap, paint, picture, text, U } from '../core/Kit';
import { Layout } from '../core/Layout';
import { Save } from '../core/Save';
import { formatNumber, T } from '../core/Text';
import { Timeline } from '../core/Timeline';

/** Lines needed to hatch the next egg. Starts small so the first friend comes quickly. */
export const starsNeeded = () => Math.min(3 + Math.floor(Save.data.friends / 2), 6);

/** Squash and stretch around a node whose origin is at its feet. */
export function hop(n: Node, times = 1, height = 0) {
    Tween.stopAllByTarget(n);
    const y = n.position.y, x = n.position.x, at = (d: number, sx: number, sy: number, up = 0) => tween<Node>().to(d, { scale: new Vec3(sx, sy, 1), position: new Vec3(x, y + up) }, { easing: 'sineInOut' });
    const once = height
        ? tween<Node>().sequence(at(0.09, 1.1, 0.88), at(0.185, 0.95, 1.06, height), at(0.15, 1.06, 0.94), at(0.075, 1, 1))
        : tween<Node>().sequence(at(0.15, 1.13, 0.92), at(0.15, 0.95, 1.08), at(0.12, 1, 1));
    tween(n).repeat(times, once).start();
}

/** One of the two number plates beside the nest on the 8x8 board. */
class Plate {
    readonly node: Node;
    private label: Label;
    private back: Sprite;
    private shown = -1;
    constructor(parent: Node, best: boolean) {
        this.node = makeNode(parent, best ? 'best' : 'score');
        this.back = box(this.node, 25 * U, 16 * U, 4 * U, hex('#ffffff'), 225);
        if (best) crown(this.node, 5.4 * U).setPosition(0, 4.3 * U);
        else text(this.node, T.score, 3.6 * U, hex('#8a5a1c')).node.setPosition(0, 4.3 * U);
        this.label = text(this.node, '', 6.6 * U, hex('#4a3524'));
        this.label.node.setPosition(0, -2.2 * U);
    }
    set(value: number, golden = false) {
        paint(this.back, hex(golden ? '#ffe27a' : '#ffffff'), 225);
        if (value === this.shown) return;
        this.shown = value;
        const s = this.label.string = formatNumber(value), k = Math.min(1, 22 / (s.length * 4));
        this.label.node.setScale(k, k);
    }
    pulse() {
        Tween.stopAllByTarget(this.node);
        tween(this.node).to(0.09, { scale: new Vec3(1.16, 1.16, 1) }, { easing: 'sineOut' }).to(0.2, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
    }
}

/** Nest, egg, the star row and the round buttons, with the two newest friends (6x6) or the score (8x8) beside the nest. */
export class Hud {
    readonly node: Node;
    readonly gear: Node;
    readonly garden: Node;
    /** Stars that have landed. Runs behind the real count while stars are still flying. */
    starsShown = 0;

    private nest: Sprite;
    private egg: Egg;
    private eggPivot: Node;
    private pals: { pivot: Node; sprite: Sprite }[] = [];
    private stars: Sprite[] = [];
    private score: Plate;
    private best: Plate;
    /** The score on screen, which runs up to the real one. */
    private counted = Save.data.score;
    private gardenIcon: Sprite;
    private gardenEgg: Egg;
    private badge: Sprite;
    private count: Label;

    constructor(parent: Node, buttons: Node, openGarden: () => void) {
        this.node = makeNode(parent, 'hud');
        this.nest = picture(this.node, 'nest', 46 * U);
        for (let i = 0; i < 2; i++) {
            const pivot = makeNode(this.node, 'pal'), sprite = picture(pivot, 'ga0', 19 * U);
            sprite.node.setPosition(0, 19 * U * 245 / 220 / 2);
            this.pals.push({ pivot, sprite });
        }
        this.score = new Plate(this.node, false);
        this.best = new Plate(this.node, true);
        this.eggPivot = makeNode(this.node, 'eggPivot');
        this.egg = new Egg(this.eggPivot, 25 * U);
        this.egg.node.setPosition(0, 0.42 * 30 * U);
        for (let i = 0; i < 6; i++) this.stars.push(picture(this.node, 'starEmpty', 160 * 2.7 * U / 58));

        this.garden = makeNode(buttons, 'gardenButton');
        picture(this.garden, 'button', 112);
        this.gardenIcon = picture(this.garden, 'ga0', 84);
        this.gardenIcon.node.setPosition(0, 5);
        this.gardenEgg = new Egg(this.garden, 58);
        this.gardenEgg.node.setPosition(0, 6);
        this.badge = box(this.garden, 50, 50, 25, hex('#ff5f4a'));
        this.badge.node.setPosition(42, 42);
        this.count = text(this.garden, '', 30, hex('#ffffff'));
        this.count.node.setPosition(42, 43);
        this.garden.getComponent(UITransform)!.setContentSize(124, 124);

        this.gear = makeNode(buttons, 'parentsButton');
        picture(this.gear, 'button', 112);
        picture(this.gear, 'iconGear', 66).node.setPosition(0, 5);
        this.gear.getComponent(UITransform)!.setContentSize(130, 130);
        this.layout();
        onTap(this.garden, openGarden);
    }

    layout() {
        const { left, top, pixel } = Layout, right = left + 100 * U;
        this.nest.node.setPosition(left + 50 * U, top - 31.6 * U);
        this.eggPivot.setPosition(left + 50 * U, top - (2.5 + 0.92 * 30) * U);
        this.pals.forEach((p, i) => { Tween.stopAllByTarget(p.pivot); p.pivot.setScale(1, 1); p.pivot.setPosition(left + (i ? 78.5 : 21.5) * U, top - (19.5 + 21.16) * U); });
        // Buttons never get smaller than a fingertip
        const big = Math.max(16 * U, 52 * pixel), small = Math.max(10 * U, 44 * pixel);
        // The number plates start below the larger button, which grows on a phone held sideways
        const plateY = top - Math.max(31 * U, 12 * U + big);
        this.score.node.setPosition(left + 14.5 * U, plateY);
        this.best.node.setPosition(left + 85.5 * U, plateY);
        this.garden.setScale(big / 112, big / 112);
        this.garden.setPosition(left + 3 * U + big / 2, top - 3 * U - big / 2);
        this.gear.setScale(small / 112, small / 112);
        this.gear.setPosition(right - 3 * U - small / 2, top - 3 * U - small / 2);
        this.refresh();
    }
    refresh() {
        const hatched = Save.data.friends, need = starsNeeded(), scored = Save.keepsScore;
        this.score.node.active = this.best.node.active = scored;
        if (Save.data.score < this.counted) this.counted = Save.data.score;
        this.showScore();
        this.egg.set(hatched, Math.min(3, Math.floor(this.starsShown / need * 3.5)));
        this.pals.forEach((p, i) => { p.pivot.active = hatched > i && !scored; if (hatched > i) p.sprite.spriteFrame = Art.frame(friendFrame(hatched - 1 - i)); });
        this.stars.forEach((s, i) => {
            s.node.active = i < need;
            s.node.setPosition(this.starX(i), this.starY);
            s.spriteFrame = Art.frame(i < this.starsShown ? 'starFull' : 'starEmpty');
            paint(s, hex('#ffffff'), i < this.starsShown ? 255 : 160);
        });
        this.gardenIcon.node.active = this.badge.node.active = this.count.node.active = hatched > 0;
        this.gardenEgg.node.active = !hatched;
        this.gardenEgg.set(2, 0);
        if (hatched) this.gardenIcon.spriteFrame = Art.frame(friendFrame(hatched - 1));
        this.count.string = String(hatched);
    }
    starX(i: number) { const n = starsNeeded(); return Layout.left + (50 + (clamp(i, 0, n - 1) - (n - 1) / 2) * 8) * U; }
    get starY() { return Layout.top - 45.2 * U; }

    private showScore() {
        const d = Save.data, n = Math.round(this.counted);
        this.score.set(n);
        // The best runs along once it is being beaten
        this.best.set(Math.max(d.target, n), n > d.target && d.target > 0);
    }
    pulseScore() { this.score.pulse(); if (Save.data.score > Save.data.target) this.best.pulse(); }
    bounceEgg() { hop(this.eggPivot); }
    cheer() { this.pals.forEach(p => { if (p.pivot.active) { p.pivot.setPosition(p.pivot.position.x, Layout.top - 40.66 * U); hop(p.pivot, 2, 5.5 * U); } }); }
    pulseGarden() {
        const s = this.garden.scale.x;
        tween(this.garden).to(0.14, { scale: new Vec3(s * 1.18, s * 1.18, 1) }, { easing: 'sineOut' }).to(0.2, { scale: new Vec3(s, s, 1) }, { easing: 'backOut' }).start();
    }
    update(dt: number) {
        const goal = Save.data.score;
        if (this.counted < goal) {
            this.counted = Math.min(goal, this.counted + Math.max(60, (goal - this.counted) * 6) * dt);
            this.showScore();
        }
        // Now and then the egg rocks, as if someone inside wants to get out
        const k = (Timeline.now % 2600) / 2600;
        this.eggPivot.angle = k < 0.6 ? 0 : Math.sin((k - 0.6) / 0.4 * Math.PI * 3) * 4 * (1 - (k - 0.6) / 0.6);
    }
    static friendName(n: number) { return FRIENDS[n % 12].name; }
}
