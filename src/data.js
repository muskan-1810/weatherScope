import { readFileSync } from 'node:fs';
import { nextDate } from './model.js';

export function readData() {
  const csv = readFileSync(new URL('../data/london_daily.csv', import.meta.url), 'utf8').trim();
  const lines = csv.split(/\r?\n/);
  if (lines.shift() !== 'date,temp_c') throw new Error('Unexpected CSV header');
  const rows = lines.map(line => {
    const [date, value] = line.split(',');
    const temp = Number(value);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !value || !Number.isFinite(temp))
      throw new Error('Invalid CSV row: ' + line);
    return { date, temp };
  });
  for (let i = 1; i < rows.length; i++)
    if (nextDate(rows[i - 1].date) !== rows[i].date) throw new Error('Dates must be consecutive');
  return rows;
}
