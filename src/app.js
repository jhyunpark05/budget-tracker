// Drawing, forms, clicks and startup.
import { data, getCategories, getEntries, selectedMonth, session, view } from './state.js';
import { entryRows, pressed, views } from './views.js';
import { escapeHtml, formatDate, formatMoney, parseMoney } from './format.js';
import { addMonths, pad2, today } from './dates.js';
import { ACCOUNT_KINDS, activeCategories, activeItems, balanceOn, categoryName } from './calc.js';
import { STORAGE_KEY, browserStore, loadSaved, makeBackup, memoryStore, readBackup } from './storage.js';
import { sampleData } from './sample.js';

const byId = (i) => document.getElementById(i);
let form = null;
let toastTimer;
let redrawPending = false;
let pointerIsDown = false;

const isTyping = () => {
  const A = document.activeElement;
  return A && byId('view').contains(A) && A.matches('input:not([type=checkbox]),select');
};

const flushRedraw = () =>
  setTimeout(() => {
    if (redrawPending && !pointerIsDown && !isTyping()) draw(true);
  }, 60);

function draw(force) {
  if (!force) {
    redrawPending = true;
    flushRedraw();
    return;
  } // wait for typing or a press to finish
  const A = document.activeElement;
  redrawPending = false;
  const id = A && byId('view').contains(A) ? A.id : '';
  byId('yl').textContent = view.y;
  document
    .querySelectorAll('#tabs button')
    .forEach((b) => b.setAttribute('aria-current', b.dataset.tab === view.tab));
  byId('pills').innerHTML =
    [...Array(12).keys()]
      .map(
        (i) =>
          `<button data-mo="${i}" ${pressed(i === view.mo)}>${formatDate(view.y + '-' + pad2(i + 1) + '-01', {
            month: 'short',
          })}</button>`,
      )
      .join('') + `<button data-mo="all" ${pressed(view.mo === 'all')}>All year</button>`;
  byId('pills').hidden = view.tab === 'mom' || view.tab === 'net';
  byId('yl').parentNode.style.visibility = view.tab === 'net' ? 'hidden' : '';
  const entries = getEntries(),
    categories = getCategories();
  byId('view').innerHTML = views[view.tab](entries, categories);
  if (id)
    byId(id)?.focus({
      preventScroll: true,
    });
}

function toast(t, b, fn) {
  const x = byId('toast');
  x.children[0].textContent = t;
  x.children[1].hidden = !b;
  x.children[1].textContent = b || '';
  x.children[1].onclick = () => {
    x.hidden = true;
    fn();
  };
  x.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (x.hidden = true), b === 'Retry' ? 20000 : 6000);
}

// Saving updates the page first, then storage, and rolls back if storage refuses
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

async function writeEntries(changes, ok, undo) {
  // changes: [{id,e}] with e holding d
  const before = changes.map((c) => [c.e.d.slice(0, 7), c.id, data.months[c.e.d.slice(0, 7)]?.[c.id]]);
  for (const c of changes) (data.months[c.e.d.slice(0, 7)] ??= {})[c.id] = c.e;
  draw(true);
  if (ok) toast(ok, undo && 'Undo', undo);
  try {
    session.store.save(data);
  } catch (x) {
    for (const [m, id, o] of before)
      if (o) data.months[m][id] = o;
      else delete data.months[m][id];
    draw();
    toast('That didn’t save. Your browser’s storage may be full or blocked.', 'Retry', () =>
      writeEntries(changes, ok, undo),
    );
  }
}

const toRecord = (e, x) => ({
  d: e.d,
  c: e.c,
  a: e.a,
  n: e.n || '',
  w: e.w || Date.now(),
  x: x || 0,
});

// entry form
const checkedValue = (n) => document.querySelector(`[name=${n}]:checked`)?.value;

