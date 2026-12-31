// Turning values into text, and typed text into values. Money is whole cents.
import { parseISO } from './dates.js';

export const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

export const formatDate = (s, o) => parseISO(s).toLocaleDateString('en-US', o);

export const formatMoney = (c, r) =>
  (c / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: r || c % 100 === 0 ? 0 : 2,
    maximumFractionDigits: r ? 0 : 2,
  });

export const monthLabel = (k, o) =>
  formatDate(
    k + '-01',
    o || {
      month: 'long',
      year: 'numeric',
    },
  );

export const parseMoney = (s) => {
  s = s.replace(/[$,\s]/g, '');
  const n = Math.round(Number(s) * 100);
  return /^\d*\.?\d*$/.test(s) && n >= 0 && n < 1e11 ? n : null;
};
