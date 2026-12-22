// 瀏覽器恢復連線時，仍須等待菜單 API 成功才顯示更新完成。
export function watchConnection(browser, notify, refreshMenu) {
  let waiting = false;
  let timer;

  function offline() {
    browser.clearTimeout(timer);
    waiting = true;
    notify('offline');
  }

  function recovered() {
    if (!waiting || !browser.navigator.onLine) return;
    waiting = false;
    notify('online');
    timer = browser.setTimeout(() => notify(''), 4000);
  }

  function online() {
    if (!waiting) return;
    if (!refreshMenu) return recovered();
    notify('syncing');
    refreshMenu();
  }

  browser.addEventListener('offline', offline);
  browser.addEventListener('online', online);
  if (!browser.navigator.onLine) offline();

  return {
    recovered,
    failed() {
      if (!browser.navigator.onLine) return;
      browser.clearTimeout(timer);
      waiting = true;
      notify('retrying');
    },
    stop() {
      browser.clearTimeout(timer);
      browser.removeEventListener('offline', offline);
      browser.removeEventListener('online', online);
    },
  };
}
