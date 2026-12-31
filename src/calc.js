// Every calculation in the app. Pure functions: no page, no storage, so they can be tested alone.
import { daysBetween, monthEnd, pad2, toISO } from './dates.js';

export const DEFAULT_NAMES = {
  spend: [
    'Rent or mortgage',
    'Utilities',
    'Phone and internet',
    'Groceries',
    'Dining out',
    'Gas and transport',
    'Car payment and insurance',
    'Health',
    'Childcare and kids',
    'Household',
    'Subscriptions',
    'Shopping',
    'Fun and travel',
    'Gifts and donations',
    'Other',
  ],
  save: ['Emergency fund', 'Retirement', 'Investments', 'Other savings'],
  income: ['Paycheck', 'Side income', 'Other income'],
};
// Category shape: n name, t type, b monthly budget in cents, o sort order, x removed
export const DEFAULT_CATEGORIES = Object.fromEntries(
  Object.entries(DEFAULT_NAMES)
    .flatMap(([type, names]) => names.map((n) => [type, n]))
    .map(([type, n], i) => [
      type + '-' + n.toLowerCase().replace(/[^a-z]+/g, '-'),
      {
        n,
        t: type,
        b: 0,
        o: i,
        x: 0,
      },
    ]),
);

export const mergeCategories = (over) => {
  const o = {};
  for (const k of new Set([...Object.keys(DEFAULT_CATEGORIES), ...Object.keys(over)]))
    o[k] = {
      n: 'Unnamed',
      t: 'spend',
      b: 0,
      o: 99,
      x: 0,
      ...DEFAULT_CATEGORIES[k],
      ...over[k],
    };
  return o;
};

export const activeCategories = (c, t) =>
  Object.entries(c)
    .filter(([, v]) => v.t === t && !v.x)
    .sort((a, b) => a[1].o - b[1].o);

// Entry shape: d date, c category id, a cents, n note, w written at, x deleted. Adds id, t (type) and cn (category name).
export const flattenEntries = (months, categories) => {
  const r = [];
  for (const m in months)
    for (const id in months[m]) {
      const e = months[m][id];
      if (e && !e.x && e.d)
        r.push({
          ...e,
          id,
          t: categories[e.c]?.t || 'spend',
          cn: categories[e.c]?.n || 'Uncategorized',
        });
    }
  return r;
};

export const activeItems = (o) =>
  Object.entries(o)
    .filter(([, v]) => !v.x)
    .sort((a, b) => a[1].o - b[1].o);

export const sumEntries = (entries, a, b, t, f) => {
  let s = 0;
  for (const e of entries) if (e.d >= a && e.d <= b && e.t === t && (!f || e.c === f)) s += e.a;
  return s;
};

export const totalsByCategory = (entries, a, b, t) => {
  const o = {};
  for (const e of entries) if (e.t === t && e.d >= a && e.d <= b) o[e.c] = (o[e.c] || 0) + e.a;
  return o;
};

export const categoryName = (categories, id) => categories[id]?.n || 'Uncategorized';

// bills: a payment is an expense whose id names the bill and the month it covers, so its date can fall in another month
export const paymentId = (id, k) => 'bill-' + id + '-' + k;

export function billsFor(entries, k, bills) {
  const used = new Set(),
    R = activeItems(bills)
      .sort((a, b) => (a[1].d || 32) - (b[1].d || 32) || a[1].o - b[1].o)
      .map(([id, v]) => ({
        id,
        v,
        e: entries.find((e) => e.id === paymentId(id, k)),
        due: v.d ? k + '-' + pad2(Math.min(v.d, +monthEnd(k).slice(8))) : '',
      }));
  // an expense in the bill's category this month pays it: a note naming the bill first, then the same amount, then any expense if no other bill shares the category
  const X = entries
    .filter((e) => e.t === 'spend' && e.a > 0 && e.d.startsWith(k) && !e.id.startsWith('bill-'))
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (a.w || 0) - (b.w || 0)));
  for (const fit of [
    (e, v) => (e.n || '').toLowerCase().includes(v.n.toLowerCase()),
    (e, v) => v.a && e.a === v.a,
    (e, v) => R.filter((r) => r.v.c === v.c).length === 1,
  ])
    for (const r of R)
      if (!r.e) {
        r.e = X.find((e) => e.c === r.v.c && !used.has(e.id) && fit(e, r.v));
        if (r.e) used.add(r.e.id);
      }
  return R;
}