function drawChips() {
  const t = checkedValue('type'),
    entries = getEntries(),
    use = {},
    categories = getCategories();
  for (const e of entries) use[e.c] = (use[e.c] || 0) + 1;
  const L = activeCategories(categories, t).sort(
    (a, b) => (use[b[0]] || 0) - (use[a[0]] || 0) || a[1].o - b[1].o,
  );
  byId('cadd').hidden = !form.ed;
  byId('ced').textContent = form.ed ? 'Done editing categories' : 'Add or remove categories';
  if (!form.ed && form.c && categories[form.c]?.t === t && categories[form.c].x)
    L.push([form.c, categories[form.c]]);
  if (form.ed)
    byId('chips').innerHTML = Object.entries(categories)
      .filter(([id, c]) => c.t === t && (!c.x || form.rm[id]))
      .sort((a, b) => a[1].o - b[1].o)
      .map(
        ([id, c]) =>
          `<div class="ec${c.x ? ' off' : ''}"><span>${escapeHtml(c.n)}</span>${c.x ? `<button type="button" class="link" data-cu="${escapeHtml(id)}" aria-label="Undo removing ${escapeHtml(c.n)}">Undo</button>` : `<button type="button" class="x" data-cx="${escapeHtml(id)}" aria-label="Remove ${escapeHtml(c.n)}">×</button>`}</div>`,
      )
      .join('');
  else
    byId('chips').innerHTML = L.map(
      ([id, c]) =>
        `<label><input type="radio" name="cat" value="${escapeHtml(id)}" ${id === form.c ? 'checked' : ''}>${escapeHtml(c.n)}</label>`,
    ).join('');
  byId('backw').hidden = t === 'income';
  byId('backt').textContent = t === 'save' ? 'I took this out of savings' : 'This is a refund';
}

function openEntry(o) {
  const off = selectedMonth() && selectedMonth() !== today().slice(0, 7);
  form = {
    id: null,
    c: null,
    t: 'spend',
    d: off ? selectedMonth() + '-01' : today(),
    amt: '',
    n: '',
    back: false,
    touched: !!off,
    ed: false,
    rm: {},
    nc: '',
    ...o,
  };
  byId('cnew').value = form.nc;
  byId('dt').textContent = form.id ? 'Edit entry' : 'Add entry';
  byId('t-' + form.t).checked = true;
  byId('amt').value = form.amt;
  byId('date').value = form.d;
  byId('noteIn').value = form.n;
  byId('back').checked = form.back;
  byId('err').textContent = '';
  byId('more').hidden = !!form.id;
  byId('again').hidden = byId('del').hidden = !form.id;
  drawChips();
  if (!byId('dlg').open) byId('dlg').showModal();
  if (!form.id) byId('amt').focus();
}

const readForm = () => {
  if (form)
    Object.assign(form, {
      t: checkedValue('type'),
      c: form.ed ? form.c : checkedValue('cat') || null,
      nc: byId('cnew').value,
      amt: byId('amt').value,
      d: byId('date').value,
      n: byId('noteIn').value,
      back: byId('back').checked,
    });
};

function submitEntry(more) {
  readForm();
  const raw = form.amt.replace(/[$,\s]/g, ''),
    a = Math.round(Number(raw) * 100);
  const bad = (m) => {
    byId('err').textContent = m;
  };
  if (!raw || !/^\d*\.?\d*$/.test(raw) || !(a > 0)) {
    bad('Enter an amount above zero, like 12.50.');
    return byId('amt').focus();
  }
  if (a > 1e11) return bad('That amount is too large.');
  if (!form.c) {
    form.ed = false;
    drawChips();
    return bad('Pick a category.');
  }
  if (!form.touched) form.d = today();
  if (!/^\d{4}-\d\d-\d\d$/.test(form.d)) return bad('Pick a date.');
  const e = toRecord({
      d: form.d,
      c: form.c,
      a: form.back && form.t !== 'income' ? -a : a,
      n: form.n.trim(),
      w: form.old?.w,
    }),
    id = form.id || newId(),
    old = form.old,
    ch = [
      {
        id,
        e,
      },
    ];
  if (old && old.d.slice(0, 7) !== e.d.slice(0, 7))
    ch.push({
      id,
      e: toRecord(old, 1),
    });
  const undo = () => {
    const u = old
      ? [
          {
            id,
            e: toRecord(old),
          },
        ]
      : [
          {
            id,
            e: {
              ...e,
              x: 1,
            },
          },
        ];
    if (ch.length > 1)
      u.push({
        id,
        e: {
          ...e,
          x: 1,
        },
      });
    writeEntries(u);
  };
  const t = form.t,
    keep = {
      t,
      d: form.d,
      touched: form.touched,
    };
  writeEntries(ch, (old ? 'Updated ' : 'Saved ') + formatMoney(e.a) + ', ' + getCategories()[e.c].n, undo);
  if (more) openEntry(keep);
  else byId('dlg').close();
}

