import { useState } from 'react';
import { ORDER_TYPE, ORDER_MODE, normalizeOrderType } from '../../data/orderTypes';
import { isItemAvailable, isComboAvailable } from '../../data/menuData';
import { FIRST_SLOT_PAGE, isLowStock, isSlotSelectable } from '../../data/pickupService';
import { parseCartItemKey, findMenuItemByKey, itemDisplayName, itemPriceWithOptions } from '../../data/menuOptions';
import { useEscapeKey } from '../../utils/useEscapeKey';
import './css/CartModal.css';

export default function CartModal({
  isOpen,
  onClose,
  cart,
  menuItems,
  itemNotes = {},
  onItemNoteChange,
  orderNote = '',
  onOrderNoteChange,
  seatNumber,
  orderType = ORDER_TYPE.DINE_IN,
  mode = 'DINE_IN',
  isSubOrder = false,
  mainSummary = null,
  subSummary = null,
  queue = null,
  pickupRef = '',
  onPickupRefChange,
  pickupType = 'ASAP',
  onPickupTypeChange,
  pickupTime = null,
  onPickupTimeChange,
  estimatedReadyAt = null,
  availableSlots = [],
  scheduleLoading = false,
  scheduleError = '',
  onRefreshSchedule,
  onIncrease,
  onDecrease,
  onRemoveItem,
  onCheckout,
  busy = false,
  error = '',
}) {
  const [showAllSlots, setShowAllSlots] = useState(false);
  const [step, setStep] = useState('cart');
  const [paymentMethod, setPaymentMethod] = useState('counter');
  const entries = Object.entries(cart).filter(([key]) =>
    Boolean(findMenuItemByKey(menuItems, key))
  );
  const [stepGuard, setStepGuard] = useState({ isOpen, count: entries.length });
  // 送出中不可用 Esc 關閉，與背景點擊和關閉鈕一致。
  useEscapeKey(onClose, isOpen && !busy);
  const isTakeout = mode === ORDER_MODE.TAKEOUT || normalizeOrderType(orderType) === ORDER_TYPE.TAKEOUT;
  const isScheduled = pickupType === 'SCHEDULED';
  const timeMissing = isTakeout && isScheduled && !pickupTime;

  // 關閉或購物車清空時回到第一步，重新開啟一律從購物車頁開始。
  if (stepGuard.isOpen !== isOpen || stepGuard.count !== entries.length) {
    setStepGuard({ isOpen, count: entries.length });
    if (!isOpen || entries.length === 0) setStep('cart');
  }

  if (!isOpen) return null;

  const currentStep = entries.length === 0 ? 'cart' : step;
  // 售完／下架品項仍列出讓顧客移除，但不計入金額
  const canOrder = item => isItemAvailable(item)
    && (item.category !== 'combo' || isComboAvailable(item, menuItems));
  const availableEntries = entries.filter(([key]) =>
    canOrder(findMenuItemByKey(menuItems, key))
  );
  const hasUnavailable = availableEntries.length !== entries.length;
  const totalQty = availableEntries.reduce((sum, [, qty]) => sum + Number(qty), 0);
  const totalPrice = availableEntries.reduce((sum, [key, qty]) => {
    const item = findMenuItemByKey(menuItems, key);
    return sum + (item ? itemPriceWithOptions(item, parseCartItemKey(key).flavor || '') * qty : 0);
  }, 0);
  const combinedTotal = totalPrice + (subSummary?.total || 0);
  // 已選時段若在預設前幾檔之後（例如排隊貼心推薦），直接展開全部時段讓顧客看得到。
  const selectedBeyondPage = availableSlots.findIndex((slot) => slot.time === pickupTime) >= FIRST_SLOT_PAGE;
  const visibleSlots = showAllSlots || selectedBeyondPage ? availableSlots : availableSlots.slice(0, FIRST_SLOT_PAGE);
  const hasMoreSlots = availableSlots.length > FIRST_SLOT_PAGE;

  const handleNextStep = () => {
    if (busy || hasUnavailable || !totalQty) return;
    setStep('checkout');
  };

  const handleConfirmCheckout = () => {
    if (busy || timeMissing) return;
    onCheckout({ pickupType, pickupTime, pickupRef, paymentMethod });
  };

  const handlePickSlot = (slot) => {
    if (!isSlotSelectable(slot)) return;
    onPickupTypeChange?.('SCHEDULED');
    onPickupTimeChange?.(slot.time);
  };

  const displayTotal = subSummary ? combinedTotal : totalPrice;
  const pickupSummary = isTakeout
    ? `${pickupType === 'SCHEDULED' ? (pickupTime ? `預定 ${pickupTime}` : '尚未選擇時間') : '盡快取餐'}`
    : '內用';

  return (
    <div className="cart-modal-overlay" onClick={busy ? undefined : onClose}>
      <div
        className="cart-modal-content cart-modal-compact"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="cart-modal-header">
          <div className="cart-modal-heading">
            <span className="cart-modal-icon" aria-hidden="true">
              {isTakeout || isSubOrder ? '🥡' : '🍽️'}
            </span>
            <div className="cart-modal-heading-text">
              <h3 id="cart-modal-title">
                {currentStep === 'checkout'
                  ? '最後結帳'
                  : isSubOrder ? '外帶子單' : isTakeout ? '外帶購物車' : '內用購物車'}
              </h3>
              <p>
                {isTakeout
                  ? `取餐識別：${pickupRef.trim() || '未填'}`
                  : `桌號 ${seatNumber}`}
                {totalQty > 0 && ` · ${totalQty} 份`}
              </p>
            </div>
          </div>
          <button className="cart-close-btn" disabled={busy} onClick={onClose} aria-label="✕ 關閉購物車">
            ✕
          </button>
        </header>

        {currentStep === 'cart' ? (
          <>
            <div className="cart-modal-body">
              {entries.length === 0 ? (
                <p className="cart-empty">購物車是空的</p>
              ) : (
                <ul className="cart-items-list">
                  {entries.map(([key, qty]) => {
                    const item = findMenuItemByKey(menuItems, key);
                    const { flavor } = parseCartItemKey(key);
                    const displayName = itemDisplayName(item.name, flavor);
                    const soldOut = !canOrder(item);
                    return (
                      <li key={key} className="cart-modal-item">
                        <div className="cart-item-main">
                          <span className="cart-item-name">{displayName}{soldOut && '（已售完或下架）'}</span>
                          <span className="cart-item-unit">${itemPriceWithOptions(item, flavor)} / 份</span>
                        </div>
                        <div className="cart-item-actions">
                          <div className="qty-control">
                            <button
                              type="button"
                              className="qty-btn"
                              disabled={busy}
                              onClick={() => onDecrease(key)}
                              aria-label={`− 減少 ${displayName}`}
                            >
                              −
                            </button>
                            <span className="qty-num">{qty}</span>
                            <button
                              type="button"
                              className="qty-btn"
                              disabled={busy || soldOut}
                              onClick={() => onIncrease(key)}
                              title={soldOut ? '今日售完' : undefined}
                              aria-label={soldOut ? `＋ ${displayName} 今日售完` : `＋ 增加 ${displayName}`}
                            >
                              ＋
                            </button>
                          </div>
                          <span className="cart-item-subtotal">${itemPriceWithOptions(item, flavor) * qty}</span>
                          <button
                            type="button"
                            className="cart-item-remove"
                            disabled={busy}
                            onClick={() => onRemoveItem(key)}
                            title="移除此品項"
                            aria-label={`✕ 移除 ${displayName}`}
                          >
                            ✕
                          </button>
                        </div>
                        <input
                          type="text"
                          className="cart-note-input"
                          value={itemNotes[key] || ''}
                          maxLength={50}
                          placeholder="餐點備註（例如：加蛋、去冰，最多 50 字）"
                          disabled={busy}
                          onChange={(event) => onItemNoteChange?.(key, event.target.value)}
                          aria-label={`${displayName} 備註`}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="cart-summary">
                <div className="cart-summary-row">
                  <span className="cart-summary-label">小計</span>
                  <b className="cart-summary-price">
                    ${displayTotal}
                  </b>
                </div>

                {(estimatedReadyAt || queue) && (
                  <div className="cart-summary-meta">
                    {estimatedReadyAt && (
                      <span className="cart-meta-chip">⏱ 預估 {estimatedReadyAt}</span>
                    )}
                    {queue && (
                      <span className="cart-meta-chip">
                        👥 前方 {queue.count} 單 · 約 {queue.estimatedMinutes} 分鐘
                      </span>
                    )}
                  </div>
                )}

                {subSummary && (
                  <div className="cart-split">
                    <span>🍽️ 內用 {mainSummary?.count || 0} 份 · ${mainSummary?.total || 0}</span>
                    <span>🥡 外帶 {subSummary.count} 份 · ${subSummary.total}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="cart-checkout-sticky">
              {hasUnavailable && <p role="alert" className="cart-modal-error">請先移除已售完或下架的品項。</p>}
              <button
                className="cart-submit-btn"
                disabled={busy || hasUnavailable || !totalQty}
                onClick={handleNextStep}
              >
                前往結帳 ➔
              </button>
              <p className="cart-footnote">未送出的購物車保留 2 小時</p>
            </div>
          </>
        ) : (
          <>
            <div className="cart-modal-body">
              <div className="cart-step-summary">
                <div className="cart-step-summary-row">
                  <span>取餐方式</span>
                  <b>{pickupSummary}</b>
                </div>
                <div className="cart-step-summary-row">
                  <span>{isTakeout ? '取餐識別' : '桌號'}</span>
                  <b>{isTakeout ? (pickupRef.trim() || '未填') : seatNumber}</b>
                </div>
                <div className="cart-step-summary-row">
                  <span>已選品項</span>
                  <b>{totalQty} 份</b>
                </div>
                {subSummary && (
                  <div className="cart-split">
                    <span>🍽️ 內用 {mainSummary?.count || 0} 份 · ${mainSummary?.total || 0}</span>
                    <span>🥡 外帶 {subSummary.count} 份 · ${subSummary.total}</span>
                  </div>
                )}
                <div className="cart-summary-row cart-step-total">
                  <span className="cart-summary-label">總金額</span>
                  <b className="cart-summary-price">${displayTotal}</b>
                </div>
              </div>

              {isTakeout && (
                <div className="cart-pickup">
                  <input
                    type="text"
                    className="checkout-ref-input"
                    value={pickupRef}
                    maxLength={20}
                    placeholder="取餐識別（稱呼或手機末三碼，選填）"
                    disabled={busy}
                    onChange={(event) => onPickupRefChange?.(event.target.value)}
                  />

                  <div className="cart-pickup-modes">
                    <button
                      type="button"
                      className={!isScheduled ? 'active' : ''}
                      disabled={busy}
                      onClick={() => onPickupTypeChange?.('ASAP')}
                    >
                      盡快取餐{estimatedReadyAt ? `（約 ${estimatedReadyAt}）` : ''}
                    </button>
                    <button
                      type="button"
                      className={isScheduled ? 'active' : ''}
                      disabled={busy}
                      onClick={() => onPickupTypeChange?.('SCHEDULED')}
                    >
                      預定時間
                    </button>
                  </div>

                  {isScheduled && (
                    <>
                      {scheduleError && <p className="checkout-schedule-error" role="alert">{scheduleError}</p>}
                      <div className={`pickup-slot-grid ${showAllSlots ? 'expanded' : ''}`}>
                        {visibleSlots.map((slot) => {
                          const disabled = !isSlotSelectable(slot);
                          const active = pickupTime === slot.time;
                          return (
                            <button
                              type="button"
                              key={slot.time}
                              className={`pickup-slot-btn ${active ? 'active' : ''} ${disabled ? 'soldout' : ''}`}
                              disabled={busy || disabled}
                              onClick={() => handlePickSlot(slot)}
                              aria-pressed={active}
                            >
                              <span className="pickup-slot-time">約 {slot.time}</span>
                              {disabled ? <small>已滿</small> : isLowStock(slot) ? <small className="low-stock">剩少量</small> : null}
                            </button>
                          );
                        })}
                      </div>
                      {hasMoreSlots && (
                        <button
                          type="button"
                          className="pickup-more-btn"
                          disabled={busy}
                          onClick={() => setShowAllSlots((current) => !current)}
                        >
                          {showAllSlots ? '收合時段' : '更多時間'}
                        </button>
                      )}
                      {!scheduleLoading && availableSlots.length === 0 && (
                        <p className="checkout-schedule-empty">目前沒有可選時段。</p>
                      )}
                      {onRefreshSchedule && (
                        <button
                          type="button"
                          className="schedule-refresh-btn"
                          disabled={busy || scheduleLoading}
                          onClick={onRefreshSchedule}
                        >
                          {scheduleLoading ? '更新中…' : '重新整理時間'}
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}

              <div className="cart-order-note">
                <label htmlFor="cart-order-note-input">整筆訂單備註</label>
                <textarea
                  id="cart-order-note-input"
                  className="cart-note-input cart-order-note-input"
                  value={orderNote}
                  maxLength={100}
                  rows={2}
                  placeholder="例如：餐具份數、醬料分開（最多 100 字）"
                  disabled={busy}
                  onChange={(event) => onOrderNoteChange?.(event.target.value)}
                />
              </div>
            </div>

            <div className="cart-checkout-sticky">
              {hasUnavailable && <p role="alert" className="cart-modal-error">請先移除已售完或下架的品項。</p>}
              {!hasUnavailable && error && <p role="alert" className="cart-modal-error">{error}</p>}
              {(isTakeout || isSubOrder) ? (
                <div className="cart-payment-method">
                  <div className="cart-payment-options" role="radiogroup" aria-label="付款方式">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={paymentMethod === 'counter'}
                      className={`cart-payment-option${paymentMethod === 'counter' ? ' active' : ''}`}
                      disabled={busy}
                      onClick={() => setPaymentMethod('counter')}
                    >
                      現場付款（到櫃台結帳）
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={paymentMethod === 'online'}
                      className={`cart-payment-option${paymentMethod === 'online' ? ' active' : ''}`}
                      disabled={busy}
                      onClick={() => setPaymentMethod('online')}
                    >
                      線上付款（模擬）
                    </button>
                  </div>
                  {paymentMethod === 'online' && (
                    <p className="cart-payment-hint">模擬付款：送出後直接標記已付款並接受訂單（展示用，不會真的扣款）</p>
                  )}
                </div>
              ) : (
                <p className="cart-payment-note">付款方式：現場付款（到櫃台結帳）</p>
              )}
              <div className="cart-step-actions">
                <button
                  type="button"
                  className="cart-back-btn"
                  disabled={busy}
                  onClick={() => setStep('cart')}
                >
                  ← 返回購物車
                </button>
                <button
                  className="cart-submit-btn"
                  disabled={busy || timeMissing || hasUnavailable || !totalQty}
                  onClick={handleConfirmCheckout}
                >
                  {busy ? '送出中…' : timeMissing ? '請選擇取餐時間' : '確認送出訂單'}
                </button>
              </div>
              <p className="cart-footnote">未送出的購物車保留 2 小時</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
