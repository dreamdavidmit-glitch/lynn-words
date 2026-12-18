const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const christmas = require('../christmas.js');

assert.deepEqual(Object.keys(christmas.DAYS).map(Number), [21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);

for (let day = 21; day <= 28; day += 1) {
  const date = new Date(Date.UTC(2026, 11, day, 4));
  const info = christmas.info(date);
  assert.equal(info?.active, true);
  assert.equal(info?.day, day);
}

for (const [month, day] of [[11, 20], [11, 29], [11, 30], [11, 31], [0, 1], [6, 25]]) {
  const date = new Date(Date.UTC(2026, month, day, 4));
  assert.equal(christmas.info(date), null);
}

const audio = path.join(__dirname, '..', 'assets', 'christmas', 'jingle-bells.mp3');
assert.ok(fs.statSync(audio).size > 100_000, 'Christmas audio should be present and non-empty');
const tree = path.join(__dirname, '..', 'assets', 'christmas', 'christmas-tree.png');
assert.ok(fs.statSync(tree).size > 100_000, 'Christmas tree should be present and non-empty');

console.log('Christmas date guard, audio, and tree asset OK');

assert.equal(christmas.info(new Date('2026-12-20T15:59:59Z')),null);
assert.equal(christmas.info(new Date('2026-12-20T16:00:00Z')).day,21);
assert.equal(christmas.info(new Date('2026-12-28T15:59:59Z')).day,28);
assert.equal(christmas.info(new Date('2026-12-28T16:00:00Z')),null);
assert.equal(christmas.receiveApple(new Date('2026-12-23T15:59:59Z')),false);
assert.equal(christmas.info(new Date('2027-12-21T04:00:00Z')),null);
assert.equal(christmas.info(new Date('2027-12-30T04:00:00Z')).day,30);
