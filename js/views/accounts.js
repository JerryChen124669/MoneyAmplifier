// Accounts: every bank account / wallet you keep money in. Add as many as you like, rename them, set the balance
// each one started with, and delete the ones you no longer use. Reached from Home, Net worth, Add and Settings.
import { h, money, uid, sum } from '../util.js';
import { getState, update, accountBalance } from '../store.js';
import { toast } from '../components.js';

export const title = '帳戶';

const SUGGESTIONS = ['現金', '銀行帳戶', '薪轉帳戶', '郵局', '證券交割戶', '電子支付'];
const num = (v) => parseFloat(String(v ?? '').replace(/,/g, '') || '0');
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function render(root) {
  const s = getState();
  const { currency } = s.settings;
  const count = (id) => s.transactions.filter((t) => t.account === id || t.toAccount === id).length;

  // ---- total ----
  root.append(h('div', { class: 'card' },
    h('div', { class: 'muted' }, `所有帳戶合計 · 共 ${s.accounts.length} 個帳戶`),
    h('div', { class: 'big' }, money(sum(s.accounts, (a) => accountBalance(s, a.id)), currency)),
    h('p', { class: 'muted', style: 'margin:8px 0 0' }, '帳戶餘額 = 起始餘額 + 收入 − 支出 ± 轉帳。刷信用卡不會動到帳戶，繳款時才會扣。')));

  // ---- move money between accounts ----
  root.append(h('a', { class: 'card card-link', href: '#/add/transfer' },
    h('div', { class: 'row' },
      h('div', { class: 'grow' }, h('div', { class: 'name' }, '帳戶之間轉錢'),
        h('div', { class: 'muted' }, '例如從薪轉帳戶轉到現金：轉出的帳戶減少、轉入的增加，不算收入或支出')),
      h('span', { class: 'chev', style: 'font-size:1.8rem;color:var(--brand);font-weight:800', 'aria-hidden': 'true' }, '›'))));

  // ---- one card per account ----
  root.append(h('div', { class: 'card' }, h('h2', {}, '我的帳戶'),
    s.accounts.map((a) => accountRow(s, a, count(a.id)))));

  // ---- add ----
  const f = { name: '', opening: '' };
  const add = () => {
    const name = f.name.trim(), opening = num(f.opening);
    if (!name) return toast('請輸入帳戶名稱');
    if (!Number.isFinite(opening)) return toast('起始餘額請輸入數字');
    if (s.accounts.some((a) => sameName(a.name, name))) return toast('已經有同名的帳戶');
    update((st) => { st.accounts.push({ id: uid(), name, opening }); });
    toast('已新增帳戶');
  };
  const nameInput = h('input', { type: 'text', maxlength: '40', list: 'account-ideas', placeholder: '例如：富邦銀行、現金、郵局', onInput: (e) => { f.name = e.target.value; } });
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  root.append(h('div', { class: 'card stack' }, h('h2', {}, '新增帳戶'),
    h('label', { class: 'field' }, '帳戶名稱', nameInput,
      h('datalist', { id: 'account-ideas' }, SUGGESTIONS.filter((n) => !s.accounts.some((a) => sameName(a.name, n))).map((n) => h('option', { value: n })))),
    h('div', { class: 'chips' }, SUGGESTIONS.filter((n) => !s.accounts.some((a) => sameName(a.name, n))).map((n) => h('button', {
      type: 'button', class: 'chip', onClick: () => { f.name = n; nameInput.value = n; nameInput.focus(); },
    }, n))),
    h('label', { class: 'field' }, '目前的餘額（開始記帳時帳戶裡有多少錢，可填 0）',
      h('input', { type: 'number', inputmode: 'decimal', step: 'any', placeholder: '0', onInput: (e) => { f.opening = e.target.value; } })),
    h('button', { class: 'btn-primary btn-block', onClick: add }, '新增帳戶'),
    h('p', { class: 'muted', style: 'margin:0' }, '記一筆時直接輸入新的帳戶名稱，也會自動建立。')));
}

function accountRow(s, a, used) {
  const { currency } = s.settings;
  const bal = accountBalance(s, a.id);
  const f = { name: a.name, opening: String(a.opening) };

  const save = () => {
    const name = f.name.trim(), opening = num(f.opening);
    if (!name) return toast('請輸入帳戶名稱');
    if (!Number.isFinite(opening)) return toast('起始餘額請輸入數字');
    if (s.accounts.some((x) => x.id !== a.id && sameName(x.name, name))) return toast('已經有同名的帳戶');
    update((st) => { Object.assign(st.accounts.find((x) => x.id === a.id), { name, opening }); });
    toast('已儲存！');
  };

  const remove = () => {
    if (s.accounts.length <= 1) return toast('至少要保留一個帳戶');
    const target = s.accounts.find((x) => x.id !== a.id);
    const msg = used
      ? `刪除「${a.name}」？它的 ${used} 筆紀錄和起始餘額會移到「${target.name}」，總餘額不變。`
      : `刪除「${a.name}」？`;
    if (!confirm(msg)) return;
    update((st) => {
      const to = st.accounts.find((x) => x.id === target.id);
      to.opening += st.accounts.find((x) => x.id === a.id).opening;
      st.transactions.forEach((t) => { if (t.account === a.id) t.account = target.id; if (t.toAccount === a.id) t.toAccount = target.id; });
      st.cards.forEach((c) => { if (c.account === a.id) c.account = target.id; });
      // a transfer that would now go from an account to itself no longer means anything
      st.transactions = st.transactions.filter((t) => !(t.type === 'transfer' && t.toAccount && t.toAccount === t.account));
      st.accounts = st.accounts.filter((x) => x.id !== a.id);
      if (st.settings.lastAccount === a.id) st.settings.lastAccount = '';
    });
    toast('已刪除帳戶');
  };

  return h('details', { class: 'stmt' },
    h('summary', {},
      h('div', { class: 'grow' }, h('div', { class: 'name' }, a.name), h('div', { class: 'muted' }, used ? `${used} 筆紀錄` : '還沒有紀錄')),
      h('div', { class: `amt ${bal < 0 ? 'expense' : ''}`, style: 'font-weight:800' }, money(bal, currency))),
    h('div', { class: 'stack', style: 'padding:0 0 14px' },
      h('label', { class: 'field' }, '帳戶名稱', h('input', { type: 'text', maxlength: '40', value: f.name, onInput: (e) => { f.name = e.target.value; } })),
      h('label', { class: 'field' }, '起始餘額（第一筆紀錄之前的金額）',
        h('input', { type: 'number', inputmode: 'decimal', step: 'any', value: f.opening, onInput: (e) => { f.opening = e.target.value; } })),
      h('div', { class: 'row' },
        h('button', { class: 'btn-primary grow', onClick: save }, '儲存'),
        h('button', { class: 'btn-danger', 'aria-label': `刪除 ${a.name}`, onClick: remove }, '刪除'))));
}
