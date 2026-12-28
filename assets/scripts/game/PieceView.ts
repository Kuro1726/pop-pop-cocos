import { Node, Sprite, UIOpacity } from 'cc';
import { Art, hex, makeNode, opacityOf, paint, picture, put } from '../core/Kit';
import { SHAPES } from '../core/Rules';
import type { Piece } from '../core/Rules';

/** A piece drawn with cells of 100 units, so the node's scale is its cell size. */
export class PieceView {
    readonly node: Node;
    private tiles: Sprite[] = [];
    private shadows: Sprite[] = [];
    private gem: Sprite | null = null;
    private shown = '';
    private opacity: UIOpacity;

    constructor(parent: Node, name: string, private shadow = false) {
        this.node = makeNode(parent, name);
        this.opacity = opacityOf(this.node);
        this.node.active = false;
    }
    show(piece: Piece, awake: boolean) {
        const key = `${piece.shape}/${piece.color}/${awake}/${piece.gem || 0}/${piece.at || 0}`;
        this.node.active = true;
        if (key === this.shown) return;
        this.shown = key;
        const s = SHAPES[piece.shape];
        while (this.tiles.length < s.cells.length) {
            if (this.shadow) {
                const under = picture(this.node, 'tileWhite', 100);
                under.node.setSiblingIndex(0);
                paint(under, hex('#0b2a3c'), 51);
                this.shadows.push(under);
            }
            this.tiles.push(picture(this.node, 'tile1a', 100));
        }
        this.tiles.forEach((t, i) => {
            const cell = s.cells[i];
            t.node.active = !!cell;
            if (this.shadow) this.shadows[i].node.active = !!cell;
            if (!cell) return;
            const x = (cell[0] - s.w / 2 + 0.5) * 100, y = -(cell[1] - s.h / 2 + 0.5) * 100;
            t.spriteFrame = Art.frame(`tile${piece.color}${awake ? 'b' : 'a'}`);
            t.node.setPosition(x, y);
            if (this.shadow) this.shadows[i].node.setPosition(x, y - 16);
        });
        if (this.gem) this.gem.node.active = !!piece.gem;
        if (!piece.gem) return;
        if (!this.gem) this.gem = picture(this.node, 'gem1', 74);
        const cell = s.cells[piece.at || 0];
        this.gem.spriteFrame = Art.frame(`gem${piece.gem}`);
        this.gem.node.setSiblingIndex(this.node.children.length - 1);
        this.gem.node.setPosition((cell[0] - s.w / 2 + 0.5) * 100, -(cell[1] - s.h / 2 + 0.5) * 100);
    }
    place(x: number, y: number, cellSize: number, alpha = 1) {
        put(this.node, x, y, cellSize / 100);
        const next = Math.round(255 * alpha);
        if (this.opacity.opacity !== next) this.opacity.opacity = next;
    }
    hide() { this.node.active = false; }
}