// add and remove categories from inside the entry form
async function setCategory(id, p) {
  const f = form,
    x = p.x;
  byId('err').textContent = '';
  const w = saveItem('cat', id, p, true);
  drawChips();
  await w;
  if ((form === f && !!getCategories()[id]?.x !== !!x) || !getCategories()[id]) {
    if (form === f) {
      drawChips();
      byId('err').textContent = 'That category change didn’t save. Try again.';
    }
  }
}

function addCategoryFromForm() {
  const n = byId('cnew').value.trim(),
    t = checkedValue('type');
  if (!n) return byId('cnew').focus();
  const same = Object.entries(getCategories()).filter(
    ([, c]) => c.t === t && c.n.toLowerCase() === n.toLowerCase(),
  );
  if (same.some(([, c]) => !c.x))
    return (byId('err').textContent = 'You already have a category called ' + n + '.');
  const id = same[0]?.[0] || 'c-' + newId();
  byId('cnew').value = '';
  form.c ??= id;
  setCategory(
    id,
    same[0]
      ? {
          n,
          x: 0,
        }
      : {
          n,
          t,
          b: 0,
          o: Date.now() / 1e9,
          x: 0,
        },
  );
  byId('cnew').focus();
}
byId('ced').onclick = () => {
  readForm();
  form.ed = !form.ed;
  form.rm = {};
  byId('err').textContent = '';
  drawChips();
};
byId('cgo').onclick = addCategoryFromForm;
byId('cnew').onkeydown = (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    addCategoryFromForm();
  }
};
byId('chips').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const id = b.dataset.cx || b.dataset.cu,
    off = !!b.dataset.cx;
  if (off) {
    form.rm[id] = 1;
    if (form.c === id && !form.id) form.c = null;
  }
  setCategory(id, {
    x: off ? 1 : 0,
  });
  [...byId('chips').querySelectorAll('button')].find((y) => (y.dataset.cx || y.dataset.cu) === id)?.focus();
};
byId('form').onsubmit = (e) => {
  e.preventDefault();
  submitEntry();
};
byId('more').onclick = () => submitEntry(true);
byId('form').onchange = (e) => {
  if (e.target.name === 'type') {
    readForm();
    form.c = null;
    byId('back').checked = false;
    drawChips();
  }
  if (e.target.id === 'date') form.touched = true;
};
byId('del').onclick = () => {
  const o = form.old,
    id = form.id;
  byId('dlg').close();
  writeEntries(
    [
      {
        id,
        e: toRecord(o, 1),
      },
    ],
    'Deleted ' + formatMoney(o.a) + ', ' + o.cn,
    () =>
      writeEntries([
        {
          id,
          e: toRecord(o),
        },
      ]),
  );
};
byId('again').onclick = () => {
  readForm();
  openEntry({
    t: form.t,
    c: form.c,
    amt: form.amt,
    n: form.n,
    back: form.back,
    d: today(),
    touched: false,
  });
};
byId('dlg').onclose = () => (form = null);
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => b.closest('dialog').close()));
for (const d of document.querySelectorAll('dialog'))
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  });

// One saver for categories, subscriptions, accounts and bills
const ITEM_KINDS = {
  cat: {
    map: () => data.categories,
    cur: () => getCategories(),
  },
  sub: {
    map: () => data.subscriptions,
    cur: () => data.subscriptions,
  },
  nw: {
    map: () => data.accounts,
    cur: () => data.accounts,
  },
  bill: {
    map: () => data.bills,
    cur: () => data.bills,
  },
};

async function saveItem(kind, id, p, force) {
  const K = ITEM_KINDS[kind],
    M = K.map(),
    old = M[id],
    v = (M[id] = {
      ...K.cur()[id],
      ...p,
    });
  draw(force);
  try {
    session.store.save(data);
  } catch {
    const N = K.map();
    if (old) N[id] = old;
    else delete N[id];
    draw();
    toast('That change didn’t save.', 'Retry', () => saveItem(kind, id, p, force));
  }
}
let accountId = null;
let accountStart = {};

