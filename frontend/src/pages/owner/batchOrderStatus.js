// 批次更新訂單狀態：逐一送出、以 Promise.allSettled 收集結果，讓 UI 能只保留失敗的選取。
export async function runBatchStatusUpdate(orderIds, status, setOrderStatus) {
  const ids = [...new Set((orderIds || []).filter(Boolean))];
  if (ids.length === 0) {
    return { succeeded: [], failed: [], skipped: true };
  }
  const results = await Promise.allSettled(
    ids.map((id) => Promise.resolve().then(() => setOrderStatus(id, status))),
  );
  const succeeded = [];
  const failed = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      succeeded.push(ids[index]);
    } else {
      const reason = result.reason;
      failed.push({
        orderId: ids[index],
        message: (reason && reason.message) || String(reason || '未知錯誤'),
      });
    }
  });
  return { succeeded, failed, skipped: false };
}
