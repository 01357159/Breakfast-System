import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { customerOrders, myOrders } from '../../data/orderService';
import { clearGuestCheckoutData } from '../../data/guestCheckout';
import { addRecentOrders } from '../../data/orderHistory';
import { ORDER_MODE, TAKEOUT_SEAT, normalizeMode, normalizeOrderType } from '../../data/orderTypes';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../auth/authContext';
import {
  NOTIFY_KEY,
  buildOrderNotification,
  decideNotifyToggle,
  getNotificationPermission,
  notifyOrderUpdate,
  readNotifyPref,
  requestNotifyPermission,
  unlockNotifyAudio,
} from '../../utils/orderNotify';
import { CustomerOrderContext } from './customerOrderContext';
import './css/OrderToast.css';

// 顧客端共用訂單輪詢與通知：首頁、菜單、評論頁都會收到狀態變更提醒。
export default function CustomerOrderProvider({ children }) {
  const auth = useAuth();
  const [searchParams] = useSearchParams();
  const [orders, setOrders] = useState([]);
  const [ordersError, setOrdersError] = useState('');
  const [notifyEnabled, setNotifyEnabled] = useState(readNotifyPref);
  const [notificationPermission, setNotificationPermission] = useState(getNotificationPermission);
  const [pickupRefOverride, setPickupRefOverride] = useState(null);
  const [orderToast, setOrderToast] = useState(null);
  const notifyRef = useRef(notifyEnabled);
  const prevStatusRef = useRef(new Map());

  const urlType = normalizeOrderType(searchParams.get('type') || searchParams.get('mode'));
  const urlTakeout = normalizeMode(searchParams.get('mode'), urlType) === ORDER_MODE.TAKEOUT;
  const seat = urlTakeout ? TAKEOUT_SEAT : (searchParams.get('seat') || 'A-00');
  const pickupRef = pickupRefOverride ?? (searchParams.get('ref') || '');
  const canUseAccount = Boolean(supabase && auth?.user && !auth?.isOwner && !auth?.error);

  const fetchMergedOrders = useCallback(async () => {
    const fromReceipts = await customerOrders(seat, urlTakeout ? (pickupRef || undefined) : undefined);
    let accountOrders = [];
    if (canUseAccount) {
      try { accountOrders = await myOrders(); }
      catch { /* 帳號訂單暫時失敗時仍顯示收據訂單 */ }
    }
    const list = Array.isArray(fromReceipts) ? fromReceipts : [];
    const seen = new Set(list.map((order) => order?.orderId).filter(Boolean));
    return [...list, ...accountOrders.filter((order) => order?.orderId && !seen.has(order.orderId))];
  }, [seat, urlTakeout, pickupRef, canUseAccount]);

  const recordOrders = useCallback((next) => {
    const previous = prevStatusRef.current;
    next.forEach((order) => {
      if (!order?.orderId) return;
      const before = previous.get(order.orderId);
      if (before && before !== order.status && notifyRef.current) {
        // 提示音一律播；系統通知由 notifyOrderUpdate 依實際 permission 決定，頁內 toast 保底。
        notifyOrderUpdate(order);
        setOrderToast({ ...buildOrderNotification(order), orderId: order.orderId });
      }
      previous.set(order.orderId, order.status);
    });
    // 已完成訂單同步寫入近期訂單，首頁「再點一次」與登入後的跨裝置紀錄都讀得到。
    addRecentOrders(next);
    setOrders(next);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const next = await fetchMergedOrders();
      recordOrders(next);
      setOrdersError('');
      return next;
    } catch (error) {
      setOrdersError(error?.message || '無法讀取訂單紀錄');
      throw error;
    }
  }, [fetchMergedOrders, recordOrders]);

  // 收據毀損時移除本機收據與待確認結帳資料，重新讀取訂單。
  const clearLocalData = useCallback(async () => {
    clearGuestCheckoutData();
    return refresh();
  }, [refresh]);

  // 每 5 秒輪詢；首次載入只建立狀態基準，document.hidden 時暫停。
  useEffect(() => {
    let alive = true;
    let running = false;
    const load = async () => {
      if (running || document.hidden) return;
      running = true;
      try {
        const next = await fetchMergedOrders();
        if (alive) {
          recordOrders(next);
          setOrdersError('');
        }
      } catch (error) {
        // 輪詢失敗保留前一次結果，同時把錯誤交給訂單面板顯示自救入口。
        if (alive) setOrdersError(error?.message || '無法讀取訂單紀錄');
      }
      finally { running = false; }
    };
    load();
    const timer = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [fetchMergedOrders, recordOrders]);

  const syncPermission = useCallback(() => {
    const permission = getNotificationPermission();
    setNotificationPermission(permission);
    return permission;
  }, []);

  // 必須在 user gesture 中先解鎖音訊，再（若尚未決定）要求通知權限。
  const requestNotification = useCallback(async () => {
    unlockNotifyAudio();
    if (getNotificationPermission() !== 'default') return syncPermission();
    const permission = await requestNotifyPermission();
    setNotificationPermission(permission);
    return permission;
  }, [syncPermission]);

  // 使用者可能到瀏覽器網站設定改權限，回到頁面時重新同步。
  useEffect(() => {
    const onFocusOrVisible = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      syncPermission();
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [syncPermission]);

  // 頁內 toast 約 6 秒自動消失；連續更新時計時器會重新起算。
  useEffect(() => {
    if (!orderToast) return undefined;
    const timer = setTimeout(() => setOrderToast(null), 6000);
    return () => clearTimeout(timer);
  }, [orderToast]);

  const persistNotify = useCallback((next) => {
    notifyRef.current = next;
    setNotifyEnabled(next);
    try { localStorage.setItem(NOTIFY_KEY, next ? 'on' : 'off'); } catch { /* 無法儲存仍套用本次設定 */ }
    return next;
  }, []);

  const toggleNotify = useCallback(async () => {
    const permission = getNotificationPermission();
    const decision = decideNotifyToggle({ enabled: notifyRef.current, permission });
    if (decision.action === 'save') {
      if (decision.enabled) unlockNotifyAudio();
      return persistNotify(decision.enabled);
    }
    if (decision.action !== 'request') {
      syncPermission();
      return notifyRef.current;
    }
    const requested = await requestNotification();
    const after = decideNotifyToggle({ enabled: notifyRef.current, permission, requested });
    return after.action === 'save' ? persistNotify(after.enabled) : notifyRef.current;
  }, [persistNotify, requestNotification, syncPermission]);

  return (
    <CustomerOrderContext.Provider value={{
      orders,
      refresh,
      ordersError,
      clearLocalData,
      notifyEnabled,
      notificationPermission,
      requestNotification,
      toggleNotify,
      setPickupRefOverride,
    }}>
      {children}
      {orderToast && (
        <div className="order-toast" role="status" aria-live="polite">
          <div className="order-toast-body">
            <strong className="order-toast-title">{orderToast.title}</strong>
            <span className="order-toast-text">{orderToast.body}</span>
          </div>
          <button
            type="button"
            className="order-toast-close"
            aria-label="關閉通知"
            onClick={() => setOrderToast(null)}
          >
            ✕
          </button>
        </div>
      )}
    </CustomerOrderContext.Provider>
  );
}
