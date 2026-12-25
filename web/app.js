const $ = id => document.getElementById(id);
const london = { name: 'London', country: 'United Kingdom', latitude: 51.5072, longitude: -0.1276 };
let selected = london, latest = null, requestId = 0;

function condition(code) {
  if (code === 0) return ['Clear sky', '☀️', 'sun'];
  if (code <= 2) return ['Partly cloudy', '🌤️', 'part'];
  if (code === 3) return ['Overcast', '☁️', 'cloud'];
  if (code <= 48) return ['Foggy', '🌫️', 'fog'];
  if (code <= 57) return ['Drizzle', '🌦️', 'rain'];
  if (code <= 67) return ['Rain', '🌧️', 'rain'];
  if (code <= 77) return ['Snow', '❄️', 'snow'];
  if (code <= 82) return ['Rain showers', '🌧️', 'rain'];
  if (code <= 86) return ['Snow showers', '❄️', 'snow'];
  return ['Thunderstorm', '⛈️', 'storm'];
}
function art(type, day) {
  const sun = day ? '<circle cx="108" cy="83" r="42" fill="#ffd475"/><g stroke="#ffe5a7" stroke-width="5" stroke-linecap="round"><path d="M108 22v-12 M108 144v12 M47 83H35 M169 83h12 M65 40l-9-9 M151 40l9-9 M65 126l-9 9 M151 126l9 9"/></g>' :
    '<path d="M128 32a49 49 0 1 0 42 76 50 50 0 0 1-42-76" fill="#e7eeff"/>';
  const cloud = '<path d="M48 137c-25 0-32-34-9-45 3-26 35-38 55-20 19-17 49-6 54 18 31-3 43 43 11 47z" fill="#dcecff"/>';
  const rain = '<g stroke="#90dcff" stroke-width="5" stroke-linecap="round"><path d="m65 148-7 13m38-13-7 13m38-13-7 13"/></g>';
  const snow = '<g fill="#eaf5ff" font-size="20"><text x="55" y="165">✦</text><text x="94" y="170">✦</text><text x="132" y="165">✦</text></g>';
  let shape = type === 'sun' ? sun : type === 'part' ? sun + cloud : cloud;
  if (['rain', 'storm'].includes(type)) shape += rain;
  if (type === 'snow') shape += snow;
  if (type === 'storm') shape += '<path d="m108 115-18 27h15l-7 22 26-34h-17l8-15z" fill="#ffd475"/>';
  if (type === 'fog') shape += '<path d="M44 149h112m-94 13h80" stroke="#b3d6e9" stroke-width="5" stroke-linecap="round"/>';
  $('weather-art').innerHTML = '<svg viewBox="0 0 210 190">' + shape + '</svg>';
}
async function get(url) {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Request failed');
  return data;
}
function status(message, error = false) {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
}
function dateLabel(date, options) {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z'));
}
async function load(place) {
  const id = ++requestId;
  status('Updating weather…');
  try {
    const data = await get('/api/weather?' + new URLSearchParams({ latitude: place.latitude, longitude: place.longitude }));
    if (id !== requestId) return;
    selected = place; latest = data;
    const w = data.weather, c = w.current, [label, , type] = condition(c.weather_code);
    $('location').textContent = [place.name, place.country].filter(Boolean).join(', ');
    $('local-time').textContent = c.time.replace('T', ' ') + ' · ' + w.timezone;
    $('temperature').textContent = Math.round(c.temperature_2m) + '°';
    $('condition').textContent = label;
    $('feels').textContent = Math.round(c.apparent_temperature) + ' °C';
    $('humidity').textContent = c.relative_humidity_2m + '%';
    $('wind').textContent = c.wind_speed_10m + ' km/h';
    $('rain').textContent = c.precipitation + ' mm';
    art(type, c.is_day);
    $('series').options[1].disabled = !data.ml;
    if (!data.ml) $('series').value = 'provider';
    $('mae').textContent = data.modelMetrics.model.mae.toFixed(2) + ' °C';
    renderChart(); renderDays();
    status('Live data · Updated ' + c.time.replace('T', ' ') + ' local time');
  } catch (error) {
    if (id === requestId) status('Could not load weather. Check your connection and search again. ' + error.message, true);
  }
}
function futureDays() {
  const w = latest.weather, today = w.current.time.slice(0, 10);
  return w.daily.time.map((date, i) => ({
    date, high: w.daily.temperature_2m_max[i], low: w.daily.temperature_2m_min[i],
    code: w.daily.weather_code[i], rain: w.daily.precipitation_probability_max[i]
  })).filter(r => r.date >= today).slice(0, 7);
}
function renderDays() {
  $('days').replaceChildren();
  futureDays().forEach((d, i) => {
    const card = document.createElement('article'); card.className = 'day';
    const name = document.createElement('div'); name.className = 'name';
    name.textContent = i === 0 ? 'Today' : dateLabel(d.date, { weekday: 'short' });
    const symbol = document.createElement('span'); symbol.className = 'symbol';
    symbol.textContent = condition(d.code)[1]; symbol.title = condition(d.code)[0];
    const temp = document.createElement('strong'); temp.textContent = Math.round(d.high) + '° / ' + Math.round(d.low) + '°';
    const rain = document.createElement('small'); rain.textContent = 'Rain ' + (d.rain ?? '—') + '%';
    card.append(name, symbol, temp, rain); $('days').append(card);
  });
}
function renderChart() {
  if (!latest) return;
  const days = futureDays(), ml = $('series').value === 'model' && latest.ml;
  const series = ml ? [{ name: 'Project daily mean', color: '#8de2ff', values: latest.ml.map(r => r.temp) }] :
    [{ name: 'Daily high', color: '#ffbd79', values: days.map(d => d.high) },
     { name: 'Daily low', color: '#8de2ff', values: days.map(d => d.low) }];
  const values = series.flatMap(s => s.values);
  const min = Math.floor((Math.min(...values) - 1) / 5) * 5;
  const max = Math.ceil((Math.max(...values) + 1) / 5) * 5;
  const x = i => 52 + i * 680 / Math.max(1, days.length - 1);
  const y = v => 185 - 155 * (v - min) / Math.max(5, max - min);
  let svg = '<svg viewBox="0 0 760 225" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">';
  for (let v = min; v <= max; v += 5) {
    svg += '<line x1="52" x2="732" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#344a63"/>';
    svg += '<text x="42" y="' + (y(v) + 4) + '" text-anchor="end" fill="#a8bbd3" font-size="13">' + v + '°</text>';
  }
  days.forEach((d, i) => {
    svg += '<text x="' + x(i) + '" y="214" text-anchor="middle" fill="#a8bbd3" font-size="13">' + dateLabel(d.date, { weekday: 'short' }) + '</text>';
  });
  for (const s of series) {
    const pts = s.values.map((v, i) => x(i) + ',' + y(v)).join(' ');
    svg += '<polyline points="' + pts + '" fill="none" stroke="' + s.color + '" stroke-width="3" stroke-linejoin="round"/>';
    s.values.forEach((v, i) => {
      svg += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="4" fill="' + s.color + '"><title>' + v.toFixed(1) + ' °C</title></circle>';
    });
  }
  $('chart').innerHTML = svg + '</svg>';
  $('legend').replaceChildren();
  for (const s of series) {
    const span = document.createElement('span'), dot = document.createElement('i');
    dot.style.background = s.color; span.append(dot, s.name); $('legend').append(span);
  }
  $('chart-note').textContent = ml ? 'London ridge model · recursively predicted daily mean °C using recent provider estimates.' :
    'Daily high and low temperatures from Open-Meteo, in °C.';
}
$('series').addEventListener('change', renderChart);
$('search-form').addEventListener('submit', async event => {
  event.preventDefault();
  const query = $('city').value.trim();
  if (query.length < 2) return;
  $('results').hidden = true;
  status('Searching cities…');
  try {
    const data = await get('/api/search?' + new URLSearchParams({ q: query }));
    $('results').replaceChildren();
    if (!data.results.length) { status('No cities found. Try another name.', true); return; }
    for (const place of data.results) {
      const button = document.createElement('button'); button.type = 'button';
      button.textContent = [place.name, place.admin1, place.country].filter(Boolean).join(', ');
      button.addEventListener('click', () => {
        $('results').hidden = true; $('city').value = ''; load(place);
      });
      $('results').append(button);
    }
    $('results').hidden = false; status('Choose a city from the results.');
  } catch (error) { status(error.message, true); }
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') $('results').hidden = true; });
load(london);
