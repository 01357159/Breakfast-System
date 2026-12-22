export const DEMO_OWNER_SESSION_KEY = 'breakfast_owner_demo_session';
export const DEMO_OWNER_USER = 'admin';
export const DEMO_OWNER_PASSWORD = '1234';

// 純前端 demo 閘門，正式環境由 Supabase 登入與店家白名單控管。
export function isDemoOwnerCredentials(user, pass) {
  return user === DEMO_OWNER_USER && pass === DEMO_OWNER_PASSWORD;
}
