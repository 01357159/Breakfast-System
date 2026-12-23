// 新增 Supabase Auth 帳號（email + 密碼）。用 fetch 直接打 signup，避免動到目前店主的登入 session。
export async function createAccount(url, key, email, password) {
  if (!url || !key) throw new Error('Supabase URL/key 未設定');
  if (!email || !password) throw new Error('電子郵件與密碼為必填');
  if (password.length < 8) throw new Error('密碼至少 8 個字元');

  const resp = await fetch(`${url}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg = data.msg || data.message || '新增帳號失敗';
    if (/already (been )?registered|already exists|user_already_exists/i.test(`${msg} ${data.error_code || ''}`)) {
      throw new Error('此信箱已被註冊');
    }
    if (/invalid email|unable to validate email/i.test(msg)) throw new Error('電子郵件格式無效');
    if (/weak_password|password should/i.test(`${msg} ${data.error_code || ''}`)) {
      throw new Error('密碼需同時包含大小寫字母與數字，至少 8 個字元');
    }
    throw new Error(msg);
  }
  const userId = data.user?.id || data.id;
  if (!userId) throw new Error('新增帳號失敗');
  return userId;
}
