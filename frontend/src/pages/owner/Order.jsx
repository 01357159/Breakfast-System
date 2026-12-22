import { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { formatOrderNo, isPaidOrder, normalizeOrderType, shortOrderId } from '../../data/orderTypes';
import { setOrderStatus } from '../../data/orderService';
import { runBatchStatusUpdate } from './batchOrderStatus';
import { autoAcceptAfterPayment, nextPrintableOrder, takeNewAcceptedOrders } from './autoPrint';
import { sortOrdersForTab } from './orderSort';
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

// 相容新舊欄位：mode（DINE_IN/TAKEOUT）、orderType（dine-in/takeout）與舊底線寫法。
function orderTypeOf(order) {
  const raw = order.mode || order.orderType;
  const normalized = String(raw || '').toLowerCase().replace(/_/g, '-');
  if (normalized === 'take-out') return 'takeout';
  return normalizeOrderType(raw);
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
            <p key={`${order.orderId}-${item.id}-${index}`}>
              {item.name} × {item.qty}
              {item.note && <span className="order-item-note">（備註：{item.note}）</span>}
              {' — '}
              NT$ {item.subtotal}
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
          <label htmlFor="payment-cash-received">實收金額（NT$）</label>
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
            <div className="pos-keypad-toolbar">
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
  // 目前選取的訂單分頁
  const [activeOrderTab, setActiveOrderTab] = useState('pending');
  const [payingOrderId, setPayingOrderId] = useState(null);
  // 是否已送出收款：搭配 orders / busyOrder 推導付款頁狀態，不需額外 effect
  const [submitted, setSubmitted] = useState(false);
  const [payFailed, setPayFailed] = useState(false);
  const [printOrder, setPrintOrder] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchMessage, setBatchMessage] = useState('');
  const [printQueue, setPrintQueue] = useState([]);
  const printingRef = useRef(false);
  const seenOrderIdsRef = useRef(null);
  const safeTypeFilter = typeFilter || 'all';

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

  // 列印廚房出單：先讓 portal 內容上版面，再呼叫瀏覽器列印；afterprint 後清掉狀態。
  useEffect(() => {
    if (!printOrder) return undefined;
    document.body.classList.add('order-printing');
    const finish = () => {
      document.body.classList.remove('order-printing');
      printingRef.current = false;
      setPrintOrder(null);
    };
    window.addEventListener('afterprint', finish);
    const frame = requestAnimationFrame(() => window.print());
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('afterprint', finish);
      document.body.classList.remove('order-printing');
    };
  }, [printOrder]);

  function handlePrint(order) {
    if (printingRef.current) return;
    printingRef.current = true;
    setPrintOrder(order);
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

  // 接受後自動印廚房單：等 orders 刷新（拿到 pickupNo、狀態不再是 pending）才印；
  // 印完由 printOrder effect 清掉狀態後，這裡再處理佇列下一筆。
  useEffect(() => {
    if (printOrder || printingRef.current || printQueue.length === 0) return;
    const next = nextPrintableOrder(orders, printQueue);
    // 佇列推進必須等 orders 刷新後才能拿到 pickupNo，再交給既有列印 effect。
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (next.queue.length !== printQueue.length) setPrintQueue(next.queue);
    if (next.order) {
      printingRef.current = true;
      setPrintOrder(next.order);
    }
  }, [orders, printQueue, printOrder]);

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

  // 只顯示目前分頁的訂單：其他分頁舊→新，已取消／已完成分頁依付款狀態分組、新→舊
  const filteredOrders = sortOrdersForTab(
    typeOrders.filter((order) => matchesTab(order, activeOrderTab)),
    activeOrderTab,
  );

  // 分頁數量永遠以全部訂單計算，不隨取餐方式篩選變動
  function getOrderCount(status) {
    return orders.filter((order) => matchesTab(order, status)).length;
  }

  // 只在目前分頁的訂單範圍內選取，切換分頁或篩選時清空
  const visibleIds = filteredOrders.map((order) => order.orderId);
  const selectedVisibleIds = selectedIds.filter((id) => visibleIds.includes(id));
  const allSelected = visibleIds.length > 0 && selectedVisibleIds.length === visibleIds.length;
  // 只有新訂單與製作中分頁提供批次操作，其他分頁不顯示勾選框
  const isBatchTab = activeOrderTab === 'pending' || activeOrderTab === 'accepted';
  const batchActions = BATCH_ACTIONS.filter((action) => action.from.includes(activeOrderTab));

  function changeOrderTab(tabId) {
    setActiveOrderTab(tabId);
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
  const emptyText = orders.length === 0
    ? '目前沒有訂單。請先到顧客端送出一筆訂單。'
    : typeOrders.length === 0
      ? `目前沒有${typeLabel}訂單。`
      : `目前沒有${typeLabel ? `${typeLabel}的` : ''}${activeTabLabel}。`;

  // 廚房單列印 portal 抽到最外層，讓收款頁（含完成畫面）觸發自動列印時也印得到
  const printPortal = printOrder && createPortal(
    <div className="order-print-sheet">
      <div className="order-print-head">
        <span className="order-print-no">{formatOrderNo(printOrder)}</span>
        <span className="order-print-type">
          {orderTypeOf(printOrder) === 'takeout' ? '外帶' : '內用'}
        </span>
      </div>
      <div className="order-print-meta">
        {orderTypeOf(printOrder) === 'takeout' ? (
          <>
            <p>取餐識別：<b>{printOrder.pickupRef || '未填寫'}</b></p>
            {printOrder.pickupNo && <p>取餐序號：<b>{printOrder.pickupNo}</b></p>}
            <p>
              {printOrder.pickupType === 'scheduled' ? '預定取餐' : '盡快取餐'}：
              {printOrder.pickupTime}
            </p>
          </>
        ) : (
          <>
            <p>桌號：<b>{printOrder.tableId || printOrder.seat}</b></p>
            <p>取餐時間：{printOrder.pickupTime}</p>
          </>
        )}
        <p>下單時間：{printOrder.createdAt}</p>
        <p>付款狀態：{isPaidOrder(printOrder) ? '已付款' : '未付款'}</p>
      </div>
      <ul className="order-print-items">
        {printOrder.items.map((item, index) => (
          <li key={`print-${printOrder.orderId}-${item.id}-${index}`} className="order-print-item">
            <span className="order-print-item-name">
              {item.name} × {item.qty}
              {item.note && <span className="order-print-item-note">（備註：{item.note}）</span>}
            </span>
            <span className="order-print-item-subtotal">NT$ {item.subtotal}</span>
          </li>
        ))}
      </ul>
      {printOrder.orderNote && (
        <p className="order-print-note">整筆備註：{printOrder.orderNote}</p>
      )}
      <p className="order-print-total">總金額 NT$ {printOrder.totalPrice}</p>
    </div>,
    document.body,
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
        {printPortal}
      </>
    );
  }

  return (
    <section className="owner-panel">
      <div className="owner-panel-heading">
        <h2>顧客訂單</h2>

        <div className="order-refresh">
          <button type="button" onClick={refreshOrders} disabled={refreshing}>
            {refreshing ? '更新中…' : '重新讀取'}
          </button>
          {lastSyncedAt && formatSyncTime(lastSyncedAt) && (
            <span className="order-synced-at">已更新 {formatSyncTime(lastSyncedAt)}</span>
          )}
        </div>
      </div>

      {/* 訂單狀態分頁與取餐方式篩選同一列，窄螢幕換行 */}
      <div className="owner-order-filter-bar">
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
      </div>

      {/* 目前分頁的訂單 */}
      {filteredOrders.length === 0 ? (
        <p className="empty-message">{emptyText}</p>
      ) : (
        <>
          {isBatchTab && (
            <div className="batch-bar" role="group" aria-label="批次操作">
              <label className="batch-select-all">
                <input
                  type="checkbox"
                  checked={allSelected}
                  disabled={batchBusy}
                  onChange={toggleAll}
                  aria-label="全選或取消全選目前分頁訂單"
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
          )}

          {batchMessage && (
            <p className="batch-message" role="alert">
              {batchMessage}
            </p>
          )}

          {filteredOrders.map((order) => {
            const orderType = orderTypeOf(order);
            const paid = isPaidOrder(order);
            return (
              <article className="order-card" key={order.orderId}>
                <div className="order-card-heading">
                  {isBatchTab && (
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

              <div className="order-callout">
                {orderType === 'takeout' && order.pickupNo
                  ? `取餐序號 ${order.pickupNo}${order.pickupRef ? ` · ${order.pickupRef}` : ''}`
                  : `${formatOrderNo(order)}${order.pickupRef ? ` · ${order.pickupRef}` : ''}`}
              </div>

              <p>
                {orderType === 'takeout'
                  ? `${order.pickupType === 'scheduled' ? '預定取餐' : '盡快取餐'}：約 ${order.pickupTime}`
                  : `取餐時間：${order.pickupTime}`}
              </p>
              <p>下單時間：{order.createdAt}</p>

              <div className="order-items">
                {order.items.map((item, index) => (
                  <p key={`${order.orderId}-${item.id}-${index}`}>
                    {item.name} × {item.qty}
                    {item.note && <span className="order-item-note">（備註：{item.note}）</span>}
                    {' — '}
                    NT$ {item.subtotal}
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

              <div className="order-actions">
                <button
                  type="button"
                  className="print-button"
                  disabled={printOrder != null}
                  onClick={() => handlePrint(order)}
                >
                  🖨️ 列印單
                </button>

                {paid ? (
                  <button
                    type="button"
                    disabled={busyOrder === order.orderId}
                    onClick={() => updatePayment(order.orderId, 'UNPAID')}
                  >
                    改為未付款
                  </button>
                ) : (
                  <button
                    type="button"
                    className="pay-button"
                    disabled={busyOrder === order.orderId}
                    onClick={() => openPayment(order)}
                  >
                    💳 結帳
                  </button>
                )}

                {order.status === 'pending' && (
                  <>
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
                      onClick={() =>
                        updateStatus(order.orderId, 'rejected')
                      }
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
        })}
        </>
      )}

      {printPortal}
    </section>
  );
}
