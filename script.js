const tabs = document.querySelectorAll('.tabs button');
const sections = document.querySelectorAll('.tab');
let latestRun = null;

tabs.forEach((btn) => {
  btn.addEventListener('click', () => {
    tabs.forEach((b) => b.classList.remove('active'));
    sections.forEach((s) => s.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  });
});

function syntheticPrices(days = 300) {
  const prices = [100];
  for (let i = 1; i < days; i += 1) {
    const drift = 0.0004;
    const shock = (Math.random() - 0.5) * 0.02;
    prices.push(prices[i - 1] * (1 + drift + shock));
  }
  return prices;
}

function sma(series, window, idx) {
  if (idx < window - 1) return null;
  let sum = 0;
  for (let i = idx - window + 1; i <= idx; i += 1) sum += series[i];
  return sum / window;
}

function backtest({ shortWindow, longWindow, capital, feePct }) {
  const prices = syntheticPrices();
  let cash = capital;
  let units = 0;
  let prevSignal = 0;
  const equity = [];

  for (let i = 0; i < prices.length; i += 1) {
    const s = sma(prices, shortWindow, i);
    const l = sma(prices, longWindow, i);
    const signal = s && l ? (s > l ? 1 : 0) : 0;

    if (signal !== prevSignal && i > longWindow) {
      if (signal === 1 && cash > 0) {
        const fee = cash * feePct;
        units = (cash - fee) / prices[i];
        cash = 0;
      } else if (signal === 0 && units > 0) {
        const gross = units * prices[i];
        const fee = gross * feePct;
        cash = gross - fee;
        units = 0;
      }
      prevSignal = signal;
    }

    equity.push(cash + units * prices[i]);
  }

  const start = equity[0];
  const end = equity[equity.length - 1];
  const totalReturn = (end / start) - 1;
  const years = equity.length / 252;
  const cagr = Math.pow(end / start, 1 / years) - 1;

  const rets = equity.slice(1).map((e, i) => e / equity[i] - 1);
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const variance = rets.reduce((a, r) => a + ((r - mean) ** 2), 0) / rets.length;
  const vol = Math.sqrt(variance) * Math.sqrt(252);
  const sharpe = vol > 0 ? (mean * 252) / vol : 0;

  let peak = equity[0];
  let maxDd = 0;
  for (const v of equity) {
    if (v > peak) peak = v;
    const dd = (v - peak) / peak;
    if (dd < maxDd) maxDd = dd;
  }

  return { prices, equity, totalReturn, cagr, sharpe, maxDd };
}

function drawEquity(equity) {
  const c = document.getElementById('equityChart');
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  const min = Math.min(...equity);
  const max = Math.max(...equity);
  ctx.beginPath();
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 2;
  equity.forEach((v, i) => {
    const x = (i / (equity.length - 1)) * (c.width - 20) + 10;
    const y = c.height - (((v - min) / (max - min || 1)) * (c.height - 20) + 10);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

document.getElementById('bt-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const shortWindow = Number(document.getElementById('shortWindow').value);
  const longWindow = Number(document.getElementById('longWindow').value);
  const capital = Number(document.getElementById('capital').value);
  const feePct = Number(document.getElementById('fee').value) / 100;

  if (shortWindow >= longWindow) {
    document.getElementById('bt-output').textContent = 'Short SMA must be less than Long SMA.';
    return;
  }

  latestRun = backtest({ shortWindow, longWindow, capital, feePct });
  document.getElementById('bt-output').textContent = JSON.stringify({
    totalReturn: latestRun.totalReturn,
    cagr: latestRun.cagr,
    sharpe: latestRun.sharpe,
    maxDrawdown: latestRun.maxDd
  }, null, 2);

  document.getElementById('m-return').textContent = `${(latestRun.totalReturn * 100).toFixed(2)}%`;
  document.getElementById('m-cagr').textContent = `${(latestRun.cagr * 100).toFixed(2)}%`;
  document.getElementById('m-sharpe').textContent = latestRun.sharpe.toFixed(2);
  document.getElementById('m-dd').textContent = `${(latestRun.maxDd * 100).toFixed(2)}%`;
  drawEquity(latestRun.equity);
});

function loadJournal() {
  const entries = JSON.parse(localStorage.getItem('quantJournal') || '[]');
  const list = document.getElementById('journal-list');
  list.innerHTML = '';
  entries.forEach((entry, index) => {
    const li = document.createElement('li');
    li.innerHTML = `<strong>${entry.name}</strong><br/><em>${entry.date}</em><p>${entry.hypothesis}</p><p>${entry.params}</p><p>${entry.notes}</p><button data-delete="${index}">Delete</button>`;
    list.appendChild(li);
  });

  list.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      entries.splice(Number(btn.dataset.delete), 1);
      localStorage.setItem('quantJournal', JSON.stringify(entries));
      loadJournal();
    });
  });
}

document.getElementById('journal-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const entries = JSON.parse(localStorage.getItem('quantJournal') || '[]');
  entries.unshift({
    name: document.getElementById('j-name').value,
    hypothesis: document.getElementById('j-hypothesis').value,
    params: document.getElementById('j-params').value,
    notes: document.getElementById('j-notes').value,
    date: new Date().toISOString().slice(0, 10)
  });
  localStorage.setItem('quantJournal', JSON.stringify(entries));
  e.target.reset();
  loadJournal();
});

loadJournal();
