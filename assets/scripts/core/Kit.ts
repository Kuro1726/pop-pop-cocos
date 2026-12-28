import { Color, Font, Graphics, Label, Layers, Node, rect, resources, Size, Sprite, SpriteAtlas, SpriteFrame, UIOpacity, UITransform } from 'cc';

/** One percent of the play area's width. The play area is always 100 x 180 units. */
export const U = 7;

/** [light, main, dark] for each tile colour. */
export const COLORS = [
    ['#ffffff', '#ffffff', '#ffffff'],
    ['#ff9a86', '#ff5a45', '#cf3327'], ['#7fd8ff', '#2ea8f7', '#1a78c9'], ['#ffe873', '#ffc020', '#dd8a10'],
    ['#9bee95', '#46c65c', '#25954a'], ['#cfa9ff', '#9b63f5', '#6d3cc7'], ['#ffb5de', '#ff72bb', '#d5458f'],
];

export interface Friend { id: string; name: string; spots: string }
export const FRIENDS: Friend[] = [
    { id: 'ga', name: 'Chick', spots: '#ffd84f' }, { id: 'meo', name: 'Kitty', spots: '#ff9f4d' },
    { id: 'tho', name: 'Bunny', spots: '#ff9fc4' }, { id: 'ech', name: 'Froggy', spots: '#6ccb55' },
    { id: 'cun', name: 'Puppy', spots: '#c98f59' }, { id: 'heo', name: 'Piggy', spots: '#fb8fab' },
    { id: 'canhcut', name: 'Penguin', spots: '#4a72b8' }, { id: 'gautruc', name: 'Panda', spots: '#59616e' },
    { id: 'cao', name: 'Fox', spots: '#ee6b35' }, { id: 'gau', name: 'Bear', spots: '#9a663f' },
    { id: 'khunglong', name: 'Dinosaur', spots: '#38b9a6' }, { id: 'kylan', name: 'Unicorn', spots: '#b288f5' },
];
/** The n-th friend ever hatched. From the 13th on they come back wearing something new. */
export const friendFrame = (n: number) => {
    const round = Math.floor(n / 12);
    return FRIENDS[n % 12].id + (round ? 1 + (round - 1) % 4 : 0);
};

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Smooth at both ends. */
export const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pickOne = <V>(list: V[]) => list[Math.floor(Math.random() * list.length)];

const colorCache: Record<string, Color> = {};
export const hex = (code: string) => colorCache[code] || (colorCache[code] = new Color().fromHEX(code));

/** Loaded art, looked up by name. */
export class Art {
    static font: Font | null = null;
    private static atlases: SpriteAtlas[] = [];
    private static extra: Record<string, SpriteFrame> = {};

    static async load() {
        const get = <A>(path: string, type: any) => new Promise<A>((ok, fail) => resources.load(path, type, (e, a) => (e ? fail(e) : ok(a as any))));
        const single = async (name: string) => { this.extra[name.split('/').pop()!] = await get<SpriteFrame>(`art/${name}/spriteFrame`, SpriteFrame); };
        const atlases = Promise.all([get<SpriteAtlas>('art/main', SpriteAtlas), get<SpriteAtlas>('art/animals', SpriteAtlas)]);
        await Promise.all([
            get<Font>('art/Nunito', Font).then(f => { this.font = f; }),
            ...['board6', 'board8', 'sunburst', 'hatchBg', 'sleepBg', 'gem1', 'gem2', 'gem3', 'done', 'scenes/scene0', 'scenes/scene1', 'scenes/scene2', 'scenes/scene3'].map(single),
        ]);
        this.atlases = await atlases;
        for (const f of [this.frame('round'), this.frame('frame')]) f.insetLeft = f.insetRight = f.insetTop = f.insetBottom = 28;
        // Only the middle of the plain white square, so nothing bleeds in from its edges when stretched
        const plain = this.frame('px'), p = plain.rect;
        plain.rect = rect(p.x + 4, p.y + 4, 8, 8);
        plain.originalSize = new Size(8, 8);
        // Four quarters of each sleeping tile: the big pieces that fly off when it breaks
        for (let c = 1; c <= 6; c++) {
            const whole = this.frame(`tile${c}a`), r = whole.rect, w = r.width / 2, h = r.height / 2;
            for (let q = 0; q < 4; q++) {
                const part = new SpriteFrame();
                part.texture = whole.texture;
                part.rect = rect(r.x + (q % 2) * w, r.y + (q > 1 ? h : 0), w, h);
                part.originalSize = new Size(w, h);
                this.extra[`quarter${c}_${q}`] = part;
            }
        }
    }
    static frame(name: string): SpriteFrame {
        return this.found[name] || (this.found[name] = this.find(name));
    }
    private static found: Record<string, SpriteFrame> = {};
    private static find(name: string): SpriteFrame {
        const f = this.extra[name] || this.atlases[0]?.getSpriteFrame(name) || this.atlases[1]?.getSpriteFrame(name);
        if (!f) throw new Error(`Missing sprite: ${name}`);
        return f;
    }
}

