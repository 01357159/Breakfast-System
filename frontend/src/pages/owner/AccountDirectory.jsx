import { useEffect, useState } from 'react';
import { useAuth } from '../../auth/authContext';
import { PROVIDER_LABELS, ROLE_LABELS } from '../../auth/authOptions';
import { rpc } from '../../lib/supabase';
import { createAccount } from './accountAdmin';
import './css/AccountDirectory.css';

const PAGE_SIZE = 50;

export default function AccountDirectory() {
  const auth = useAuth();
  const [filters, setFilters] = useState({ role: '', provider: '', offset: 0, revision: 0 });
  const [result, setResult] = useState(null);
  const [form, setForm] = useState({ email: '', password: '', role: 'customer' });
  const [resetId, setResetId] = useState(null);
  const [resetPassword, setResetPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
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
    }).catch(err => {
      if (alive) setResult({ key, error: err.message });
    });
    return () => { alive = false; };
  }, [filters, key]);

  function filter(name, value) {
    setFilters(previous => ({ ...previous, [name]: value, offset: 0 }));
  }

  async function run(action, successMessage) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      setMessage(successMessage);
      setFilters(previous => ({ ...previous, revision: previous.revision + 1 }));
      return true;
    } catch (err) {
      setError(err.message || '操作失敗');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addAccount(event) {
    event.preventDefault();
    const created = await run(async () => {
      const userId = await createAccount(
        import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        form.email, form.password,
      );
      await rpc('owner_record_created_account', { p_user_id: userId });
      if (form.role === 'owner') await rpc('owner_set_role', { p_user_id: userId, p_role: 'owner' });
    }, form.role === 'owner' ? '已新增店家帳號' : '已新增顧客帳號');
    if (created) setForm({ email: '', password: '', role: 'customer' });
  }

  async function setRole(account, role) {
    await run(() => rpc('owner_set_role', { p_user_id: account.id, p_role: role }),
      role === 'owner' ? `已將 ${account.email || '該帳號'} 設為店家` : `已將 ${account.email || '該帳號'} 設為顧客`);
  }

  async function resetSubmit(event) {
    event.preventDefault();
    const done = await run(() => rpc('owner_reset_password', { p_user_id: resetId, p_password: resetPassword }), '密碼已重設');
    if (done) { setResetId(null); setResetPassword(''); }
  }

  const data = current?.data;
  return <section className="account-directory" aria-labelledby="account-directory-title">
    <h2 id="account-directory-title">帳號分類</h2>
    <p>可在此新增帳號、調整店家／顧客角色與重設密碼。店家權限由資料庫白名單管理。</p>

    <form className="account-add-form" onSubmit={addAccount}>
      <label>電子郵件
        <input type="email" autoComplete="off" value={form.email}
          onChange={e => setForm(prev => ({ ...prev, email: e.target.value }))} required />
      </label>
      <label>密碼
        <input type="password" autoComplete="new-password" minLength={8} value={form.password}
          onChange={e => setForm(prev => ({ ...prev, password: e.target.value }))} required />
      </label>
      <label>角色
        <select value={form.role} onChange={e => setForm(prev => ({ ...prev, role: e.target.value }))}>
          <option value="customer">顧客</option>
          <option value="owner">店家</option>
        </select>
      </label>
      <button type="submit" disabled={busy}>新增帳號</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}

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
          <thead><tr>
            <th>電子郵件</th><th>角色</th><th>登入方式</th><th>建立日期</th><th>操作</th>
          </tr></thead>
          <tbody>{data.items.map(account => <tr key={account.id}>
            <td>{account.email || '未提供'}{account.email && !account.emailConfirmed && <small> · 尚未驗證</small>}</td>
            <td>{ROLE_LABELS[account.role] || account.role}</td>
            <td>{account.providers.map(p => PROVIDER_LABELS[p] || p).join('、') || '無'}</td>
            <td>{account.createdAt ? new Date(account.createdAt).toLocaleDateString('zh-TW') : '—'}</td>
            <td>
              <div className="account-actions">
                {account.role === 'owner'
                  ? <button type="button" disabled={busy || account.id === auth.user?.id}
                      onClick={() => setRole(account, 'customer')}>設為顧客</button>
                  : <button type="button" disabled={busy}
                      onClick={() => setRole(account, 'owner')}>設為店家</button>}
                {account.ownerCreated && <button type="button" disabled={busy}
                  onClick={() => { setResetId(account.id); setResetPassword(''); }}>重設密碼</button>}
              </div>
              {resetId === account.id && <form className="account-reset-form" onSubmit={resetSubmit}>
                <input type="password" autoComplete="new-password" minLength={8} required
                  placeholder="新密碼（至少 8 碼）" value={resetPassword}
                  onChange={e => setResetPassword(e.target.value)} />
                <button type="submit" disabled={busy}>確認</button>
                <button type="button" disabled={busy} onClick={() => setResetId(null)}>取消</button>
              </form>}
            </td>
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
