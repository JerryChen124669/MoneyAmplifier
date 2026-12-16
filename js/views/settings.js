// Settings: currency, billing-period start day, categories, backup / restore.
import { h, download, today, uid } from '../util.js';
import { getState, update, replaceAll, exportJSON, exportCSV, exportInvestmentsCSV, defaults, INVEST_CATEGORY, INVEST_OUT_CATEGORY } from '../store.js';
import { toast } from '../components.js';
import { getTheme, setTheme } from '../theme.js';

export const title = '設定';
const CURRENCIES = ['TWD', 'USD', 'EUR', 'JPY', 'GBP', 'CNY', 'HKD', 'SGD', 'KRW', 'AUD', 'CAD', 'THB', 'MYR'];

export function render(root) {
  const s = getState();

  // ---- categories (and the small categories under them) have their own page (js/views/categories.js) ----
  const categoriesCard = () => h('a', { class: 'card card-link', href: '#/categories' },
    h('div', { class: 'row' },
      h('div', { class: 'grow' }, h('div', { class: 'name' }, '類別管理'),
        h('div', { class: 'muted' }, `支出 ${s.categories.expense.length} 個、收入 ${s.categories.income.length} 個類別：新增、改名、排序、刪除，還能加小分類`)),
      h('span', { class: 'chev', style: 'font-size:1.8rem;color:var(--brand);font-weight:800', 'aria-hidden': 'true' }, '›')));

  // ---- accounts have their own page (js/views/accounts.js) ----
  const accountsCard = () => h('a', { class: 'card card-link', href: '#/accounts' },
    h('div', { class: 'row' },
      h('div', { class: 'grow' }, h('div', { class: 'name' }, '帳戶管理'),
        h('div', { class: 'muted' }, `目前有 ${s.accounts.length} 個帳戶：新增、改名、設定起始餘額、刪除`)),
      h('span', { class: 'chev', style: 'font-size:1.8rem;color:var(--brand);font-weight:800', 'aria-hidden': 'true' }, '›')));

  function importFile(file) {
    if (!file) return;
    file.text().then((text) => {
      if (!confirm('要用這份備份取代所有現有資料嗎？')) return;
      try { replaceAll(JSON.parse(text)); toast('備份已還原'); } catch (e) { alert('無法讀取這個檔案：' + e.message); }
    });
  }

  const fileInput = h('input', { type: 'file', accept: 'application/json,.json', style: 'display:none', onChange: (e) => importFile(e.target.files[0]) });

  root.append(
    h('div', { class: 'card stack' }, h('h2', {}, '外觀'),
      h('div', { class: 'segmented', style: 'grid-template-columns:repeat(3,1fr)' },
        [['auto', '自動'],['light', '淺色'], ['dark', '深色']].map(([k, label]) => h('button', {
          class: getTheme() === k ? 'on' : '', onClick: () => setTheme(k),
        }, label)))),
    h('div', { class: 'card stack' }, h('h2', {}, '一般'),
      h('label', { class: 'field' }, '貨幣',
        h('select', { value: s.settings.currency, onChange: (e) => update((st) => { st.settings.currency = e.target.value; }) },
          CURRENCIES.map((c) => h('option', { value: c }, c)))),
      h('label', { class: 'field' }, '每月起算日（1 = 日曆月，例如發薪日是 25 日就填 25）',
        h('input', {
          type: 'number', min: '1', max: '31', value: s.settings.startDay,
          onChange: (e) => { const v = Math.min(31, Math.max(1, parseInt(e.target.value) || 1)); update((st) => { st.settings.startDay = v; }); },
        }))),
    h('div', { class: 'card stack' }, h('h2', {}, '投資價格'),
      h('p', { class: 'muted', style: 'margin:0' }, '有代號和股數的投資，每天開啟 App 時會自動更新價格。加密貨幣不需要設定（CoinGecko）。股票和 ETF 需要在 twelvedata.com 申請免費金鑰。金鑰只存在這台裝置上，不會包含在備份中。只會傳送代號，不會傳送你的金額。'),
      h('label', { class: 'check' },
        h('input', { type: 'checkbox', checked: s.settings.autoPrices, onChange: (e) => update((st) => { st.settings.autoPrices = e.target.checked; }, { silent: true }) }),
        h('span', {}, '每天自動更新價格一次')),
      h('label', { class: 'field' }, 'Twelve Data 金鑰（股票／ETF 用）',
        h('input', {
          type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: '80', value: s.settings.twelveKey,
          onChange: (e) => {
            const v = e.target.value.trim();
            if (!/^[\w-]{0,80}$/.test(v)) return toast('這看起來不像金鑰');
            update((st) => { st.settings.twelveKey = v; }, { silent: true }); toast('已儲存！');
          },
        }))),
    accountsCard(),
    categoriesCard(),
    h('div', { class: 'card stack' }, h('h2', {}, '你的資料'),
      h('p', { class: 'muted', style: 'margin:0' }, '資料只存在這台裝置的瀏覽器裡。請定期匯出備份，尤其是在清除瀏覽器資料之前。'),
      h('button', { class: 'btn-block', onClick: () => download(`moneyamplifier-backup-${today()}.json`, exportJSON()) }, '匯出備份 (JSON)'),
      h('button', { class: 'btn-block', onClick: () => download(`moneyamplifier-${today()}.csv`, exportCSV(), 'text/csv') }, '匯出收支紀錄 (CSV)'),
      h('button', { class: 'btn-block', onClick: () => download(`moneyamplifier-investments-${today()}.csv`, exportInvestmentsCSV(), 'text/csv') }, '匯出投資 (CSV)'),
      h('button', { class: 'btn-block', onClick: () => fileInput.click() }, '從備份還原…'),
      fileInput,
      h('button', {
        class: 'btn-danger btn-block',
        onClick: () => { if (confirm('要清除這台裝置上的所有資料嗎？此動作無法復原。') && confirm('真的要全部清除嗎？')) { replaceAll(defaults()); toast('所有資料已清除'); } },
      }, '清除所有資料')),
    h('p', { class: 'muted', style: 'text-align:center' }, 'MoneyAmplifier v0.1'));
}
