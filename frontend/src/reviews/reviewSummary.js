// 菜單頁評價摘要用的純函式：平均星等與最新評論。
export function averageRating(reviews) {
  const list = (Array.isArray(reviews) ? reviews : [])
    .filter((review) => Number.isFinite(Number(review?.rating)));
  if (list.length === 0) return null;
  const sum = list.reduce((total, review) => total + Number(review.rating), 0);
  return Math.round((sum / list.length) * 10) / 10;
}

export function latestReviews(reviews, limit = 2) {
  return [...(Array.isArray(reviews) ? reviews : [])]
    .sort((a, b) => new Date(b?.created_at || 0) - new Date(a?.created_at || 0))
    .slice(0, limit);
}