function drawAccountLinks(want) {
  const k = byId('w-k').value,
    categories = getCategories(),
    A = ACCOUNT_KINDS[k][1],
    used = {};
  for (const [id, v] of activeItems(data.accounts)) if (id !== accountId && v.l) used[v.l] = v.n;
  const O = [
    ['', 'Only when I change it'],
    ...(A && (k === 'cash' || k === 'save' || want === 'flow') ? [['flow', 'Income and expenses']] : []),
    ...Object.entries(categories)
      .filter(([id, c]) => c.t === (A ? 'save' : 'spend') && (!c.x || id === want))
      .sort((a, b) => a[1].o - b[1].o)
      .map(([id, c]) => [id, (A ? 'Savings logged to ' : 'Payments logged as ') + c.n]),
  ];
  byId('w-l').innerHTML = O.map(
    ([i, n]) =>
      `<option value="${escapeHtml(i)}" ${used[i] ? 'disabled' : ''}>${escapeHtml(n)}${used[i] ? ' (used by ' + escapeHtml(used[i]) + ')' : ''}</option>`,
  ).join('');
  byId('w-l').value = O.some((o) => o[0] === want) && !used[want] ? want : '';
  drawAccountHint();
}

function drawAccountHint() {
  const A = ACCOUNT_KINDS[byId('w-k').value][1],
    l = byId('w-l').value;
  byId('w-al').textContent = A ? 'Balance or value' : 'Amount you owe';
  byId('w-n').placeholder = ACCOUNT_KINDS[byId('w-k').value][0];
  byId('w-rw').hidden = !!A || !l;
  byId('w-h').textContent = !l
    ? 'Come back and change the amount whenever it moves.'
    : l === 'flow'
      ? 'Goes up with income, and down with expenses and money you move to savings.'
      : A
        ? 'Goes up when you log savings to this category.'
        : 'Goes down each time you log this payment, less the interest. Use a category that holds only this payment.';
}

function setAccountSide(s, k) {
  byId('w-s' + s).checked = true;
  byId('w-k').innerHTML = Object.entries(ACCOUNT_KINDS)
    .filter(([, x]) => x[1] === s)
    .map(([i, x]) => `<option value="${i}">${x[0]}</option>`)
    .join('');
  if (k) byId('w-k').value = k;
  byId('wt').textContent = accountId
    ? 'Update ' + data.accounts[accountId].n
    : s
      ? 'Add something you own'
      : 'Add something you owe';
}
for (const i of [0, 1])
  byId('w-s' + i).onchange = () => {
    setAccountSide(i);
    drawAccountLinks(ACCOUNT_KINDS[byId('w-k').value][2]);
  };

function openAccount(id, kind) {
  const v = data.accounts[id],
    b = v ? balanceOn(getEntries(), v, today()) : 0;
  accountId = id || null;
  accountStart = {
    a: v ? (b / 100).toFixed(2) : '',
    v: b,
  };
  setAccountSide(ACCOUNT_KINDS[v?.k || kind || 'cash'][1], v?.k || kind || 'cash');
  byId('w-n').value = v?.n || '';
  byId('w-a').value = accountStart.a;
  byId('w-d').value = byId('w-d').max = today();
  byId('w-r').value = v?.r || '';
  byId('w-e').textContent = '';
  byId('w-x').hidden = !v;
  drawAccountLinks(v ? v.l : ACCOUNT_KINDS[byId('w-k').value][2]);
  byId('wd').showModal();
  byId('w-a').focus();
}
byId('w-k').onchange = () => drawAccountLinks(ACCOUNT_KINDS[byId('w-k').value][2]);
byId('w-l').onchange = drawAccountHint;
byId('wform').onsubmit = (e) => {
  e.preventDefault();
  const bad = (m) => {
      byId('w-e').textContent = m;
    },
    k = byId('w-k').value,
    l = byId('w-l').value,
    d = byId('w-d').value,
    raw = byId('w-a').value.trim(),
    old = data.accounts[accountId],
    same = old && raw === accountStart.a,
    a = same ? accountStart.v : raw ? parseMoney(raw) : null,
    r = byId('w-rw').hidden ? 0 : Number(byId('w-r').value.replace('%', '').trim() || 0);
  if (a == null) return bad('Enter the amount as a plain number, like 2500.');
  if (!/^\d{4}-\d\d-\d\d$/.test(d) || d > today()) return bad('Pick today or an earlier date.');
  if (!(r >= 0 && r <= 100)) return bad('Use an interest rate from 0 to 100.');
  const set = !same || d !== today() || l !== old.l || r !== (old.r || 0) || k !== old.k;
  byId('wd').close();
  saveItem(
    'nw',
    accountId || 'w-' + newId(),
    {
      n: byId('w-n').value.trim() || ACCOUNT_KINDS[k][0],
      k,
      l,
      r,
      x: 0,
      h: {
        ...old?.h,
        ...(set
          ? {
              ['d' + d]: {
                d,
                a,
                w: Date.now(),
                f: old?.h?.['d' + d]?.f || old?.h?.['d' + d]?.w || Date.now(),
              },
            }
          : {}),
      },
      ...(old
        ? {}
        : {
            o: Date.now() / 1e9,
          }),
    },
    true,
  );
};
byId('w-x').onclick = () => {
  const id = accountId;
  byId('wd').close();
  saveItem(
    'nw',
    id,
    {
      x: 1,
    },
    true,
  );
  toast('Removed ' + data.accounts[id].n, 'Undo', () =>
    saveItem(
      'nw',
      id,
      {
        x: 0,
      },
      true,
    ),
  );
};
let billId = null;

