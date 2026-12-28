// Run: node tests/rules.test.mjs   (Node 24, which loads TypeScript directly)
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Cocos imports have no file extension; teach Node to find them
registerHooks({ resolve: (id, ctx, next) => next(/^\.\.?\//.test(id) && !/\.\w+$/.test(id) ? id + '.ts' : id, ctx) });
const R = await import('../assets/scripts/core/Rules.ts');
const { repair, Save } = await import('../assets/scripts/core/Save.ts');
const { LEVELS } = await import('../assets/scripts/core/Levels.ts');
const empty = n => Array(n * n).fill(0);

test('a row and a column clear together and share one cell', () => {
  const b = empty(6);
  for (let i = 0; i < 6; i++) if (i !== 2) { b[12 + i] = 1; b[i * 6 + 2] = 2; }
  const before = b.slice(), m = R.play(b, 6, R.SHAPES[0], 2, 2, 3);
  assert.equal(m.lines.length, 2);
  assert.equal(m.cleared.length, 11);
  assert.equal(m.clearedTiles.length, 11);
  assert(m.board.every(v => v === 0));
  assert.deepEqual(b, before, 'the input board must not change');
});

test('shapes cannot leave the board or overlap', () => {
  const b = empty(6); b[0] = 1;
  assert(!R.fits(b, 6, R.SHAPES[0], 0, 0));
  assert(!R.fits(b, 6, R.SHAPES[3], 4, 0));
  assert(!R.fits(b, 6, R.SHAPES[3], -1, 1));
  assert(R.fits(b, 6, R.SHAPES[3], 3, 0));
});

test('the first board needs one drag to blast', () => {
  for (const n of [6, 8]) {
    const { board, tray } = R.firstBoard(n);
    if (n === 6) assert.equal(R.bestSpot(board, n, R.SHAPES[tray[1].shape]).lines, 1);
    assert(R.canMove(board, n, tray));
  }
});

test('lines one cell short glow in the right place', () => {
  const b = empty(6);
  for (let i = 0; i < 5; i++) b[i] = 1;
  const { awake, gaps } = R.almostFull(b, 6);
  assert.deepEqual([...gaps], [5]);
  assert.equal(awake.size, 5);
});

for (const n of [6, 8]) test(`a clumsy player is never dealt an impossible tray (${n}x${n})`, () => {
  let moves = 0, blasts = 0, stuck = 0;
  for (let game = 0; game < 120; game++) {
    let b = empty(n);
    for (let round = 0; round < 20; round++) {
      const tray = R.deal(b, n);
      assert.equal(tray.length, 3);
      assert.equal(new Set(tray.map(p => p.color)).size, 3);
      assert(R.canMove(b, n, tray));
      for (const p of tray) {
        const s = R.SHAPES[p.shape], spots = [];
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (R.fits(b, n, s, x, y)) spots.push({ x, y });
        if (!spots.length) { stuck++; b = empty(n); break; }
        const c = Math.random() < 0.4 ? R.bestSpot(b, n, s) : spots[Math.floor(Math.random() * spots.length)];
        const m = R.play(b, n, s, c.x, c.y, p.color);
        b = m.board; moves++; if (m.lines.length) blasts++;
      }
    }
  }
  assert(moves / blasts < (n === 6 ? 6 : 14), `blasts are too rare: one in ${(moves / blasts).toFixed(1)} moves`);
  console.log(`${n}x${n}: ${moves} moves, a blast every ${(moves / blasts).toFixed(1)}, stuck every ${(moves / Math.max(1, stuck)).toFixed(0)}`);
});

test('broken saves are repaired', () => {
  const bad = [null, 5, 'x', [], { size: 7 }, { size: 6, board: [1, 2], tray: 'x', friends: -3, stars: 'a' },
    { size: 6, board: empty(6), tray: [null, null, null] }, { size: 6, board: empty(6).fill(9), tray: [{ shape: 0, color: 1 }, null, null] },
    { size: 6, board: empty(6), tray: [{ shape: 99, color: 1 }, null, null] }, { size: 6, board: empty(6), tray: [{}, null, null] }];
  for (const raw of bad) {
    const { data } = repair(raw);
    assert.equal(data.board.length, data.size ** 2);
    assert.equal(data.tray.length, 3);
    assert(data.friends >= 0 && data.stars >= 0);
    assert(R.canMove(data.board, data.size, data.tray));
  }
});

test('a good save survives a round trip, and starting over keeps settings', () => {
  const box = {}, storage = { getItem: k => box[k] ?? null, setItem: (k, v) => { box[k] = v; } };
  Save.load(storage);
  assert(Save.fresh);
  Object.assign(Save.data, { friends: 14, stars: 2, music: 0 }); Save.switchTo(8);
  Save.load(storage);
  assert(!Save.fresh);
  assert.equal(Save.data.friends, 14); assert.equal(Save.data.music, 0); assert.equal(Save.data.board.length, 64);
  Save.startOver();
  assert.equal(Save.data.friends, 0); assert.equal(Save.data.music, 0); assert.equal(Save.data.size, 8);
  Save.load({ getItem: () => '{broken', setItem() { throw new Error('full'); } });
  Save.write();
  assert.equal(Save.data.board.length, 36);
});

test('points: more lines at once and longer combos are worth more', () => {
  assert.equal(R.points(4, 0, 0, false), 20);
  assert.equal(R.points(4, 1, 0, false), 120);
  assert.equal(R.points(4, 2, 0, false), 320);
  assert.equal(R.points(4, 1, 2, false), 320);
  assert.equal(R.points(1, 1, 0, true), 605);
  assert(R.points(1, 2, 0, false) > 2 * R.points(1, 1, 0, false));
});

test('scores: the best survives a new round, a new board and an old save', () => {
  const memory = {};
  const storage = { getItem: k => memory[k] ?? null, setItem: (k, v) => { memory[k] = v; } };
  Save.load(storage);
  Save.switchTo(8);
  Save.addPoints(700);
  Save.data.continued = 1;
  Save.newRound();
  assert.deepEqual([Save.data.score, Save.data.best, Save.data.target, Save.data.continued], [0, 700, 700, 0]);
  assert(Save.data.board.length === 64 && R.fullLines(Save.data.board, 8).length === 0 && R.canMove(Save.data.board, 8, Save.data.tray));
  Save.addPoints(300);
  Save.write();
  Save.load(storage);
  assert.deepEqual([Save.data.score, Save.data.best], [300, 700]);
  Save.startOver();
  assert.deepEqual([Save.data.score, Save.data.best, Save.data.target], [0, 0, 0]);
  // A save from before scores existed, and one with nonsense in it
  const { score, best, target, continued, mode, got, tidied, level, levelStars, waiting, ...old } = Save.data;
  assert.deepEqual([repair(old).data.score, repair(old).data.best], [0, 0]);
  const odd = repair({ ...old, score: 90, best: 'x', target: 5000 }).data;
  assert.deepEqual([odd.score, odd.best, odd.target], [90, 90, 90]);
});

test('each board size keeps its own game', () => {
  const memory = {};
  const storage = { getItem: k => memory[k] ?? null, setItem: (k, v) => { memory[k] = v; } };
  Save.load(storage);
  Save.switchTo(8);
  Save.addPoints(450);
  Save.data.board = Save.data.board.map((v, k) => (k === 60 ? 3 : v));
  const big = Save.data.board.slice();
  Save.switchTo(6);
  assert.deepEqual([Save.data.board.length, Save.data.score, Save.data.best], [36, 0, 450]);
  Save.load(storage);
  Save.switchTo(8);
  assert.deepEqual([Save.data.board, Save.data.score, Save.data.best], [big, 450, 450]);
  Save.data.waiting[6].board = [1, 2];
  assert.deepEqual(repair(JSON.parse(JSON.stringify(Save.data))).data.waiting, {}, 'a broken waiting game is dropped');
  Save.startOver();
  assert.deepEqual(Save.data.waiting, {});
});

test('a save from version 1.2 keeps both of its games', () => {
  const tray = [{ shape: 5, color: 1 }, null, null], old = { size: 6, friends: 3, best: 900, board: empty(6).fill(2, 0, 4), tray,
    parked: { board: empty(8).fill(3, 0, 5), tray, score: 640, target: 900, continued: 1 } };
  const { data } = repair(old);
  assert.deepEqual([data.mode, data.size, data.friends, data.board], [6, 6, 3, old.board]);
  assert.deepEqual([data.waiting[8].score, data.waiting[8].board], [640, old.parked.board]);
});

test('the best spot counts the lines that playing it really clears', () => {
  for (let i = 0; i < 400; i++) {
    const n = i % 2 ? 6 : 8, b = empty(n).map(() => (Math.random() < 0.7 ? 1 : 0)), s = R.SHAPES[i % R.SHAPES.length];
    if (R.fullLines(b, n).length) continue;
    const spot = R.bestSpot(b, n, s);
    if (spot) assert.equal(spot.lines, R.play(b, n, s, spot.x, spot.y, 1).lines.length);
  }
});

test('a kind dealer keeps combos going and empties the board more often than a careless one', () => {
  const run = (help) => {
    let blasts = 0, emptied = 0;
    for (let game = 0; game < 30; game++) {
      let b = empty(6), since = 9;
      for (let round = 0; round < 25; round++) for (const p of R.deal(b, 6, Math.random, { help, comboMoves: Math.max(0, 3 - since) })) {
        const s = R.SHAPES[p.shape], spot = R.bestSpot(b, 6, s);
        if (!spot) { b = empty(6); break; }
        const m = R.play(b, 6, s, spot.x, spot.y, 1);
        b = m.board; since++;
        if (m.lines.length) { blasts++; since = 0; if (b.every(v => !v)) emptied++; }
      }
    }
    return { blasts, emptied };
  };
  const kind = run(1), careless = run(0);
  console.log('kind', kind, 'careless', careless);
  assert(kind.emptied > careless.emptied * 2 && kind.blasts > careless.blasts);
});

test('every level starts fair and can be finished', () => {
  const pieces = [];
  LEVELS.forEach((level, i) => {
    assert.equal(level.board.length, level.size ** 2, `level ${i + 1}`);
    assert.equal(R.fullLines(level.board, level.size).length, 0, `level ${i + 1} starts with a full line`);
    assert(level.goal.every((want, k) => want >= level.board.filter(v => R.gemOf(v) === k + 1).length), `level ${i + 1} holds more gems than it asks for`);
    Save.switchTo(1); Save.openLevel(i);
    const d = Save.data;
    let moves = 0, since = 9, combo = 0;
    for (; !Save.levelWon && moves < 500; moves++) {
      const options = d.tray.flatMap((p, slot) => { const s = p && R.bestSpot(d.board, d.size, R.SHAPES[p.shape]); return s ? [{ slot, ...s, score: s.score + Math.random() * 5 }] : []; }).sort((a, b) => b.score - a.score);
      if (!options.length) { d.tidied++; d.board = d.board.map(() => 0); Save.dealTray(); continue; }
      const o = options[0], p = d.tray[o.slot], m = R.play(d.board, d.size, R.SHAPES[p.shape], o.x, o.y, p.color, p.gem, p.at);
      d.board = m.board; d.tray[o.slot] = null;
      since++; if (m.lines.length) { combo = since <= 3 ? combo + 1 : 0; since = 0; }
      if (level.points) Save.addPoints(R.points(m.placed.length, m.lines.length, since ? 0 : combo, m.board.every(v => !v)));
      m.clearedTiles.forEach(v => { if (R.gemOf(v)) d.got[R.gemOf(v) - 1]++; });
      if (d.tray.every(p => !p)) Save.dealTray();
    }
    assert(Save.levelWon, `level ${i + 1} is not finished after 500 moves`);
    assert(moves >= 10, `level ${i + 1} is over after ${moves} moves`);
    assert.equal(!!level.points, i % 2 === 0, 'points and gems take turns');
    pieces.push(moves);
  });
  console.log('moves per level', pieces.join(' '));
});

test('finishing a level pays stars, opens the next one and survives a restart', () => {
  const memory = {}, storage = { getItem: k => memory[k] ?? null, setItem: (k, v) => { memory[k] = v; } };
  Save.load(storage);
  Save.switchTo(1);
  assert(!Save.isOpen(1));
  Save.data.tidied = 1;
  assert.equal(Save.finishLevel(), 2);
  assert.deepEqual([Save.data.level, Save.data.levelStars, Save.data.stars, Save.data.tidied], [1, [2], 2, 0]);
  assert(Save.isOpen(1) && !Save.isOpen(2));
  Save.openLevel(0); Save.data.tidied = 9;
  assert.equal(Save.finishLevel(), 1);
  assert.equal(Save.data.levelStars[0], 2, 'a worse run does not take stars away');
  Save.openLevel(9); Save.data.got = [2, 1];
  const board = Save.data.board.slice();
  Save.switchTo(6); Save.load(storage); Save.switchTo(1);
  assert.deepEqual([Save.data.size, Save.data.board, Save.data.got], [8, board, [2, 1]]);
  Save.data.board[0] = 47; Save.write(); Save.load(storage);
  assert.deepEqual([Save.data.mode, Save.data.board], [1, LEVELS[9].board], 'a broken level starts over');
  Save.data.got = [3]; Save.write(); Save.load(storage);
  assert.deepEqual(Save.data.got, [0, 0], 'so does one whose task has changed');
  Save.openLevel(0); Save.addPoints(150); Save.write(); Save.load(storage);
  assert.deepEqual([Save.data.score, Save.data.best], [150, 0], 'points of a level are kept, but are no record');
});

test('diagonal pieces only need their own cells, and small ones stay out of the way on the 6x6 board', () => {
  const diagonal = R.SHAPES.slice(23);
  assert.deepEqual(diagonal.map(s => s.cells.length), [2, 2, 3, 3]);
  for (const s of diagonal) assert(s.cells.every(([x, y], i) => i === 0 || (y === s.cells[i - 1][1] + 1 && Math.abs(x - s.cells[i - 1][0]) === 1)));
  const b = empty(6); b[1] = b[6] = 1;
  assert(R.fits(b, 6, diagonal[0], 0, 0), 'the empty corners of its box may be taken');
  assert(!R.fits(b, 6, diagonal[1], 0, 0));
  assert(diagonal.filter(s => s.cells.length === 3).every(s => s.weight6 === 0));
});

test('a new round gets a combo going within the first few moves', () => {
  Save.startOver(); Save.switchTo(8);
  let early = 0;
  const games = 60, d = Save.data;
  for (let game = 0; game < games; game++) {
    Save.newRound();
    assert.equal(R.fullLines(d.board, 8).length, 0);
    let since = 9, combo = 0, top = 0, dry = 0;
    for (let i = 0; i < 9; i++) {
      const options = d.tray.flatMap((p, slot) => { const s = p && R.bestSpot(d.board, 8, R.SHAPES[p.shape]); return s ? [{ slot, ...s }] : []; }).sort((a, b) => b.score - a.score);
      if (!options.length) break;
      const o = options[0], m = R.play(d.board, 8, R.SHAPES[d.tray[o.slot].shape], o.x, o.y, 1);
      d.board = m.board; d.tray[o.slot] = null; since++; dry++;
      if (m.lines.length) { combo = since <= 3 ? combo + 1 : 0; since = dry = 0; top = Math.max(top, combo); }
      if (d.tray.every(p => !p)) Save.dealTray(Math.max(0, 3 - since), dry);
    }
    if (top >= 2) early++;
  }
  console.log(`combo of 2 or more in the first 9 moves: ${early} of ${games} rounds`);
  assert(early > games * 0.7);
});
