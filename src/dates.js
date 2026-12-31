// Dates are YYYY-MM-DD strings in local time, months are YYYY-MM.

export const pad2 = (n) => String(n).padStart(2, '0');

export const toISO = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());

export const parseISO = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const today = () => toISO(new Date());

export const addDays = (s, n) => {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

export const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 864e5);

export const monthKey = (y, m) => y + '-' + pad2(m + 1);

export const monthEnd = (k) => {
  const [y, m] = k.split('-');
  return k + '-' + pad2(new Date(y, m, 0).getDate());
};

export const addMonths = (k, n) => {
  const [y, m] = k.split('-').map(Number),
    d = new Date(y, m - 1 + n, 1);
  return monthKey(d.getFullYear(), d.getMonth());
};
