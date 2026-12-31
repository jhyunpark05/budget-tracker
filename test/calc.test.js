import test from 'node:test';
import assert from 'node:assert/strict';
import {
  balanceOn,
  billsFor,
  flattenEntries,
  mergeCategories,
  netWorth,
  sumEntries,
  totalsByCategory,
} from '../src/calc.js';
import { addDays, addMonths, daysBetween, monthEnd } from '../src/dates.js';
import { escapeHtml, formatMoney, parseMoney } from '../src/format.js';

const at = (date, hour = 12) => new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`).getTime();
const entry = (d, c, a, n = '', hour = 12) => ({ d, c, a, n, w: at(d, hour), x: 0 });
const entriesFrom = (map) => {
  const months = {};
  for (const [id, e] of Object.entries(map)) (months[e.d.slice(0, 7)] ??= {})[id] = e;
  return flattenEntries(months, mergeCategories({}));
};
const account = (k, l, d, a, extra = {}) => ({
  n: k,
  k,
  l,
  o: 1,
  x: 0,
  h: { first: { d, a, w: at(d, 1) } },
  ...extra,
});

test('dates handle month lengths, leap years, year ends and clock changes', () => {
  assert.equal(monthEnd('2028-02'), '2028-02-29');
  assert.equal(monthEnd('2027-02'), '2027-02-28');
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(daysBetween('2026-03-01', '2026-04-01'), 31);
});

test('typed amounts become whole cents, and bad ones are refused', () => {
  assert.equal(parseMoney('$1,234.56'), 123456);
  assert.equal(parseMoney('0.1'), 10);
  assert.equal(parseMoney('twelve'), null);
  assert.equal(parseMoney('-5'), null);
  assert.equal(formatMoney(123456), '$1,234.56');
});

test('text is escaped before it reaches the page', () => {
  assert.equal(escapeHtml('<b>"x"</b>').includes('<'), false);
});

test('totals subtract refunds, skip deleted entries and respect the dates', () => {
  const entries = entriesFrom({
    a: entry('2026-05-01', 'spend-groceries', 5000),
    b: entry('2026-05-31', 'spend-groceries', -1000),
    c: entry('2026-06-01', 'spend-groceries', 700),
    d: { ...entry('2026-05-02', 'spend-groceries', 9900), x: 1 },
  });
  assert.equal(sumEntries(entries, '2026-05-01', '2026-05-31', 'spend'), 4000);
  assert.deepEqual(totalsByCategory(entries, '2026-05-01', '2026-06-30', 'spend'), {
    'spend-groceries': 4700,
  });
});

test('a bill is paid by the only expense in its category', () => {
  const bills = { rent: { n: 'Rent', c: 'spend-rent-or-mortgage', a: 100000, d: 31, o: 1, x: 0 } };
  const entries = entriesFrom({ a: entry('2026-02-03', 'spend-rent-or-mortgage', 99000) });
  const [bill] = billsFor(entries, '2026-02', bills);
  assert.equal(bill.e.id, 'a');
  assert.equal(bill.due, '2026-02-28', 'due day 31 falls on the last day of a short month');
  assert.equal(billsFor(entries, '2026-03', bills)[0].e, undefined, 'the next month starts unpaid');
});

test('bills that share a category are told apart by the note', () => {
  const bills = {
    power: { n: 'Power', c: 'spend-utilities', a: 8000, d: 5, o: 1, x: 0 },
    water: { n: 'Water', c: 'spend-utilities', a: 3000, d: 9, o: 2, x: 0 },
  };
  const entries = entriesFrom({ a: entry('2026-04-06', 'spend-utilities', 4100, 'water bill') });
  const paid = Object.fromEntries(billsFor(entries, '2026-04', bills).map((b) => [b.id, Boolean(b.e)]));
  assert.deepEqual(paid, { power: false, water: true });
});

test('moving money to savings leaves net worth unchanged', () => {
  const accounts = {
    checking: account('cash', 'flow', '2026-01-01', 100000),
    savings: account('save', 'save-emergency-fund', '2026-01-01', 50000),
  };
  const entries = entriesFrom({ a: entry('2026-01-10', 'save-emergency-fund', 20000) });
  assert.equal(balanceOn(entries, accounts.checking, '2026-01-31'), 80000);
  assert.equal(balanceOn(entries, accounts.savings, '2026-01-31'), 70000);
  assert.equal(netWorth(entries, '2026-01-31', accounts).n, 150000);
});

test('savings with no account still count toward net worth', () => {
  const accounts = { checking: account('cash', 'flow', '2026-01-01', 100000) };
  const entries = entriesFrom({ a: entry('2026-01-10', 'save-investments', 20000) });
  assert.equal(netWorth(entries, '2026-01-31', accounts).n, 100000);
});

test('a loan payment covers interest first, then the balance', () => {
  const loan = account('auto', 'spend-car-payment-and-insurance', '2026-01-01', 1000000, { r: 3.65 });
  const entries = entriesFrom({ a: entry('2026-01-11', 'spend-car-payment-and-insurance', 50000) });
  // 10 days at 3.65% a year on $10,000 is $10.00
  assert.equal(balanceOn(entries, loan, '2026-01-11'), 951000);
});
