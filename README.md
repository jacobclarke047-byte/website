# Quant Trading Learning Lab

A simple single-page website to learn and practice quant trading concepts.

## Features

- **Learn tab**: quick explanations of returns, volatility, Sharpe ratio, drawdown, and common biases.
- **Backtest Lab**: run an SMA crossover strategy over synthetic daily prices and inspect metrics.
- **Strategy Journal**: store strategy hypotheses and notes in browser localStorage.
- **Dashboard**: view key performance metrics and an equity-curve chart.

## Run locally

Because this app is static HTML/CSS/JS, you can run it with any simple file server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.
