// Each function returns the HTML for one part of the page.
import { escapeHtml, formatDate, formatMoney, monthLabel } from './format.js';
import { addDays, addMonths, daysBetween, monthEnd, monthKey, parseISO, toISO, today } from './dates.js';
import { data, selectedMonth, selectedRange, session, view } from './state.js';
import {
  ACCOUNT_KINDS,
  activeCategories,
  activeItems,
  balanceOn,
  balancePoints,
  billsFor,
  categoryName,
  netWorth,
  sumEntries,
  totalsByCategory,
} from './calc.js';

export const PALETTE = [
  '#44678a',
  '#b0703a',
  '#6aa0c0',
  '#3a6549',
  '#a9682e',
  '#73579a',
  '#8c7a52',
  '#a8443c',
  '#c06a96',
  '#5f8f86',
  '#c19a35',
  '#84817a',
  '#5a7fc0',
  '#96a84c',
  '#7b4b5c',
];

export const categoryColor = (categories, id) => {
  const c = categories[id];
  return c?.t === 'save'
    ? 'var(--g)'
    : c?.t === 'income'
      ? 'var(--blue)'
      : PALETTE[
          Object.keys(categories)
            .filter((k) => categories[k].t === 'spend')
            .indexOf(id) % 15
        ] || '#84817a';
};

export const pressed = (on) => `aria-pressed="${!!on}"`;

export const swatch = (c) => `<i style="background:${c}"></i>`;

export const statCard = (h, v, s, c, t) =>
  `<${t ? 'button data-go="' + t + '"' : 'div'} class="card kpi"><h2>${h}</h2><b class="num ${c}">${v}</b><small>${s}</small></${t ? 'button' : 'div'}>`;

export function donut(categories, P, tot) {
  let a = -Math.PI / 2;
  const pt = (r, t) => (100 + r * Math.cos(t)).toFixed(2) + ' ' + (100 + r * Math.sin(t)).toFixed(2);
  return (
    `<svg viewBox="0 0 200 200" role="img" aria-label="Spending by category">` +
    (P.length === 1
      ? `<circle cx="100" cy="100" r="78" fill="none" stroke="${P[0].h}" stroke-width="38" data-cat="${escapeHtml(P[0].id)}"/>`
      : P.map((p) => {
          const b = a + (p.v / tot) * Math.PI * 2,
            l = b - a > Math.PI ? 1 : 0,
            d = `M${pt(97, a)}A97 97 0 ${l} 1 ${pt(97, b)}L${pt(59, b)}A59 59 0 ${l} 0 ${pt(59, a)}Z`;
          a = b;
          return `<path d="${d}" fill="${p.h}" data-cat="${escapeHtml(p.id)}"><title>${escapeHtml(p.n)}, ${formatMoney(p.v)}</title></path>`;
        }).join('')) +
    `<text x="100" y="98" text-anchor="middle" font-size="22" font-weight="700" fill="var(--ink)">${formatMoney(tot, 1)}</text><text x="100" y="116" text-anchor="middle" font-size="12" fill="var(--mute)">spent</text></svg>`
  );
}

export function bars(B, cls) {
  const so = B.map((b) => b.t).sort((x, y) => y - x),
    cut = so[0] > 3 * so[1] && so[1] > 0,
    top1 = cut ? so[1] * 1.35 : Math.max(1, so[0]);
  return (
    `<div class="bars ${so[0] > 0 ? '' : 'none'}">` +
    B.map((b, i) => {
      const o = cut && b.t > top1;
      return `<button data-r="${b.s}|${b.e}" class="${b.on ? 'on ' : ''}${b.s > today() ? 'far ' : ''}${cls}" aria-label="${b.full}, ${formatMoney(b.t)}" title="${b.full}, ${formatMoney(b.t)}">${o ? `<b class="cut${i > B.length / 2 ? ' rt' : ''}">${formatMoney(b.t, 1)}</b>` : ''}<i class="${o ? 'brk' : ''}" style="height:${Math.max(0, Math.min(1, b.t / top1)) * 84}%"></i><span>${b.l}</span></button>`;
    }).join('') +
    '</div>'
  );
}