function openBill(id, c) {
  const v = data.bills[id],
    categories = getCategories(),
    L = activeCategories(categories, 'spend');
  billId = id || null;
  c = v?.c || c || L[0]?.[0] || '';
  if (categories[c]?.x) L.push([c, categories[c]]);
  byId('bh').textContent = v ? 'Edit bill' : 'Add a bill';
  byId('b-c').innerHTML = L.map(
    ([i, x]) => `<option value="${escapeHtml(i)}">${escapeHtml(x.n)}</option>`,
  ).join('');
  byId('b-c').value = c;
  byId('b-n').value = v?.n || '';
  byId('b-n').placeholder = categoryName(categories, c);
  byId('b-a').value = v?.a ? (v.a / 100).toFixed(2) : '';
  byId('b-d').value = v?.d || '';
  byId('b-e').textContent = '';
  byId('b-x').hidden = !v;
  byId('bd').showModal();
}
byId('b-c').onchange = () => (byId('b-n').placeholder = categoryName(getCategories(), byId('b-c').value));
byId('bform').onsubmit = (e) => {
  e.preventDefault();
  const bad = (m) => {
      byId('b-e').textContent = m;
    },
    c = byId('b-c').value,
    n = byId('b-n').value.trim() || categoryName(getCategories(), c),
    a = parseMoney(byId('b-a').value.trim()),
    d = byId('b-d').value.trim();
  if (!c) return bad('Pick a category.');
  if (a == null) return bad('Enter the amount as a plain number, like 120.');
  if (d && !(/^\d{1,2}$/.test(d) && +d >= 1 && +d <= 31)) return bad('Use a due day from 1 to 31.');
  byId('bd').close();
  saveItem(
    'bill',
    billId || 'b' + newId(),
    {
      n,
      c,
      a,
      d: +d || 0,
      x: 0,
      ...(billId
        ? {}
        : {
            o: Date.now() / 1e9,
          }),
    },
    true,
  );
};
byId('b-x').onclick = () => {
  const id = billId;
  byId('bd').close();
  saveItem(
    'bill',
    id,
    {
      x: 1,
    },
    true,
  );
  toast('Removed ' + data.bills[id].n + '. Past payments stay.', 'Undo', () =>
    saveItem(
      'bill',
      id,
      {
        x: 0,
      },
      true,
    ),
  );
};
let subscriptionId = null;

function openSubscription(id) {
  const s = data.subscriptions[id];
  subscriptionId = id || null;
  byId('sh').textContent = id ? 'Edit subscription' : 'Add a subscription';
  byId('s-n').value = s?.n || '';
  byId('s-a').value = s ? (s.a / 100).toFixed(2) : '';
  byId('s-s').value = s?.s || 'keep';
  byId('s-e').textContent = '';
  byId('s-x').hidden = !id;
  byId('sd').showModal();
}
byId('sform').onsubmit = (e) => {
  e.preventDefault();
  const n = byId('s-n').value.trim(),
    a = parseMoney(byId('s-a').value);
  if (!n) return (byId('s-e').textContent = 'Give it a name.');
  if (!a) return (byId('s-e').textContent = 'Enter the monthly cost, like 15.99.');
  byId('sd').close();
  saveItem(
    'sub',
    subscriptionId || 's-' + newId(),
    {
      n,
      a,
      s: byId('s-s').value,
      x: 0,
      ...(subscriptionId
        ? {}
        : {
            o: Date.now() / 1e9,
          }),
    },
    true,
  );
};
byId('s-x').onclick = () => {
  const id = subscriptionId;
  byId('sd').close();
  saveItem(
    'sub',
    id,
    {
      x: 1,
    },
    true,
  );
  toast('Removed ' + data.subscriptions[id].n, 'Undo', () =>
    saveItem(
      'sub',
      id,
      {
        x: 0,
      },
      true,
    ),
  );
};

