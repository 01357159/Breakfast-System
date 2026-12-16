import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { customerOrders, myOrders } from '../../data/orderService';
import { addRecentOrders } from '../../data/orderHistory';
import { ORDER_MODE, TAKEOUT_SEAT, normalizeMode, normalizeOrderType } from '../../data/orderTypes';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../auth/authContext';
import { NOTIFY_KEY, notifyOrderUpdate, readNotifyPref } from '../../utils/orderNotify';
import { CustomerOrderContext } from './customerOrderContext';

// 顧客端共用訂單輪詢與通知：首頁、菜單、評論頁都會收到狀態變更提醒。
export default function CustomerOrderProvider({ children }) {
  const auth = useAuth();
  const [searchParams] = useSearchParams();
  const [orders, setOrders] = useState([]);
  const [notifyEnabled, setNotifyEnabled] = useState(readNotifyPref);
  const [pickupRefOverride, setPickupRefOverride] = useState(null);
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
        notifyOrderUpdate(order);
      }
      previous.set(order.orderId, order.status);
    });
    // 已完成訂單同步寫入近期訂單，首頁「再點一次」與登入後的跨裝置紀錄都讀得到。
    addRecentOrders(next);
    setOrders(next);
  }, []);

  const refresh = useCallback(async () => {
    const next = await fetchMergedOrders();
    recordOrders(next);
    return next;
  }, [fetchMergedOrders, recordOrders]);

  // 每 5 秒輪詢；首次載入只建立狀態基準，document.hidden 時暫停。
  useEffect(() => {
    let alive = true;
    let running = false;
    const load = async () => {
      if (running || document.hidden) return;
      running = true;
      try {
        const next = await fetchMergedOrders();
        if (alive) recordOrders(next);
      } catch { /* 輪詢失敗保留前一次結果，下一輪再試 */ }
      finally { running = false; }
    };
    load();
    const timer = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [fetchMergedOrders, recordOrders]);

  const toggleNotify = useCallback(() => {
    const next = !notifyRef.current;
    notifyRef.current = next;
    setNotifyEnabled(next);
    try { localStorage.setItem(NOTIFY_KEY, next ? 'on' : 'off'); } catch { /* 無法儲存仍套用本次設定 */ }
    if (next && typeof Notification !== 'undefined') {
      try {
        const pending = Notification.requestPermission();
        if (pending && typeof pending.catch === 'function') pending.catch(() => {});
      } catch { /* 舊瀏覽器不支援 Promise 版本時忽略 */ }
    }
    return next;
  }, []);

  return (
    <CustomerOrderContext.Provider value={{
      orders, refresh, notifyEnabled, toggleNotify, setPickupRefOverride,
    }}>
      {children}
    </CustomerOrderContext.Provider>
  );
}
