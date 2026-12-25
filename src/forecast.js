import { readFileSync } from 'node:fs';
import { readData } from './data.js';
import { forecast } from './model.js';
const model = JSON.parse(readFileSync(new URL('../reports/model.json', import.meta.url), 'utf8'));
const rows = readData();
if (rows.at(-1).date !== model.lastDate) throw new Error('Data changed. Run npm run train first.');
const days = Number(process.argv[2] ?? 7);
console.log('Forecast from archive ending ' + model.lastDate);
for (const r of forecast(model.coefficients, rows, days)) console.log(r.date + '  ' + r.temp.toFixed(1) + ' °C');
