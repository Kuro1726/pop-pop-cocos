import { Label, Node, Sprite, tween, Tween, UITransform, Vec3 } from 'cc';
import { Art, box, clamp, crown, Egg, FRIENDS, friendFrame, hex, makeNode, onTap, paint, picture, put, resizeBox, text, U } from '../core/Kit';
import { Layout } from '../core/Layout';
import { Save } from '../core/Save';
import { formatNumber, T } from '../core/Text';
import { Timeline } from '../core/Timeline';
import { Effects } from './Effects';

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
    private crownNode: Node | null = null;
    private shown = -1;
    private baseScale = 1;

    constructor(parent: Node, best: boolean) {
        this.node = makeNode(parent, best ? 'best' : 'score');
        this.back = box(this.node, 25 * U, 16 * U, 4 * U, hex('#ffffff'), 225);
        if (best) {
            this.crownNode = crown(this.node, 5.4 * U);
            this.crownNode.setPosition(0, 4.3 * U);
        } else text(this.node, T.score, 3.6 * U, hex('#8a5a1c')).node.setPosition(0, 4.3 * U);
        this.label = text(this.node, '', 6.6 * U, hex('#4a3524'));
        this.label.node.setPosition(0, -2.2 * U);
    }
    set(value: number, color = '#ffffff', rolling = false) {
        paint(this.back, hex(color), 225);
        if (value !== this.shown) {
            this.shown = value;
            const s = this.label.string = formatNumber(value);
            this.baseScale = Math.min(1, 22 / (s.length * 4));
        }
        const scale = this.baseScale * (rolling ? 1.07 : 1);
        put(this.label.node, 0, -2.2 * U, scale, scale);
    }
    setCrown(lift: number, angle: number) {
        const c = this.crownNode;
        if (!c) return;
        const y = 4.3 * U + lift;
        if (c.position.y !== y) c.setPosition(0, y);
        if (c.angle !== angle) c.angle = angle;
    }
    popCrown() {
        const c = this.crownNode;
        if (!c) return;
        Tween.stopAllByTarget(c);
        c.angle = 0;
        tween(c).to(0.11, { scale: new Vec3(1.45, 1.45, 1) }, { easing: 'sineOut' }).to(0.24, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
    }
    pulse(big = false) {
        Tween.stopAllByTarget(this.node);
        const top = big ? 1.24 : 1.16;
        tween(this.node).to(0.09, { scale: new Vec3(top, top, 1) }, { easing: 'sineOut' }).to(0.2, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
    }
}

/** The adventure's task, in place of the nest: the number of the level, then the gems still to collect or a bar that fills with points. */
class Goals {
    readonly node: Node;
    private title: Label;
    private parts: { icon: Sprite; count: Label; done: Sprite }[] = [];
    private shown: number[] = [];
    private bar: Node;
    private fill: Sprite;
    private score: Label;

    constructor(parent: Node, openMap: () => void) {
        this.node = makeNode(parent, 'goals');
        this.node.getComponent(UITransform)!.setContentSize(60 * U, 34 * U);
        box(this.node, 60 * U, 34 * U, 7 * U, hex('#ffffff'), 225);
        this.title = text(this.node, '', 6.2 * U, hex('#8a5a1c'));
        this.title.node.setPosition(0, 11.4 * U);
        for (let i = 0; i < 3; i++) {
            const icon = picture(this.node, `gem${i + 1}`, 14 * U), count = text(this.node, '', 7.4 * U, hex('#4a3524')), done = picture(this.node, 'done', 9 * U);
            this.parts.push({ icon, count, done });
        }
        this.bar = makeNode(this.node, 'bar');
        this.score = text(this.bar, '', 6.6 * U, hex('#4a3524'));
        this.score.node.setPosition(0, 1.4 * U);
        box(this.bar, 50 * U, 6 * U, 3 * U, hex('#d9e3ea')).node.setPosition(0, -8.6 * U);
        this.fill = box(this.bar, 50 * U, 6 * U, 3 * U, hex('#ffb800'));
        onTap(this.node, openMap);
    }
    /** Shows a level as it stands, without any flying gems. */
    refresh() {
        const { goal, points } = Save.level;
        this.bar.active = points > 0;
        if (points) this.showPoints(Save.data.score);
        this.title.string = `${T.level} ${Save.data.level + 1}`;
        this.parts.forEach((p, i) => {
            const on = i < goal.length;
            p.icon.node.active = p.count.node.active = p.done.node.active = on;
            if (!on) return;
            const x = this.x(i);
            p.icon.node.setPosition(x, 0.8 * U);
            p.count.node.setPosition(x, -10.6 * U);
            p.done.node.setPosition(x, -10.6 * U);
            this.show(i, Save.data.got[i] || 0);
        });
    }
    showPoints(score: number) {
        const goal = Save.level.points, w = Math.max(6, 50 * Math.min(1, score / goal)) * U;
        this.score.string = `${formatNumber(Math.min(score, goal))} / ${formatNumber(goal)}`;
        resizeBox(this.fill, w, 6 * U, 3 * U);
        this.fill.node.setPosition(w / 2 - 25 * U, -8.6 * U);
        paint(this.fill, hex(score >= goal ? '#35b65a' : '#ffb800'), 255);
    }
    pulse() {
        Tween.stopAllByTarget(this.score.node);
        tween(this.score.node).to(0.08, { scale: new Vec3(1.15, 1.15, 1) }, { easing: 'sineOut' }).to(0.2, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
    }
    x(i: number) { return (i - (Save.level.goal.length - 1) / 2) * 18 * U; }
    show(i: number, got: number) {
        const left = Math.max(0, Save.level.goal[i] - got), p = this.parts[i];
        this.shown[i] = got;
        p.count.string = String(left);
        p.count.node.active = left > 0;
        p.done.node.active = !left;
    }
    /** One gem arrives. */
    arrive(i: number, got: number) {
        this.show(i, Math.max(got, this.shown[i] || 0));
        const n = this.parts[i].icon.node;
        Tween.stopAllByTarget(n);
        tween(n).to(0.07, { scale: new Vec3(1.3, 1.3, 1) }, { easing: 'sineOut' }).to(0.2, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
    }
}

/** Nest, egg, the star row and the round buttons, with the two newest friends (6x6) or the score (8x8) beside the nest. */
export class Hud {
    readonly node: Node;
    readonly gear: Node;
    readonly garden: Node;
    /** Stars that have landed. Runs behind the real count while stars are still flying. */
    starsShown = Math.min(Save.data.stars, starsNeeded());

    private nest: Sprite;
    private egg: Egg;
    private eggGlow: Sprite;
    private eggPivot: Node;
    private pals: { pivot: Node; sprite: Sprite }[] = [];
    private stars: Sprite[] = [];
    private score: Plate;
    private best: Plate;
    private goals: Goals;
    /** The score on screen, which runs up to the real one. */
    private counted = Save.data.score;
    private lastMilestone = Math.floor(Save.data.score / 1000);
    /** The number waits for the sparks that carry the points. */
    private countFrom = 0;
    private milestoneFlash = 0;
    private recordBeaten = Save.data.score > Save.data.target && Save.data.target > 0;
    private gardenBody: Node;
    private gardenIcon: Sprite;
    private gardenEgg: Egg;
    private badge: Sprite;
    private count: Label;

    constructor(parent: Node, buttons: Node, openGarden: () => void, openMap: () => void) {
        this.node = makeNode(parent, 'hud');
        this.nest = picture(this.node, 'nest', 46 * U);
        for (let i = 0; i < 2; i++) {
            const pivot = makeNode(this.node, 'pal'), sprite = picture(pivot, 'ga0', 19 * U);
            sprite.node.setPosition(0, 19 * U * 245 / 220 / 2);
            this.pals.push({ pivot, sprite });
        }
        this.score = new Plate(this.node, false);
        this.best = new Plate(this.node, true);
        this.goals = new Goals(this.node, openMap);
        this.eggPivot = makeNode(this.node, 'eggPivot');
        this.eggGlow = picture(this.eggPivot, 'glow', 40 * U);
        this.eggGlow.node.setPosition(0, 0.42 * 30 * U);
        this.eggGlow.node.active = false;
        this.egg = new Egg(this.eggPivot, 25 * U);
        this.egg.node.setPosition(0, 0.42 * 30 * U);
        for (let i = 0; i < 6; i++) this.stars.push(picture(this.node, 'starEmpty', 160 * 2.7 * U / 58));

        this.garden = makeNode(buttons, 'gardenButton');
        this.gardenBody = makeNode(this.garden, 'body');
        picture(this.gardenBody, 'button', 112);
        this.gardenIcon = picture(this.gardenBody, 'ga0', 84);
        this.gardenIcon.node.setPosition(0, 5);
        this.gardenEgg = new Egg(this.gardenBody, 58);
        this.gardenEgg.node.setPosition(0, 6);
        this.badge = box(this.gardenBody, 50, 50, 25, hex('#ff5f4a'));
        this.badge.node.setPosition(42, 42);
        this.count = text(this.gardenBody, '', 30, hex('#ffffff'));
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
        this.goals.node.setPosition(left + 50 * U, top - 25 * U);
        this.garden.setScale(big / 112, big / 112);
        this.garden.setPosition(left + 3 * U + big / 2, top - 3 * U - big / 2);
        this.gear.setScale(small / 112, small / 112);
        this.gear.setPosition(right - 3 * U - small / 2, top - 3 * U - small / 2);
        this.refresh();
    }
    refresh() {
        const hatched = Save.data.friends, need = starsNeeded(), scored = Save.keepsScore, adventure = Save.adventure;
        this.goals.node.active = adventure;
        this.nest.node.active = this.eggPivot.active = !adventure;
        if (adventure) this.goals.refresh();
        this.score.node.active = this.best.node.active = scored;
        if (Save.data.score < this.counted) {
            this.counted = Save.data.score;
            this.lastMilestone = Math.floor(Save.data.score / 1000);
            this.milestoneFlash = 0;
            this.recordBeaten = Save.data.score > Save.data.target && Save.data.target > 0;
        }
        this.showScore();
        this.egg.set(hatched, Math.min(3, Math.floor(this.starsShown / need * 3.5)));
        this.pals.forEach((p, i) => { p.pivot.active = hatched > i && !scored && !adventure; if (hatched > i) p.sprite.spriteFrame = Art.frame(friendFrame(hatched - 1 - i)); });
        this.stars.forEach((s, i) => {
            s.node.active = i < need && !adventure;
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

    /** Where a gem of this kind is counted. */
    gemSpot(kind: number) { const p = this.goals.node.position; return { x: p.x + this.goals.x(kind), y: p.y + 0.8 * U }; }
    readonly gemSize = 14 * U;
    showGems(kind: number, got: number) { this.goals.arrive(kind, got); }

    private showScore() {
        const d = Save.data, n = Math.round(this.counted), rolling = this.counted < d.score - 0.5;
        if (Save.pointsGoal) { this.goals.showPoints(n); return; }
        const beaten = n > d.target && d.target > 0;
        const near = Save.keepsScore && d.target >= 100 && !beaten && d.target - n <= Math.max(200, d.target * 0.12);
        const calm = Effects.gentle, now = Timeline.now;

        this.score.set(n, this.milestoneFlash > 0 ? '#fff0a8' : '#ffffff', rolling);
        let bestColor = '#ffffff';
        if (beaten) {
            bestColor = '#ffe27a';
            if (!this.recordBeaten) { this.recordBeaten = true; this.best.popCrown(); }
            this.best.setCrown(0, 0);
        } else if (near) {
            bestColor = '#fff1b8';
            this.best.setCrown(calm ? 0 : (0.5 + 0.5 * Math.sin(now / 240)) * 0.9 * U, calm ? 0 : Math.sin(now / 180) * 8);
        } else {
            this.best.setCrown(0, 0);
        }
        // The best runs along once it is being beaten
        this.best.set(Math.max(d.target, n), bestColor);
    }
    /** Where points are counted: the bar of a level, or the plate on the 8x8 board. */
    get scoreSpot() {
        const p = Save.pointsGoal ? this.goals.node.position : this.score.node.position;
        return { x: p.x, y: p.y };
    }
    waitForSparks(ms: number) { if (Timeline.now >= this.countFrom) this.countFrom = Timeline.now + ms; }
    pulseScore() {
        if (Save.pointsGoal) { this.goals.pulse(); return; }
        this.score.pulse(); if (Save.data.score > Save.data.target) this.best.pulse();
    }
    bounceEgg() { hop(this.eggPivot); }
    cheer() { this.pals.forEach(p => { if (p.pivot.active) { p.pivot.setPosition(p.pivot.position.x, Layout.top - 40.66 * U); hop(p.pivot, 2, 5.5 * U); } }); }
    pulseGarden() {
        Tween.stopAllByTarget(this.gardenBody);
        tween(this.gardenBody).to(0.14, { scale: new Vec3(1.18, 1.18, 1) }, { easing: 'sineOut' }).to(0.2, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
    }
    update(dt: number) {
        const d = Save.data, goal = d.score, now = Timeline.now, calm = Effects.gentle;
        let dirty = false;
        if (this.counted < goal && now >= this.countFrom) {
            this.counted = Math.min(goal, this.counted + Math.max(60, (goal - this.counted) * 6) * dt);
            const milestone = Math.floor(Math.round(this.counted) / 1000);
            if (Save.keepsScore && milestone > this.lastMilestone) {
                this.lastMilestone = milestone;
                this.milestoneFlash = 0.45;
                this.score.pulse(true);
            }
            dirty = true;
        }
        if (this.milestoneFlash > 0) {
            this.milestoneFlash = Math.max(0, this.milestoneFlash - dt);
            dirty = true;
        }
        const near = Save.keepsScore && d.target >= 100 && Math.round(this.counted) <= d.target && d.target - Math.round(this.counted) <= Math.max(200, d.target * 0.12);
        if (dirty || near) this.showScore();

        // Now and then the egg rocks, faster and with a warm glow when one star away from hatching
        const almost = this.starsShown === starsNeeded() - 1;
        this.eggGlow.node.active = almost;
        if (almost) paint(this.eggGlow, hex('#ffe27a'), calm ? 110 : 85 + 75 * (0.5 + 0.5 * Math.sin(now / 280)));
        const period = almost ? 1700 : 2600, maxAngle = (almost ? 5.5 : 4) * (calm ? 0.5 : 1);
        const k = (now % period) / period;
        this.eggPivot.angle = k < 0.6 ? 0 : Math.sin((k - 0.6) / 0.4 * Math.PI * 3) * maxAngle * (1 - (k - 0.6) / 0.6);
    }
    static friendName(n: number) { return FRIENDS[n % 12].name; }
}
