import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchLikeCounts, readLikedKeys, toggleLike } from './likes';

// 共用按讚 hook：載入時一次批次抓目前列表的計數，點擊時即時更新並同步後端。
export function useLikes(keys) {
  const [likes, setLikes] = useState(readLikedKeys);
  const [counts, setCounts] = useState({});
  const aliveRef = useRef(true);
  const pendingRef = useRef(new Set());

  const keyList = [...new Set((Array.isArray(keys) ? keys : [])
    .filter((key) => typeof key === 'string' && key))]
    .sort();
  const signature = keyList.join('\u0001');

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);

  useEffect(() => {
    const list = signature ? signature.split('\u0001') : [];
    if (list.length === 0) return undefined;
    let alive = true;
    fetchLikeCounts(list)
      .then((next) => {
        if (alive && aliveRef.current) setCounts((prev) => ({ ...prev, ...next }));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [signature]);

  const toggle = useCallback(async (key) => {
    if (pendingRef.current.has(key)) return;
    pendingRef.current.add(key);
    const wasLiked = Boolean(likes[key]);
    setLikes((prev) => {
      const next = { ...prev };
      if (wasLiked) delete next[key];
      else next[key] = true;
      return next;
    });
    setCounts((prev) => ({
      ...prev,
      [key]: Math.max(0, (prev[key] ?? (wasLiked ? 1 : 0)) + (wasLiked ? -1 : 1)),
    }));
    try {
      const result = await toggleLike(key);
      if (!aliveRef.current) return;
      setLikes((prev) => {
        const next = { ...prev };
        if (result.liked) next[key] = true;
        else delete next[key];
        return next;
      });
      setCounts((prev) => ({ ...prev, [key]: result.count }));
    } catch { /* 失敗時保留本機樂觀狀態 */ }
    finally { pendingRef.current.delete(key); }
  }, [likes]);

  return { likes, counts, toggle };
}
