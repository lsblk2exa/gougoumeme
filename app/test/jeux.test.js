const test = require('node:test');
const assert = require('node:assert/strict');
const Chess = require('../public/chess');
const Rules = require('../public/duel-rules');

const perft = (pos, d) => (d === 0 ? 1 : pos.pseudo().reduce((n, m) => (pos.make(m) ? ((n += perft(pos, d - 1)), pos.unmake(), n) : n), 0));

// Nombres de positions publiés : https://www.chessprogramming.org/Perft_Results
test('échecs : tous les coups légaux, et eux seuls', () => {
  for (const [fen, depth, count] of [
    [Chess.START, 4, 197281],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5, 674624],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
  ]) {
    const pos = new Chess.Position(fen);
    assert.equal(perft(pos, depth), count, fen);
    assert.equal(pos.fen(), new Chess.Position(fen).fen());
  }
});

const play = (kind, s, first, list) => list.forEach((a, i) => assert.equal(Rules.act(kind, s, (first + i) % 2, a), undefined, JSON.stringify(a)));

test('échecs : mat, pat, répétition et notation française', () => {
  let s = Rules.create('echecs', 0);
  play('echecs', s, 0, ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6', 'h5f7'].map((move) => ({ move })));
  assert.deepEqual([s.phase, s.winner, s.reason, s.moves.at(-1).san], ['end', 0, 'mat', 'Dxf7#']);
  s = Rules.create('echecs', 1);
  assert.match(Rules.act('echecs', s, 0, { move: 'e2e4' }), /tour/);
  assert.match(Rules.act('echecs', s, 1, { move: 'e2e5' }), /impossible/);
  play('echecs', s, 1, ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8'].map((move) => ({ move })));
  assert.deepEqual([s.phase, s.winner], ['end', null]);
  s = { ...Rules.create('echecs', 0), fen: '7k/8/8/6Q1/8/8/8/K7 w - - 0 1' };
  play('echecs', s, 0, [{ move: 'g5g6' }]);
  assert.equal(s.reason, 'pat');
});

test('échecs : l’ordi voit un mat en deux et joue toujours un coup légal', () => {
  const pos = new Chess.Position('kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1');
  assert.equal(Chess.think(pos.fen(), 'difficile'), 'a1a6');
  for (const level of ['facile', 'normal']) assert.ok(new Chess.Position().find(Chess.think(Chess.START, level)));
});

test('bataille navale : flotte secrète, tirs, victoire', () => {
  const fleet = Rules.FLEET.map((_, y) => ({ x: 0, y, v: false }));
  const s = Rules.create('naval', 0);
  assert.match(Rules.act('naval', s, 0, { fleet: fleet.map(() => fleet[0]) }), /impossible/);
  assert.match(Rules.act('naval', s, 0, { fleet: fleet.map((f) => ({ ...f, x: 8 })) }), /impossible/);
  play('naval', s, 0, [{ fleet }, { fleet }]);
  assert.ok(!JSON.stringify(Rules.view('naval', s, 1).foe).includes('"x"'));
  const targets = fleet.flatMap((f, i) => Rules.cells(f, Rules.FLEET[i].n));
  targets.forEach((shot, i) => {
    Rules.act('naval', s, 0, { shot });
    if (s.phase === 'play') Rules.act('naval', s, 1, { shot: 99 - i });
  });
  assert.deepEqual([s.phase, s.winner], ['end', 0]);
  for (let i = 0; i < 200; i++) assert.ok(Rules.validFleet(Rules.randomFleet()));
});

test('pierre-papier-ciseaux : neuf combinaisons et choix masqué', () => {
  const wins = { '1,0': 0, '2,1': 0, '0,2': 0, '0,1': 1, '1,2': 1, '2,0': 1 };
  for (let a = 0; a < 3; a++)
    for (let b = 0; b < 3; b++) {
      const s = Rules.create('chifoumi', 0, 1);
      Rules.act('chifoumi', s, 0, { pick: a });
      assert.deepEqual(Rules.view('chifoumi', s, 1).picks, ['secret', null]);
      Rules.act('chifoumi', s, 1, { pick: b });
      assert.equal(s.log[0].winner, wins[[a, b]] ?? null);
      assert.equal(s.phase, a === b ? 'play' : 'end');
    }
});

test('pile ou face : le point va au bon joueur, à tour de rôle', () => {
  const s = Rules.create('piece', 1, 3);
  assert.match(Rules.act('piece', s, 0, { call: 'pile' }), /adversaire/);
  Rules.act('piece', s, 1, { call: 'pile' }, () => 0.1);
  Rules.act('piece', s, 0, { call: 'pile' }, () => 0.9);
  assert.deepEqual([s.score, s.turn], [[0, 2], 1]);
  Rules.act('piece', s, 1, { resign: true });
  assert.deepEqual([s.phase, s.winner, s.reason], ['end', 0, 'abandon']);
});
