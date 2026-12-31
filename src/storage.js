// Saving in the browser, and backup files. Nothing is sent anywhere.
import { ACCOUNT_KINDS } from './calc.js';

export const STORAGE_KEY = 'budget-tracker';

// months: { 'YYYY-MM': { entryId: entry } }, the rest: { id: item }
export const emptyData = () => ({ months: {}, categories: {}, subscriptions: {}, accounts: {}, bills: {} });

export function loadSaved() {
  let text;
  try {
    text = localStorage.getItem(STORAGE_KEY);
  } catch {
    return { data: emptyData(), error: 'This browser is blocking storage, so entries won’t be saved.' };
  }
  if (!text) return { data: emptyData(), error: '' };
  try {
    return { data: { ...emptyData(), ...JSON.parse(text) }, error: '' };
  } catch {
    return {
      data: emptyData(),
      error: 'Your saved entries couldn’t be read. Restore a backup if you have one.',
    };
  }
}

export const browserStore = () => ({
  save: (data) => localStorage.setItem(STORAGE_KEY, JSON.stringify(data)),
});

// Used by the demo, so trying it never touches real entries
export const memoryStore = () => ({ save() {} });

export const makeBackup = (data) => JSON.stringify({ app: 'budget-tracker', version: 1, data }, null, 2);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);

// Checks a backup before it replaces anything, so a wrong file can't break the app
export function readBackup(text) {
  const wrong = new Error('That file isn’t a backup from this app.');
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw wrong;
  }
  if (!isObject(file) || file.app !== 'budget-tracker' || file.version !== 1 || !isObject(file.data))
    throw wrong;

  const data = emptyData();
  for (const key of Object.keys(data)) {
    const group = file.data[key] ?? {};
    if (!isObject(group) || !Object.values(group).every(isObject)) throw wrong;
    data[key] = group;
  }
  const entriesOk = Object.entries(data.months).every(
    ([month, entries]) =>
      /^\d{4}-\d\d$/.test(month) &&
      Object.values(entries).every(
        (e) =>
          isObject(e) &&
          isDate(e.d) &&
          e.d.startsWith(month) &&
          Number.isInteger(e.a) &&
          typeof e.c === 'string',
      ),
  );
  const named = [data.subscriptions, data.accounts, data.bills].flatMap((group) => Object.values(group));
  const accountsOk = Object.values(data.accounts).every(
    (a) =>
      Object.hasOwn(ACCOUNT_KINDS, a.k) &&
      isObject(a.h) &&
      Object.values(a.h).every((p) => isObject(p) && isDate(p.d) && Number.isInteger(p.a)),
  );
  const amountsOk = [data.subscriptions, data.bills].every((g) =>
    Object.values(g).every((v) => Number.isInteger(v.a)),
  );
  if (!entriesOk || !accountsOk || !amountsOk || !named.every((v) => typeof v.n === 'string')) throw wrong;
  return data;
}
