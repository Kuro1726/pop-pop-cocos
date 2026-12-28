import { Label, Mask, Node, ScrollView, sys, UITransform, Vec2 } from 'cc';
import { box, hex, makeNode, onTap, paint, picture, text, textHeight } from '../core/Kit';
import { ErrorLog, VERSION } from '../core/ErrorLog';
import { Layout } from '../core/Layout';
import { ADVENTURE, EASY, Save, SCORED } from '../core/Save';
import type { SaveData } from '../core/Save';
import { Sound } from '../core/Sound';
import { T } from '../core/Text';
import { Screen } from './Screen';

type Setting = 'mode' | 'sound' | 'music' | 'vibrate' | 'gentle' | 'restMinutes';
const INK = '#4a3524', PAPER = '#fffaf0', SAND = '#f3e4c8', PICKED = '#ffd451', GREEN = '#2f9e5f';
const HOME_PAGE = 'https://github.com/Kuro1726';
const hostedOnGitHub = sys.isBrowser && /\.github\.io$/.test(location.hostname);
const WIDTH = 356, PAD = 20;

/** Settings and information for parents. Laid out in CSS pixels, so text keeps a readable size on every screen. */
export class ParentPanel extends Screen {
    private content!: Node;
    private y = 0;
    private expanded: Record<string, boolean> = {};
    private scroll!: ScrollView;
    private resetState = 0;

    constructor(parent: Node, private actions: { changed: (key: Setting) => void; reset: () => void; closed: () => void }) { super(parent, 'parents'); }

    open() { this.expanded = {}; this.resetState = 0; this.appear(0.15); }
    leave() { this.close(); this.actions.closed(); }

    protected build() {
        const { width, height, pixel } = Layout, shade = picture(this.node, 'px', width * 1.1, height * 1.1);
        paint(shade, hex('#12324a'), 165);
        const panel = makeNode(this.node, 'panel'), k = pixel * Math.min(1, width / pixel * 0.94 / WIDTH);
        panel.setScale(k, k);
        const tall = Math.min(height / k * 0.94, 760);
        box(panel, WIDTH, tall, 24, hex(PAPER));

        const title = text(panel, T.title, 21, hex(INK));
        title.node.setPosition(0, tall / 2 - 28);
        const viewH = tall - 52 - 80, viewY = tall / 2 - 52 - viewH / 2;
        const area = makeNode(panel, 'scroll', 0, viewY), clip = makeNode(area, 'clip');
        for (const n of [area, clip]) n.getComponent(UITransform)!.setContentSize(WIDTH, viewH);
        clip.addComponent(Mask);
        this.content = makeNode(clip, 'content');
        this.content.getComponent(UITransform)!.setAnchorPoint(0.5, 1);
        this.scroll = area.addComponent(ScrollView);
        this.scroll.horizontal = false;
        this.scroll.vertical = true;
        this.scroll.content = this.content;
        this.fill();
        this.content.setPosition(0, viewH / 2);

        const done = this.button(panel, T.done, WIDTH - PAD * 2, 52, GREEN, '#ffffff', 18, () => { Sound.play('tap'); this.leave(); });
        done.setPosition(0, -tall / 2 + 42);
    }

