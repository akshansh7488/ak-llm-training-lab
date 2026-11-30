import {csvRows} from './csv.js';
import {parseCsv, evaluate} from './analytics.js';
import {adapt} from './model.js';

const root = document.querySelector('#project');
root.innerHTML = `
  <header class="hero"><h1>Language model training lab</h1>
    <p>Adapt a small token model on your own examples, or compare predictions from an external model. Keep a separate held-out set to measure the change.</p>
  </header>
  <div class="columns">
    <section class="panel stacked"><h2>Train in the browser</h2>
      <label>Training CSV<input id="training" type="file" accept=".csv,text/csv"></label>
      <label>Held-out CSV<input id="heldout" type="file" accept=".csv,text/csv"></label>
      <button id="train">Adapt and evaluate</button>
      <p class="note">Use <code>prompt,answer</code> in each file. This local workflow trains a compact count-based language model.</p>
      <a href="train-example.csv" download>Training template</a>
      <a href="heldout-example.csv" download>Held-out template</a>
    </section>
    <section class="panel stacked"><h2>Evaluate external predictions</h2>
      <label>Predictions CSV<input id="predictions" type="file" accept=".csv,text/csv"></label>
      <p class="note">Use <code>reference,baseline,tuned</code>. The source includes a CUDA script that can train TinyLlama with QLoRA and export this format.</p>
      <button id="export" class="secondary" disabled>Download results CSV</button>
    </section>
  </div>
  <p class="note status" id="status" role="status">Choose files to start.</p>
  <div class="stats" id="stats" aria-live="polite"></div>
  <section class="panel" id="results" hidden><h2>Results by example</h2><div class="scroller"></div></section>
`;

const query = id => document.getElementById(id);
const status = query('status');
const trainButton = query('train');
const predictionInput = query('predictions');
const exportButton = query('export');
const results = query('results');
const percent = new Intl.NumberFormat('en', {style:'percent', maximumFractionDigits:1});
let latest = [];
let request = 0;

function safeValue(value) {
  const text = String(value ?? '');
  return '"' + (/^[=+@\-\t\r]/.test(text) ? "'" + text : text).replaceAll('"', '""') + '"';
}

function show(rows, source) {
  const scored = evaluate(rows);
  latest = scored;
  const targets = [['Baseline exact match','before','exact'],['Tuned exact match','after','exact'],['Baseline ROUGE-L','before','rougeL'],['Tuned ROUGE-L','after','rougeL']];
  query('stats').replaceChildren(...targets.map(([label, field, metric]) => {
    const card = document.createElement('div');
    card.className = 'stat';
    const heading = document.createElement('span');
    heading.textContent = label;
    const score = document.createElement('strong');
    score.textContent = percent.format(scored.reduce((sum, row) => sum + row[field][metric], 0) / scored.length);
    card.append(heading, score);
    return card;
  }));
  const table = document.createElement('table');
  const headers = table.createTHead().insertRow();
  for (const title of ['Prompt','Reference','Baseline','Tuned','ROUGE-L change']) {
    const heading = document.createElement('th');
    heading.scope = 'col';
    heading.textContent = title;
    headers.appendChild(heading);
  }
  const tbody = table.createTBody();
  for (const row of scored.slice(0, 100)) {
    const item = tbody.insertRow();
    for (const val of [row.prompt ?? '—',row.reference,row.baseline,row.tuned,
      percent.format(row.before.rougeL) + ' → ' + percent.format(row.after.rougeL)]) item.insertCell().textContent = val;
  }
  results.querySelector('.scroller').replaceChildren(table);
  results.hidden = false;
  exportButton.disabled = false;
  status.textContent = source + ' · ' + rows.length + ' evaluated' + (rows.length > 100 ? ' · showing 100' : '');
}

async function read(file) {
  if (!file || file.size > 350000) throw Error('Choose CSV files up to 350 KB each.');
  return file.text();
}

function dataset(input, limit) {
  const [head = [], ...rows] = csvRows(input);
  const labels = head.map(name => name.trim().toLowerCase());
  const prompt = labels.indexOf('prompt'), answer = labels.indexOf('answer');
  if (prompt < 0 || answer < 0 || !rows.length || rows.length > limit ||
      rows.some(row => row.length !== labels.length || !row[prompt].trim() || !row[answer].trim() ||
        row[prompt].length > 600 || row[answer].length > 600)) {
    throw Error('Expected prompt and answer columns, 1–' + limit + ' rows, and up to 600 characters per field.');
  }
  return rows.map(row => [row[prompt].trim(), row[answer].trim()]);
}

trainButton.addEventListener('click', async () => {
  const current = ++request;
  trainButton.disabled = true;
  status.textContent = 'Reading training and held-out data…';
  try {
    const [a,b] = await Promise.all([read(query('training').files[0]),read(query('heldout').files[0])]);
    if (current !== request) return;
    const fit = dataset(a, 300), test = dataset(b, 100);
    const canonical = prompt => prompt.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    const prompts = new Set(fit.map(row => canonical(row[0])));
    if (test.some(row => prompts.has(canonical(row[0])))) throw Error('Training and held-out prompts overlap.');
    status.textContent = 'Adapting the local language model…';
    await new Promise(resolve => setTimeout(resolve, 20));
    if (current === request) show(adapt(fit,test), 'Local model');
  } catch (error) {
    if (current === request) status.textContent = error.message;
  } finally {
    trainButton.disabled = false;
  }
});

predictionInput.addEventListener('change', async () => {
  const file = predictionInput.files[0];
  if (!file) return;
  const current = ++request;
  try {
    const rows = parseCsv(await read(file));
    if (rows.length > 500 || rows.some(row => Object.values(row).some(value => value.length > 1200))) throw Error('Use up to 500 rows and 1,200 characters per field.');
    if (current === request) show(rows,file.name);
  } catch (error) {
    if (current === request) status.textContent = error.message;
  }
});

exportButton.addEventListener('click', () => {
  const rows = [['prompt','reference','baseline','tuned','baseline_exact','tuned_exact','baseline_rougeL','tuned_rougeL']];
  for (const item of latest) rows.push([item.prompt,item.reference,item.baseline,item.tuned,item.before.exact,item.after.exact,item.before.rougeL,item.after.rougeL]);
  const url = URL.createObjectURL(new Blob([rows.map(row => row.map(safeValue).join(',')).join('\r\n')],{type:'text/csv'}));
  const link = Object.assign(document.createElement('a'),{href:url,download:'evaluation-results.csv'});
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
});
