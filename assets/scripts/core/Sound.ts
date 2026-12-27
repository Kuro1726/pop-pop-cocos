import { AudioClip, AudioSource, Node, resources, sys } from 'cc';
import { Save } from './Save';

const MUSIC_VOLUME = 0.95;

/** Every sound in the game goes through here, so the parents' settings apply everywhere. */
export class Sound {
    private static clips: Record<string, AudioClip> = {};
    private static effects: AudioSource;
    private static voice: AudioSource;
    private static music: AudioSource;
    private static duckFor = 0;
    private static musicWanted = false;

    /** Returns at once. Sounds arrive in the background, and one that is missing stays silent. */
    static load(host: Node) {
        this.effects = host.addComponent(AudioSource);
        this.voice = host.addComponent(AudioSource);
        this.music = host.addComponent(AudioSource);
        for (const s of [this.effects, this.voice, this.music]) s.playOnAwake = false;
        this.music.loop = true;
        this.music.volume = MUSIC_VOLUME;
        const paths = resources.getDirWithPath('audio', AudioClip).map(f => f.path);
        // The music is the largest file, so it comes last
        paths.sort((a, b) => +a.endsWith('/music') - +b.endsWith('/music'));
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
    /** A new line cuts off the previous one. */
    static say(name: string) {
        const clip = this.clips[`voice_${name}`];
        if (Save.data.sound < 2 || !clip) return;
        this.voice.stop();
        this.voice.clip = clip;
        this.voice.play();
    }
    /** Lets the blast be heard: the music steps back, then returns. */
    static duckMusic(seconds: number) { this.duckFor = Math.max(this.duckFor, seconds); }

    /** Starts or stops the music to match the settings. Call again after any change. */
    static applySettings(musicAllowed = true) {
        this.musicWanted = musicAllowed && Save.data.sound > 0 && Save.data.music > 0;
        if (!this.music || !this.music.clip) return;
        if (this.musicWanted) { if (!this.music.playing) this.music.play(); } else this.music.pause();
    }
    static update(dt: number) {
        if (!this.music || !this.musicWanted) return;
        this.duckFor -= dt;
        const goal = this.duckFor > 0 ? 0.1 : MUSIC_VOLUME, now = this.music.volume;
        if (Math.abs(goal - now) > 0.005) this.music.volume = now + (goal - now) * Math.min(1, dt / (goal < now ? 0.04 : 0.5));
    }
    static vibrate(pattern: number | number[]) {
        if (!Save.data.vibrate || !sys.isBrowser) return;
        try { navigator.vibrate && navigator.vibrate(pattern); } catch (e) { /* not supported */ }
    }
}
