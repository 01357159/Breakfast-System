import { useEffect, useState } from 'react';
import { PROVIDER_LABELS, ROLE_LABELS } from '../../auth/authOptions';
import { rpc } from '../../lib/supabase';
import './css/AccountDirectory.css';

const PAGE_SIZE = 50;

export default function AccountDirectory() {
  const [filters, setFilters] = useState({ role: '', provider: '', offset: 0, revision: 0 });
  const [result, setResult] = useState(null);
  const key = JSON.stringify(filters);
  const current = result?.key === key ? result : null;

  useEffect(() => {
    let alive = true;
    const { role, provider, offset } = filters;
    rpc('owner_accounts', {
      p_role: role || null, p_provider: provider || null,
      p_offset: offset, p_limit: PAGE_SIZE,
    }).then(data => {
      if (alive) setResult({ key, data });
    }).catch(error => {
      if (alive) setResult({ key, error: error.message });
    });
    return () => { alive = false; };
  }, [filters, key]);

  function filter(name, value) {
    setFilters(previous => ({ ...previous, [name]: value, offset: 0 }));
  }

  const data = current?.data;
  return <section className="account-directory" aria-labelledby="account-directory-title">
    <h2 id="account-directory-title">帳號分類</h2>
    <p>查看帳號角色及已連結的登入方式。店家權限由資料庫白名單管理。</p>
    <div className="account-filters">
      <label>角色
        <select value={filters.role} onChange={e => filter('role', e.target.value)}>
          <option value="">全部角色</option>
          {Object.entries(ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label>登入方式
        <select value={filters.provider} onChange={e => filter('provider', e.target.value)}>
          <option value="">全部方式</option>
          {Object.entries(PROVIDER_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <button type="button" onClick={() => setFilters(p => ({ ...p, revision: p.revision + 1 }))}>重新整理</button>
    </div>
    {!current && <p role="status">正在載入帳號…</p>}
    {current?.error && <p role="alert">{current.error}</p>}
    {data && <>
      <p>共 {data.total} 個帳號</p>
      {data.items.length === 0 ? <p>沒有符合條件的帳號。</p> :
        <div className="account-table-wrap"><table>
          <thead><tr><th>電子郵件</th><th>角色</th><th>登入方式</th><th>建立日期</th></tr></thead>
          <tbody>{data.items.map(account => <tr key={account.id}>
            <td>{account.email || '未提供'}{account.email && !account.emailConfirmed && <small> · 尚未驗證</small>}</td>
            <td>{ROLE_LABELS[account.role] || account.role}</td>
            <td>{account.providers.map(p => PROVIDER_LABELS[p] || p).join('、') || '無'}</td>
            <td>{account.createdAt ? new Date(account.createdAt).toLocaleDateString('zh-TW') : '—'}</td>
          </tr>)}</tbody>
        </table></div>}
      <div className="account-pagination">
        <button type="button" disabled={!filters.offset}
          onClick={() => setFilters(p => ({ ...p, offset: Math.max(0, p.offset - PAGE_SIZE) }))}>上一頁</button>
        <span>第 {Math.floor(filters.offset / PAGE_SIZE) + 1} 頁</span>
        <button type="button" disabled={filters.offset + PAGE_SIZE >= data.total}
          onClick={() => setFilters(p => ({ ...p, offset: p.offset + PAGE_SIZE }))}>下一頁</button>
      </div>
    </>}
  </section>;
}
