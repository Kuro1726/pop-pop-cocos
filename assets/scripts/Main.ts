import { _decorator, Color, Component, EventKeyboard, Game, game, Graphics, input, Input, KeyCode, Node, ResolutionPolicy, screen, sys, Tween, tween, view } from 'cc';
import { ErrorLog } from './core/ErrorLog';
import { Art, box, hex, makeNode, opacityOf, picture, text, U } from './core/Kit';
import { Layout } from './core/Layout';
import { Save } from './core/Save';
import { Sound } from './core/Sound';
import { T } from './core/Text';
import { Timeline } from './core/Timeline';
import { Effects } from './game/Effects';
import { GameScreen } from './game/GameScreen';
import { Hud } from './game/Hud';
import { GardenScreen } from './screens/GardenScreen';
import { HatchScreen } from './screens/HatchScreen';
import { LevelsScreen } from './screens/LevelsScreen';
import { ParentPanel } from './screens/ParentPanel';
import { RoundScreen } from './screens/RoundScreen';
import { SleepScreen } from './screens/SleepScreen';
import { TitleScreen } from './screens/TitleScreen';
import { WinScreen } from './screens/WinScreen';

const { ccclass } = _decorator;
const HOLD_FOR_PARENTS = 0.9;
const REST_MS = 3600000;

/** Entry point, on the Canvas. Loads everything, builds the layers and decides which screen is on top. */
@ccclass('Main')
export class Main extends Component {
    private world!: Node;
    private sky!: Node;
    private clouds: { node: Node; x: number; y: number; size: number }[] = [];
    private toast!: Node;
    private effects!: Effects;
    private hud!: Hud;
    private play!: GameScreen;
    private title!: TitleScreen;
    private hatch!: HatchScreen;
    private round!: RoundScreen;
    private win!: WinScreen;
    private levels!: LevelsScreen;
    private garden!: GardenScreen;
    private parents!: ParentPanel;
    private sleep!: SleepScreen;
    private ready = false;
    private scene = -1;
    private gearHeld = -1;
    private playedSince = 0;

    onLoad() {
        ErrorLog.listen();
        Save.load(sys.localStorage);
        this.fitWindow();
    }
    async start() {
        const dots = this.showLoading();
        await Art.load();
        Sound.load(this.node);
        dots.destroy();
        this.build();
        this.ready = true;
        this.title.open();
        this.refreshLayers();
        view.on('canvas-resize', this.onResize, this);
        game.on(Game.EVENT_HIDE, () => { this.play.letGo(); Save.write(); });
        input.on(Input.EventType.KEY_DOWN, this.onKey, this);
        // Browsers only allow sound after a touch
        input.once(Input.EventType.TOUCH_END, () => Sound.applySettings());
        Sound.applySettings();
    }

    private fitWindow() {
        const s = screen.windowSize, wide = s.width / s.height > 100 / 180;
        view.setDesignResolutionSize(100 * U, 180 * U, wide ? ResolutionPolicy.FIXED_HEIGHT : ResolutionPolicy.FIXED_WIDTH);
        Layout.refresh();
    }
    private onResize() {
        this.unschedule(this.applyResize);
        this.scheduleOnce(this.applyResize, 0.05);
    }
    private applyResize = () => {
        const w = Layout.width, h = Layout.height;
        this.fitWindow();
        if (w === Layout.width && h === Layout.height) return;
        this.scene = -1;
        this.placeScenery();
        this.hud.layout();
        this.play.layout();
        for (const s of [this.title, this.garden, this.parents, this.sleep, this.hatch, this.round, this.win, this.levels]) if (s.isOpen) s.rebuild();
    };

    private showLoading(): Node {
        const n = makeNode(this.node, 'loading'), g = n.addComponent(Graphics);
        ['#ff5a45', '#ffc020', '#2ea8f7'].forEach((c, i) => {
            const dot = i ? makeNode(n, 'dot') : n, d = i ? dot.addComponent(Graphics) : g;
            d.fillColor = new Color().fromHEX(c);
            d.circle((i - 1) * 60, 0, 20);
            d.fill();
        });
        tween(n).repeatForever(tween<Node>().by(0.35, { position: { x: 0, y: 24 } as any }, { easing: 'sineOut' }).by(0.35, { position: { x: 0, y: -24 } as any }, { easing: 'sineIn' })).start();
        return n;
    }

