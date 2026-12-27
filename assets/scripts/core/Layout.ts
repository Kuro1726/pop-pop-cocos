import { screen, view } from 'cc';
import { U } from './Kit';
import { Save } from './Save';

/** Where everything goes. The origin is the centre of the screen and y points up, as in Cocos. */
export class Layout {
    static width = 700;
    static height = 1260;
    static left = -350;
    /** Top of the play area. */
    static top = 630;
    static n = 6;
    /** Size of one board cell. */
    static cell = 100;
    /** Top left corner of the cells. */
    static boardX = 0;
    static boardY = 0;
    static trayTop = 0;
    /** Design units per CSS pixel, for things that must keep a real-world size. */
    static pixel = 1;

    static refresh() {
        const size = view.getVisibleSize(), spare = size.height - 180 * U;
        this.width = size.width;
        this.height = size.height;
        this.left = -50 * U;
        this.top = size.height / 2 - Math.min(spare * 0.3, 14 * U);
        this.n = Save.data.size;
        this.cell = 88 * U / this.n;
        this.boardX = this.left + 6 * U;
        this.boardY = this.top - 54 * U - Math.min(spare * 0.2, 8 * U);
        this.trayTop = this.boardY - 94.5 * U - Math.min(spare * 0.15, 6 * U);
        this.pixel = size.width / Math.max(1, screen.windowSize.width / screen.devicePixelRatio);
    }
    static cellX(k: number) { return this.boardX + (k % this.n + 0.5) * this.cell; }
    static cellY(k: number) { return this.boardY - (Math.floor(k / this.n) + 0.5) * this.cell; }
    static slotX(i: number) { return this.left + (18 + i * 32) * U; }
    static get slotY() { return this.trayTop - 14.5 * U; }
    static get boardCenterY() { return this.boardY - 44 * U; }
}
