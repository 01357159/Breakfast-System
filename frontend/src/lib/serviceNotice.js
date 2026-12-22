// 僅傳遞讀取狀態，不傳遞參數、收據或回傳資料。
const eventName = 'breakfast:read-status';
const reads = new Set(['get_menu', 'owner_orders', 'my_orders', 'list_reviews', 'my_review_orders']);

export function reportRead(browser, name, status) {
  if (!reads.has(name) || !browser.navigator.onLine) return;
  const failed = status === 0 || (status >= 500 && status < 600);
  if (!failed && !(status >= 200 && status < 300)) return;
  browser.dispatchEvent(new CustomEvent(eventName, { detail: { name, failed } }));
}

export function watchService(browser, notify) {
  const timers = new Map();
  function clear(name) {
    browser.clearTimeout(timers.get(name));
    timers.delete(name);
    notify(timers.size > 0);
  }
  function update({ detail: { name, failed } }) {
    if (!failed) {
      if (timers.has(name)) clear(name);
      return;
    }
    browser.clearTimeout(timers.get(name));
    timers.set(name, browser.setTimeout(() => clear(name), 8000));
    notify(true);
  }
  function reset() {
    for (const id of timers.values()) browser.clearTimeout(id);
    timers.clear();
  }
  function offline() {
    reset();
    notify(false);
  }
  browser.addEventListener(eventName, update);
  browser.addEventListener('offline', offline);
  return () => {
    reset();
    browser.removeEventListener(eventName, update);
    browser.removeEventListener('offline', offline);
  };
}
