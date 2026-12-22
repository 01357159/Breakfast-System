import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from './authContext';
import { authErrorMessage, OAUTH_PROVIDERS } from './authOptions';
import './auth.css';

const titles = {
  signin: '會員登入',
  signup: '建立會員帳號',
  forgot: '重設密碼',
  recovery: '設定新密碼',
};

const descriptions = {
  signin: '登入後可查看訂單紀錄與留下用餐評價。',
  signup: '用電子郵件或社群帳號加入我們。',
  forgot: '輸入註冊信箱，我們會寄送重設連結。',
  recovery: '請輸入並確認您的新密碼。',
};

function ProviderIcon({ provider }) {
  if (provider === 'google') return <svg viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M21.6 12.2c0-.7-.06-1.4-.2-2.1H12v4h5.4a4.6 4.6 0 0 1-2 3v2.6h3.3c1.9-1.8 2.9-4.3 2.9-7.5Z" />
    <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.6a6 6 0 0 1-9-3.2H3v2.7A10 10 0 0 0 12 22Z" />
    <path fill="#FBBC05" d="M6.4 13.8a6 6 0 0 1 0-3.6V7.5H3a10 10 0 0 0 0 9l3.4-2.7Z" />
    <path fill="#EA4335" d="M12 6.1c1.5 0 2.8.5 3.8 1.5l2.9-2.9A9.6 9.6 0 0 0 12 2a10 10 0 0 0-9 5.5l3.4 2.7A5.9 5.9 0 0 1 12 6.1Z" />
  </svg>;
  if (provider === 'facebook') return <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#1877F2" />
    <path fill="#fff" d="M13.6 21v-7h2.3l.4-2.8h-2.7V9.4c0-.8.2-1.4 1.4-1.4h1.4V5.5c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2H8.1V14h2.4v7h3.1Z" />
  </svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
    <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.61-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.63-1.33-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.5 9.5 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.86v2.57c0 .26.18.57.69.48A10 10 0 0 0 12 2Z" />
  </svg>;
}

export default function AuthDialog({
  initialMode = 'signin', onClose, embedded = false, destination, onModeChange, emailValue, onEmailChange,
}) {
  const auth = useAuth();
  const dialog = useRef(null);
  const titleId = useId();
  const passwordId = useId();
  const [mode, setMode] = useState(initialMode);
  const [localEmail, setLocalEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const email = emailValue ?? localEmail;
  const Heading = embedded ? 'h1' : 'h2';

  useEffect(() => {
    if (embedded) return;
    const element = dialog.current;
    element.showModal();
    element.querySelector('input')?.focus();
    return () => { if (element.open) element.close(); };
  }, [embedded]);

  function changeMode(next) {
    if (embedded && onModeChange) {
      onModeChange(next);
      return;
    }
    setMode(next);
    setPassword('');
    setConfirmation('');
    setShowPassword(false);
    setError('');
    setNotice('');
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if ((mode === 'signup' || mode === 'recovery') && password !== confirmation) {
      setError('兩次輸入的密碼不一致。');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signin') {
        await auth.signInWithEmail(email, password);
        onClose();
      } else if (mode === 'signup') {
        const data = await auth.signUpWithEmail(email, password, destination);
        if (data.session) onClose();
        else {
          setPassword('');
          setConfirmation('');
          setNotice('若此信箱可用，請至信箱點選驗證連結。');
        }
      } else if (mode === 'forgot') {
        await auth.requestPasswordReset(email, destination);
        setNotice('若此信箱有帳號，將收到重設密碼的連結。');
      } else {
        await auth.updatePassword(password);
        onClose();
      }
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function oauth(provider) {
    setBusy(true);
    setError('');
    try { await auth.signInWithOAuth(provider, destination); }
    catch (err) { setError(authErrorMessage(err)); }
    finally { setBusy(false); }
  }

  const confirmPassword = mode === 'signup' || mode === 'recovery';
  const content = <>
    <header className="auth-dialog-heading">
      <div className="auth-brand">
        <img src="/icon.png" alt="" width="48" height="48" />
        <div><strong>北寧路早餐店</strong><span>會員服務</span></div>
      </div>
      <button type="button" className="auth-close" aria-label={embedded ? '返回' : '關閉'}
        disabled={busy} onClick={onClose}>{embedded ? '←' : '×'}</button>
    </header>
    <div className="auth-intro">
      <Heading id={titleId}>{titles[mode]}</Heading>
      <p>{descriptions[mode]}</p>
    </div>
    <form onSubmit={submit} className="auth-form">
      {mode !== 'recovery' && <label>電子郵件
        <input type="email" autoComplete="email" placeholder="請輸入電子郵件" value={email}
          onChange={e => (onEmailChange || setLocalEmail)(e.target.value)} required />
      </label>}
      {mode !== 'forgot' && <div className="auth-password-field">
        <div className="auth-field-heading">
          <label htmlFor={passwordId}>{mode === 'recovery' ? '新密碼' : '密碼'}</label>
          {mode === 'signin' && <button type="button" className="auth-link" disabled={busy}
            onClick={() => changeMode('forgot')}>忘記密碼？</button>}
        </div>
        <div className="auth-password-input">
          <input id={passwordId} type={showPassword ? 'text' : 'password'}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            minLength={confirmPassword ? 8 : undefined} placeholder="請輸入密碼"
            value={password} onChange={e => setPassword(e.target.value)} required />
          <button type="button" className="auth-visibility" aria-pressed={showPassword}
            onClick={() => setShowPassword(v => !v)}>{showPassword ? '隱藏' : '顯示'}</button>
        </div>
      </div>}
      {confirmPassword && <label>確認密碼
        <input type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8}
          placeholder="請再次輸入密碼" value={confirmation} onChange={e => setConfirmation(e.target.value)} required />
      </label>}
      {confirmPassword && <small>密碼至少 8 個字元。</small>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {notice && <p className="auth-notice" role="status">{notice}</p>}
      <button type="submit" className="auth-primary" disabled={busy}>
        {busy ? '處理中…' : ({ signin: '登入', signup: '建立帳號', forgot: '寄送重設連結', recovery: '儲存新密碼' })[mode]}
      </button>
    </form>
    {(mode === 'signin' || mode === 'signup') && <>
      <div className="auth-divider"><span>或使用社群帳號</span></div>
      <div className="auth-providers">{OAUTH_PROVIDERS.map(({ id, label }) =>
        <button key={id} type="button" disabled={busy} onClick={() => oauth(id)}>
          <ProviderIcon provider={id} />{label}
        </button>)}</div>
      <p className="auth-switch">
        {mode === 'signin' ? '還沒有帳號？' : '已經有帳號？'}
        <button type="button" className="auth-link" disabled={busy}
          onClick={() => changeMode(mode === 'signin' ? 'signup' : 'signin')}>
          {mode === 'signin' ? '建立帳號' : '前往登入'}
        </button>
      </p>
    </>}
    {mode === 'forgot' && <p className="auth-switch"><button type="button" className="auth-link"
      disabled={busy} onClick={() => changeMode('signin')}>返回登入</button></p>}
  </>;

  if (embedded) return <section className="auth-dialog auth-page-card" aria-labelledby={titleId}>{content}</section>;
  return createPortal(
    <dialog ref={dialog} className="auth-dialog" aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>{content}</dialog>, document.body,
  );
}
