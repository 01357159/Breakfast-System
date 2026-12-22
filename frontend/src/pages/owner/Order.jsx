import { useEffect, useRef, useState, useCallback } from 'react';
import { formatOrderNo, isPaidOrder, shortOrderId } from '../../data/orderTypes';
import { setOrderStatus } from '../../data/orderService';
import { runBatchStatusUpdate } from './batchOrderStatus';
import { autoAcceptAfterPayment, nextPrintableOrder, takeNewAcceptedOrders } from './autoPrint';
import { sortOrdersForTab } from './orderSort';
import { orderTypeOf, splitBoardOrders } from './orderBoard';
import { applyPosKeypad } from './posKeypad';
import './css/Order.css';

const BATCH_ACTIONS = [
  { id: 'accept', label: '批次接受', status: 'accepted', from: ['pending'] },
  { id: 'reject', label: '批次婉拒', status: 'rejected', from: ['pending'], confirm: true },
  { id: 'complete', label: '批次完成', status: 'completed', from: ['accepted', 'making'] },
];

const ORDER_TABS = [
  { id: 'pending', label: '新訂單' },
  { id: 'accepted', label: '製作中' },
  { id: 'completed', label: '已完成' },
  { id: 'rejected', label: '已拒絕' },
  { id: 'cancelled', label: '已取消' },
];

// 桌機看板只把歷史狀態收成次要分頁
const SECONDARY_TABS = ORDER_TABS.filter((tab) =>
  tab.id === 'completed' || tab.id === 'rejected' || tab.id === 'cancelled');

// 手機單欄分頁版面的最大寬度；桌機（≥960px）顯示雙欄看板
const MOBILE_LAYOUT_QUERY = '(max-width: 959px)';

function detectMobileLayout() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(MOBILE_LAYOUT_QUERY).matches;
}

const TYPE_FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'dine-in', label: '🍽️ 內用' },
  { id: 'takeout', label: '🥡 外帶' },
];

const PAYMENT_METHODS = [
  { id: 'cash', label: '💵 現金' },
  { id: 'epay', label: '📱 電子支付' },
  { id: 'card', label: '💳 信用卡' },
];

// 常見紙鈔面額，僅作為找零捷徑
const QUICK_BILLS = [100, 500, 1000, 2000];

// 螢幕數字鍵盤：3 欄 × 4 列
const POS_KEYPAD_ROWS = [
  ['7', '8', '9'],
  ['4', '5', '6'],
  ['1', '2', '3'],
  ['00', '0', 'backspace'],
];

function keypadLabel(key) {
  return key === 'backspace' ? '⌫' : key;
}

function keypadAriaLabel(key) {
  if (key === 'backspace') return '刪除最後一位';
  if (key === '00') return '輸入 00';
  return `輸入 ${key}`;
}

function formatSyncTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

