/** Rows = reference, columns = prediction, in STATUS_ORDER. Undefined ratios are null. */
export const STATUS_ORDER = ["missing", "partial", "met"] as const;
export type Status = typeof STATUS_ORDER[number];
type Ratings = Record<string, Status>;
export type Labeled = { id: string; labels: Ratings };
export type Prediction = { id: string; pred: Ratings };

function index<T extends { id: string }>(items: readonly T[]) {
  const map = new Map<string, T>();
  for (const item of items) {
    if (!item.id || map.has(item.id)) throw Error("Empty or duplicate ID: " + item.id);
    map.set(item.id, item);
  }
  return map;
}

function sameCriteria(row: Ratings, keys: string[]) {
  return Object.keys(row).length === keys.length &&
    keys.every(k => Object.hasOwn(row, k) && STATUS_ORDER.includes(row[k]));
}

function compare(reference: readonly Labeled[], other: readonly Prediction[]) {
  const truth = index(reference);
  const byId = index(other);
  if (!truth.size || truth.size !== byId.size) throw Error("Expected identical nonempty ID sets");
  const keys = Object.keys(reference[0].labels);
  if (!keys.length) throw Error("No criteria");
  const paired = reference.map(({ id, labels }) => {
    const entry = byId.get(id);
    if (!entry || !sameCriteria(labels, keys) || !sameCriteria(entry.pred, keys)) {
      throw Error("Missing item, invalid status or mismatched criteria: " + id);
    }
    return { id, labels, pred: entry.pred };
  });
  return Object.fromEntries(keys.map(key => {
    const matrix = [[0,0,0],[0,0,0],[0,0,0]];
    const disagreementIds: string[] = [];
    for (const row of paired) {
      const ref = STATUS_ORDER.indexOf(row.labels[key]);
      const got = STATUS_ORDER.indexOf(row.pred[key]);
      matrix[ref][got]++;
      if (ref !== got) disagreementIds.push(row.id);
    }
    const n = paired.length;
    const totals = matrix.map(row => row.reduce((a,b) => a+b, 0));
    const chanceNumerator = totals.reduce((sum, total, i) =>
      sum + total * matrix.reduce((count, row) => count + row[i], 0), 0);
    const correct = n - disagreementIds.length;
    const denominator = n*n - chanceNumerator;
    return [key, {
      n, matrix, disagreementIds,
      // Conditional rates. Include denominators for reporting small strata.
      fcrDenominator: totals[0], fcr: totals[0] ? matrix[0][2]/totals[0] : null,
      mrDenominator: totals[2], mr: totals[2] ? (totals[2]-matrix[2][2])/totals[2] : null,
      kappa: denominator ? (correct*n - chanceNumerator)/denominator : null,
    }] as const;
  }));
}

/** Call per lesson: C1/C2/C3 describe different skills in different lessons. */
export function score(reference: readonly Labeled[], predictions: readonly Prediction[],
  secondLabels?: readonly Labeled[]) {
  return {
    statusOrder: STATUS_ORDER,
    byCriterion: compare(reference, predictions),
    interRater: secondLabels ? interRater(reference, secondLabels) : null,
  };
}

export function interRater(first: readonly Labeled[], second: readonly Labeled[]) {
  return compare(first, second.map(({id, labels}) => ({id, pred: labels})));
}