export const COMMON_BILLS = [
  'spend-rent-or-mortgage',
  'spend-utilities',
  'spend-phone-and-internet',
  'spend-car-payment-and-insurance',
  'spend-childcare-and-kids',
  'spend-subscriptions',
];

export function billsCard(entries, categories, k) {
  if (!session.store) return '';
  const todayISO = today(),
    L = activeItems(data.bills);
  if (!L.length)
    return `<section class="card"><h2>Monthly bills</h2><p class="mute" style="margin-top:8px">List the bills you pay every month. When you add an expense in a bill’s category, it gets checked off here with the date. The list starts fresh each month.</p><div class="kinds">${COMMON_BILLS.filter(
      (c) => categories[c] && !categories[c].x,
    )
      .map(
        (c) =>
          `<button class="sec" data-bill="" data-bc="${escapeHtml(c)}">${escapeHtml(categories[c].n)}</button>`,
      )
      .join('')}<button class="sec" data-bill="">Something else</button></div></section>`;
  if (!k)
    return '<section class="card"><h2>Monthly bills</h2><p class="mute" style="margin-top:8px">Pick a month above to see which bills are paid.</p></section>';
  const R = billsFor(entries, k, data.bills),
    done = R.filter((r) => r.e).length,
    left = R.reduce((s, r) => s + (r.e ? 0 : r.v.a), 0),
    day = (d) =>
      formatDate(d, {
        month: 'short',
        day: 'numeric',
        ...(d.slice(0, 4) !== k.slice(0, 4)
          ? {
              year: 'numeric',
            }
          : {}),
      });
  return `<section class="card"><h2>${monthLabel(k, {
    month: 'long',
  })} bills</h2><p class="mute" style="margin:4px 0 8px">${done === R.length ? 'All paid' : done + ' of ' + R.length + ' paid'}${left ? ', ' + formatMoney(left) + ' left to pay' : ''}</p>${R.map(
    (r) => {
      const late = !r.e && r.due && r.due < todayISO && r.due >= toISO(new Date(r.v.o * 1e9));
      return `<div class="tr bill"><span class="tick${r.e ? ' on' : ''}" role="img" aria-label="${r.e ? 'Paid' : 'Not paid yet'}">${r.e ? '✓' : ''}</span><button class="nm" data-bill="${escapeHtml(r.id)}"><b>${escapeHtml(r.v.n)}</b>${r.due ? `<small class="${late ? 'late' : ''}">${late ? 'Was due ' : 'Due '}${day(r.due)}</small>` : ''}</button><div class="amt num">${r.e ? formatMoney(r.e.a) : r.v.a ? formatMoney(r.v.a) : '<span class="mute">Varies</span>'}${r.e ? `<button class="link" data-e="${escapeHtml(r.e.id)}" data-d="${escapeHtml(r.e.d)}" aria-label="${escapeHtml(r.v.n)} paid on ${day(r.e.d)}, open record">Paid on ${day(r.e.d)}</button>` : ''}</div></div>`;
    },
  ).join('')}<button class="link" data-bill="">Add a bill</button></section>`;
}

export const emptyState = () =>
  session.store
    ? '<div class="card empty"><h3>Log your first expense</h3><p>Enter an amount, pick a category and save. Add paychecks and money moved to savings too, and this page fills in.</p><button class="pri" data-first>Add an expense</button></div>'
    : '';

