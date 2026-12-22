import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './authContext';
import { authErrorMessage, getAuthPageUrl, getAuthRedirectUrl, ROLE_LABELS } from './authOptions';

export default function AuthControls({ owner = false, compact = false }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const disabled = !auth.configured || auth.loading || busy;
  const displayName = auth.user?.user_metadata?.full_name || auth.user?.email || '會員';
  function openPage(mode) {
    navigate(getAuthPageUrl(mode, getAuthRedirectUrl(window.location.href)));
  }

  async function signOut() {
    setError('');
    setBusy(true);
    try { await auth.signOut(); }
    catch (err) { setError(authErrorMessage(err)); }
    finally { setBusy(false); }
  }

  return <div className={compact ? 'review-auth compact' : 'review-auth'}>
    {auth.user ? <>
      {!compact && <span>已登入：{displayName}{auth.role && ` · ${ROLE_LABELS[auth.role] || ROLE_LABELS.unclassified}`}</span>}
      <button type="button" disabled={disabled} onClick={signOut}>登出</button>
    </> : <>
      <button type="button" className="auth-signin-btn" disabled={disabled} onClick={() => openPage('signin')}>
        {auth.loading ? '確認登入中…' : owner ? '店家登入' : '登入'}
      </button>
      {!owner && <button type="button" className="auth-signup-btn" disabled={disabled} onClick={() => openPage('signup')}>註冊</button>}
    </>}
    {!auth.configured && !owner && <p className="auth-offline-note" role="status">本機展示模式尚未連線，會員功能暫停開放。</p>}
    {(error || auth.error) && <p role="alert">{error || auth.error}</p>}
  </div>;
}