    private button(parent: Node, label: string, w: number, h: number, color: string, ink: string, size: number, tapped: () => void): Node {
        const n = makeNode(parent, 'button');
        n.getComponent(UITransform)!.setContentSize(w, h);
        box(n, w, h, 15, hex(color));
        const l = text(n, label, size, hex(ink), w - 10);
        l.horizontalAlign = Label.HorizontalAlign.CENTER;
        l.lineHeight = size * 2.4;
        onTap(n, tapped);
        return n;
    }
    private paragraph(content: string, size: number, bold: boolean, gapAbove: number) {
        const l = text(this.content, content, size, hex(INK), WIDTH - PAD * 2, bold);
        l.horizontalAlign = Label.HorizontalAlign.LEFT;
        const h = textHeight(l);
        this.y -= gapAbove;
        l.node.setPosition(0, this.y - h / 2);
        this.y -= h;
        return l;
    }
    private choice(title: string, key: Setting, options: [number, string][]) {
        this.paragraph(title, 16, true, 12);
        const gap = 8, w = (WIDTH - PAD * 2 - gap * (options.length - 1)) / options.length, h = 52;
        this.y -= 6;
        options.forEach(([value, label], i) => {
            const on = Save.data[key] === value;
            const b = this.button(this.content, label, w, h, on ? PICKED : SAND, INK, 14.5, () => {
                if (Save.data[key] === value) return;
                if (key === 'mode') Save.switchTo(value); else (Save.data as SaveData)[key] = value;
                this.actions.changed(key);
                Save.write();
                Sound.play('tap');
                this.refill();
            });
            if (on) {
                box(b, w, h, 15, hex('#b56f16'), 255, 'frame').node.setSiblingIndex(1);
            }
            b.setPosition((i - (options.length - 1) / 2) * (w + gap), this.y - h / 2);
        });
        this.y -= h;
    }
    private section(key: string, title: string, body: () => void) {
        this.y -= 12;
        const line = picture(this.content, 'px', WIDTH - PAD * 2, 2);
        paint(line, hex('#efe0c4'), 255);
        line.node.setPosition(0, this.y);
        const row = makeNode(this.content, 'section', 0, this.y - 25);
        row.getComponent(UITransform)!.setContentSize(WIDTH - PAD * 2, 48);
        const l = text(row, title, 16.5, hex(INK), WIDTH - PAD * 2);
        l.horizontalAlign = Label.HorizontalAlign.LEFT;
        text(row, this.expanded[key] ? '–' : '+', 24, hex('#a0672f')).node.setPosition(WIDTH / 2 - PAD - 10, 0);
        onTap(row, () => { this.expanded[key] = !this.expanded[key]; Sound.play('tap'); this.refill(); });
        this.y -= 48;
        if (this.expanded[key]) body();
    }
    private wideButton(label: string, ink: string, tapped: (l: Label) => void) {
        this.y -= 12;
        const n = this.button(this.content, label, WIDTH - PAD * 2, 48, SAND, ink, 15, () => tapped(n.getComponentInChildren(Label)!));
        n.setPosition(0, this.y - 24);
        this.y -= 48;
    }

    private fill() {
        this.y = 0;
        this.choice(T.size, 'mode', [[EASY, `6×6\n${T.easy}`], [SCORED, `8×8\n${T.hard}`], [ADVENTURE, `${T.adventure}\n${T.gems}`]]);
        this.paragraph(T.sizeNote, 13.5, false, 6);
        this.choice(T.sound, 'sound', [[2, T.all], [1, T.noVoice], [0, T.off]]);
        this.choice(T.music, 'music', [[1, T.on], [0, T.off]]);
        this.choice(T.vibrate, 'vibrate', [[1, T.on], [0, T.off]]);
        this.choice(T.effects, 'gentle', [[0, T.big], [1, T.gentle]]);
        this.choice(T.rest, 'restMinutes', [[0, T.none], [15, T.min15], [30, T.min30]]);
        this.paragraph(T.restNote, 13.5, false, 6);
        this.section('how', T.how, () => this.paragraph(T.howText, 14.5, false, 0));
        this.section('privacy', T.privacy, () => this.paragraph(T.privacyText + (hostedOnGitHub ? `\n\n${T.webNote}` : ''), 14.5, false, 0));
        this.section('feedback', T.feedback, () => {
            this.wideButton('github.com/Kuro1726', '#1a5fb4', () => sys.openURL(HOME_PAGE));
            this.wideButton(T.copy, INK, l => this.copyErrors(l));
        });
        this.wideButton([T.reset, T.resetAsk, T.resetDone][this.resetState], '#a3261a', () => {
            this.resetState = this.resetState === 1 ? 2 : 1;
            if (this.resetState === 2) this.actions.reset();
            this.refill();
        });
        this.paragraph(`Pop Pop!  ${T.version} ${VERSION}`, 13, false, 12).horizontalAlign = Label.HorizontalAlign.CENTER;
        this.y -= 14;
        this.content.getComponent(UITransform)!.setContentSize(WIDTH, -this.y);
    }
    /** Redraws the list without losing the scroll position. */
    private refill() {
        const at = this.scroll.getScrollOffset();
        this.content.destroyAllChildren();
        this.fill();
        this.scroll.scrollToOffset(new Vec2(0, Math.min(at.y, this.scroll.getMaxScrollOffset().y)), 0);
    }
    private copyErrors(l: Label) {
        const lines = ErrorLog.read();
        if (!lines.length) { l.string = T.noErrors; return; }
        if (sys.isBrowser && navigator.clipboard) {
            navigator.clipboard.writeText(`Pop Pop! ${VERSION}\n${navigator.userAgent}\n${lines.join('\n')}`).then(() => { l.string = T.copied; }, () => { l.string = lines[lines.length - 1]; });
        } else l.string = lines[lines.length - 1];
    }
}
