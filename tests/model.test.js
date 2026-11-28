import test from 'node:test';
import assert from 'node:assert/strict';
import { TRIAL_COUNT, createTrials, exampleRun, score, targetAt, trailAt, summarize } from '../src/model.js';

const trial = { from: { x: 20, y: 30 }, to: { x: 420, y: 30 }, radius: 10, duration: 1000 };

test('counts a click on the exact boundary', () => {
  assert.equal(score(trial, { x: 220, y: 40, time: 500 }).outcome, 'exact');
});

test('distinguishes a click in the swept area from a click ahead of the target', () => {
  const behind = score(trial, { x: 173, y: 34, time: 500 });
  assert.equal(behind.outcome, 'trail');
  assert.equal(behind.trailDistance, 4);
  assert.equal(score(trial, { x: 235, y: 30, time: 500 }).outcome, 'miss');
});

test('includes the rear cap and preserves the direction of travel', () => {
  const reverse = { ...trial, from: trial.to, to: trial.from };
  assert.equal(score(reverse, { x: 278, y: 30, time: 500 }).outcome, 'trail');
  assert.equal(score(reverse, { x: 279, y: 30, time: 500 }).outcome, 'miss');
});

test('clamps the previous window to the time the target first appeared', () => {
  assert.deepEqual(trailAt(trial, 25).from, trial.from);
  assert.deepEqual(targetAt(trial, 1500), trial.to);
  assert.equal(score(trial, { x: 9, y: 30, time: 25 }).outcome, 'miss');
});

test('handles timeouts without assigning a distance', () => {
  assert.deepEqual(score(trial, null), { outcome: 'timeout', exactDistance: null, trailDistance: null });
});

test('matches the exact and swept rules for stationary targets', () => {
  const [stationary] = createTrials(807, 800, 360, 2400, false);
  assert.deepEqual(stationary.from, stationary.to);
  for (const offset of [0, 5, 25, 26]) {
    const result = score(stationary, { x: stationary.from.x + offset, y: stationary.from.y, time: 1000 });
    assert.equal(result.exactDistance, result.trailDistance);
    assert.notEqual(result.outcome, 'trail');
  }
});

test('seeds and balances 12 paths across six lanes and both directions', () => {
  const paths = createTrials(807, 320, 180, 2400, true);
  assert.deepEqual(paths, createTrials(807, 320, 180, 2400, true));
  assert.notDeepEqual(paths, createTrials(808, 320, 180, 2400, true));
  assert.equal(paths.length, TRIAL_COUNT);
  assert.equal(new Set(paths.map(route => route.from.y)).size, 6);
  assert.equal(paths.filter(route => route.to.x > route.from.x).length, 6);
});

test('example reports six exact, three swept-only, two misses and one timeout', () => {
  const report = exampleRun();
  assert.equal(report.source, 'example');
  assert.deepEqual(summarize(report.records), { exact: 6, trail: 3, miss: 2, timeout: 1, swept: 9, total: 12 });
});
