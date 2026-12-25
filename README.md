# Weather Data Analysis and Temperature Prediction

A reproducible time-series project that explores ten years of daily mean temperature data for London and trains a ridge regression model to predict temperature. The project includes a historical visualization, chronological evaluation, a seven-day forecast example, and automated tests.

## Live web app

Run `npm start` and open [http://localhost:3000](http://localhost:3000). The app loads current conditions and seven-day forecasts from Open-Meteo, supports city search, and displays the London project model alongside the provider forecast. An internet connection is required for live weather. Set the `PORT` environment variable to use another port.

The web server is in `web/`. For public hosting, deploy the project to a Node.js hosting service with `npm start` as the start command. Include the `reports/` directory in the deployment because it contains the trained model and evaluation metrics. A public URL requires a hosting account and deployment.

## Results

The held-out year is 2024. Lower errors are better.

| Rolling one-day prediction | MAE | RMSE |
| --- | ---: | ---: |
| Ridge regression | 1.40 °C | 1.84 °C |
| Persistence baseline | 1.52 °C | 1.98 °C |

The baseline predicts that tomorrow will have the same temperature as today. The model reduced mean absolute error by about 8.0% on this test period. Each one-day prediction uses the preceding days' available temperatures. The separate weekly-origin backtest in [metrics.json](reports/metrics.json) measures recursive forecasts at horizons of one through seven days.

## Historical trends

Open [the interactive dashboard](reports/dashboard.html) in a browser to explore monthly history and compare actual temperatures with test predictions. It works offline.

![Monthly mean temperatures in London from 2015 to 2024](reports/monthly_temperatures.svg)

The recurring winter lows and summer highs show why a seasonal feature is useful. Monthly values are averages of the daily values in the included dataset.

## Run locally

Install Node.js 18 or newer. No third-party packages are required.

```bash
npm test
npm run train
npm run forecast -- 7
```

Training writes the fitted model, metrics, test predictions, a monthly chart, an interactive dashboard and a seven-day example to `reports/`. The forecast command accepts 1–30 days and starts after the last date in the bundled data. The included forecast starts on January 1, 2025, so it is a historical demonstration. For a current forecast, extend the CSV with recent consecutive daily values in the same format and retrain. The fixed 2024 evaluation remains unchanged.

## Method

1. Read and validate the daily CSV, including date continuity.
2. Build features from temperatures one, two and seven days earlier, plus annual sine and cosine terms.
3. Fit ridge regression on 2015–2022 and choose the regularization penalty using 2023 MAE.
4. Refit on 2015–2023 and evaluate on 2024. For one-day evaluation, the next prediction may use the preceding day's actual value.
5. For the weekly-origin backtest, generate seven predictions recursively using only the data available at each origin. Compare with a constant-temperature baseline.
6. Fit the final demonstration model on all bundled data and generate a recursive forecast.

MAE is the mean absolute error. RMSE gives greater weight to large errors. Both are expressed in degrees Celsius. This model uses temperature history and calendar features only. It does not incorporate weather simulations or other atmospheric variables, and accuracy can decline at longer horizons.

## Project structure

```text
data/london_daily.csv      Historical daily temperature series
src/data.js               CSV loading and validation
src/model.js              Regression, prediction and evaluation
src/train.js              Training, backtesting and report generation
src/forecast.js           Command-line forecast
src/dashboard.js          Offline dashboard generation
src/dashboard-template.html  Dashboard template
test/model.test.js         Automated tests
reports/                   Generated metrics, model, chart and predictions
```

## Data and attribution

Source: [Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api), daily mean temperature at 2 m for London (requested coordinates 51.5072, −0.1276), January 2015 through December 2024, Europe/London timezone. The API provides gridded historical weather data. These values are not direct measurements from a single station. The request used the API's default model selection.

Data provided by Open-Meteo and underlying weather data providers, including the Copernicus Climate Change Service. Data are available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [Open-Meteo licensing](https://open-meteo.com/en/licence). The API response was converted to a two-column CSV. The visualization and model outputs are derived from that series.

[Original API request](https://archive-api.open-meteo.com/v1/archive?latitude=51.5072&longitude=-0.1276&start_date=2015-01-01&end_date=2024-12-31&daily=temperature_2m_mean&timezone=Europe%2FLondon)

## Limitations

The test covers one city and one year. The model is an educational baseline and should not be used for safety-critical weather decisions. A longer-horizon evaluation and additional meteorological predictors would be needed for a more capable forecasting system.
