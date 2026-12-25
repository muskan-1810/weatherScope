import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { forecast } from '../src/model.js';

const root = new URL('./', import.meta.url);
const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']]
]);
const model = JSON.parse(await readFile(new URL('../reports/model.json', root), 'utf8'));
const metrics = JSON.parse(await readFile(new URL('../reports/metrics.json', root), 'utf8'));
const cache = new Map();
async function fetchJson(url) {
  const key = url.toString(), old = cache.get(key);
  if (old && Date.now() - old.time < 300000) return old.data;
  const response = await fetch(key, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('Weather provider unavailable');
  const data = await response.json();
  if (cache.size > 100) cache.clear();
  cache.set(key, { time: Date.now(), data });
  return data;
}
function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET') return json(res, 405, { error: 'Method not supported' });
    if (url.pathname === '/api/search') {
      const query = (url.searchParams.get('q') ?? '').trim().slice(0, 80);
      if (query.length < 2) return json(res, 200, { results: [] });
      const endpoint = new URL('https://geocoding-api.open-meteo.com/v1/search');
      endpoint.search = new URLSearchParams({ name: query, count: '8', language: 'en', format: 'json' });
      const data = await fetchJson(endpoint);
      return json(res, 200, { results: data.results ?? [] });
    }
    if (url.pathname === '/api/weather') {
      const latText = url.searchParams.get('latitude'), lonText = url.searchParams.get('longitude');
      const lat = Number(latText), lon = Number(lonText);
      if (!latText || !lonText || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
        return json(res, 400, { error: 'Choose a valid location' });
      const endpoint = new URL('https://api.open-meteo.com/v1/forecast');
      endpoint.search = new URLSearchParams({
        latitude: String(lat), longitude: String(lon), timezone: 'auto',
        current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m',
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,temperature_2m_mean,sunrise,sunset,precipitation_probability_max',
        past_days: '7', forecast_days: '7'
      });
      const weather = await fetchJson(endpoint);
      let ml = null;
      // The trained model is specific to London. Use the provider's recent daily estimates as lag inputs.
      if (Math.abs(lat - 51.5072) < 0.08 && Math.abs(lon + 0.1276) < 0.08) {
        const today = weather.current.time.slice(0, 10);
        const history = weather.daily.time.map((date, i) => ({ date, temp: weather.daily.temperature_2m_mean[i] }))
          .filter(r => r.date < today && Number.isFinite(r.temp));
        if (history.length >= 7) ml = forecast(model.coefficients, history, 7);
      }
      return json(res, 200, { weather, ml, modelMetrics: metrics.test });
    }
    const asset = assets.get(url.pathname);
    if (!asset) return json(res, 404, { error: 'Page not found' });
    res.writeHead(200, { 'Content-Type': asset[1] });
    res.end(await readFile(new URL(asset[0], root)));
  } catch (error) {
    json(res, 502, { error: 'Unable to reach the weather provider. Please try again.' });
  }
});
const port = Number(process.env.PORT ?? 3000);
server.listen(port, '0.0.0.0', () => console.log('Weather app listening on http://localhost:' + port));