export function makeNode(parent: Node | null, name: string, x = 0, y = 0): Node {
    const n = new Node(name);
    n.layer = Layers.Enum.UI_2D;
    n.addComponent(UITransform);
    if (parent) parent.addChild(n);
    n.setPosition(x, y);
    return n;
}

/** Moves and scales a node, but only when something changed: every write makes the engine rebuild its geometry. */
export function put(n: Node, x: number, y: number, sx = n.scale.x, sy = sx) {
    if (n.position.x !== x || n.position.y !== y) n.setPosition(x, y);
    if (n.scale.x !== sx || n.scale.y !== sy) n.setScale(sx, sy);
}

/** A picture w wide. The height follows the picture unless given. */
export function picture(parent: Node | null, frame: string, w: number, h = 0): Sprite {
    const n = makeNode(parent, frame), s = n.addComponent(Sprite), f = Art.frame(frame);
    s.sizeMode = Sprite.SizeMode.CUSTOM;
    s.trim = false; // keep the transparent margins, positions are measured with them
    s.spriteFrame = f;
    n.getComponent(UITransform)!.setContentSize(w, h || w * f.originalSize.height / f.originalSize.width);
    return s;
}

/** A rounded box. The node is scaled to get the corner radius, so give it no children. */
export function box(parent: Node | null, w: number, h: number, radius: number, color: Color, alpha = 255, frame = 'round'): Sprite {
    const s = picture(parent, frame, 64, 64);
    s.type = Sprite.Type.SLICED;
    resizeBox(s, w, h, radius);
    paint(s, color, alpha);
    return s;
}
export function resizeBox(s: Sprite, w: number, h: number, radius: number) {
    const k = Math.min(radius, w / 2, h / 2) / 28;
    s.node.getComponent(UITransform)!.setContentSize(w / k, h / k);
    s.node.setScale(k, k);
}

const tint = new Color();
export function paint(s: Sprite, color: Color, alpha: number) {
    tint.set(color.r, color.g, color.b, clamp(Math.round(alpha), 0, 255));
    if (!s.color.equals(tint)) s.color = tint;
}

/** Small text is drawn at double size and scaled down, so it stays sharp. Large text is not, because a label cannot be wider than 2048. */
export function text(parent: Node | null, content: string, size: number, color: Color, width = 0, bold = true): Label {
    const n = makeNode(parent, 'text'), l = n.addComponent(Label);
    const k = size > 36 ? 1 : 2;
    n.setScale(1 / k, 1 / k);
    l.font = Art.font;
    l.isBold = bold;
    l.fontSize = size * k;
    l.lineHeight = size * k * 1.35;
    l.color = color;
    l.string = content;
    if (width) {
        l.overflow = Label.Overflow.RESIZE_HEIGHT;
        l.enableWrapText = true;
        n.getComponent(UITransform)!.width = width * k;
    }
    return l;
}
export function textHeight(l: Label): number {
    l.updateRenderData(true);
    return l.node.getComponent(UITransform)!.height * l.node.scale.y;
}

/** A small golden crown that marks the best score. */
export function crown(parent: Node, w: number): Node {
    const n = makeNode(parent, 'crown'), g = n.addComponent(Graphics), h = w * 0.74;
    g.fillColor = hex('#ffc020');
    g.strokeColor = hex('#b56f16');
    g.lineWidth = w * 0.08;
    g.lineJoin = Graphics.LineJoin.ROUND;
    [[-0.4, -0.5], [-0.5, 0.3], [-0.24, -0.02], [0, 0.5], [0.24, -0.02], [0.5, 0.3], [0.4, -0.5]].forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h)));
    g.close();
    g.fill();
    g.stroke();
    return n;
}

export function opacityOf(n: Node): UIOpacity {
    return n.getComponent(UIOpacity) || n.addComponent(UIOpacity);
}
export const isShown = (n: Node | null) => !!n && n.activeInHierarchy;

/** Press feedback plus a tap handler. */
export function onTap(n: Node, tapped: () => void) {
    const scale = n.scale.clone();
    n.on(Node.EventType.TOUCH_START, () => n.setScale(scale.x * 0.92, scale.y * 0.92));
    n.on(Node.EventType.TOUCH_CANCEL, () => n.setScale(scale));
    n.on(Node.EventType.TOUCH_END, () => { n.setScale(scale); tapped(); });
}

/** An egg built in layers: any shell, any spot colour, up to three cracks. */
export class Egg {
    readonly node: Node;
    private shell: Sprite;
    private spots: Sprite;
    private cracks: Sprite[] = [];
    constructor(parent: Node, width: number) {
        this.node = makeNode(parent, 'egg');
        const layer = (f: string) => picture(this.node, f, width);
        this.shell = layer('egg0');
        this.spots = layer('eggSpots');
        layer('eggGloss');
        for (let i = 1; i <= 3; i++) this.cracks.push(layer(`crack${i}`));
        this.node.getComponent(UITransform)!.setContentSize(width, width * 1.2);
    }
    set(friend: number, cracks: number) {
        this.shell.spriteFrame = Art.frame(`egg${Math.floor(friend / 12) % 5}`);
        paint(this.spots, hex(FRIENDS[friend % 12].spots), 217);
        this.cracks.forEach((c, i) => { c.node.active = i < cracks; });
    }
}