const ready = () => session.store || (toast('Still loading. Try again in a moment.'), null);

function goTo(tab, o) {
  Object.assign(
    view,
    {
      q: '',
      r: null,
      f: '',
    },
    o,
    {
      tab,
    },
  );
  draw(true);
  scrollTo(0, 0);
  document.querySelector(`#tabs [data-tab=${tab}]`).scrollIntoView({
    inline: 'center',
    block: 'nearest',
  });
}

function addCategoryFromBudget(t) {
  const i = byId('new-' + t),
    n = i.value.trim();
  if (!n) return i.focus();
  i.value = '';
  saveItem(
    'cat',
    'c-' + newId(),
    {
      n,
      t,
      b: 0,
      o: Date.now() / 1e9,
      x: 0,
    },
    true,
  );
}
byId('tabs').onclick = (e) => {
  if (e.target.dataset.tab) goTo(e.target.dataset.tab);
};
byId('pills').onclick = (e) => {
  const m = e.target.dataset.mo;
  if (!m) return;
  const x = byId('pills').scrollLeft;
  view.mo = m === 'all' ? m : +m;
  view.r = null;
  view.a = view.b = '';
  draw(true);
  byId('pills').scrollLeft = x;
};
byId('yp').onclick = () => {
  view.y--;
  view.r = null;
  view.a = view.b = '';
  draw(true);
};
byId('yn').onclick = () => {
  view.y++;
  view.r = null;
  view.a = view.b = '';
  draw(true);
};
byId('view').addEventListener('click', (e) => {
  const p = e.target.closest('path[data-cat],circle[data-cat]');
  if (p)
    return goTo('tx', {
      f: p.dataset.cat,
    });
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if ('cat' in d)
    goTo('tx', {
      f: d.cat,
    });
  else if (d.go)
    goTo('tx', {
      f: d.go,
    });
  else if (d.bar) {
    view.bar = d.bar;
    draw(true);
  } else if (d.r) {
    const [s, x] = d.r.split('|');
    if (!selectedMonth()) {
      view.mo = +s.slice(5, 7) - 1;
      draw(true);
    } else
      goTo('tx', {
        r: [s, x],
        f: 'spend',
      });
  } else if (d.open) {
    view.mo = +d.open;
    goTo('over');
  } else if ('clear' in d) {
    view.r = null;
    draw(true);
  } else if ('csv' in d) downloadCsv();
  else if ('first' in d)
    ready() &&
      openEntry({
        t: 'spend',
      });
  else if ('sub' in d) ready() && openSubscription(d.sub);
  else if ('bill' in d) ready() && openBill(d.bill, d.bc);
  else if ('acc' in d) ready() && openAccount(d.acc, d.kind);
  else if (d.new) ready() && addCategoryFromBudget(d.new);
  else if (d.rm) {
    if (!ready()) return;
    const id = d.rm,
      n = getCategories()[id].n;
    saveItem(
      'cat',
      id,
      {
        x: 1,
      },
      true,
    );
    toast('Removed ' + n + '. Past entries keep it.', 'Undo', () =>
      saveItem(
        'cat',
        id,
        {
          x: 0,
        },
        true,
      ),
    );
  } else if (d.e) {
    const o = getEntries().find((x) => x.id === d.e && x.d === d.d);
    if (o)
      openEntry({
        id: o.id,
        old: o,
        c: o.c,
        t: o.t,
        d: o.d,
        amt: (Math.abs(o.a) / 100).toFixed(2),
        n: o.n || '',
        back: o.a < 0,
        touched: true,
      });
  }
});
byId('view').addEventListener('input', (e) => {
  if (e.target.id === 'q') {
    view.q = e.target.value;
    byId('list').innerHTML = entryRows(getEntries(), getCategories());
  }
});
byId('view').addEventListener('change', (e) => {
  const t = e.target,
    d = t.dataset;
  if (t.id === 'fc') {
    view.f = t.value;
    draw(true);
  } else if (t.id === 'ca' || t.id === 'cb') {
    const todayISO = today().slice(0, 7),
      a = view.a || selectedMonth() || todayISO;
    view.b = view.b || addMonths(a, -1);
    view.a = a;
    view[t.id[1]] = t.value;
    draw(true);
  } else if (d.ss)
    saveItem(
      'sub',
      d.ss,
      {
        s: t.value,
      },
      true,
    );
  else if (d.id) {
    if (!ready()) return;
    if (d.k === 'n') {
      const n = t.value.trim();
      if (!n) return (t.value = getCategories()[d.id].n);
      saveItem('cat', d.id, {
        n,
      });
    } else {
      const b = parseMoney(t.value);
      if (b == null) {
        t.value = getCategories()[d.id].b / 100 || '';
        return toast('Use a plain number, like 400.');
      }
      saveItem('cat', d.id, {
        b,
      });
    }
  }
});
byId('view').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id.startsWith('new-') && ready())
    addCategoryFromBudget(e.target.id.slice(4));
});
addEventListener('pointerdown', () => (pointerIsDown = true), true);
for (const t of ['pointerup', 'pointercancel'])
  addEventListener(
    t,
    () => {
      pointerIsDown = false;
      flushRedraw();
    },
    true,
  );
