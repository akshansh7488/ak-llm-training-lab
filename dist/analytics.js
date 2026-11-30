export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let index = 0; index < source.length; index++) {
    const char = source[index];
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        cell += '"';
        index++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && !cell) quoted = true;
    else if (char === ',' || char === '\n') {
      row.push(cell);
      cell = '';
      if (char === '\n') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else cell += char;
  }
  if (quoted) throw new Error('The CSV contains an unclosed quote.');
  row.push(cell);
  if (row.some(Boolean)) rows.push(row);
  const header = rows.shift()?.map(value => value.trim().toLowerCase()) ?? [];
  const fields = ['reference', 'baseline', 'tuned'];
  if (fields.some(field => !header.includes(field))) throw new Error('Use the columns reference, baseline, and tuned.');
  if (!rows.length) throw new Error('Add at least one evaluation row.');
  return rows.map((values, index) => {
    if (values.length !== header.length) throw new Error('Check the column count on data row ' + (index + 1) + '.');
    const entry = Object.fromEntries(fields.map(field => [field, values[header.indexOf(field)].trim()]));
    if (!entry.reference) throw new Error('Add a reference on data row ' + (index + 1) + '.');
    return entry;
  });
}

function tokenize(text) {
  return text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? [];
}

export function score(reference, prediction) {
  const target = tokenize(reference);
  const answer = tokenize(prediction);
  if (!target.length || !answer.length) return {exact: 0, rougeL: 0};
  const lengths = new Uint32Array(answer.length + 1);
  for (const token of target) {
    let previous = 0;
    for (let index = 0; index < answer.length; index++) {
      const saved = lengths[index + 1];
      lengths[index + 1] = token === answer[index] ? previous + 1 : Math.max(saved, lengths[index]);
      previous = saved;
    }
  }
  return {
    exact: Number(target.length === answer.length && target.every((token, index) => token === answer[index])),
    rougeL: (2 * lengths[answer.length]) / (target.length + answer.length),
  };
}

export function evaluate(rows) {
  return rows.map(row => ({
    ...row,
    before: score(row.reference, row.baseline),
    after: score(row.reference, row.tuned),
  }));
}
