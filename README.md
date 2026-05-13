# Quant Trading Learning Lab

A browser-based quant learning app with simple backtesting and journaling.

## What improved

- Deterministic synthetic data generator (seeded) for reproducible runs.
- CSV import support (`Date,Close` style) so you can test real historical data.
- Added risk-free-rate input and extra metrics (Sortino + trade count).
- Better validation and error handling in the backtest form.
- Added educational links that open in a new tab.

## App sections

1. **Learn**: quick definitions and references.
2. **Backtest Lab**: SMA crossover controls + CSV upload.
3. **Strategy Journal**: save experiment hypotheses, params, and outcomes.
4. **Dashboard**: key metrics + equity curve.

## Run locally

```bash
python3 -m http.server 8000
```

Visit <http://localhost:8000>.