    private build() {
        this.world = makeNode(this.node, 'world');
        this.sky = makeNode(this.world, 'scenery');
        for (const [x, y, size] of [[0.06, 0.09, 1], [0.86, 0.16, 0.75], [0.52, 0.065, 0.55]]) this.clouds.push({ node: picture(this.world, 'cloud', 300 * size).node, x, y, size });
        const table = makeNode(this.world, 'table'), buttons = makeNode(this.world, 'buttons'), screens = makeNode(this.world, 'screens'), fx = makeNode(this.world, 'fx');
        this.effects = new Effects(this.world, fx, this.node);
        this.hud = new Hud(table, buttons, () => this.openGarden(), () => this.openLevels());
        this.play = new GameScreen(table, this.hud, this.effects, fx, () => this.hatch.open(), () => this.round.open(), () => this.win.open());
        this.title = new TitleScreen(screens, this.effects, () => this.startPlaying(), mode => { Save.switchTo(mode); this.play.showBoard(); });
        this.garden = new GardenScreen(screens, this.effects, () => this.play.resume());
        this.sleep = new SleepScreen(screens, () => this.wakeUp());
        this.hatch = new HatchScreen(screens, this.effects, this.hud.garden, () => { this.placeScenery(); this.play.hatchDone(); });
        this.round = new RoundScreen(screens, this.effects, () => this.play.continueRound(), () => this.play.newRound());
        this.win = new WinScreen(screens, this.effects, () => {
            Save.finishLevel();
            this.play.showBoard();
            // After the last level there is no next one: show them all
            if (Save.data.level) this.play.resume(); else this.levels.open();
        }, () => { Save.finishLevel(); this.play.showBoard(); this.levels.open(); });
        this.levels = new LevelsScreen(screens, level => {
            // Going back to the level in play keeps it as it is
            if (level !== Save.data.level) { Save.openLevel(level); this.play.showBoard(); }
            this.play.resume();
        }, () => this.play.resume());
        this.toast = this.buildToast(screens);
        // The gear also shows on the title screen, so it sits above it
        this.hud.gear.parent = screens;
        this.parents = new ParentPanel(screens, {
            changed: key => {
                if (key === 'mode') { this.play.showBoard(); if (this.title.isOpen) this.title.showMode(); }
                if (key === 'restMinutes') Save.data.playedMs = 0;
                if (key === 'vibrate') Sound.vibrate(60);
                Sound.applySettings();
            },
            reset: () => { Save.startOver(); this.play.newBoard(); this.hud.layout(); this.placeScenery(); if (this.title.isOpen) this.title.rebuild(); },
            closed: () => { if (!this.title.isOpen && !this.sleep.isOpen) this.play.resume(); },
        });
        this.holdForParents();
        this.placeScenery();
    }
    private buildToast(parent: Node): Node {
        const n = makeNode(parent, 'toast'), k = Layout.pixel;
        box(n, 280 * k, 44 * k, 14 * k, hex('#ffffff'));
        text(n, T.hold, 15 * k, hex('#4a3524'));
        opacityOf(n).opacity = 0;
        return n;
    }

    /** Scenery changes with every fourth friend: day, sunset, night, candy. */
    private placeScenery() {
        const want = Math.floor(Save.data.friends / 4) % 4, { width, height } = Layout;
        if (want !== this.scene) {
            const old = this.sky.children.slice(), k = Math.max(width / 1600, height / 1000) * 1.02, s = picture(this.sky, `scene${want}`, 1600 * k);
            s.node.setPosition(0, -height * 0.51 + 500 * k);
            if (this.scene >= 0) { const o = opacityOf(s.node); o.opacity = 0; tween(o).to(0.8, { opacity: 255 }).call(() => old.forEach(n => n.destroy())).start(); } else old.forEach(n => n.destroy());
            this.scene = want;
        }
        this.clouds.forEach((c, i) => {
            const x = (c.x - 0.5) * width, y = (0.5 - c.y) * height;
            Tween.stopAllByTarget(c.node);
            c.node.setPosition(x, y);
            opacityOf(c.node).opacity = want === 2 ? 71 : 216;
            tween(c.node).repeatForever(tween<Node>().by(38 + i * 5, { position: { x: 90, y: 0 } as any }, { easing: 'sineInOut' }).by(38 + i * 5, { position: { x: -90, y: 0 } as any }, { easing: 'sineInOut' })).start();
        });
    }

