import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AuthControls from '../../auth/AuthControls';
import { useAuth } from '../../auth/authContext';
import { ORDER_TYPE, TAKEOUT_SEAT, normalizeOrderType, formatOrderNo } from '../../data/orderTypes';
import { getMenu, prepareMenuItems } from '../../data/menuData';
import { getRemoteMenu } from '../../data/menuService';
import { myOrders } from '../../data/orderService';
import { readRecentOrders, addRecentOrders, buildReorderCart, saveReorderCart, readSavedCartCount } from '../../data/orderHistory';
import { buildCustomerQuery, homeCustomerQuery } from '../../data/customerNav';
import './css/Home.css';

async function loadMenuForReorder() {
  try {
    const remote = await getRemoteMenu();
    if (Array.isArray(remote) && remote.length > 0) return prepareMenuItems(remote);
  } catch { /* 未設定 Supabase 或連線失敗時退回本機菜單 */ }
  return prepareMenuItems(getMenu());
}

export default function Home() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const auth = useAuth();
  const [recentOrders, setRecentOrders] = useState(readRecentOrders);

  // 已登入顧客抓取雲端已完成訂單，讓最近訂單在換裝置後也能顯示。
  const authUser = auth?.user || null;
  const authIsCustomer = Boolean(auth?.isCustomer);
  const authError = auth?.error || '';
  const authLoading = Boolean(auth?.loading);
  // 最近訂單僅供已登入顧客檢視；未登入、載入中或有驗證錯誤時不顯示。
  const showRecentOrders = Boolean(authUser && authIsCustomer && !authError && !authLoading);
  useEffect(() => {
    if (!authUser || !authIsCustomer || authError) return undefined;
    let alive = true;
    myOrders()
      .then((list) => { if (alive) setRecentOrders(addRecentOrders(list)); })
      .catch(() => {});
    return () => { alive = false; };
  }, [authUser, authIsCustomer, authError]);

  // QR Code 會帶入 mode（桌邊碼為 dine-in、外帶碼為 takeout），此時不再顯示選單讓顧客自行切換
  const qrMode = searchParams.get('mode') || searchParams.get('type');
  const isLockedByQr = Boolean(qrMode || searchParams.get('tableId'));
  const seatNumber = searchParams.get('seat') || 'A-00';
  const [orderType, setOrderType] = useState(normalizeOrderType(qrMode));

  const isTakeout = orderType === ORDER_TYPE.TAKEOUT;

  const buildQuery = (extra = {}) => (
    buildCustomerQuery(homeCustomerQuery({ seat: seatNumber, orderType }), extra).toString()
  );

  const logoClickTimes = useRef([]);
  const handleLogoClick = () => {
    const now = Date.now();
    const recent = logoClickTimes.current.filter((t) => now - t < 3000);
    recent.push(now);
    logoClickTimes.current = recent;
    if (recent.length >= 5) {
      logoClickTimes.current = [];
      navigate('/admin/dashboard');
    }
  };

  const handleStartOrder = () => {
    navigate(`/customer/menu?${buildQuery()}`);
  };

  const handleReorder = async (order) => {
    const menu = await loadMenuForReorder();
    const { cart, skipped } = buildReorderCart(order, menu);
    const skippedMessage = skipped.length > 0
      ? `以下品項已下架或售完，已略過：${skipped.join('、')}`
      : '';
    if (Object.keys(cart).length === 0) {
      window.alert(skippedMessage || '目前沒有可再點的品項。');
      return;
    }

    const reorderType = normalizeOrderType(order.orderType);
    const isReorderTakeout = reorderType === ORDER_TYPE.TAKEOUT;
    // 內用一律使用目前 QR／頁面的桌號，避免送到歷史訂單的舊桌；外帶沿用歷史取餐識別。
    const reorderSeat = isReorderTakeout ? TAKEOUT_SEAT : seatNumber;
    const existingCount = readSavedCartCount({ orderType: reorderType, seat: reorderSeat });
    if (existingCount > 0 && !window.confirm(
      `購物車已有 ${existingCount} 項餐點，再點一次會覆蓋原本的購物車內容。\n確定要覆蓋嗎？`,
    )) return;
    const saved = saveReorderCart({ orderType: reorderType, seat: reorderSeat, cart });
    if (!saved) {
      window.alert('無法寫入購物車，請重新點選餐點。');
      return;
    }
    if (skippedMessage) window.alert(skippedMessage);

    const params = homeCustomerQuery({
      seat: reorderSeat,
      orderType: reorderType,
      ref: isReorderTakeout ? order.pickupRef : '',
    });
    // 外帶仍保留 seat 參數，與舊版 reorder 連結一致。
    if (!params.get('seat')) params.set('seat', reorderSeat);
    navigate(`/customer/menu?${params.toString()}`);
  };

  return (
    <div className="home-content-wrapper">
      {/* 頂部導覽列 */}
      <div className="home-header">
        <div className="home-brand" onClick={handleLogoClick}>
          <img className="home-logo" src="/logo.png" alt="北寧路早餐店" draggable="false" />
          <div className="home-brand-text">
            <h1 className="home-title">北寧路早餐店</h1>
            <p className="home-subtitle">自助點餐系統</p>
          </div>
        </div>
        <AuthControls compact />
      </div>

      <div className="home-main">
        {/* 非 QR 進入：先選內用／外帶，再顯示目前取餐方式 */}
        {!isLockedByQr && (
          <div className="home-mode-group" role="radiogroup" aria-label="取餐方式">
            <button
              type="button"
              role="radio"
              aria-checked={!isTakeout}
              className={`home-mode-card ${!isTakeout ? 'active' : ''}`}
              onClick={() => setOrderType(ORDER_TYPE.DINE_IN)}
            >
              <span className="home-mode-icon" aria-hidden="true">🍽️</span>
              <span className="home-mode-text">
                <strong>內用</strong>
                <small>桌號 {seatNumber}</small>
              </span>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={isTakeout}
              className={`home-mode-card ${isTakeout ? 'active' : ''}`}
              onClick={() => setOrderType(ORDER_TYPE.TAKEOUT)}
            >
              <span className="home-mode-icon" aria-hidden="true">🥡</span>
              <span className="home-mode-text">
                <strong>外帶</strong>
                <small>到店取餐</small>
              </span>
            </button>
          </div>
        )}

        {/* QR Code 進入：只顯示放大的桌號或外帶標示；自行選擇時則與切換卡並列顯示 */}
        <div className={`home-hero ${isTakeout ? 'takeout' : 'dine-in'} ${isLockedByQr ? '' : 'compact'}`}>
          <span className="home-hero-label">{isTakeout ? '外帶取餐' : '內用桌號'}</span>
          <span className="home-hero-value">{isTakeout ? '🥡' : seatNumber}</span>
          {isTakeout && <span className="home-hero-hint">結帳時填寫取餐識別</span>}
        </div>

        {showRecentOrders && recentOrders.length > 0 && (
          <div className="home-recent">
            <h2 className="home-recent-title">最近訂單</h2>
            <ul className="home-recent-list">
              {recentOrders.slice(0, 1).map((order) => (
                <li key={order.orderId} className="home-recent-item">
                  <div className="home-recent-info">
                    <span className="home-recent-meta">
                      {formatOrderNo(order)} · {order.createdDate || order.createdAt}
                      {order.createdAt && order.createdDate ? ` ${order.createdAt}` : ''}
                    </span>
                    <span className="home-recent-items">
                      {(Array.isArray(order.items) ? order.items : [])
                        .map((it) => `${it.name} × ${it.qty}`).join('、')}
                    </span>
                    <span className="home-recent-total">NT$ {order.totalPrice}</span>
                  </div>
                  <button
                    type="button"
                    className="home-reorder-btn"
                    onClick={() => handleReorder(order)}
                  >
                    再點一次
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="home-footer">
        <button
          onClick={handleStartOrder}
          className="home-start-btn"
        >
          {isTakeout ? '外帶點餐 ➔' : '內用點餐 ➔'}
        </button>
        <button
          className="home-reviews-btn"
          onClick={() => navigate(`/customer/reviews?${buildQuery()}`)}
        >
          ★ 查看顧客評價
        </button>
      </div>
    </div>
  );
}
