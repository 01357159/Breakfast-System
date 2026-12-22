export const OAUTH_PROVIDERS = [
  { id: 'google', label: 'Google' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'github', label: 'GitHub' },
];

export const PROVIDER_LABELS = {
  email: '電子郵件',
  ...Object.fromEntries(OAUTH_PROVIDERS.map(({ id, label }) => [id, label])),
};

export const ROLE_LABELS = {
  customer: '顧客',
  owner: '店家',
  unclassified: '未分類',
};

// Keep the current ordering context through OAuth and email redirects.
export function getAuthRedirectUrl(href) {
  const url = new URL(href);
  for (const key of ['code', 'error', 'error_code', 'error_description']) {
    url.searchParams.delete(key);
  }
  url.hash = '';
  return url.toString();
}

export function getReturnUrl(value, origin) {
  try {
    const url = new URL(value || '/customer', origin);
    const path = url.pathname.replace(/\/$/, '').toLowerCase();
    if (url.origin === origin && !url.username && !url.password && !url.pathname.startsWith('//')
      && !['/login', '/signup', '/forgot-password'].includes(path)) {
      return getAuthRedirectUrl(url.toString());
    }
  } catch { /* Fall back to the customer home. */ }
  return new URL('/customer', origin).toString();
}

export function getAuthPageUrl(mode, returnTo) {
  const path = { signin: '/login', signup: '/signup', forgot: '/forgot-password' }[mode] || '/login';
  return `${path}?${new URLSearchParams({ returnTo })}`;
}

export function authErrorMessage(error) {
  const message = error?.message || '操作失敗，請稍後再試。';
  if (/invalid login credentials/i.test(message)) return '電子郵件或密碼錯誤。';
  if (/email not confirmed/i.test(message)) return '請先至信箱完成驗證。';
  if (/rate limit|too many requests/i.test(message)) return '操作次數過多，請稍後再試。';
  if (/failed to fetch|network/i.test(message)) return '無法連線，請檢查網路後再試。';
  return message;
}
