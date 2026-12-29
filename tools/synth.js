// Every sound effect and all the music, made from oscillators and noise.
// Runs in a browser page: makeSynth(context) returns the instruments, and tools/export-audio.mjs records them.
//
// A combo lifts the music one semitone per step, up to eight. Anything with a pitch takes that `key`
// as well, so the blasts always play in tune with the music underneath.
function makeSynth(ac) {
  const master = ac.createGain(), limiter = ac.createDynamicsCompressor(), dirt = ac.createWaveShaper(), afterDirt = ac.createGain();
  master.gain.value = 0.95;
  limiter.threshold.value = -14; limiter.ratio.value = 9; limiter.attack.value = 0.002; limiter.release.value = 0.16;
  // Distortion adds overtones, so that a small phone speaker still carries the low thumps
  dirt.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 5)); dirt.oversample = '2x';
  afterDirt.gain.value = 0.62;
  dirt.connect(afterDirt).connect(master).connect(limiter).connect(ac.destination);
  const hiss = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate), data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  /** Semitones above C5. */
  const hz = n => 523.25 * 2 ** (n / 12);
  function tone(from, to, at, length, loud, type = 'sine', out = master) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(from, at);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + length);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(g).connect(out); o.start(at); o.stop(at + length + 0.02);
  }
  function noise(at, length, loud, center, type = 'bandpass') {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = hiss; f.type = type; f.frequency.value = center; f.Q.value = 0.8;
    g.gain.setValueAtTime(loud, at); g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    s.connect(f).connect(g).connect(master); s.start(at); s.stop(at + length);
  }
  const bar = (n, at = 0, loud = 0.3) => { const f = hz(n); tone(f, f, at, 0.42, loud); tone(f * 4, f * 4, at, 0.09, loud * 0.35); };

  function boom(at, power, loud, tail) {
    noise(at, 0.05, 1.2 * loud, 3200); noise(at + 0.01, 0.12, 0.9 * loud, 900);
    tone(260, 42, at, tail * 0.7, 0.8 * loud, 'sine', dirt); tone(120, 30, at, tail, 0.6 * loud, 'triangle', dirt);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = hiss; s.loop = true; f.type = 'lowpass'; f.Q.value = 1.5;
    f.frequency.setValueAtTime(2600 + power * 520, at); f.frequency.exponentialRampToValueAtTime(110, at + tail);
    g.gain.setValueAtTime(0.75 * loud, at); g.gain.exponentialRampToValueAtTime(0.001, at + tail);
    s.connect(f).connect(g).connect(dirt); s.start(at); s.stop(at + tail);
  }

  const _ = null, CHORDS = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2], [0, 4, 7], [-3, 0, 4], [-7, -3, 0], [0, 4, 7]];
  const TUNE = [4, 7, _, 12, _, 7, 4, _, 9, _, 7, 4, _, 0, 4, _, 5, _, 9, 12, _, 9, 5, _, 7, _, 7, 11, 14, _, 11, _, 12, _, 7, 4, _, 7, 12, _, 9, 12, _, 9, 7, _, 4, _, 5, _, 5, 9, 7, _, 2, _, 0, _, 4, _, 7, _, _, _];
  const STEP = 60 / 116 / 2;

  return {
    pick() { tone(260, 700, 0, 0.1, 0.32); noise(0, 0.025, 0.2, 2600); tone(700, 900, 0.07, 0.06, 0.12); },
    tick() { tone(1500, 1150, 0, 0.028, 0.12); },
    /** Two dull knocks: no room here. */
    nope() { tone(250, 190, 0, 0.09, 0.3, 'triangle'); tone(210, 150, 0.1, 0.13, 0.32, 'triangle'); },
    back() { tone(360, 200, 0, 0.16, 0.16); },
    deal(i) { tone(340 + i * 90, 620 + i * 120, 0, 0.08, 0.2); },
    tap() { bar(9, 0, 0.18); },
    /** A knock, with a note that climbs while a combo runs. */
    place(key) { tone(230, 62, 0.05, 0.17, 0.55, 'sine', dirt); noise(0.05, 0.05, 0.5, 750); noise(0.05, 0.02, 0.3, 2800); bar(key - 12, 0.05, 0.26); },
    /** One tile bursting: a soft thump and one bar of a xylophone. */
    pop(note) { tone(430, 85, 0, 0.11, 0.42); noise(0, 0.05, 0.16, 2200); bar(note); },
    bell(note) { bar(note, 0, 0.26); },
    /** The chord that closes a blast, longer and lower for more lines. */
    line(lines, key) {
      [0, 4, 7, 12, 16].slice(0, 2 + lines).forEach((n, i) => bar(key + n, i * 0.035, 0.24));
      if (lines < 2) return;
      tone(130, 45, 0, 0.5, 0.6);
      [12, 14, 16, 19, 21, 24, 26, 28].forEach((n, i) => bar(key + n, 0.1 + i * 0.045, 0.1));
    },
    charge(length) {
      tone(90, 620, 0.06, length - 0.07, 0.28, 'triangle');
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = hiss; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.2;
      f.frequency.setValueAtTime(300, 0); f.frequency.exponentialRampToValueAtTime(5000, length);
      g.gain.setValueAtTime(0.001, 0); g.gain.exponentialRampToValueAtTime(0.35, length - 0.02); g.gain.linearRampToValueAtTime(0, length);
      s.connect(f).connect(g).connect(master); s.start(0); s.stop(length);
    },
    /**
     * Step 1 is a clean, round pop that stays pleasant the hundredth time. Step 2 is a short punch, and from there
     * each step adds weight, an echo and falling crumbs. Step 6 is kept for an emptied board. Echo times match the ones in Effects.ts.
     */
    blast(step) {
      if (step === 1) { tone(320, 95, 0, 0.16, 0.6); tone(640, 190, 0, 0.07, 0.25); noise(0, 0.045, 0.35, 2600); noise(0.02, 0.14, 0.12, 6500, 'highpass'); return; }
      boom(0, step, step === 2 ? 0.65 : 0.8 + step * 0.04, [0.44, 0.6, 0.85, 1.15, 1.4, 1.7][step - 1]);
      if (step === 6) boom(0.24, 6, 1, 1.7);
      [0.13, 0.25, 0.38].slice(0, step - 2).forEach((at, i) => boom(at, step * 0.5, 0.55 - i * 0.08, 0.6));
      for (let i = 0; i < [2, 6, 11, 17, 23, 34][step - 1]; i++) noise(0.12 + Math.random() * (0.1 + step * 0.17), 0.03, 0.35, 2000 + Math.random() * 3500);
    },
    firework() { tone(170, 60, 0, 0.22, 0.3, 'sine', dirt); noise(0, 0.2, 0.35, 1500); for (let i = 0; i < 7; i++) noise(0.08 + Math.random() * 0.4, 0.02, 0.25, 4000 + Math.random() * 3000); },
    /** The combo goes out: a soft slide down. */
    lost() { tone(520, 190, 0, 0.32, 0.2, 'triangle'); tone(390, 140, 0.05, 0.34, 0.14); noise(0, 0.3, 0.1, 700); },
    crack(i) { noise(0, 0.07, 0.6, 3200); noise(0.05, 0.05, 0.4, 2400); tone(160 + i * 50, 90, 0, 0.12, 0.4); },
    hatch() {
      tone(150, 40, 0, 0.6, 0.7); noise(0, 0.35, 0.5, 1200);
      [0, 4, 9, 12, 16, 21, 24].forEach((n, i) => bar(n, 0.12 + i * 0.075, 0.28));
      [12, 16, 21, 28].forEach(n => bar(n, 0.75, 0.2));
    },
    /** A finished level. */
    win() {
      [[0, 0], [4, 0.13], [7, 0.26], [12, 0.39], [7, 0.58], [12, 0.71]].forEach(([n, at]) => { bar(n, at, 0.28); bar(n - 12, at, 0.2); });
      [12, 16, 19, 24].forEach(n => bar(n, 0.95, 0.2)); tone(130.8, 130.8, 0.95, 0.7, 0.35, 'triangle', dirt);
      for (let i = 0; i < 8; i++) bar(24 + [0, 4, 7, 12][i % 4], 1.05 + i * 0.05, 0.05);
    },
    animal(i) { tone(420 + i * 45, 820 + i * 60, 0, 0.12, 0.25); tone(820 + i * 60, 560 + i * 45, 0.12, 0.14, 0.22); },
    /** Eight bars in C major. The base music plays three rounds, the last without the tune. A combo adds its key and, step by step, a rhythm section. */
    music(steps, key = 0) {
      for (let step = 0; step < steps; step++) {
        const at = 0.05 + step * STEP, chord = CHORDS[Math.floor(step / 8) % 8], beat = step % 8, round = Math.floor(step / 64) % 3, note = TUNE[step % 64];
        if (note !== _ && round < 2) { const f = hz(key + note + (round === 1 && Math.floor(step / 8) % 8 > 3 ? 12 : 0)); tone(f, f, at, 0.3, 0.13); tone(f * 3, f * 3, at, 0.06, 0.03); }
        if (beat === 0 || beat === 4) { const f = hz(key + chord[beat ? 2 : 0] - 24); tone(f, f, at, 0.34, 0.2, 'triangle'); }
        if (beat % 2) for (const n of chord) { const f = hz(key + n); tone(f, f, at, 0.13, 0.035, 'triangle'); }
        if (!key) continue;
        noise(at, 0.035, beat % 2 ? 0.1 : 0.05, 8000, 'highpass');
        if (key > 1 && beat % 4 === 0) tone(150, 48, at, 0.14, 0.3);
        if (key > 3 && beat % 4 === 2) noise(at, 0.09, 0.16, 1900);
        if (key > 5 && beat % 2) { const f = hz(key + chord[0] - 12); tone(f, f, at, 0.12, 0.08, 'triangle'); }
      }
    },
  };
}
