const tabs = document.querySelectorAll('.tabs button');
const sections = document.querySelectorAll('.tab');

function showTab(tabName) {
  tabs.forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
  sections.forEach((s) => s.classList.toggle('active', s.id === tabName));
}

tabs.forEach((btn) => btn.addEventListener('click', () => showTab(btn.dataset.tab)));

function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function syntheticPrices(days = 300, seed = 42) {
  const rand = seededRandom(seed);
  const prices = [100];
  for (let i = 1; i < days; i += 1) {
    const drift = 0.0004;
    const shock = (rand() - 0.5) * 0.02;
    prices.push(prices[i - 1] * (1 + drift + shock));
  }
  return prices;
}

function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) throw new Error('CSV must include header and at least one row.');
  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const closeIdx = headers.indexOf('close');
  if (closeIdx === -1) throw new Error("CSV missing required 'Close' column.");
  const prices = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(',');
    const px = Number(cols[closeIdx]);
    if (Number.isFinite(px) && px > 0) prices.push(px);
  }
  if (prices.length < 60) throw new Error('Need at least 60 valid close prices.');
  return prices;
}

function sma(series, window, idx) {
  if (idx < window - 1) return null;
  let sum = 0;
  for (let i = idx - window + 1; i <= idx; i += 1) sum += series[i];
  return sum / window;
}

function calcStats(rets, riskFreeAnnual = 0.02) {
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const variance = rets.reduce((a, r) => a + (r - mean) ** 2, 0) / rets.length;
  const dailyRf = riskFreeAnnual / 252;
  const excessMean = mean - dailyRf;
  const volAnnual = Math.sqrt(variance) * Math.sqrt(252);
  const sharpe = volAnnual > 0 ? (excessMean * 252) / volAnnual : 0;

  const downside = rets.map((r) => Math.min(0, r - dailyRf));
  const downsideVariance = downside.reduce((a, r) => a + r ** 2, 0) / downside.length;
  const downsideDevAnnual = Math.sqrt(downsideVariance) * Math.sqrt(252);
  const sortino = downsideDevAnnual > 0 ? (excessMean * 252) / downsideDevAnnual : 0;
  return { sharpe, sortino };
}

function backtest({ prices, shortWindow, longWindow, capital, feePct, riskFreeAnnual }) {
  let cash = capital;
  let units = 0;
  let prevSignal = 0;
  let trades = 0;
  const equity = [];

  for (let i = 0; i < prices.length; i += 1) {
    const s = sma(prices, shortWindow, i);
    const l = sma(prices, longWindow, i);
    const signal = s && l ? (s > l ? 1 : 0) : 0;

    if (signal !== prevSignal && i >= longWindow) {
      if (signal === 1 && cash > 0) {
        const fee = cash * feePct;
        units = (cash - fee) / prices[i];
        cash = 0;
        trades += 1;
      } else if (signal === 0 && units > 0) {
        const gross = units * prices[i];
        const fee = gross * feePct;
        cash = gross - fee;
        units = 0;
        trades += 1;
      }
      prevSignal = signal;
    }
    equity.push(cash + units * prices[i]);
  }

  const start = equity[0];
  const end = equity[equity.length - 1];
  const totalReturn = end / start - 1;
  const years = equity.length / 252;
  const cagr = Math.pow(end / start, 1 / years) - 1;
  const rets = equity.slice(1).map((e, i) => e / equity[i] - 1);

  let peak = equity[0];
  let maxDd = 0;
  for (const v of equity) {
    if (v > peak) peak = v;
    maxDd = Math.min(maxDd, (v - peak) / peak);
  }

  const { sharpe, sortino } = calcStats(rets, riskFreeAnnual);
  return { equity, totalReturn, cagr, sharpe, sortino, maxDd, trades };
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
    const y = c.height - ((v - min) / (max - min || 1)) * (c.height - 20) - 10;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.stroke();
}

async function loadPricesFromInput() {
  const fileInput = document.getElementById('csvFile');
  if (!fileInput.files || fileInput.files.length === 0) return syntheticPrices();
  const text = await fileInput.files[0].text();
  return parseCSV(text);
}

document.getElementById('bt-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const output = document.getElementById('bt-output');
  try {
    const shortWindow = Number(document.getElementById('shortWindow').value);
    const longWindow = Number(document.getElementById('longWindow').value);
    const capital = Number(document.getElementById('capital').value);
    const feePct = Number(document.getElementById('fee').value) / 100;
    const riskFreeAnnual = Number(document.getElementById('riskFree').value) / 100;

    if (shortWindow >= longWindow) throw new Error('Short SMA must be less than Long SMA.');
    const prices = await loadPricesFromInput();
    if (longWindow >= prices.length) throw new Error('Long SMA window exceeds data length.');

    const result = backtest({ prices, shortWindow, longWindow, capital, feePct, riskFreeAnnual });
    output.textContent = JSON.stringify(result, null, 2);

    document.getElementById('m-return').textContent = `${(result.totalReturn * 100).toFixed(2)}%`;
    document.getElementById('m-cagr').textContent = `${(result.cagr * 100).toFixed(2)}%`;
    document.getElementById('m-sharpe').textContent = result.sharpe.toFixed(2);
    document.getElementById('m-sortino').textContent = result.sortino.toFixed(2);
    document.getElementById('m-dd').textContent = `${(result.maxDd * 100).toFixed(2)}%`;
    document.getElementById('m-trades').textContent = String(result.trades);

    drawEquity(result.equity);
    showTab('dashboard');
  } catch (err) {
    output.textContent = err.message;
  }
});

function loadJournal() {
  const entries = JSON.parse(localStorage.getItem('quantJournal') || '[]');
  const list = document.getElementById('journal-list');
  list.innerHTML = '';
  entries.forEach((entry, index) => {
    const li = document.createElement('li');
    li.innerHTML = `<strong>${entry.name}</strong><br><em>${entry.date}</em><p><b>Hypothesis:</b> ${entry.hypothesis}</p><p><b>Params:</b> ${entry.params || '-'}</p><p><b>Results:</b> ${entry.results || '-'}</p><p>${entry.notes || ''}</p><button data-delete="${index}">Delete</button>`;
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
    results: document.getElementById('j-results').value,
    notes: document.getElementById('j-notes').value,
    date: new Date().toISOString().slice(0, 10)
  });
  localStorage.setItem('quantJournal', JSON.stringify(entries));
  e.target.reset();
  loadJournal();
});

loadJournal();
