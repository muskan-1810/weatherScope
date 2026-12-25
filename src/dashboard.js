import { readFileSync, writeFileSync } from 'node:fs';

export function writeDashboard(rows, report, test, predictions, future) {
  const monthly = new Map();
  for (const row of rows) {
    const key = row.date.slice(0, 7);
    const entry = monthly.get(key) ?? [0, 0];
    entry[0] += row.temp; entry[1]++;
    monthly.set(key, entry);
  }
  const data = {
    monthly: [...monthly].map(([date, [sum, count]]) => ({ date, temp: sum / count })),
    predictions: test.map((r, i) => ({ date: r.date, temp: r.temp, predicted: predictions[i] })),
    future,
    report
  };
  const template = readFileSync(new URL('./dashboard-template.html', import.meta.url), 'utf8');
  const html = template.replace('/* PROJECT_DATA */', JSON.stringify(data).replaceAll('<', '\\u003c'));
  writeFileSync(new URL('../reports/dashboard.html', import.meta.url), html);
}
