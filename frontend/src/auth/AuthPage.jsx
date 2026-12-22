import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from './authContext';
import { getAuthPageUrl, getReturnUrl } from './authOptions';
import AuthDialog from './AuthDialog';

export default function AuthPage({ mode }) {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const destination = getReturnUrl(params.get('returnTo'), window.location.origin);
  function close() {
    const url = new URL(destination);
    navigate(url.pathname + url.search, { replace: true });
  }
  return <main className="auth-page">
    {auth.configured ? <AuthDialog key={mode} initialMode={mode} embedded destination={destination}
      emailValue={email} onEmailChange={setEmail}
      onClose={close} onModeChange={next => { if (next !== mode) navigate(getAuthPageUrl(next, destination)); }} />
      : <section className="auth-dialog"><h1>登入服務尚未設定</h1><button type="button" onClick={close}>返回</button></section>}
  </main>;
}
