const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// L'horloge de PokéClicker est un script de page : on lui prête une fausse fenêtre.
function clock() {
  const window = { setTimeout, clearTimeout };
  new Function('window', 'Date', fs.readFileSync(path.join(__dirname, '../public/poke-avant.js'), 'utf8'))(window, Date);
  return window;
}

test('horloge : au rejeu, les minuteries se jouent dans l’ordre du temps simulé', () => {
  const w = clock();
  const c = w.GougouClock;
  const log = [];
  const start = Date.now();
  w.setTimeout(() => log.push('capture'), 1200); // en cours quand le PC se met en veille
  const cancelled = w.setTimeout(() => log.push('annulée'), 800);
  c.hold();
  c.at = start + 500;
  w.setTimeout((n) => log.push(`suite ${n}`), 100, 7);
  w.clearTimeout(cancelled);
  assert.equal(w.Date.now(), start + 500);
  c.run();
  assert.deepEqual(log, []);
  c.at = start + 3000;
  c.run();
  assert.deepEqual(log, ['suite 7', 'capture']);
  c.release(c.at);
  assert.ok(Math.abs(w.Date.now() - Date.now()) < 50);
});

test('horloge : après le rejeu, le reste reprend en temps réel et peut être annulé', async () => {
  const w = clock();
  const c = w.GougouClock;
  const log = [];
  c.hold();
  c.at = Date.now() - 60000;
  w.setTimeout(() => log.push('reste'), 1000);
  const cancelled = w.setTimeout(() => log.push('annulée'), 1000);
  c.release(c.at + 980);
  w.clearTimeout(cancelled);
  await new Promise((ok) => setTimeout(ok, 80));
  assert.deepEqual(log, ['reste']);
});
