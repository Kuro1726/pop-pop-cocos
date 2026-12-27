import { BlockInputEvents, Node, Tween, tween, UITransform } from 'cc';
import { makeNode, opacityOf } from '../core/Kit';
import { Layout } from '../core/Layout';

/** A full-screen layer. It is built when it opens and rebuilt when the window changes size. */
export abstract class Screen {
    readonly node: Node;

    constructor(parent: Node, name: string) {
        this.node = makeNode(parent, name);
        this.node.addComponent(BlockInputEvents);
        this.node.active = false;
    }
    get isOpen() { return this.node.active; }

    protected abstract build(): void;

    protected appear(fade = 0.25) {
        this.rebuild();
        this.node.active = true;
        const o = opacityOf(this.node);
        o.opacity = fade ? 0 : 255;
        if (fade) tween(o).to(fade, { opacity: 255 }).start();
    }
    rebuild() {
        this.node.destroyAllChildren();
        Tween.stopAllByTarget(this.node); // a closing zoom would otherwise finish on the reopened screen
        this.node.setScale(1, 1);
        this.node.getComponent(UITransform)!.setContentSize(Layout.width, Layout.height);
        this.build();
    }
    close() {
        this.node.active = false;
        this.node.destroyAllChildren();
    }
    /** Called every frame while open. */
    update(_dt: number) { /* most screens only use tweens */ }
}