    // ---------- Moving between screens ----------

    private startPlaying() {
        if (Save.data.sleepUntil > Date.now()) { this.fallAsleep(); return; }
        this.refreshLayers();
        this.play.resume();
    }
    private openGarden() {
        if (!this.play.active) return;
        Sound.play('tap');
        this.garden.open();
    }
    private openLevels() {
        if (!this.play.active) return;
        Sound.play('tap');
        this.levels.open();
    }
    private fallAsleep() { Sound.applySettings(false); this.sleep.open(); }
    private wakeUp() {
        Save.data.playedMs = Save.data.sleepUntil = 0;
        Save.write();
        Sound.applySettings();
        this.play.resume();
    }

    /** The gear needs a long press, so that a child does not land in the settings. */
    private holdForParents() {
        const gear = this.hud.gear, k = () => gear.scale.x;
        gear.on(Node.EventType.TOUCH_START, () => { this.gearHeld = 0; });
        gear.on(Node.EventType.TOUCH_CANCEL, () => { this.gearHeld = -1; });
        gear.on(Node.EventType.TOUCH_END, () => {
            if (this.gearHeld < 0) return;
            this.gearHeld = -1;
            Sound.play('tick');
            const s = k(), o = opacityOf(this.toast);
            this.toast.setPosition(Layout.left + 97 * U - 140 * Layout.pixel, gear.position.y - 60 * s - 34 * Layout.pixel);
            Tween.stopAllByTarget(o);
            tween(o).to(0.2, { opacity: 255 }).delay(2).to(0.2, { opacity: 0 }).start();
        });
    }

    private onKey(e: EventKeyboard) {
        if (e.keyCode !== KeyCode.ESCAPE && e.keyCode !== KeyCode.MOBILE_BACK) return;
        if (this.parents.isOpen) this.parents.leave();
        else if (this.garden.isOpen) this.garden.leave();
        else if (this.levels.isOpen) this.levels.leave();
        else if (!this.hatch.isOpen && !this.round.isOpen && !this.win.isOpen && !this.sleep.isOpen && !this.title.isOpen) this.title.open();
    }

    private refreshLayers() {
        const alone = !this.title.isOpen && !this.garden.isOpen && !this.sleep.isOpen && !this.levels.isOpen, card = this.hatch.isOpen || this.round.isOpen || this.win.isOpen;
        this.play.node.active = this.hud.node.active = this.hud.garden.active = alone;
        this.hud.gear.active = (alone && !card) || this.title.isOpen;
        this.play.active = alone && !this.parents.isOpen && !card;
    }

    /** Counts playing time and sends everybody to bed when the parents' limit is reached. */
    private watchClock(dt: number) {
        const data = Save.data;
        if (!data.restMinutes || !this.play.active) return;
        data.playedMs += Math.min(dt, 1) * 1000;
        this.playedSince += dt;
        if (this.playedSince > 15) { this.playedSince = 0; Save.write(); }
        if (data.playedMs < data.restMinutes * 60000 || this.play.busy) return;
        data.sleepUntil = Date.now() + REST_MS;
        Save.write();
        this.fallAsleep();
    }

    update(dt: number) {
        if (!this.ready) return;
        this.refreshLayers();
        Timeline.update(dt);
        Sound.update(dt);
        if (this.gearHeld >= 0) {
            this.gearHeld += dt;
            if (this.gearHeld > HOLD_FOR_PARENTS) { this.gearHeld = -1; this.parents.open(); }
        }
        for (const s of [this.hatch, this.sleep, this.round]) if (s.isOpen) s.update(dt);
        this.hud.update(dt);
        if (this.play.node.active) this.play.update(dt);
        this.effects.update(dt);
        this.watchClock(dt);
    }
}
