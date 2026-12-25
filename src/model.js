export function features(date, history) {
  if (history.length < 7) throw new Error('Seven previous daily temperatures are required.');
  const d = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(d.getTime())) throw new Error('Invalid date');
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  const next = Date.UTC(d.getUTCFullYear() + 1, 0, 1);
  const angle = 2 * Math.PI * (d.getTime() - start) / (next - start);
  const n = history.length;
  return [1, history[n - 1], history[n - 2], history[n - 7], Math.sin(angle), Math.cos(angle)];
}

export function fit(rows, alpha = 1) {
  if (rows.length < 14 || !(alpha > 0)) throw new Error('Insufficient data or invalid penalty');
  const p = 6;
  const a = Array.from({ length: p }, () => Array(p + 1).fill(0));
  const history = [];
  for (const row of rows) {
    if (history.length >= 7) {
      const x = features(row.date, history);
      for (let i = 0; i < p; i++) {
        for (let j = 0; j < p; j++) a[i][j] += x[i] * x[j];
        a[i][p] += x[i] * row.temp;
      }
    }
    history.push(row.temp);
  }
  for (let i = 1; i < p; i++) a[i][i] += alpha;
  for (let i = 0; i < p; i++) {
    let pivot = i;
    for (let j = i + 1; j < p; j++) if (Math.abs(a[j][i]) > Math.abs(a[pivot][i])) pivot = j;
    [a[i], a[pivot]] = [a[pivot], a[i]];
    const scale = a[i][i];
    if (Math.abs(scale) < 1e-10) throw new Error('Singular system');
    for (let k = i; k <= p; k++) a[i][k] /= scale;
    for (let j = 0; j < p; j++) {
      if (j === i) continue;
      const factor = a[j][i];
      for (let k = i; k <= p; k++) a[j][k] -= factor * a[i][k];
    }
  }
  return a.map(row => row[p]);
}

export function predict(coef, date, history) {
  return features(date, history).reduce((sum, x, i) => sum + x * coef[i], 0);
}

export function metrics(actual, predicted) {
  if (!actual.length || actual.length !== predicted.length) throw new Error('Invalid metric inputs');
  const errors = actual.map((v, i) => predicted[i] - v);
  return {
    count: errors.length,
    mae: errors.reduce((s, e) => s + Math.abs(e), 0) / errors.length,
    rmse: Math.sqrt(errors.reduce((s, e) => s + e * e, 0) / errors.length)
  };
}

export function evaluate(coef, prior, rows) {
  const history = prior.map(r => r.temp);
  const predicted = [], baseline = [], actual = [];
  for (const row of rows) {
    predicted.push(predict(coef, row.date, history));
    baseline.push(history.at(-1));
    actual.push(row.temp);
    history.push(row.temp);
  }
  return { model: metrics(actual, predicted), persistence: metrics(actual, baseline), predicted };
}

export function nextDate(date) {
  return new Date(Date.parse(date + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
}

export function forecast(coef, rows, days) {
  if (!Number.isInteger(days) || days < 1 || days > 30) throw new Error('Days must be an integer from 1 to 30');
  const history = rows.map(r => r.temp);
  let date = rows.at(-1).date;
  const result = [];
  for (let i = 0; i < days; i++) {
    date = nextDate(date);
    const temp = predict(coef, date, history);
    history.push(temp);
    result.push({ date, temp });
  }
  return result;
}