export const views = {
  over(entries, categories) {
    const [s, e] = selectedRange(),
      k = selectedMonth(),
      todayISO = today(),
      inc = sumEntries(entries, s, e, 'income'),
      sp = sumEntries(entries, s, e, 'spend'),
      sv = sumEntries(entries, s, e, 'save'),
      net = inc - sp;
    const P = Object.entries(totalsByCategory(entries, s, e, 'spend'))
        .filter((x) => x[1] > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([id, v]) => ({
          id,
          v,
          n: categoryName(categories, id),
          h: categoryColor(categories, id),
        })),
      pt = P.reduce((x, p) => x + p.v, 0);
    let B = [];
    if (!k)
      for (let i = 0; i < 12; i++) {
        const m = monthKey(view.y, i);
        B.push({
          s: m + '-01',
          e: monthEnd(m),
          full: monthLabel(m),
          l: monthLabel(m, {
            month: 'short',
          }).replace(/^(.)(.*)/, '$1<em>$2</em>'),
          on: todayISO.startsWith(m),
        });
      }
    else if (view.bar === 'day')
      for (let d = s, i = 0; d <= e; d = addDays(d, 1), i++)
        B.push({
          s: d,
          e: d,
          full: formatDate(d, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          }),
          l: i % 7 ? '' : i + 1,
          on: d === todayISO,
        });
    else
      for (let d = s; d <= e;) {
        let x = addDays(d, 6 - parseISO(d).getDay());
        if (x > e) x = e;
        B.push({
          s: d,
          e: x,
          full:
            formatDate(d, {
              month: 'short',
              day: 'numeric',
            }) +
            ' to ' +
            formatDate(x, {
              month: 'short',
              day: 'numeric',
            }),
          l: +d.slice(8) + '–' + +x.slice(8),
          on: todayISO >= d && todayISO <= x,
        });
        d = addDays(x, 1);
      }
    for (const b of B) b.t = sumEntries(entries, b.s, b.e, 'spend');
    const ws = addDays(todayISO, -parseISO(todayISO).getDay()),
      now = k && todayISO.startsWith(k),
      S = activeItems(data.subscriptions),
      m = (t) => S.filter(([, v]) => v.s === t).reduce((x, [, v]) => x + v.a, 0);
    return (
      (entries.length ? '' : emptyState()) +
      `<div class="kpis">${statCard('Income', formatMoney(inc, 1), 'paychecks and other income', 'g')}${statCard('Spent', formatMoney(sp, 1), 'excludes savings', 'r', 'spend')}${statCard('Net', (net > 0 ? '+' : '') + formatMoney(net, 1), 'income minus spending', net < 0 ? 'r' : 'g')}${statCard('Saved', formatMoney(sv, 1), inc > 0 ? Math.round((sv / inc) * 100) + '% of income' : 'moved to savings', '', 'save')}</div>
 ${billsCard(entries, categories, k)}
 <section class="card"><h2>Spending by category</h2>${P.length ? `<div class="don">${donut(categories, P, pt)}<div class="leg">${P.map((p) => `<button data-cat="${escapeHtml(p.id)}">${swatch(p.h)}<span>${escapeHtml(p.n)}</span><span class="num">${formatMoney(p.v, 1)}</span></button>`).join('')}</div></div>` : `<p class="mute" style="padding:22px 0">Nothing spent ${k ? 'in ' + monthLabel(k) : 'in ' + view.y} yet.</p>`}</section>
 <section class="card"><div class="row sp" style="flex-wrap:wrap"><h2>${k ? (view.bar === 'day' ? 'Daily' : 'Weekly') + ' spending' : 'Monthly spending'}</h2>${k ? `<div class="tog" role="group" aria-label="Group by"><button data-bar="day" ${pressed(view.bar === 'day')}>Daily</button><button data-bar="week" ${pressed(view.bar === 'week')}>Weekly</button></div>` : ''}</div>${now ? `<p class="mute" style="margin-top:8px">Today <b class="num" style="color:var(--ink)">${formatMoney(sumEntries(entries, todayISO, todayISO, 'spend'))}</b>, this week <b class="num" style="color:var(--ink)">${formatMoney(sumEntries(entries, ws, addDays(ws, 6), 'spend'))}</b></p>` : ''}${bars(B, k && view.bar === 'day' ? 'm' : '')}</section>
 <section class="card"><h2>Savings tracker</h2><div class="sv"><div style="background:var(--goldbg)"><small>Could cancel</small><b class="num" style="color:var(--gold)">${formatMoney(m('could'))}</b><small>a month</small></div><div style="background:var(--gbg)"><small>Cancelled</small><b class="num g">${formatMoney(m('gone'))}</b><small>saved a month</small></div></div>
 ${S.map(
   ([id, v]) =>
     `<div class="sub"><button data-sub="${escapeHtml(id)}">${escapeHtml(v.n)}</button><span class="num">${formatMoney(v.a)}</span><select class="in" id="ss-${escapeHtml(id)}" data-ss="${escapeHtml(id)}" aria-label="${escapeHtml(v.n)} status">${[
       ['keep', 'Keeping'],
       ['could', 'Could cancel'],
       ['gone', 'Cancelled'],
     ]
       .map(([a, b]) => `<option value="${a}" ${v.s === a ? 'selected' : ''}>${b}</option>`)
       .join('')}</select></div>`,
 ).join('')}
 <p class="mute">${m('could') ? 'If you cancel everything marked “could cancel”, you save ' + formatMoney(m('could') * 12, 1) + ' a year.' : S.length ? 'Mark a subscription “could cancel” to see what you’d save in a year.' : 'List your subscriptions to see what canceling some would save.'}</p><button class="link" data-sub="">Add a subscription</button></section>
 <section class="card insec"><h2>Insights</h2>${entries.length ? views.ins(entries, categories) : '<p class="mute" style="padding-top:10px">Your biggest category, daily average and spending pace show up here once you log an entry.</p>'}</section>`
    );
  },
  net(entries, categories) {
    const todayISO = today(),
      W = activeItems(data.accounts),
      head = '<div style="height:0"></div>';
    if (!W.length)
      return (
        head +
        (session.store
          ? `<section class="card empty"><h3>Set your starting point</h3><p>Add what you own and what you owe, with today’s balances. After that, the income, expenses and savings you log move your net worth for you.</p><div class="kinds" style="justify-content:center">${Object.entries(
              ACCOUNT_KINDS,
            )
              .map(([k, v]) => `<button class="sec" data-acc="" data-kind="${k}">${v[0]}</button>`)
              .join('')}</div></section>`
          : '')
      );
    const N = netWorth(entries, todayISO, data.accounts),
      pm = addMonths(todayISO.slice(0, 7), -1),
      ch = N.n - netWorth(entries, monthEnd(pm), data.accounts).n,
      first = W.map(([, v]) => balancePoints(v)[0]?.d || todayISO)
        .sort()[0]
        .slice(0, 7),
      flow = W.some(([, v]) => v.l === 'flow');
    const M = [];
    for (let m = todayISO.slice(0, 7), i = 0; i < 12 && m >= first; i++, m = addMonths(m, -1))
      M.unshift({
        m,
        n: netWorth(entries, monthEnd(m) < todayISO ? monthEnd(m) : todayISO, data.accounts).n,
      });
    const hi = Math.max(...M.map((x) => x.n)),
      lo = Math.min(...M.map((x) => x.n)),
      y = (n) => (hi === lo ? 50 : 96 - ((n - lo) / (hi - lo)) * 92);
    const side = (s) =>
      W.filter(([, v]) => ACCOUNT_KINDS[v.k][1] === s)
        .map(([id, v]) => {
          const b = balanceOn(entries, v, todayISO),
            p =
              balancePoints(v)
                .filter((q) => q.d <= todayISO)
                .pop() || balancePoints(v)[0],
            on = formatDate(p.d, {
              month: 'short',
              day: 'numeric',
              ...(p.d.slice(0, 4) !== todayISO.slice(0, 4)
                ? {
                    year: 'numeric',
                  }
                : {}),
            }),
            df = b - p.a;
          return `<button class="ent" data-acc="${escapeHtml(id)}">${swatch(s ? 'var(--g)' : 'var(--red)')}<span>${escapeHtml(v.n)}<small>${v.l ? (df ? (df > 0 ? '+' : '') + formatMoney(df) + ' since ' + on : 'Follows your entries, set ' + on) : 'You update this, last on ' + on}</small></span><span class="num">${formatMoney(b)}</span></button>`;
        })
        .join('');
    return (
      head +
      `<div class="kpis">${statCard('Net worth', formatMoney(N.n, 1), 'what you own minus what you owe', N.n < 0 ? 'r' : 'g')}${statCard('Own', formatMoney(N.a, 1), 'accounts and property', '')}${statCard('Owe', formatMoney(N.d, 1), 'loans and cards', '')}${statCard(
        'This month',
        (ch > 0 ? '+' : '') + formatMoney(ch, 1),
        'change since ' +
          monthLabel(pm, {
            month: 'long',
          }) +
          ' ended',
        ch < 0 ? 'r' : 'g',
      )}</div>
 ${flow ? '' : '<p style="background:var(--goldbg);padding:11px 14px;border-radius:10px">Your income and expenses aren’t moving your net worth yet. Open your checking account below, or add one, and set it to update from “Income and expenses”.</p>'}
 <div class="two" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))"><section class="card"><h2>What you own</h2>${side(1)}${N.x ? `<div class="ent">${swatch('var(--g)')}<span>Savings not in an account<small>Logged to a category that no account here follows</small></span><span class="num">${formatMoney(N.x)}</span></div>` : ''}<button class="link" data-acc="" data-kind="${flow ? 'save' : 'cash'}">Add an account or asset</button></section>
 <section class="card"><h2>What you owe</h2>${side(0)}<button class="link" data-acc="" data-kind="card">Add a debt</button></section></div>
 <section class="card"><h2>Over time</h2>${M.length > 1 ? `<div class="hist"><div class="num mute"><small>${formatMoney(hi, 1)}</small>${hi === lo ? '' : `<small>${formatMoney(lo, 1)}</small>`}</div><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Net worth by month, ${formatMoney(M[0].n, 1)} to ${formatMoney(N.n, 1)}"><polyline points="${M.map((x, i) => ((i / (M.length - 1)) * 100).toFixed(2) + ',' + y(x.n).toFixed(2)).join(' ')}" fill="none" stroke="var(--g)" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg></div>` : '<p class="mute" style="margin:8px 0">A line for each month builds up here from now on.</p>'}<table><thead><tr><th>Month</th><th>Net worth</th><th>Change</th></tr></thead><tbody>${M.map(
   (x, i) => {
     const c = i ? x.n - M[i - 1].n : null;
     return `<tr><td>${monthLabel(x.m, {
       month: 'short',
       year: 'numeric',
     })}${x.m === todayISO.slice(0, 7) ? ' so far' : ''}</td><td>${formatMoney(x.n, 1)}</td><td class="${!c ? '' : c > 0 ? 'g' : 'r'}">${c == null ? 'Start' : (c > 0 ? '+' : '') + formatMoney(c, 1)}</td></tr>`;
   },
 )
   .reverse()
   .join('')}</tbody></table></section>
 <p class="mute">Moving money to savings doesn’t change your net worth, it only moves it between accounts. Log card purchases as expenses when you buy, and don’t log the card payment too, or it counts twice.</p>`
    );
  },
  tx(entries, categories) {
    return `<section class="card"><div class="fil"><input class="in" id="q" type="search" placeholder="Search notes, categories or amounts" aria-label="Search" value="${escapeHtml(view.q)}"><select class="in" id="fc" aria-label="Filter"><option value="">Everything</option>${[
      ['spend', 'Spending'],
      ['save', 'Savings'],
      ['income', 'Income'],
    ]
      .map(
        ([t, h]) =>
          `<optgroup label="${h}"><option value="${t}" ${view.f === t ? 'selected' : ''}>All ${h.toLowerCase()}</option>${Object.entries(
            categories,
          )
            .filter(([id, c]) => c.t === t && (!c.x || id === view.f))
            .map(
              ([id, c]) =>
                `<option value="${escapeHtml(id)}" ${view.f === id ? 'selected' : ''}>${escapeHtml(c.n)}</option>`,
            )
            .join('')}</optgroup>`,
      )
      .join('')}</select></div>${
      view.r
        ? `<div class="row" style="margin-top:8px"><span>Showing ${
            view.r[0] === view.r[1]
              ? formatDate(view.r[0], {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                })
              : formatDate(view.r[0], {
                  month: 'short',
                  day: 'numeric',
                }) +
                ' to ' +
                formatDate(view.r[1], {
                  month: 'short',
                  day: 'numeric',
                })
          }</span><button class="link" style="flex:none" data-clear>Show whole ${selectedMonth() ? 'month' : 'year'}</button></div>`
        : ''
    }<div id="list">${entryRows(entries, categories)}</div>${entries.length ? '<button class="link" data-csv>Download all entries as CSV</button>' : ''}</section>`;
  },
  mom(entries, categories) {
    const todayISO = today().slice(0, 7),
      a = view.a || selectedMonth() || todayISO,
      b = view.b || addMonths(a, -1),
      O = new Set([a, b]);
    for (let i = 0; i < 18; i++) O.add(addMonths(todayISO, -i));
    for (const m in data.months) O.add(m);
    const opt = (v) =>
      [...O]
        .sort()
        .reverse()
        .map(
          (m) =>
            `<option value="${m}" ${m === v ? 'selected' : ''}>${monthLabel(m, {
              month: 'short',
              year: 'numeric',
            })}</option>`,
        )
        .join('');
    const X = totalsByCategory(entries, a + '-01', monthEnd(a), 'spend'),
      Y = totalsByCategory(entries, b + '-01', monthEnd(b), 'spend'),
      I = [...new Set([...Object.keys(X), ...Object.keys(Y)])]
        .map((id) => [id, X[id] || 0, Y[id] || 0])
        .sort((p, q) => Math.max(q[1], q[2]) - Math.max(p[1], p[2]));
    const df = (d, good) =>
        `<td class="${!d ? '' : d > 0 === good ? 'g' : 'r'}">${d > 0 ? '+' : ''}${formatMoney(d, 1)}</td>`,
      tr = (n, x, y, g) =>
        `<tr><td>${n}</td><td>${formatMoney(x, 1)}</td><td>${formatMoney(y, 1)}</td>${df(x - y, g)}</tr>`,
      tt = (t) => [
        sumEntries(entries, a + '-01', monthEnd(a), t),
        sumEntries(entries, b + '-01', monthEnd(b), t),
      ],
      [sx, sy] = tt('spend');
    const M = [...Array(12).keys()].map((i) => {
        const m = monthKey(view.y, i),
          r = [m + '-01', monthEnd(m)];
        return {
          i,
          m,
          v: ['income', 'spend', 'save'].map((t) => Math.max(0, sumEntries(entries, ...r, t))),
        };
      }),
      mx = Math.max(1, ...M.flatMap((m) => m.v)),
      K = ['var(--g)', 'var(--red)', 'var(--blue)'];
    return `<section class="card" style="margin-top:14px"><h2>Compare two months</h2><div class="f"><label>Month<select class="in" id="ca">${opt(a)}</select></label><label>Compared with<select class="in" id="cb">${opt(b)}</select></label></div>
 <table><thead><tr><th>Spending</th><th>${monthLabel(a, {
   month: 'short',
 })}</th><th>${monthLabel(b, {
   month: 'short',
 })}</th><th>Change</th></tr></thead><tbody>${I.map(([id, x, y]) => tr(escapeHtml(categoryName(categories, id)), x, y, false)).join('') || '<tr><td colspan="4" class="mute">No spending in either month yet.</td></tr>'}</tbody><tfoot>${tr('Total spent', sx, sy, false)}${tr('Income', ...tt('income'), true)}${tr('Saved', ...tt('save'), true)}</tfoot></table></section>
 <section class="card"><div class="row sp" style="flex-wrap:wrap"><h2>${view.y} by month</h2><div class="key">${['Income', 'Spent', 'Saved'].map((n, i) => `<span>${swatch(K[i])}${n}</span>`).join('')}</div></div><div class="g3">${M.map(
   (m) =>
     `<button data-open="${m.i}" aria-label="${monthLabel(m.m)}: income ${formatMoney(m.v[0])}, spent ${formatMoney(m.v[1])}, saved ${formatMoney(m.v[2])}" title="Income ${formatMoney(m.v[0], 1)}, spent ${formatMoney(m.v[1], 1)}, saved ${formatMoney(m.v[2], 1)}"><div>${m.v.map((v, i) => `<i style="height:${(v / mx) * 100}%;background:${K[i]}"></i>`).join('')}</div><span>${monthLabel(
       m.m,
       {
         month: 'short',
       },
     ).replace(/^(.)(.*)/, '$1<em>$2</em>')}</span></button>`,
 ).join('')}</div></section>`;
  },
  bud(entries, categories) {
    const [s, e] = selectedRange(),
      n = selectedMonth() ? 1 : 12;
    return [
      ['spend', 'Spending budget', 'Budget', 'spent'],
      ['save', 'Savings goals', 'Goal', 'saved'],
      ['income', 'Expected income', 'Expected', 'received'],
    ]
      .map(([t, h, ph, w]) => {
        const L = activeCategories(categories, t),
          X = totalsByCategory(entries, s, e, t),
          cap = L.reduce((x, [, c]) => x + c.b, 0) * n,
          got = L.filter(([, c]) => c.b).reduce((x, [id]) => x + (X[id] || 0), 0);
        return `<section class="card"><h2>${h}</h2><p class="mute" style="margin:4px 0 10px">${cap ? formatMoney(got, 1) + ' ' + w + ' of ' + formatMoney(cap, 1) + (t === 'spend' ? (got > cap ? ', ' + formatMoney(got - cap, 1) + ' over' : ', ' + formatMoney(cap - got, 1) + ' left') : '') : 'Amounts are per month and optional.'}</p>${L.map(
          ([id, c]) => {
            const v = X[id] || 0,
              b = c.b * n;
            return `<div class="bg"><input class="in" id="n-${escapeHtml(id)}" data-id="${escapeHtml(id)}" data-k="n" maxlength="40" value="${escapeHtml(c.n)}" aria-label="Category name"><input class="in" id="b-${escapeHtml(id)}" data-id="${escapeHtml(id)}" data-k="b" inputmode="decimal" placeholder="${ph}" value="${c.b ? c.b / 100 : ''}" aria-label="${escapeHtml(c.n)}, dollars per month"><button class="x" id="rm-${escapeHtml(id)}" data-rm="${escapeHtml(id)}" aria-label="Remove ${escapeHtml(c.n)}">×</button>${b || v ? `<div class="p"><div class="trk${t === 'spend' && b && v > b ? ' over' : ''}"><i style="width:${b ? Math.max(0, Math.min(100, (v / b) * 100)) : 0}%"></i></div><small class="num">${formatMoney(v, 1)}${b ? ' of ' + formatMoney(b, 1) : ' ' + w}</small></div>` : ''}</div>`;
          },
        ).join(
          '',
        )}<div class="nw"><input class="in" id="new-${t}" maxlength="40" placeholder="New category" aria-label="New category"><button class="sec" data-new="${t}">Add</button></div></section>`;
      })
      .join('');
  },
  ins(entries, categories) {
    const [s, e] = selectedRange(),
      k = selectedMonth(),
      todayISO = today(),
      L = entries.filter((x) => x.t === 'spend' && x.d >= s && x.d <= e),
      sp = L.reduce((a, x) => a + x.a, 0),
      inc = sumEntries(entries, s, e, 'income'),
      sv = sumEntries(entries, s, e, 'save'),
      W = k ? 'month' : 'year',
      I = [];
    if (!L.length && !inc)
      return entries.length
        ? `<div class="card"><p class="mute">Nothing logged ${k ? 'in ' + monthLabel(k) : 'in ' + view.y} yet, so there’s nothing to work out.</p></div>`
        : emptyState();
    const live = todayISO >= s && todayISO <= e,
      days = live ? daysBetween(s, todayISO) + 1 : daysBetween(s, e) + 1,
      tot = daysBetween(s, e) + 1,
      top = Object.entries(totalsByCategory(entries, s, e, 'spend')).sort((a, b) => b[1] - a[1])[0],
      add = (h, b, t, c) =>
        I.push(`<div class="card"><h2>${h}</h2><b class="${c || ''}">${b}</b><p class="mute">${t}</p></div>`);
    if (top && sp > 0)
      add(
        'Biggest category',
        escapeHtml(categoryName(categories, top[0])),
        formatMoney(top[1], 1) + ', ' + Math.round((top[1] / sp) * 100) + '% of what you spent.',
      );
    if (sp > 0 && s <= todayISO)
      add(
        'Average per day',
        formatMoney(Math.round(sp / days), 1),
        live ? 'Over the first ' + days + ' days of the ' + W + '.' : 'Across all ' + tot + ' days.',
      );
    if (live && days >= 7 && days < tot && sp > 0)
      add(
        'On pace for',
        formatMoney(Math.round((sp / days) * tot), 1),
        'If you keep spending at the same daily rate. A big bill early on pushes this up.',
      );
    if (k && s <= todayISO) {
      const p = addMonths(k, -1),
        pe = live ? [addDays(p + '-01', days - 1), monthEnd(p)].sort()[0] : monthEnd(p),
        v = sumEntries(entries, p + '-01', pe, 'spend');
      if (v > 0)
        add(
          'Against ' +
            monthLabel(p, {
              month: 'long',
            }),
          (sp > v ? '+' : '') + formatMoney(sp - v, 1),
          live ? 'Compared with the same point last month.' : 'Compared with the whole month before.',
          sp > v ? 'r' : 'g',
        );
    }
    if (inc > 0)
      add(
        'Share of income saved',
        Math.round((sv / inc) * 100) + '%',
        formatMoney(sv, 1) + ' of ' + formatMoney(inc, 1) + ' went to savings.',
        'g',
      );
    const big = [...L].sort((a, b) => b.a - a.a)[0];
    if (big)
      add(
        'Largest expense',
        formatMoney(big.a),
        escapeHtml(big.cn + (big.n ? ', ' + big.n : '')) +
          ' on ' +
          formatDate(big.d, {
            month: 'short',
            day: 'numeric',
          }) +
          '.',
      );
    if (L.length >= 8) {
      const w = Array(7).fill(0);
      for (const x of L) w[parseISO(x.d).getDay()] += x.a;
      const i = w.indexOf(Math.max(...w));
      add(
        'Heaviest weekday',
        ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i],
        formatMoney(w[i], 1) + ' in total, ' + Math.round((w[i] / sp) * 100) + '% of spending.',
      );
    }
    const n = k ? 1 : 12,
      ov = activeCategories(categories, 'spend')
        .map(([id, c]) => [c.n, sumEntries(entries, s, e, 'spend', id) - c.b * n, c.b])
        .filter((x) => x[2] && x[1] > 0)
        .sort((a, b) => b[1] - a[1]);
    if (ov.length)
      add(
        'Over budget',
        ov.length + (ov.length === 1 ? ' category' : ' categories'),
        ov
          .slice(0, 4)
          .map((x) => escapeHtml(x[0]) + ' by ' + formatMoney(x[1], 1))
          .join(', ') + '.',
        'r',
      );
    return `<div class="ins">${I.join('')}</div>`;
  },
};

export function entryRows(entries, categories) {
  const [s, e] = view.r || selectedRange(),
    q = view.q.trim().toLowerCase().replace(/^\$/, ''),
    f = view.f;
  const L = entries
    .filter(
      (x) =>
        (q
          ? (x.cn + ' ' + (x.n || '') + ' ' + (x.a / 100).toFixed(2)).toLowerCase().includes(q)
          : x.d >= s && x.d <= e) &&
        (!f || x.t === f || x.c === f),
    )
    .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : (b.w || 0) - (a.w || 0)));
  let h = '',
    last = '';
  if (!L.length)
    return `<p class="mute" style="padding:20px 0">${q ? 'Nothing matches that search.' : session.store ? 'Nothing here for this period.' : ''}</p>`;
  if (q) h = '<p class="mute" style="padding-top:10px">Searching all dates</p>';
  const ds = {};
  for (const x of L) if (x.t === 'spend') ds[x.d] = (ds[x.d] || 0) + x.a;
  for (const x of L.slice(0, 300)) {
    if (x.d !== last) {
      last = x.d;
      h += `<div class="day"><span>${
        x.d === today()
          ? 'Today'
          : formatDate(x.d, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              ...(x.d.slice(0, 4) !== today().slice(0, 4)
                ? {
                    year: 'numeric',
                  }
                : {}),
            })
      }</span>${ds[x.d] ? `<span class="num">${formatMoney(ds[x.d])} spent</span>` : ''}</div>`;
    }
    h += `<button class="ent" data-e="${escapeHtml(x.id)}" data-d="${escapeHtml(x.d)}">${swatch(categoryColor(categories, x.c))}<span>${escapeHtml(x.cn)}<small>${escapeHtml([x.t === 'save' ? (x.a < 0 ? 'Taken out of savings' : 'Savings') : x.t === 'income' ? 'Income' : x.a < 0 ? 'Refund' : '', x.n].filter(Boolean).join(', '))}</small></span><span class="num ${x.t === 'spend' ? '' : 'g'}">${x.t === 'income' ? '+' : ''}${formatMoney(x.a)}</span></button>`;
  }
  return (
    h +
    (L.length > 300
      ? '<p class="mute">Showing the newest 300. Search or pick a month to see the rest.</p>'
      : '')
  );
}
