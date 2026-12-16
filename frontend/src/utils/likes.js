const LIKE_KEY = 'breakfast_likes_v1';

// 尚未接後端按讚表：不產生假按讚數，只用本機按讚狀態決定 0 或 1。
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
