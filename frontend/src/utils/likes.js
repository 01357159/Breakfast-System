import { supabase, rpc } from '../lib/supabase';

const LIKE_KEY = 'breakfast_likes_v1';
const CLIENT_KEY = 'breakfast_like_client_id';

export function baseLikeCount() {
  return 0;
}

export function readLikedKeys() {
  try {
    const data = JSON.parse(localStorage.getItem(LIKE_KEY) || '{}');
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

export function writeLikedKeys(likes) {
  try {
    localStorage.setItem(LIKE_KEY, JSON.stringify(likes));
  } catch { /* 無法儲存時仍更新本頁計數 */ }
}

// 每個瀏覽器一組固定 UUID，用來在後端區分按讚者。
export function getLikeClientId() {
  try {
    const saved = localStorage.getItem(CLIENT_KEY);
    if (saved && /^[0-9a-f-]{36}$/i.test(saved)) return saved;
    const next = crypto.randomUUID();
    localStorage.setItem(CLIENT_KEY, next);
    return next;
  } catch {
    return null;
  }
}

function localCounts(keys) {
  const liked = readLikedKeys();
  return Object.fromEntries(keys.map((key) => [key, liked[key] ? 1 : 0]));
}

// 批次抓取指定 key 的按讚數；未設定 Supabase 或失敗時退回本機狀態（0/1）。
export async function fetchLikeCounts(keys) {
  const list = [...new Set((Array.isArray(keys) ? keys : []).filter((key) => typeof key === 'string' && key))];
  if (list.length === 0) return {};
  if (supabase) {
    try {
      const data = await rpc('like_counts', { p_target_keys: list });
      if (data && typeof data === 'object') {
        return Object.fromEntries(list.map((key) => [key, Number(data[key]) || 0]));
      }
    } catch { /* 退回本機按讚狀態 */ }
  }
  return localCounts(list);
}

// 切換按讚：Supabase 時呼叫 toggle RPC 取得新狀態與總數；未設定或失敗時只切換本機狀態。
export async function toggleLike(key) {
  const localLiked = Boolean(readLikedKeys()[key]);
  if (supabase) {
    try {
      const clientId = getLikeClientId();
      if (clientId) {
        const data = await rpc('toggle_like', { p_target_key: key, p_client_id: clientId });
        if (data && typeof data === 'object') {
          const next = { ...readLikedKeys() };
          if (data.liked) next[key] = true;
          else delete next[key];
          writeLikedKeys(next);
          return { liked: Boolean(data.liked), count: Number(data.count) || 0 };
        }
      }
    } catch { /* 退回本機按讚狀態 */ }
  }
  const next = { ...readLikedKeys() };
  const liked = !localLiked;
  if (liked) next[key] = true;
  else delete next[key];
  writeLikedKeys(next);
  return { liked, count: liked ? 1 : 0 };
}
