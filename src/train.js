import { mkdirSync, writeFileSync } from 'node:fs';
import { readData } from './data.js';
import { fit, evaluate, forecast, metrics } from './model.js';
import { writeDashboard } from './dashboard.js';

const rows = readData();
const train = rows.filter(r => r.date < '2023-01-01');
const validation = rows.filter(r => r.date >= '2023-01-01' && r.date < '2024-01-01');
const test = rows.filter(r => r.date >= '2024-01-01' && r.date < '2025-01-01');
const candidates = [0.1, 1, 10, 100].map(alpha => ({
  alpha, mae: evaluate(fit(train, alpha), train, validation).model.mae
})).sort((a, b) => a.mae - b.mae);
const alpha = candidates[0].alpha;
const prior = [...train, ...validation];
const result = evaluate(fit(prior, alpha), prior, test);
const testCoefficients = fit(prior, alpha);
const all = [...prior, ...test];
const horizons = Array.from({ length: 7 }, () => ({ actual: [], model: [], persistence: [] }));
for (let i = prior.length; i + 7 <= all.length; i += 7) {
  const path = forecast(testCoefficients, all.slice(0, i), 7);
  for (let h = 0; h < 7; h++) {
    horizons[h].actual.push(all[i + h].temp);
    horizons[h].model.push(path[h].temp);
    horizons[h].persistence.push(all[i - 1].temp);
  }
}
const coefficients = fit(rows, alpha);
const report = {
  location: 'London, UK',
  units: 'degrees Celsius',
  evaluation: 'Rolling one-day-ahead; each day uses previously observed temperatures',
  splits: { train: train.length, validation: validation.length, test: test.length },
  alpha, validationCandidates: candidates,
  test: { model: result.model, persistence: result.persistence },
  weeklyOriginBacktest: horizons.map((h, i) => ({
    day: i + 1,
    model: metrics(h.actual, h.model),
    persistence: metrics(h.actual, h.persistence)
  }))
};
const output = new URL('../reports/', import.meta.url);
mkdirSync(output, { recursive: true });
writeFileSync(new URL('metrics.json', output), JSON.stringify(report, null, 2) + '\n');
writeFileSync(new URL('model.json', output), JSON.stringify({ alpha, coefficients, lastDate: rows.at(-1).date }, null, 2) + '\n');
writeFileSync(new URL('test_predictions.csv', output), 'date,actual_c,predicted_c\n' +
  test.map((r, i) => [r.date, r.temp, result.predicted[i].toFixed(3)].join(',')).join('\n') + '\n');
const future = forecast(coefficients, rows, 7);
writeDashboard(rows, report, test, result.predicted, future);
writeFileSync(new URL('forecast_7_days.csv', output), 'date,predicted_c\n' +
  future.map(r => r.date + ',' + r.temp.toFixed(3)).join('\n') + '\n');

// Monthly averages make the long-term seasonal pattern readable.
const months = new Map();
for (const r of rows) {
  const key = r.date.slice(0, 7);
  const entry = months.get(key) ?? [0, 0];
  entry[0] += r.temp; entry[1]++;
  months.set(key, entry);
}
const values = [...months.values()].map(([sum, count]) => sum / count);
const x = i => 65 + i * 850 / (values.length - 1);
const y = v => 290 - v * 10;
const points = values.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ');
const grid = [0, 5, 10, 15, 20, 25].map(v =>
  '<line x1="65" x2="915" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#dce5ee"/>' +
  '<text x="52" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>').join('');
const years = Array.from({length: 10}, (_, i) =>
  '<text x="' + x(i * 12) + '" y="318" text-anchor="middle">' + (2015 + i) + '</text>').join('');
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 360" role="img" aria-label="London monthly mean temperatures, 2015 to 2024">' +
  '<rect width="960" height="360" fill="#f8fafc"/><g font-family="Arial,sans-serif" font-size="13" fill="#334155">' +
  '<text x="65" y="30" font-size="21" font-weight="bold">London monthly mean temperature</text>' +
  '<text x="65" y="52">2015–2024 · °C · Open-Meteo archive</text>' + grid + years +
  '<polyline fill="none" stroke="#087e8b" stroke-width="2.5" stroke-linejoin="round" points="' + points + '"/></g></svg>';
writeFileSync(new URL('monthly_temperatures.svg', output), svg);
console.log(JSON.stringify(report, null, 2));