// net worth: each account keeps dated balances, and entries logged after the latest one move it
export const ACCOUNT_KINDS = {
  cash: ['Checking or cash', 1, 'flow'],
  save: ['Savings', 1, 'save-emergency-fund'],
  inv: ['Investments', 1, 'save-investments'],
  ret: ['Retirement', 1, 'save-retirement'],
  home: ['Home', 1, ''],
  car: ['Vehicle', 1, ''],
  oth: ['Other asset', 1, ''],
  card: ['Credit card', 0, ''],
  mort: ['Mortgage or home loan', 0, ''],
  auto: ['Car loan', 0, ''],
  stud: ['Student loan', 0, ''],
  debt: ['Other debt', 0, ''],
};

export const balancePoints = (v) => Object.values(v.h || {}).sort((a, b) => (a.d < b.d ? -1 : 1));

export const countsAfter = (e, p) =>
  e.d > p.d || (e.d === p.d && toISO(new Date(p.w)) === p.d && (e.w || 0) > p.w); // a balance set today still picks up what is logged later today

export const accountChange = (e, l) =>
  l === 'flow' ? (e.t === 'income' ? e.a : -e.a) : e.c !== l ? 0 : e.t === 'save' ? e.a : -e.a;

export function balanceOn(entries, v, t) {
  const P = balancePoints(v),
    p = P.filter((x) => x.d <= t).pop(),
    f = P[0];
  if (!f) return 0;
  if (!p)
    return (
      f.a -
      (v.l
        ? entries.reduce(
            (s, e) => s + (e.d > t && e.d <= f.d && !countsAfter(e, f) ? accountChange(e, v.l) : 0),
            0,
          )
        : 0)
    );
  if (!v.l) return p.a;
  const L = entries.filter((e) => e.d <= t && countsAfter(e, p) && accountChange(e, v.l));
  if (ACCOUNT_KINDS[v.k][1]) return L.reduce((s, e) => s + accountChange(e, v.l), p.a);
  let b = p.a,
    d = p.d;
  const r = (v.r || 0) / 36500;
  for (const e of L.sort((a, c) => (a.d < c.d ? -1 : a.d > c.d ? 1 : 0))) {
    b = b * (1 + r * daysBetween(d, e.d)) + accountChange(e, v.l);
    d = e.d;
  }
  return Math.max(0, Math.round(b * (1 + r * daysBetween(d, t))));
}

// Returns a owned, d owed, x savings that no account follows (already in a), n net
export function netWorth(entries, t, accounts) {
  const W = activeItems(accounts).map((x) => x[1]),
    used = new Set(W.map((v) => v.l)),
    f = W.find((v) => v.l === 'flow'),
    p0 = f && balancePoints(f)[0],
    p = p0 && {
      ...p0,
      w: p0.f || p0.w,
    };
  let a = 0,
    d = 0,
    x = 0;
  for (const v of W)
    ACCOUNT_KINDS[v.k][1] ? (a += balanceOn(entries, v, t)) : (d += balanceOn(entries, v, t));
  if (p)
    for (const e of entries)
      if (e.t === 'save' && !used.has(e.c)) {
        if (t >= p.d) {
          if (e.d <= t && countsAfter(e, p)) x += e.a;
        } else if (e.d > t && e.d <= p.d && !countsAfter(e, p)) x -= e.a;
      }
  a += x;
  return {
    a,
    d,
    x,
    n: a - d,
  };
}
