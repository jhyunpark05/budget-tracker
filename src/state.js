// What the app knows right now: the saved data, and what is on screen.
import { flattenEntries, mergeCategories } from './calc.js';
import { monthEnd, monthKey } from './dates.js';
import { emptyData } from './storage.js';

export const data = emptyData();
export const session = { store: null, demo: false };

export const getCategories = () => mergeCategories(data.categories);

export const getEntries = () => flattenEntries(data.months, getCategories());

// tab, y year, mo month 0-11 or 'all', bar grouping, f filter, q search, r date range, a and b months to compare
export const view = {
  tab: 'over',
  y: new Date().getFullYear(),
  mo: new Date().getMonth(),
  bar: 'day',
  f: '',
  q: '',
  r: null,
  a: '',
  b: '',
};

export const selectedMonth = () => (view.mo === 'all' ? null : monthKey(view.y, view.mo));

export const selectedRange = () =>
  selectedMonth()
    ? [selectedMonth() + '-01', monthEnd(selectedMonth())]
    : [view.y + '-01-01', view.y + '-12-31'];
