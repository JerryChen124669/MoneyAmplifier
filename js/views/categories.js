// Categories: edit the expense / income categories (add, rename, reorder, delete) and give each one its own small categories.
// An entry keeps its category (so totals and charts still group by it) and may also carry one of that category's small categories (`sub`).
import { h } from '../util.js';
import { getState, update, INVEST_CATEGORY, INVEST_OUT_CATEGORY, CARD_INTEREST, KINDS, defaultKind } from '../store.js';
import { toast } from '../components.js';

export const title = '類別';

const ui = { type: 'expense', open: '' }; // which list is showing and which category is expanded (kept while the page redraws)

// these are tied to other pages (Invest, credit-card interest), so their names stay as they are
const locked = (type, c) => (type === 'expense' && (c === INVEST_CATEGORY || c === CARD_INTEREST)) || (type === 'income' && c === INVEST_OUT_CATEGORY);

export function render(root) {
  const s = getState();
  const type = ui.type;
  const list = s.categories[type];
  const subsOf = (c) => (s.subcategories[type] && s.subcategories[type][c]) || [];
  const used = (c) => s.transactions.filter((t) => t.type === type && t.category === c).length;

  root.append(
    h('div', { class: 'segmented', style: 'grid-template-columns:repeat(2,1fr)' },
      [['expense', '支出類別'], ['income', '收入類別']].map(([k, label]) => h('button', {
        class: type === k ? 'on' : '', onClick: () => { ui.type = k; ui.open = ''; window.dispatchEvent(new HashChangeEvent('hashchange')); },
      }, label))),
    h('p', { class: 'muted', style: 'margin:0 4px' }, '點開一個類別，就能改名、調整順序、刪除，或在底下新增小分類。記一筆時先選類別，再選小分類（選填）。'),
    h('div', { class: 'card' }, list.map((c, i) => catRow(c, i))),
    addCard());

  function catRow(c, i) {
    const subs = subsOf(c), n = used(c);
    const f = { name: c, sub: '' };
    const d = h('details', { class: 'stmt', open: ui.open === c });
    d.addEventListener('toggle', () => { if (d.open) ui.open = c; else if (ui.open === c) ui.open = ''; });
    const summary = h('summary', {},
      h('div', { class: 'grow' }, h('div', { class: 'name' }, c), h('div', { class: 'muted' }, `${subs.length ? subs.length + ' 個小分類 · ' : ''}${n} 筆紀錄`)));

    if (locked(type, c)) {
      d.append(summary, h('p', { class: 'muted', style: 'margin:0 0 14px' }, '這個類別和投資／信用卡功能連動，名稱固定，不能改名或刪除。'));
      return d;
    }

    const nameInput = h('input', { type: 'text', maxlength: '40', value: c, onInput: (e) => { f.name = e.target.value; } });
    const subInput = h('input', { type: 'text', maxlength: '40', placeholder: `在「${c}」底下新增小分類`, style: 'margin:0', onInput: (e) => { f.sub = e.target.value; } });
    const addSub = () => {
      const name = f.sub.trim();
      if (!name) return;
      if (subs.some((x) => x.toLowerCase() === name.toLowerCase())) return toast('已經有同名的小分類');
      ui.open = c;
      update((st) => { const m = st.subcategories[type]; m[c] = [...(m[c] || []), name]; });
    };
    subInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addSub(); } });

    d.append(summary, h('div', { class: 'stack', style: 'padding:0 0 14px' },
      h('label', { class: 'field' }, '類別名稱（可以加表情符號）', nameInput),
      h('div', { class: 'row' },
        h('button', { class: 'btn-primary grow', onClick: () => renameCat(c, f.name) }, '儲存名稱'),
        h('button', { 'aria-label': `把 ${c} 往上移`, disabled: i === 0, onClick: () => move(c, -1) }, '↑'),
        h('button', { 'aria-label': `把 ${c} 往下移`, disabled: i === list.length - 1, onClick: () => move(c, 1) }, '↓'),
        h('button', { class: 'btn-danger', 'aria-label': `刪除 ${c}`, onClick: () => removeCat(c, n) }, '刪除')),
      type === 'expense' ? h('div', {}, h('div', { class: 'muted', style: 'margin-bottom:6px' }, '預設的支出性質'),
        h('div', { class: 'chips' }, KINDS.map((k) => h('button', {
          class: `chip ${defaultKind(s, c) === k.id ? 'on' : ''}`, onClick: () => { ui.open = c; update((st) => { st.settings.catKind[c] = k.id; }); },
        }, k.label)))) : null,
      h('div', { class: 'muted' }, '小分類（直接改文字，按 Enter 或點到別處就會儲存）'),
      subs.length ? subs.map((n2) => h('div', { class: 'row' },
        h('input', { type: 'text', maxlength: '40', value: n2, 'aria-label': `小分類 ${n2}`, style: 'margin:0', onChange: (e) => renameSub(c, n2, e.target.value) }),
        h('button', { class: 'btn-danger', 'aria-label': `刪除小分類 ${n2}`, onClick: () => removeSub(c, n2) }, '×'))) : h('div', { class: 'muted' }, '還沒有小分類。'),
      h('div', { class: 'row' }, subInput, h('button', { onClick: addSub }, '新增'))));
    return d;
  }

  function addCard() {
    const f = { name: '' };
    const add = () => {
      const name = f.name.trim();
      if (!name) return toast('請輸入類別名稱');
      if (list.includes(name)) return toast('已經有同名的類別');
      ui.open = name;
      update((st) => { st.categories[type].push(name); });
      toast('已新增類別');
    };
    const input = h('input', { type: 'text', maxlength: '40', placeholder: type === 'expense' ? '例如：🐶 寵物' : '例如：🧧 紅包', onInput: (e) => { f.name = e.target.value; } });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    return h('div', { class: 'card stack' }, h('h2', {}, type === 'expense' ? '新增支出類別' : '新增收入類別'),
      h('label', { class: 'field' }, '類別名稱', input),
      h('button', { class: 'btn-primary btn-block', onClick: add }, '新增類別'));
  }

  function renameCat(old, raw) {
    const name = raw.trim();
    if (!name) return toast('請輸入類別名稱');
    if (name === old) return toast('名稱沒有變');
    if (list.includes(name)) return toast('已經有同名的類別');
    ui.open = name;
    update((st) => {
      st.categories[type] = st.categories[type].map((x) => (x === old ? name : x));
      st.transactions.forEach((t) => { if (t.type === type && t.category === old) t.category = name; });
      const m = st.subcategories[type];
      if (m[old]) { m[name] = m[old]; delete m[old]; }
      if (st.settings.catKind[old]) { st.settings.catKind[name] = st.settings.catKind[old]; delete st.settings.catKind[old]; }
    });
    toast('已改名，舊紀錄也跟著更新');
  }

  function move(c, by) {
    ui.open = c;
    update((st) => {
      const a = st.categories[type], i = a.indexOf(c), j = i + by;
      if (i < 0 || j < 0 || j >= a.length) return;
      [a[i], a[j]] = [a[j], a[i]];
    });
  }

  function removeCat(c, n) {
    if (!confirm(n ? `刪除「${c}」？它的 ${n} 筆紀錄會保留原本的類別名稱，只是之後選不到它。` : `刪除「${c}」？`)) return;
    ui.open = '';
    update((st) => {
      st.categories[type] = st.categories[type].filter((x) => x !== c);
      delete st.subcategories[type][c];
    });
    toast('已刪除類別');
  }

  function renameSub(c, old, raw) {
    const name = raw.trim();
    if (!name || name === old) return redraw();
    if (subsOf(c).some((x) => x.toLowerCase() === name.toLowerCase())) { toast('已經有同名的小分類'); return redraw(); }
    ui.open = c;
    update((st) => {
      st.subcategories[type][c] = st.subcategories[type][c].map((x) => (x === old ? name : x));
      st.transactions.forEach((t) => { if (t.type === type && t.category === c && t.sub === old) t.sub = name; });
    });
  }

  function removeSub(c, name) {
    const n = s.transactions.filter((t) => t.type === type && t.category === c && t.sub === name).length;
    if (!confirm(n ? `刪除小分類「${name}」？它的 ${n} 筆紀錄會保留原本的標籤。` : `刪除小分類「${name}」？`)) return;
    ui.open = c;
    update((st) => {
      const rest = st.subcategories[type][c].filter((x) => x !== name);
      if (rest.length) st.subcategories[type][c] = rest; else delete st.subcategories[type][c];
    });
  }

  function redraw() { window.dispatchEvent(new HashChangeEvent('hashchange')); }
}
