import { useState } from 'react';
import { useAuth } from './authContext';

export default function AuthControls({ owner = false, compact = false }) {
  const auth = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function act() {
    setError(''); setBusy(true);
    try { await (auth.user ? auth.signOut() : auth.signIn()); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  const displayName = auth.user?.user_metadata?.full_name || auth.user?.email || '會員';
  return <div className={compact ? 'review-auth compact' : 'review-auth'}>
    {!compact && auth.user && <span>已登入：{displayName}</span>}
    <button type="button" disabled={!auth.configured || auth.loading || busy} onClick={act}>
      {auth.loading ? '確認登入中…'
        : auth.user ? (compact ? `👤 ${displayName}・登出` : '登出')
        : compact ? '👤 會員登入'
        : owner ? '使用 Google 登入店家後台' : '使用 Google 登入以撰寫評論'}
    </button>
    {!auth.configured && !owner && (
      <p className="auth-offline-note" role="status">
        目前為本機展示模式，未連線雲端服務，Google 登入與評論暫不開放。
      </p>
    )}
    {(error || auth.error) && <p role="alert">{error || auth.error}</p>}
  </div>;
}
