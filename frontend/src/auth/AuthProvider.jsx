import { useEffect, useState } from 'react';
import { supabase, rpc } from '../lib/supabase';
import { AuthContext } from './authContext';
import { getAuthRedirectUrl, getReturnUrl, OAUTH_PROVIDERS } from './authOptions';
import AuthDialog from './AuthDialog';

const emptyState = { user: null, role: null, loading: !!supabase, error: '' };

export default function AuthProvider({ children }) {
  const [state, setState] = useState(emptyState);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    let version = 0;
    const params = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const callbackError = params.get('error_description') || hash.get('error_description');

    async function update(session, current) {
      try {
        const role = session ? await rpc('account_role') : null;
        if (alive && version === current) {
          setState({ user: session?.user || null, role, loading: false, error: '' });
        }
      } catch (error) {
        if (alive && version === current) {
          setState({ user: session?.user || null, role: null, loading: false, error: error.message });
        }
      }
    }

    const initialVersion = version;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive || version !== initialVersion) return;
      if (error || callbackError) {
        setState({ ...emptyState, loading: false, error: error?.message || callbackError });
      } else {
        if (data.session && params.get('auth_flow') === 'recovery') setRecovering(true);
        update(data.session, ++version);
      }
    }).catch(error => {
      if (alive && version === initialVersion) {
        setState({ ...emptyState, loading: false, error: error.message });
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') return;
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      if (event === 'SIGNED_OUT') setRecovering(false);
      const current = ++version;
      // Avoid calling Supabase while its auth callback holds the session lock.
      setTimeout(() => { if (alive) update(session, current); }, 0);
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  function redirectUrl(destination) {
    return destination
      ? getReturnUrl(destination, window.location.origin)
      : getAuthRedirectUrl(window.location.href);
  }

  async function signInWithOAuth(provider, destination) {
    if (!supabase) throw new Error('登入服務尚未設定。');
    if (!OAUTH_PROVIDERS.some(item => item.id === provider)) throw new Error('不支援的登入方式。');
    const { error } = await supabase.auth.signInWithOAuth({
      provider, options: { redirectTo: redirectUrl(destination) },
    });
    if (error) throw error;
  }

  async function signInWithEmail(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    return data;
  }

  async function signUpWithEmail(email, password, destination) {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(), password,
      options: { emailRedirectTo: redirectUrl(destination) },
    });
    if (error) throw error;
    return data;
  }

  async function requestPasswordReset(email, destination) {
    const url = new URL(redirectUrl(destination));
    url.searchParams.set('auth_flow', 'recovery');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: url.toString(),
    });
    if (error) throw error;
  }

  async function updatePassword(password) {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setRecovering(false);
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) throw error;
  }

  const auth = {
    ...state, configured: !!supabase,
    isOwner: state.role === 'owner', isCustomer: state.role === 'customer',
    signInWithOAuth, signInWithEmail, signUpWithEmail,
    requestPasswordReset, updatePassword, signOut,
  };
  function closeRecovery() {
    setRecovering(false);
    const url = new URL(window.location.href);
    if (url.searchParams.has('auth_flow')) {
      url.searchParams.delete('auth_flow');
      window.history.replaceState(window.history.state, '', url);
    }
  }
  return <AuthContext.Provider value={auth}>
    {children}
    {recovering && <AuthDialog initialMode="recovery" onClose={closeRecovery} />}
  </AuthContext.Provider>;
}
