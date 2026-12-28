import { AudioClip, AudioSource, Node, resources, sys } from 'cc';
import { Save } from './Save';
import { Timeline } from './Timeline';

const MUSIC_VOLUME = 0.95, DUCKED = 0.1;
/** Length of the eight bars that every version of the music shares. */
const EIGHT_BARS = 64 * 60 / 116 / 2;
/** Steps the music can climb. A combo of 9 reaches the last one, and longer combos stay there. */
export const TOP_KEY = 8;
/** Semitones of the pentatonic scale: any two neighbours sound good together. */
const PENTATONIC = [0, 2, 4, 7, 9];
export const note = (step: number) => PENTATONIC[step % 5] + 12 * Math.floor(step / 5);

/** Children laughing: a chuckle, a real laugh, and two of them together. Every kind has takes that differ from each other. */
const LAUGHS = { giggle: ['giggle0', 'giggle1', 'giggle2'], laugh: ['laugh0', 'laugh1'], joy: ['joy'] };
/** Milliseconds between two laughs. Laughter after every single clear would soon be tiring. */
const LAUGH_REST = 6000;

/** Every sound in the game goes through here, so the parents' settings apply everywhere. */
export class Sound {
    private static clips: Record<string, AudioClip> = {};
    private static effects: AudioSource;
    private static voice: AudioSource;
    private static music: AudioSource;
    private static laughter: AudioSource;
    private static laughedAt = -LAUGH_REST;
    private static lastLaugh = '';
    private static duckFor = 0;
    private static duckTo = DUCKED;
    private static musicWanted = false;
    /** Semitones above the home key: what is wanted, and what is playing. */
    private static key = 0;
    private static playingKey = 0;

    /** Returns at once. Sounds arrive in the background, and one that is missing stays silent. */
    static load(host: Node) {
        this.effects = host.addComponent(AudioSource);
        this.voice = host.addComponent(AudioSource);
        this.music = host.addComponent(AudioSource);
        this.laughter = host.addComponent(AudioSource);
        for (const s of [this.effects, this.voice, this.music, this.laughter]) s.playOnAwake = false;
        this.music.loop = true;
        this.music.volume = MUSIC_VOLUME;
        const paths = resources.getDirWithPath('audio', AudioClip).map(f => f.path);
        // The music files are the largest, so they come last, the combo versions after the main one
        const rank = (path: string) => (/\/heat\d$/.test(path) ? 2 : /\/music$/.test(path) ? 1 : 0);
        paths.sort((a, b) => rank(a) - rank(b));
        for (const path of paths) resources.load(path, AudioClip, (e, clip) => {
            if (e) return console.warn(`sound ${path}: ${e.message}`);
            this.clips[clip.name] = clip;
            if (clip.name !== 'music') return;
            this.music.clip = clip;
            if (this.musicWanted) this.music.play();
        });
    }
    static play(name: string, volume = 1) {
        const clip = this.clips[name];
        if (Save.data.sound > 0 && clip) this.effects.playOneShot(clip, volume);
    }
    /** A bell in tune with the music. `step` counts up the scale. */
    static bell(step: number, volume = 1) { this.play(`bell${Math.min(36, note(step) + this.key)}`, volume); }

    /** A new line cuts off the previous one. */
    static say(name: string) {
        const clip = this.clips[`voice_${name}`];
        if (Save.data.sound < 2 || !clip) return;
        this.voice.stop();
        this.voice.clip = clip;
        this.voice.play();
    }
    /** `joy` is for the rare big moments and plays at once, unless it is still ringing. The others keep a pause between them. Goes with the voice setting. */
    static laugh(kind: keyof typeof LAUGHS) {
        const now = Timeline.now, takes = LAUGHS[kind].filter(n => !!this.clips[n]), fresh = takes.filter(n => n !== this.lastLaugh);
        if (Save.data.sound < 2 || !takes.length || now - this.laughedAt < (kind !== 'joy' ? LAUGH_REST : this.lastLaugh === 'joy' ? 4000 : 0)) return;
        this.lastLaugh = fresh.length ? fresh[Math.floor(Math.random() * fresh.length)] : takes[0];
        this.laughedAt = now;
        this.laughter.stop();
        this.laughter.clip = this.clips[this.lastLaugh];
        this.laughter.play();
        this.duckMusic(this.laughter.clip.getDuration(), 0.45);
    }
    /** Lets the blast be heard: the music steps back, then returns. */
    static duckMusic(seconds: number, to = DUCKED) {
        this.duckTo = this.duckFor > 0 ? Math.min(this.duckTo, to) : to;
        this.duckFor = Math.max(this.duckFor, seconds);
    }
    /** Lifts the music by semitones while a combo grows. The change hides behind the blast. */
    static setKey(key: number) { this.key = Math.max(0, Math.min(TOP_KEY, key)); }

    private static changeKey() {
        const clip = this.clips[this.key ? `heat${this.key}` : 'music'];
        // Still loading: stay in the old key and try again
        if (!clip) return;
        const at = this.music.currentTime % EIGHT_BARS;
        this.playingKey = this.key;
        this.music.stop();
        this.music.clip = clip;
        this.music.play();
        // The same beat of the same tune, only higher
        this.music.currentTime = at;
    }

    /** Starts or stops the music to match the settings. Call again after any change. */
    static applySettings(musicAllowed = true) {
        this.musicWanted = musicAllowed && Save.data.sound > 0 && Save.data.music > 0;
        if (!this.music || !this.music.clip) return;
        if (this.musicWanted) { if (!this.music.playing) this.music.play(); } else this.music.pause();
    }
    static update(dt: number) {
        if (!this.music || !this.musicWanted || !this.music.clip) return;
        this.duckFor -= dt;
        const changing = this.key !== this.playingKey && !!this.clips[this.key ? `heat${this.key}` : 'music'];
        const goal = changing ? DUCKED : this.duckFor > 0 ? this.duckTo : MUSIC_VOLUME, now = this.music.volume;
        if (Math.abs(goal - now) > 0.005) this.music.volume = now + (goal - now) * Math.min(1, dt / (goal < now ? 0.04 : 0.35));
        if (changing && this.music.volume < 0.25) this.changeKey();
    }
    static vibrate(pattern: number | number[]) {
        if (!Save.data.vibrate || !sys.isBrowser) return;
        try { navigator.vibrate && navigator.vibrate(pattern); } catch (e) { /* not supported */ }
    }
}