function PaymentPage({ order, orderType, phase, onBack, onConfirm }) {
  const [method, setMethod] = useState('cash');
  const [received, setReceived] = useState('');
  const total = Number(order.totalPrice || 0);
  const cashValue = received === '' ? (total === 0 ? 0 : NaN) : Number(received);
  const cashValid = Number.isFinite(cashValue) && cashValue >= total;
  const change = cashValid ? cashValue - total : 0;
  const submitting = phase === 'submitting';
  const canConfirm = !submitting && (method !== 'cash' || cashValid);
  const methodLabel = PAYMENT_METHODS.find((item) => item.id === method)?.label || method;
  const quickAmounts = [total, ...QUICK_BILLS.filter((bill) => bill > total)].slice(0, 4);

  // 不自動 focus 實收金額，避免手機系統鍵盤彈出蓋住螢幕數字鍵盤。
  if (phase === 'done') {
    return (
      <section className="owner-panel payment-page">
        <div className="payment-success" role="status">
          <div className="payment-success-icon" aria-hidden="true">✓</div>
          <h2>收款完成 ✓</h2>
          <p>付款方式：{methodLabel}</p>
          {method === 'cash' && (
            <p className="payment-success-change">找零 NT$ {change}</p>
          )}
          <p>總金額 NT$ {total}</p>
          <button
            type="button"
            className="payment-confirm-button"
            onClick={onBack}
          >
            完成，回訂單列表
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="owner-panel payment-page">
      <div className="owner-panel-heading">
        <h2>💳 收款結帳</h2>
        <button type="button" onClick={onBack} disabled={submitting}>
          ← 返回訂單
        </button>
      </div>

      <div className="payment-layout">
        <div className="payment-summary">
          <div className="payment-summary-heading">
            <h3>{formatOrderNo(order)}</h3>
            <span className={`order-type-badge ${orderType}`}>
              {orderType === 'takeout' ? '外帶' : '內用'}
            </span>
            {order.parentOrderId && (
              <span className="order-parent-badge">
                外帶子單 · 主單 {shortOrderId(order.parentOrderId)}
              </span>
            )}
          </div>

          {orderType === 'takeout' ? (
            <p>
              取餐識別：<b>{order.pickupRef || '未填寫'}</b>
              {order.pickupNo && (
                <span className="order-pickup-no">取餐序號 {order.pickupNo}</span>
              )}
            </p>
          ) : (
            <p>桌號：{order.tableId || order.seat}</p>
          )}

          <div className="order-items">
            {order.items.map((item, index) => (
              <p className="order-item-row" key={`${order.orderId}-${item.id}-${index}`}>
                <span className="order-item-text">
                  {item.name} × {item.qty}
                  {item.note && <span className="order-item-note">（備註：{item.note}）</span>}
                </span>
                <span className="order-item-price">NT$ {item.subtotal}</span>
              </p>
            ))}
          </div>

          {order.orderNote && (
            <p className="order-order-note">整筆備註：{order.orderNote}</p>
          )}

          <p className="payment-total">
            總金額
            <b>NT$ {total}</b>
          </p>
        </div>

        <div className="payment-controls">
          <div className="payment-methods" role="radiogroup" aria-label="付款方式">
            <p className="payment-section-label">付款方式</p>
            <div className="payment-method-chips">
              {PAYMENT_METHODS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={method === item.id}
                  className={`payment-method-chip${method === item.id ? ' active' : ''}`}
                  disabled={submitting}
                  onClick={() => setMethod(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {method === 'cash' ? (
            <div className="payment-cash">
              <div className="payment-cash-header">
                <label htmlFor="payment-cash-received">實收金額（NT$）</label>
                <button
                  type="button"
                  className="pos-keypad-clear"
                  disabled={submitting}
                  aria-label="清除實收金額"
                  onClick={() => setReceived((value) => applyPosKeypad(value, 'clear'))}
                >
                  清除
                </button>
              </div>
              <input
                id="payment-cash-received"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                maxLength={7}
                value={received}
                disabled={submitting}
                placeholder={total > 0 ? `至少 ${total}` : '0'}
                onChange={(event) => setReceived(event.target.value.replace(/\D/g, '').slice(0, 7))}
              />
              <div className="pos-keypad-box">
                <div className="pos-keypad" role="group" aria-label="螢幕數字鍵盤">
                  {POS_KEYPAD_ROWS.map((row) =>
                    row.map((key) => (
                      <button
                        key={key}
                        type="button"
                        className={`pos-keypad-key${key === 'backspace' ? ' pos-keypad-backspace' : ''}`}
                        disabled={submitting}
                        aria-label={keypadAriaLabel(key)}
                        onClick={() => setReceived((value) => applyPosKeypad(value, key))}
                      >
                        {keypadLabel(key)}
                      </button>
                    )),
                  )}
                </div>
              </div>
              <div className="payment-quick-amounts">
                {quickAmounts.map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    className="payment-quick-button"
                    disabled={submitting}
                    onClick={() => setReceived(String(amount))}
                  >
                    {amount === total ? `剛好 NT$ ${amount}` : `NT$ ${amount}`}
                  </button>
                ))}
              </div>
              {Number.isFinite(cashValue) && cashValue < total ? (
                <p className="payment-error" role="alert">
                  實收金額不足，還差 NT$ {total - cashValue}
                </p>
              ) : cashValid ? (
                <p className="payment-change">
                  找零 NT$ <b>{change}</b>
                </p>
              ) : null}
            </div>
          ) : (
            <p className="payment-hint">
              {method === 'epay'
                ? '請顧客完成掃碼付款後，按「確認收款」。'
                : '請顧客完成刷卡後，按「確認收款」。'}
            </p>
          )}

          {phase === 'error' && (
            <p className="payment-error" role="alert">
              收款失敗，請確認連線後再試一次。
            </p>
          )}

          <button
            type="button"
            className="payment-confirm-button"
            disabled={!canConfirm}
            onClick={onConfirm}
          >
            {submitting ? '收款中…' : '確認收款'}
          </button>
        </div>
      </div>
    </section>
  );
}

export default function Order({
  orders,
  refreshOrders,
  refreshing = false,
  lastSyncedAt = null,
  statusNames,
  busyOrder,
  updateStatus,
  updatePayment,
  typeFilter = 'all',
  setTypeFilter,
}) {
  // 版面：手機（<960px）走原本單欄分頁；桌機預設 'board' 雙欄看板，次要分頁為各歷史狀態
  const [isMobile, setIsMobile] = useState(detectMobileLayout);
  const [activeOrderTab, setActiveOrderTab] = useState(() => (isMobile ? 'pending' : 'board'));
  const [payingOrderId, setPayingOrderId] = useState(null);
  // 是否已送出收款：搭配 orders / busyOrder 推導付款頁狀態，不需額外 effect
  const [submitted, setSubmitted] = useState(false);
  const [payFailed, setPayFailed] = useState(false);
  const [printedNotice, setPrintedNotice] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchMessage, setBatchMessage] = useState('');
  const [printQueue, setPrintQueue] = useState([]);
  const seenOrderIdsRef = useRef(null);
  const safeTypeFilter = typeFilter || 'all';

  // 視窗縮放跨過 960px 時切換版面，並清空只屬於原版面的選取與批次訊息
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mql = window.matchMedia(MOBILE_LAYOUT_QUERY);
    const onChange = (event) => {
      setIsMobile(event.matches);
      setActiveOrderTab(event.matches ? 'pending' : 'board');
      setSelectedIds([]);
      setBatchMessage('');
    };
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  const payingOrder = payingOrderId
    ? orders.find((order) => order.orderId === payingOrderId) || null
    : null;

  let payPhase = 'idle';
  if (payFailed) payPhase = 'error';
  else if (submitted && payingOrder) {
    if (isPaidOrder(payingOrder)) payPhase = 'done';
    else if (busyOrder === payingOrderId) payPhase = 'submitting';
    else payPhase = 'error';
  }

  function openPayment(order) {
    setSubmitted(false);
    setPayFailed(false);
    setPayingOrderId(order.orderId);
  }

  function closePayment() {
    setPayingOrderId(null);
    setSubmitted(false);
    setPayFailed(false);
  }

  // 後台已不真的開列印對話框，只顯示「已列印」toast；每則新提示都重新計時 3.5 秒。
  const notifyPrinted = useCallback((ordersOrIds) => {
    const list = Array.isArray(ordersOrIds) ? ordersOrIds : [ordersOrIds];
    const labels = list
      .map((item) => (typeof item === 'string' ? formatOrderNo({ orderId: item }) : formatOrderNo(item)))
      .filter(Boolean);
    if (labels.length === 0) return;
    // 每次建立新物件，即使同一張單重按也會重新觸發計時 effect。
    setPrintedNotice({ text: `🖨️ 已列印 ${labels.join('、')}` });
  }, []);

  useEffect(() => {
    if (!printedNotice) return undefined;
    const timer = setTimeout(() => setPrintedNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [printedNotice]);

  function handlePrint(order) {
    notifyPrinted([order]);
  }

  const enqueueAutoPrint = useCallback((...orderIds) => {
    if (orderIds.length === 0) return;
    setPrintQueue((previous) => {
      const next = [...previous];
      orderIds.forEach((id) => {
        if (!next.includes(id)) next.push(id);
      });
      return next;
    });
  }, []);

  // 顧客線上付款後訂單一出現就已接受，不會經過店家接受／收款流程，這裡補排自動列印。
  useEffect(() => {
    const { ids, seen } = takeNewAcceptedOrders(seenOrderIdsRef.current, orders);
    seenOrderIdsRef.current = seen;
    if (ids.length > 0) enqueueAutoPrint(...ids);
  }, [orders, enqueueAutoPrint]);

  async function handleAcceptOrder(order) {
    const ok = await updateStatus(order.orderId, 'accepted');
    if (ok) enqueueAutoPrint(order.orderId);
  }

  // 自動列印提示：等 orders 刷新（狀態不再是 pending）才取單，一次把佇列中目前可印的訂單全部取出顯示提示；
  // 遇到 pending 就停、找不到的 id 由 nextPrintableOrder 丟棄。
  useEffect(() => {
    if (printQueue.length === 0) return;
    const printable = [];
    let remaining = printQueue;
    let next = nextPrintableOrder(orders, remaining);
    while (next.order) {
      printable.push(next.order);
      remaining = next.queue;
      next = nextPrintableOrder(orders, remaining);
    }
    /* eslint-disable react-hooks/set-state-in-effect */
    if (remaining.length !== printQueue.length) setPrintQueue(remaining);
    if (printable.length > 0) notifyPrinted(printable);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [orders, printQueue, notifyPrinted]);

  async function confirmPayment() {
    if (!payingOrder || payPhase === 'submitting') return;
    const { orderId, status } = payingOrder;
    setPayFailed(false);
    setSubmitted(true);
    let paid;
    try {
      paid = await updatePayment(orderId, 'PAID');
    } catch (error) {
      console.error('收款失敗：', error);
      paid = false;
    }
    if (paid === false) {
      setPayFailed(true);
      return;
    }
    if (await autoAcceptAfterPayment({ orderId, status }, updateStatus)) {
      enqueueAutoPrint(orderId);
    }
  }

  // 「製作中」分頁同時包含 accepted 與 making，避免 making 訂單在後台消失
  const matchesTab = (order, tabId) => (
    tabId === 'accepted'
      ? (order.status === 'accepted' || order.status === 'making')
      : order.status === tabId
  );

  // 先依取餐方式篩選出目前列表要顯示的訂單範圍
  const typeOrders = safeTypeFilter === 'all'
    ? orders
    : orders.filter((order) => orderTypeOf(order) === safeTypeFilter);

  const boardOrders = splitBoardOrders(orders, safeTypeFilter);

  // 只顯示目前分頁的訂單：其他分頁舊→新，已取消／已完成分頁依付款狀態分組、新→舊
  const filteredOrders = activeOrderTab === 'board'
    ? boardOrders.pending
    : sortOrdersForTab(
      typeOrders.filter((order) => matchesTab(order, activeOrderTab)),
      activeOrderTab,
    );

  // 分頁數量永遠以全部訂單計算，不隨取餐方式篩選變動
  function getOrderCount(status) {
    return orders.filter((order) => matchesTab(order, status)).length;
  }

  // 只在目前可見範圍內選取：桌機看板只有左欄 pending 可選，手機依目前分頁
  const visibleIds = filteredOrders.map((order) => order.orderId);
  const selectedVisibleIds = selectedIds.filter((id) => visibleIds.includes(id));
  const allSelected = visibleIds.length > 0 && selectedVisibleIds.length === visibleIds.length;
  // 批次操作對應目前可見的欄／分頁：桌機看板為 pending，手機為新訂單／製作中分頁
  const batchSourceTab = isMobile ? activeOrderTab : (activeOrderTab === 'board' ? 'pending' : activeOrderTab);
  const isBatchTab = isMobile
    ? activeOrderTab === 'pending' || activeOrderTab === 'accepted'
    : activeOrderTab === 'board';
  const batchActions = isBatchTab
    ? BATCH_ACTIONS.filter((action) => action.from.includes(batchSourceTab))
    : [];

  function changeOrderTab(tabId) {
    // 桌機再點一次目前次要分頁即回到看板
    setActiveOrderTab((current) => (!isMobile && current === tabId ? 'board' : tabId));
    setSelectedIds([]);
    setBatchMessage('');
  }

  function changeTypeFilter(filterId) {
    setTypeFilter?.(filterId);
    setSelectedIds([]);
    setBatchMessage('');
  }

  function toggleOrder(id) {
    if (batchBusy) return;
    setSelectedIds((previous) => {
      const next = new Set(previous.filter((value) => visibleIds.includes(value)));
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return [...next];
    });
  }

  function toggleAll() {
    if (batchBusy) return;
    setSelectedIds(allSelected ? [] : visibleIds);
  }

  async function handleBatchAction(action) {
    if (batchBusy) return;
    const targets = filteredOrders.filter(
      (order) => selectedVisibleIds.includes(order.orderId) && action.from.includes(order.status),
    );
    if (targets.length === 0) return;
    if (action.confirm && !window.confirm(`確定要${action.label} ${targets.length} 筆訂單嗎？`)) return;

    setBatchBusy(true);
    setBatchMessage('');
    try {
      const result = await runBatchStatusUpdate(
        targets.map((order) => order.orderId),
        action.status,
        setOrderStatus,
      );
      if (result.succeeded.length > 0) {
        await refreshOrders();
        if (action.status === 'accepted') enqueueAutoPrint(...result.succeeded);
      }
      if (result.failed.length > 0) {
        // 只保留失敗的訂單被選取，讓店主可直接重試
        setSelectedIds(result.failed.map((item) => item.orderId));
        const failedText = result.failed
          .map((item) => {
            const order = orders.find((entry) => entry.orderId === item.orderId);
            return `${order ? formatOrderNo(order) : item.orderId}（${item.message}）`;
          })
          .join('、');
        setBatchMessage(`${action.label}部分失敗：${failedText}`);
      } else if (!result.skipped) {
        setSelectedIds([]);
      }
    } finally {
      setBatchBusy(false);
    }
  }

  const activeTabLabel = ORDER_TABS.find((tab) => tab.id === activeOrderTab)?.label || '';
  const typeLabel = safeTypeFilter === 'takeout' ? '外帶' : safeTypeFilter === 'dine-in' ? '內用' : '';
  function emptyTextFor(label) {
    if (orders.length === 0) return '目前沒有訂單。請先到顧客端送出一筆訂單。';
    if (typeOrders.length === 0) return `目前沒有${typeLabel}訂單。`;
    return `目前沒有${typeLabel ? `${typeLabel}的` : ''}${label}。`;
  }

  const isBoardView = !isMobile && activeOrderTab === 'board';

  function renderBatchBar() {
    return (
      <div className="batch-bar" role="group" aria-label="批次操作">
        <label className="batch-select-all">
          <input
            type="checkbox"
            checked={allSelected}
            disabled={batchBusy}
            onChange={toggleAll}
            aria-label="全選或取消全選目前訂單"
          />
          全選/取消全選
        </label>
        <span className="batch-count">已選 {selectedVisibleIds.length} 筆</span>
        <div className="batch-actions">
          {batchActions.map((action) => (
            <button
              key={action.id}
              type="button"
              className={`batch-button batch-${action.id}`}
              disabled={batchBusy || selectedVisibleIds.length === 0}
              aria-label={`${action.label}已選取的 ${selectedVisibleIds.length} 筆訂單`}
              onClick={() => handleBatchAction(action)}
            >
              {batchBusy ? `${action.label}中…` : action.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  function renderOrderCard(order, selectable) {
    const orderType = orderTypeOf(order);
    const paid = isPaidOrder(order);
    return (
      <article className="order-card" key={order.orderId}>
        <div className="order-card-heading">
          {selectable && (
            <input
              type="checkbox"
              className="order-select"
              checked={selectedVisibleIds.includes(order.orderId)}
              disabled={batchBusy}
              onChange={() => toggleOrder(order.orderId)}
              aria-label={`選取訂單 ${formatOrderNo(order)}`}
            />
          )}
          <h3>{formatOrderNo(order)}</h3>
          <span className={`order-type-badge ${orderType}`}>
            {orderType === 'takeout' ? '外帶' : '內用'}
          </span>
          {order.parentOrderId && (
            <span className="order-parent-badge">
              外帶子單 · 主單 {shortOrderId(order.parentOrderId)}
            </span>
          )}
        </div>

        {orderType === 'takeout' ? (
          <p>
            取餐識別：<b>{order.pickupRef || '未填寫'}</b>
            {order.pickupNo && (
              <span className="order-pickup-no">取餐序號 {order.pickupNo}</span>
            )}
          </p>
        ) : (
          <p>桌號：{order.tableId || order.seat}</p>
        )}

        <p>
          {orderType === 'takeout'
            ? `${order.pickupType === 'scheduled' ? '預定取餐' : '盡快取餐'}：約 ${order.pickupTime}`
            : `取餐時間：${order.pickupTime}`}
        </p>
        <p>下單時間：{order.createdAt}</p>

        <div className="order-items">
          {order.items.map((item, index) => (
            <p className="order-item-row" key={`${order.orderId}-${item.id}-${index}`}>
              <span className="order-item-text">
                {item.name} × {item.qty}
                {item.note && <span className="order-item-note">（備註：{item.note}）</span>}
              </span>
              <span className="order-item-price">NT$ {item.subtotal}</span>
            </p>
          ))}
        </div>

        {order.orderNote && (
          <p className="order-order-note">整筆備註：{order.orderNote}</p>
        )}

        <p className="order-total">
          總金額：NT$ {order.totalPrice}
        </p>

        <p>
          狀態：{statusNames[order.status] || order.status}
        </p>
        <p>
          付款狀態：{paid ? '已付款' : '未付款'}
        </p>

        <div className={`order-actions${order.status === 'pending' ? ' is-pending' : ''}`}>
          {paid ? (
            <button
              type="button"
              className="pay-action"
              disabled={busyOrder === order.orderId}
              onClick={() => updatePayment(order.orderId, 'UNPAID')}
            >
              改為未付款
            </button>
          ) : (
            <button
              type="button"
              className="pay-button pay-action"
              disabled={busyOrder === order.orderId}
              onClick={() => openPayment(order)}
            >
              💳 結帳
            </button>
          )}

          {/* pending 卡片接受訂單時已自動列印，不再顯示列印鈕 */}
          {order.status !== 'pending' && (
            <button
              type="button"
              className="print-button"
              onClick={() => handlePrint(order)}
            >
              🖨️ 列印單
            </button>
          )}

          {order.status === 'pending' && (
            <>
              {/* 結帳鈕獨占整列在上方，接受/拒絕同列並以分隔線隔開，降低誤觸 */}
              <span className="order-actions-divider" aria-hidden="true" />
              <button
                type="button"
                disabled={busyOrder === order.orderId}
                className="accept-button"
                onClick={() => handleAcceptOrder(order)}
              >
                接受訂單
              </button>

              <button
                type="button"
                disabled={busyOrder === order.orderId}
                className="reject-button"
                onClick={() => {
                  if (!window.confirm(`確定要拒絕訂單 ${formatOrderNo(order)} 嗎？`)) return;
                  updateStatus(order.orderId, 'rejected');
                }}
              >
                拒絕訂單
              </button>
            </>
          )}

          {(order.status === 'accepted' || order.status === 'making') && (
            <button
              type="button"
              disabled={busyOrder === order.orderId}
              className="complete-button"
              onClick={() =>
                updateStatus(order.orderId, 'completed')
              }
            >
              完成訂單
            </button>
          )}
        </div>
      </article>
    );
  }

  const typeFilterButtons = (
    <div className="owner-order-filters" role="group" aria-label="依取餐方式篩選">
      {TYPE_FILTERS.map((filter) => (
        <button
          key={filter.id}
          type="button"
          className={safeTypeFilter === filter.id ? 'active' : ''}
          onClick={() => changeTypeFilter(filter.id)}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );

  const batchMessageBlock = batchMessage && (
    <p className="batch-message" role="alert">
      {batchMessage}
    </p>
  );

  // 列印提示固定在畫面下方，收款頁（含完成畫面）與列表都要看得到
  const printedToast = printedNotice && (
    <div className="printed-toast" role="status" aria-live="polite">
      {printedNotice.text}
    </div>
  );

  if (payingOrder) {
    return (
      <>
        <PaymentPage
          key={payingOrder.orderId}
          order={payingOrder}
          orderType={orderTypeOf(payingOrder)}
          phase={payPhase}
          onBack={closePayment}
          onConfirm={confirmPayment}
        />
        {printedToast}
      </>
    );
  }

  return (
    <section className={`owner-panel order-panel ${isMobile ? 'order-layout-mobile' : 'order-layout-desktop'}`}>
      <div className="owner-panel-heading">
        <h2>
          顧客訂單
          <span className="owner-heading-note">全部歷史訂單</span>
        </h2>

        <div className="order-refresh">
          <button type="button" onClick={refreshOrders} disabled={refreshing}>
            {refreshing ? '更新中…' : '重新讀取'}
          </button>
          {lastSyncedAt && formatSyncTime(lastSyncedAt) && (
            <span className="order-synced-at">已更新 {formatSyncTime(lastSyncedAt)}</span>
          )}
        </div>
      </div>

      {/* 狀態分頁與取餐方式篩選同一列；桌機只留歷史次要分頁，手機保留全部分頁 */}
      <div className="owner-order-filter-bar">
        {isMobile ? (
          <nav className="owner-tabs owner-order-status-tabs">
            {ORDER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={activeOrderTab === tab.id ? 'active' : ''}
                onClick={() => changeOrderTab(tab.id)}
              >
                {tab.label}（{getOrderCount(tab.id)}）
              </button>
            ))}
          </nav>
        ) : (
          <nav className="owner-tabs owner-order-status-tabs owner-order-secondary-tabs" aria-label="歷史訂單">
            {SECONDARY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={activeOrderTab === tab.id ? 'active' : ''}
                onClick={() => changeOrderTab(tab.id)}
              >
                {tab.label}（{getOrderCount(tab.id)}）
              </button>
            ))}
          </nav>
        )}

        {typeFilterButtons}
      </div>

      {isBoardView ? (
        /* 桌機主要視圖：左新訂單（pending）、右製作中（accepted/making）雙欄看板 */
        <div className="order-board">
          <section className="order-board-column order-board-column-pending" aria-label="新訂單">
            <div className="order-board-column-heading">
              <h3>新訂單</h3>
              <span className="order-board-count">{boardOrders.pending.length} 筆</span>
            </div>
            {boardOrders.pending.length === 0 ? (
              <p className="empty-message">{emptyTextFor('新訂單')}</p>
            ) : (
              <>
                {renderBatchBar()}
                {batchMessageBlock}
                <div className="order-list">
                  {boardOrders.pending.map((order) => renderOrderCard(order, true))}
                </div>
              </>
            )}
          </section>

          <section className="order-board-column order-board-column-preparing" aria-label="製作中">
            <div className="order-board-column-heading">
              <h3>製作中</h3>
              <span className="order-board-count">{boardOrders.preparing.length} 筆</span>
            </div>
            {boardOrders.preparing.length === 0 ? (
              <p className="empty-message">{emptyTextFor('製作中')}</p>
            ) : (
              <div className="order-list">
                {boardOrders.preparing.map((order) => renderOrderCard(order, false))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <>
          {!isMobile && (
            <div className="order-list-back-row">
              <button
                type="button"
                className="order-back-button"
                onClick={() => changeOrderTab('board')}
              >
                ← 回到看板
              </button>
            </div>
          )}

          {/* 目前分頁的訂單 */}
          {filteredOrders.length === 0 ? (
            <p className="empty-message">{emptyTextFor(activeTabLabel)}</p>
          ) : (
            <>
              {isBatchTab && renderBatchBar()}
              {batchMessageBlock}

              <div className={`order-list${isMobile ? '' : ' order-list-view'}`}>
                {filteredOrders.map((order) => renderOrderCard(order, isBatchTab))}
              </div>
            </>
          )}
        </>
      )}

      {printedToast}
    </section>
  );
}
