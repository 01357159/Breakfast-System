import { useState } from 'react';
import { isPaidOrder } from '../../data/orderTypes';
import './css/Order.css';

const ORDER_TABS = [
  { id: 'pending', label: '新訂單' },
  { id: 'accepted', label: '製作中' },
  { id: 'completed', label: '已完成' },
  { id: 'rejected', label: '已拒絕' },
  { id: 'cancelled', label: '已取消' },
];

export default function Order({
  orders,
  refreshOrders,
  statusNames,
  busyOrder,
  updateStatus,
  updatePayment,
}) {
  // 目前選取的訂單分頁
  const [activeOrderTab, setActiveOrderTab] = useState('pending');

  // 「製作中」分頁同時包含 accepted 與 making，避免 making 訂單在後台消失
  const matchesTab = (order, tabId) => (
    tabId === 'accepted'
      ? (order.status === 'accepted' || order.status === 'making')
      : order.status === tabId
  );

  // 只顯示目前分頁的訂單，並依下單時間由舊到新排序
  const filteredOrders = orders
    .filter((order) => matchesTab(order, activeOrderTab))
    .reverse()

  // 計算各分頁的訂單數量
  function getOrderCount(status) {
    return orders.filter((order) => matchesTab(order, status)).length;
  }

  return (
    <section className="owner-panel">
      <div className="owner-panel-heading">
        <h2>顧客訂單</h2>

        <button type="button" onClick={refreshOrders}>
          重新讀取
        </button>
      </div>

      {/* 訂單狀態分頁 */}
      <nav className="owner-tabs owner-order-status-tabs">
        {ORDER_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={activeOrderTab === tab.id ? 'active' : ''}
            onClick={() => setActiveOrderTab(tab.id)}
          >
            {tab.label}（{getOrderCount(tab.id)}）
          </button>
        ))}
      </nav>

      {/* 目前分頁的訂單 */}
      {filteredOrders.length === 0 ? (
        <p className="empty-message">
          目前沒有{ORDER_TABS.find(
            (tab) => tab.id === activeOrderTab
          )?.label}。
        </p>
      ) : (
        filteredOrders.map((order) => (
          <article className="order-card" key={order.orderId}>
            <h3>{order.orderId}</h3>

            <p>
              {order.orderType === 'takeout'
                ? `取餐識別：${order.pickupRef || '未填'}`
                : `桌號：${order.tableId || order.seat}`}
            </p>
            {order.orderType === 'takeout' && order.pickupNo && (
              <p className="order-pickup-no">取餐序號：{order.pickupNo}</p>
            )}
            <p>取餐時間：{order.pickupTime}</p>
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
              付款狀態：{isPaidOrder(order) ? '已付款' : '未付款'}
            </p>

            <div className="order-actions">
              <button
                type="button"
                disabled={busyOrder === order.orderId}
                onClick={() =>
                  updatePayment(order.orderId, isPaidOrder(order) ? 'UNPAID' : 'PAID')
                }
              >
                {isPaidOrder(order) ? '改為未付款' : '標記已付款'}
              </button>

              {order.status === 'pending' && (
                <>
                  <button
                    type="button"
                    disabled={busyOrder === order.orderId}
                    className="accept-button"
                    onClick={() =>
                      updateStatus(order.orderId, 'accepted')
                    }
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
        ))
      )}
    </section>
  );
}