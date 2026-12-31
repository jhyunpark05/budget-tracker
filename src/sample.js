// Made-up data for the demo. Dates are worked out from today, so it never looks stale.
import { addDays, addMonths, monthEnd, parseISO } from './dates.js';

// Small repeatable random generator, so the demo looks the same on every visit in a day
function seededRandom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const SHOPS = [
  // category, chance per day, lowest and highest amount in dollars, notes
  ['spend-groceries', 0.3, 28, 118, ['Weekly shop', 'Farmers market', 'Top-up shop']],
  ['spend-dining-out', 0.28, 9, 54, ['Lunch', 'Takeout', 'Coffee and bagels', 'Dinner with friends']],
  ['spend-gas-and-transport', 0.14, 18, 49, ['Gas', 'Train fare', 'Parking']],
  ['spend-household', 0.07, 12, 75, ['Cleaning supplies', 'Light bulbs', 'Kitchen bits']],
  ['spend-shopping', 0.07, 20, 110, ['Shoes', 'Books', 'Winter coat']],
  ['spend-fun-and-travel', 0.06, 15, 130, ['Movie night', 'Concert tickets', 'Museum']],
  ['spend-health', 0.03, 15, 60, ['Pharmacy', 'Eye drops']],
];

const BILLS = [
  // id, name, category, usual cents, due day
  ['rent', 'Rent', 'spend-rent-or-mortgage', 145000, 1],
  ['power', 'Electricity', 'spend-utilities', 9200, 12],
  ['net', 'Internet', 'spend-phone-and-internet', 6500, 18],
  ['car', 'Car insurance', 'spend-car-payment-and-insurance', 11800, 28],
];

export function sampleData(today) {
  const random = seededRandom(7);
  const months = {};
  const thisMonth = today.slice(0, 7);
  const firstDay = addMonths(thisMonth, -5) + '-01';
  let count = 0;
  const add = (d, c, a, n = '', id = 'demo-' + count) => {
    count++;
    if (d <= today)
      (months[d.slice(0, 7)] ??= {})[id] = { d, c, a, n, w: parseISO(d).getTime() + count, x: 0 };
  };

  for (let i = -5; i <= 0; i++) {
    const month = addMonths(thisMonth, i);
    add(month + '-01', 'income-paycheck', 210000, 'Paycheck');
    add(month + '-15', 'income-paycheck', 210000, 'Paycheck');
    if (i % 2) add(month + '-20', 'income-side-income', 32000, 'Weekend project');
    add(month + '-02', 'save-emergency-fund', 30000);
    add(month + '-16', 'save-retirement', 25000);
    add(month + '-05', 'spend-subscriptions', 4297, 'Streaming, music and gym app');
    for (const [id, name, category, cents, day] of BILLS) {
      const amount = id === 'power' ? cents + Math.round((random() - 0.5) * 4000) : cents;
      add(`${month}-${String(day).padStart(2, '0')}`, category, amount, name, `bill-${id}-${month}`);
    }
  }
  for (let d = firstDay; d <= monthEnd(thisMonth); d = addDays(d, 1)) {
    for (const [category, chance, low, high, notes] of SHOPS) {
      if (random() < chance) {
        const cents = Math.round((low + random() * (high - low)) * 100);
        add(d, category, cents, notes[Math.floor(random() * notes.length)]);
      }
    }
  }

  const budget = (b) => ({ b });
  const start = (a) => ({ ['d' + firstDay]: { d: firstDay, a, w: parseISO(firstDay).getTime() } });
  return {
    months,
    categories: {
      'spend-rent-or-mortgage': budget(145000),
      'spend-utilities': budget(10000),
      'spend-groceries': budget(65000),
      'spend-dining-out': budget(25000),
      'spend-gas-and-transport': budget(15000),
      'spend-fun-and-travel': budget(15000),
      'save-emergency-fund': budget(30000),
      'save-retirement': budget(25000),
      'income-paycheck': budget(420000),
    },
    subscriptions: {
      stream: { n: 'Video streaming', a: 1799, s: 'could', o: 1, x: 0 },
      music: { n: 'Music', a: 1199, s: 'keep', o: 2, x: 0 },
      gym: { n: 'Gym app', a: 1299, s: 'keep', o: 3, x: 0 },
      box: { n: 'Snack box', a: 2500, s: 'gone', o: 4, x: 0 },
    },
    accounts: {
      checking: { n: 'Checking', k: 'cash', l: 'flow', r: 0, o: 1, x: 0, h: start(320000) },
      emergency: {
        n: 'Emergency fund',
        k: 'save',
        l: 'save-emergency-fund',
        r: 0,
        o: 2,
        x: 0,
        h: start(540000),
      },
      retirement: { n: 'Retirement', k: 'ret', l: 'save-retirement', r: 0, o: 3, x: 0, h: start(1850000) },
      loan: { n: 'Student loan', k: 'stud', l: '', r: 0, o: 4, x: 0, h: start(960000) },
    },
    bills: Object.fromEntries(
      BILLS.map(([id, n, c, a, d], i) => [
        id,
        { n, c, a, d, o: parseISO(firstDay).getTime() / 1e9 + i / 1e6, x: 0 },
      ]),
    ),
  };
}
