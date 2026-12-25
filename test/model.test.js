import test from 'node:test';
import assert from 'node:assert/strict';
import { features, fit, predict, metrics, nextDate, forecast, evaluate } from '../src/model.js';
import { readData } from '../src/data.js';

test('archive is complete and ordered', () => {
  const rows = readData();
  assert.equal(rows.length, 3653);
  assert.equal(rows[0].date, '2015-01-01');
  assert.equal(rows.at(-1).date, '2024-12-31');
});
test('calendar handles leap days', () => {
  assert.equal(nextDate('2024-02-28'), '2024-02-29');
  assert.equal(nextDate('2024-12-31'), '2025-01-01');
});
test('metrics and lag features', () => {
  assert.equal(metrics([1, 3], [2, 2]).mae, 1);
  assert.deepEqual(features('2024-01-01', [1, 2, 3, 4, 5, 6, 7]).slice(0, 4), [1, 7, 6, 1]);
});
test('fit, evaluate and forecast', () => {
  const rows = readData();
  const prior = rows.slice(0, 1000);
  const coef = fit(prior);
  assert.ok(Number.isFinite(predict(coef, rows[1000].date, prior.map(r => r.temp))));
  assert.equal(evaluate(coef, prior, rows.slice(1000, 1010)).model.count, 10);
  assert.equal(forecast(coef, prior, 7).length, 7);
  assert.throws(() => forecast(coef, prior, 31));
});
