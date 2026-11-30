const START = '<start>';
const END = '<end>';
const corpus = [
  ['What is a primary key?', 'A primary key uniquely identifies a record.'],
  ['What is a foreign key?', 'A foreign key references a key in another table.'],
  ['What is precision?', 'Precision measures correct positive predictions among predicted positives.'],
  ['What is recall?', 'Recall measures correct positive predictions among actual positives.'],
  ['What is a median?', 'The median is the middle value of ordered observations.'],
  ['What is a mean?', 'The mean is the sum of values divided by their count.'],
  ['What is a join?', 'A join combines records from tables using a related column.'],
  ['What is regression?', 'Regression estimates relationships and can predict numeric values.'],
  ['What is a scatter plot?', 'A scatter plot shows the association between two numeric variables.'],
  ['How do indexes work?', 'Indexes help a database find matching rows efficiently.'],
  ['What is normalization?', 'Normalization organizes related data to reduce redundancy.'],
  ['What is a holdout set?', 'A holdout set estimates how well a model generalizes.'],
  ['What is overfitting?', 'Overfitting occurs when a model learns patterns specific to training data.'],
  ['What is a confusion matrix?', 'A confusion matrix counts outcomes by true and predicted class.'],
  ['What is a null value?', 'A null value represents missing or unknown information.'],
  ['What is a token?', 'A token is a unit of text represented by a model.'],
];
const words = text => text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*|[.!?,;:]/gu) ?? [];
const terms = prompt => [...new Set(words(prompt).filter(term => term.length >= 3 && !['what', 'how', 'why', 'the', 'does', 'can'].includes(term)))];

function features(prompt, previous, recent) {
  return [
    ['global', .04],
    ['word:' + recent, .8],
    ['pair:' + previous + ' ' + recent, 1.4],
    ...prompt.flatMap(term => [['topic:' + term + ' ' + recent, 1.3], ['topic-pair:' + term + ' ' + previous + ' ' + recent, 1.8]]),
  ];
}

function train(model, rows, weight) {
  for (const [prompt, answer] of rows) {
    const topic = terms(prompt);
    let older = START, latest = START;
    for (const token of [...words(answer).slice(0, 64), END]) {
      for (const [feature] of features(topic, older, latest)) {
        if (!model.has(feature)) model.set(feature, new Map());
        const counts = model.get(feature);
        counts.set(token, (counts.get(token) ?? 0) + weight);
      }
      older = latest;
      latest = token;
    }
  }
}

function decode(model, prompt) {
  const topic = terms(prompt);
  const answer = [];
  let older = START, latest = START;
  for (let position = 0; position < 48; position++) {
    const scores = new Map();
    for (const [feature, weight] of features(topic, older, latest)) {
      for (const [token, count] of model.get(feature) ?? []) {
        const repeated = answer.slice(-4).includes(token) ? .42 : 1;
        scores.set(token, (scores.get(token) ?? 0) + Math.log1p(count) * weight * repeated);
      }
    }
    const best = [...scores].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!best || best === END) break;
    answer.push(best);
    older = latest;
    latest = best;
  }
  const value = answer.join(' ').replace(/ ([.!?,;:])/g, '$1');
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function adapt(training, evaluation) {
  const model = new Map();
  train(model, corpus, 1);
  const baseline = evaluation.map(([prompt]) => decode(model, prompt));
  train(model, training, 4);
  return evaluation.map(([prompt, reference], i) => ({prompt, reference, baseline: baseline[i], tuned: decode(model, prompt)}));
}
