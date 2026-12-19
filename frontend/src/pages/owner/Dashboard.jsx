import { useEffect, useState } from 'react';
import { MENU_COMBOS } from '../../data/menuData';
import {
  fetchMonthlyReport,
  monthKeyOf,
  shiftMonth,
  formatMonthLabel,
  niceMax,
  isEmptyReport,
} from '../../data/statisticsService';
import './css/Dashboard.css';

const money = (value) => `NT$ ${Number(value || 0).toLocaleString('zh-TW')}`;

function comboName(id) {
  return MENU_COMBOS.find((combo) => String(combo.id) === String(id))?.name || `套餐 #${id}`;
}

// 每日營收長條圖：Y 軸從 0 開始，柱高 = 當日營收 / 軸上限，確保高度與金額成正比。
function RevenueChart({ daily }) {
  const width = 640;
  const height = 230;
  const pad = { left: 64, right: 8, top: 14, bottom: 30 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const axisMax = niceMax(Math.max(0, ...daily.map((day) => day.revenue)));
  const slot = innerW / daily.length;
  const barW = Math.max(2, slot * 0.7);
  const ticks = [0, axisMax / 2, axisMax];
  const yOf = (value) => pad.top + innerH * (1 - value / axisMax);

  return (
    <svg
      className="monthly-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`每日營收長條圖，Y 軸最大值 ${money(axisMax)}`}
    >
      {ticks.map((tick) => (
        <g key={tick}>
          <line className="monthly-grid" x1={pad.left} x2={width - pad.right} y1={yOf(tick)} y2={yOf(tick)} />
          <text className="monthly-axis-text" x={pad.left - 6} y={yOf(tick) + 4} textAnchor="end">
            {Math.round(tick).toLocaleString('zh-TW')}
          </text>
        </g>
      ))}
      {daily.map((day, index) => {
        const barH = innerH * (day.revenue / axisMax);
        const x = pad.left + index * slot + (slot - barW) / 2;
        const label = Number(day.date.slice(8, 10));
        return (
          <g key={day.date}>
            <rect className="monthly-bar" x={x} y={pad.top + innerH - barH} width={barW} height={barH}>
              <title>{`${day.date}：${money(day.revenue)}（已完成 ${day.completed} 筆）`}</title>
            </rect>
            {(index === 0 || label % 5 === 0) && (
              <text className="monthly-axis-text" x={x + barW / 2} y={height - 10} textAnchor="middle">
                {label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function MonthlyReport() {
  const currentMonth = monthKeyOf();
  const [month, setMonth] = useState(currentMonth);
  const [state, setState] = useState({ month: null, report: null, error: '' });
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let alive = true;
    fetchMonthlyReport(month)
      .then((report) => { if (alive) setState({ month, report, error: '' }); })
      .catch((error) => { if (alive) setState({ month, report: null, error: error.message }); });
    return () => { alive = false; };
  }, [month, reloadTick]);

  const loading = state.month !== month;
  const { report, error } = state;
  const maxSales = report ? Math.max(0, ...report.items.map((item) => item.sales)) : 0;

  return (
    <section className="owner-panel monthly-report" aria-label="月度統計報表">
      <div className="owner-panel-heading">
        <h2>📊 月度統計</h2>
        <div className="monthly-nav">
          <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="上一個月">‹</button>
          <strong aria-live="polite">{formatMonthLabel(month)}</strong>
          <button
            type="button"
            onClick={() => setMonth(shiftMonth(month, 1))}
            disabled={month >= currentMonth}
            aria-label="下一個月"
          >
            ›
          </button>
        </div>
      </div>

      {loading && <p role="status" className="monthly-note">正在載入月度報表…</p>}
      {!loading && error && (
        <p role="alert" className="monthly-error">
          載入月度報表失敗：{error}
          <button type="button" onClick={() => setReloadTick((tick) => tick + 1)}>重試</button>
        </p>
      )}
      {!loading && !error && isEmptyReport(report) && (
        <p className="empty-message">{formatMonthLabel(month)}尚無訂單資料。</p>
      )}

      {!loading && !error && report && !isEmptyReport(report) && (
        <>
          <div className="monthly-summary">
            <div className="monthly-card">
              <p>總收入（僅已完成）</p>
              <h3>{money(report.totalRevenue)}</h3>
            </div>
            <div className="monthly-card">
              <p>訂單數</p>
              <h3>{report.orderCount} 筆</h3>
              <small>其中已完成 {report.completedCount} 筆</small>
            </div>
            <div className="monthly-card">
              <p>最多人按讚餐點</p>
              {report.mostLiked ? (
                <>
                  <h3>{report.mostLiked.name || `餐點 #${report.mostLiked.id}`}</h3>
                  <small>{report.mostLiked.likes} 個讚</small>
                </>
              ) : (
                <h3 className="monthly-muted">本月尚無按讚</h3>
              )}
              {report.mostLikedCombo && (
                <small className="monthly-combo">
                  套餐最多讚：{comboName(report.mostLikedCombo.id)}（{report.mostLikedCombo.likes} 個讚）
                </small>
              )}
            </div>
          </div>

          <h3 className="monthly-subtitle">每日營收</h3>
          {report.completedCount === 0 && (
            <p className="monthly-note">本月尚無已完成訂單，營收為 NT$ 0。</p>
          )}
          <div className="monthly-chart-wrap">
            <RevenueChart daily={report.daily} />
          </div>

          <h3 className="monthly-subtitle">各餐點銷售額</h3>
          {report.items.length === 0 ? (
            <p className="monthly-note">本月尚無已完成訂單的餐點銷售。</p>
          ) : (
            <ul className="monthly-items">
              {report.items.map((item) => (
                <li key={`${item.id}|${item.name}`}>
                  <div className="monthly-item-head">
                    <span className="monthly-item-name">{item.name}</span>
                    <span>{item.qty} 份 · {money(item.sales)}</span>
                  </div>
                  <div className="monthly-item-track" aria-hidden="true">
                    <div
                      className="monthly-item-fill"
                      style={{ width: `${maxSales > 0 ? (item.sales / maxSales) * 100 : 0}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

export default function Dashboard({ todayRevenue, completedCount }) {
  const [showMonthly, setShowMonthly] = useState(false);

  return (
    <>
      <section className="owner-stats">
        <div className="stat-card revenue-card">
          <p>今日總營收</p>
          <h2>
            NT$ {todayRevenue.toLocaleString('zh-TW')}
          </h2>
        </div>

        <div className="stat-card completed-card">
          <p>已完成訂單</p>
          <h2>{completedCount} 筆</h2>
        </div>
      </section>

      <div className="monthly-toggle-row">
        <button
          type="button"
          className="monthly-toggle"
          aria-expanded={showMonthly}
          onClick={() => setShowMonthly((open) => !open)}
        >
          {showMonthly ? '收合月度報表' : '📊 檢視月度報表'}
        </button>
      </div>

      {showMonthly && <MonthlyReport />}
    </>
  );
}
