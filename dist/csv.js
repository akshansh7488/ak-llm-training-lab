export function csvRows(text) {
  const rows = [];
  let row = [], value = '', inQuote = false, afterQuote = false;
  const input = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (inQuote) {
      if (char === '"' && input[index + 1] === '"') {
        value += '"';
        index++;
      } else if (char === '"') {
        inQuote = false;
        afterQuote = true;
      } else value += char;
    } else if (char === '"' && !value && !afterQuote) {
      inQuote = true;
    } else if (char === ',' || char === '\n') {
      row.push(value);
      value = '';
      afterQuote = false;
      if (char === '\n') {
        if (row.some(cell => cell.trim())) rows.push(row);
        row = [];
      }
    } else {
      if (afterQuote || char === '"') throw Error('Found an unexpected character in a quoted CSV field.');
      value += char;
    }
  }
  if (inQuote) throw Error('The CSV has an unclosed quote.');
  row.push(value);
  if (row.some(cell => cell.trim())) rows.push(row);
  return rows;
}