byId('view').addEventListener('focusout', flushRedraw);
byId('add').onclick = () => ready() && openEntry();

function downloadCsv() {
  const q = (s) =>
      '"' +
      String(s)
        .replace(/^[=+\-@]/, "'$&")
        .replace(/"/g, '""') +
      '"',
    t =
      'Date,Type,Category,Amount,Note\n' +
      getEntries()
        .sort((a, b) => (a.d < b.d ? -1 : 1))
        .map((e) =>
          [
            e.d,
            {
              spend: 'Expense',
              save: 'Savings',
              income: 'Income',
            }[e.t],
            q(e.cn),
            (e.a / 100).toFixed(2),
            q(e.n || ''),
          ].join(','),
        )
        .join('\n');
  saveFile('budget-entries.csv', t, 'text/csv');
}
let shownDay = today();
setInterval(() => {
  const todayISO = today();
  if (todayISO === shownDay) return;
  if (selectedMonth() === shownDay.slice(0, 7)) {
    view.y = +todayISO.slice(0, 4);
    view.mo = +todayISO.slice(5, 7) - 1;
  }
  shownDay = todayISO;
  draw();
}, 60000);

// Startup, backup and restore
const say = (t) => {
  byId('msg').hidden = !t;
  byId('msg').textContent = t || '';
};

function saveFile(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([text], {
      type,
    }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function replaceData(next) {
  const before = {
    ...data,
  };
  Object.assign(data, next);
  try {
    session.store.save(data);
  } catch (x) {
    Object.assign(data, before);
    draw(true);
    return false;
  }
  draw(true);
  return true;
}
byId('backup').onclick = () =>
  saveFile('budget-backup-' + today() + '.json', makeBackup(data), 'application/json');
byId('restore').onclick = () => byId('restore-file').click();
byId('restore-file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let next;
  try {
    next = readBackup(await file.text());
  } catch (x) {
    return toast(x.message);
  }
  const before = {
    ...data,
  };
  if (replaceData(next))
    toast('Backup restored, replacing what was here.', 'Undo', () => replaceData(before));
  else toast('That didn’t save. Your browser’s storage may be full or blocked.');
};

function start() {
  session.demo = new URLSearchParams(location.search).has('demo');
  byId('foot-own').hidden = session.demo;
  byId('foot-demo').hidden = !session.demo;
  if (session.demo) {
    Object.assign(data, sampleData(today()));
    session.store = memoryStore();
    say('This is made-up sample data. Try anything, nothing here is saved.');
    // Early in a month there is little to look at, so open on the month before
    if (+today().slice(8) < 8) {
      const m = addMonths(today().slice(0, 7), -1);
      view.y = +m.slice(0, 4);
      view.mo = +m.slice(5) - 1;
    }
  } else {
    const saved = loadSaved();
    Object.assign(data, saved.data);
    session.store = browserStore();
    say(saved.error);
  }
  draw(true);
  byId('pills').querySelector('[aria-pressed=true]')?.scrollIntoView({
    inline: 'center',
    block: 'nearest',
  });
}
// Another tab saved something: pick it up so this one doesn't overwrite it
addEventListener('storage', (e) => {
  if (!session.demo && e.key === STORAGE_KEY) {
    Object.assign(data, loadSaved().data);
    draw();
  }
});
start();
