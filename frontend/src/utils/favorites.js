// 我的最愛收藏（項目十一）：只存餐點 ID 陣列，與按讚（menu:${id}）完全分開。
export const FAVORITES_KEY = 'favorite_menu_ids';

const defaultStorage = () => (typeof localStorage === 'undefined' ? null : localStorage);

export function readFavorites(storage = defaultStorage()) {
  try {
    const raw = storage?.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    return parsed.filter((id) => {
      if (typeof id !== 'number' && typeof id !== 'string') return false;
      if (String(id).trim() === '') return false;
      const key = String(id);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  } catch {
    return [];
  }
}

export function saveFavorites(ids, storage = defaultStorage()) {
  if (!storage) return false;
  try {
    storage.setItem(FAVORITES_KEY, JSON.stringify(Array.isArray(ids) ? ids : []));
    return true;
  } catch {
    return false;
  }
}

export function isFavorite(id, favorites) {
  if (!Array.isArray(favorites)) return false;
  return favorites.some((fav) => String(fav) === String(id));
}

export function toggleFavorite(id, current) {
  const list = Array.isArray(current) ? current : [];
  if (isFavorite(id, list)) {
    return list.filter((fav) => String(fav) !== String(id));
  }
  return [...list, id];
}

// 只保留仍在菜單中的收藏品項（依菜單順序）。
export function filterFavoriteItems(menuItems, favorites) {
  if (!Array.isArray(menuItems) || !Array.isArray(favorites) || favorites.length === 0) return [];
  const ids = new Set(favorites.map(String));
  return menuItems.filter((item) => item && ids.has(String(item.id)));
}
