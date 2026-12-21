import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { TABLE_IDS, DINE_IN_PATH, TAKEOUT_PATH } from '../../data/tables';
import './css/OwnerApp.css';
import './css/QrCodes.css';

// Vite bundles every PNG in assets/qr_codes and returns { path: url }.
// File names: A00.png ... A12.png (table "A-00" -> "A00") and takeout.png.
const qrImageModules = import.meta.glob('../../assets/qr_codes/*.png', {
  eager: true,
  import: 'default',
});

const QR_IMAGES = Object.fromEntries(
  Object.entries(qrImageModules).map(([path, url]) => [
    path.split('/').pop().replace(/\.png$/i, ''),
    url,
  ]),
);

const tableImageKey = (tableId) => String(tableId).replace(/-/g, '');
const TAKEOUT_IMAGE_KEY = 'takeout';

// Counter: lists dine-in table codes and the takeout code, copy short links or print the stored QR image.
export default function QrCodes() {
  const [copied, setCopied] = useState('');
  const [printTarget, setPrintTarget] = useState(null); // { src, label }
  const origin = typeof window === 'undefined' ? '' : window.location.origin;

  const copy = async (path) => {
    const url = `${origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(path);
      setTimeout(() => setCopied(''), 1500);
    } catch {
      window.prompt('請手動複製這個網址', url);
    }
  };

  const printImage = (imageKey, label) => {
    const src = QR_IMAGES[imageKey];
    if (!src) return;
    setPrintTarget({ src, label });
  };

  // Print only the stored QR image: wait for it to decode, hide the app while printing, clean up afterwards.
  useEffect(() => {
    if (!printTarget) return undefined;
    let cancelled = false;
    document.body.classList.add('qr-printing');
    const finish = () => {
      document.body.classList.remove('qr-printing');
      setPrintTarget(null);
    };
    window.addEventListener('afterprint', finish, { once: true });

    const probe = new Image();
    probe.src = printTarget.src;
    (probe.decode ? probe.decode() : Promise.resolve())
      .catch(() => {})
      .then(() => {
        if (cancelled) return;
        requestAnimationFrame(() => {
          if (!cancelled) window.print();
        });
      });

    return () => {
      cancelled = true;
      window.removeEventListener('afterprint', finish);
      document.body.classList.remove('qr-printing');
    };
  }, [printTarget]);

  const takeoutHasImage = Boolean(QR_IMAGES[TAKEOUT_IMAGE_KEY]);

  return (
    <section className="owner-panel qr-panel">
      <div className="owner-panel-heading">
        <h2>QR Code 連結</h2>
      </div>

      <div className="qr-block">
        <h3>🥡 外帶碼（全店共用）</h3>
        <p>張貼於門口、櫃檯或外帶窗口。顧客掃碼後直接進入外帶流程，不會看到桌號欄位。</p>
        <div className="qr-link-row">
          <code>{origin}{TAKEOUT_PATH}</code>
          <button type="button" onClick={() => copy(TAKEOUT_PATH)}>
            {copied === TAKEOUT_PATH ? '已複製' : '複製'}
          </button>
          <button
            type="button"
            className="qr-print-btn"
            disabled={!takeoutHasImage}
            title={takeoutHasImage ? '列印外帶 QR Code' : '找不到 takeout.png'}
            onClick={() => printImage(TAKEOUT_IMAGE_KEY, '外帶碼')}
          >
            列印
          </button>
        </div>
      </div>

      <div className="qr-block">
        <h3>🍽️ 桌邊碼（每桌一碼）</h3>
        <p>張貼於桌邊。掃碼後會鎖定該桌桌號，顧客無法自行更改。</p>
        <div className="qr-table-grid">
          {TABLE_IDS.map((tableId) => {
            const path = DINE_IN_PATH(tableId);
            const imageKey = tableImageKey(tableId);
            const hasImage = Boolean(QR_IMAGES[imageKey]);
            return (
              <div className="qr-table-card" key={tableId}>
                <strong>{tableId}</strong>
                <code>{origin}{path}</code>
                <div className="qr-table-actions">
                  <button
                    type="button"
                    className="qr-copy-btn"
                    onClick={() => copy(path)}
                  >
                    {copied === path ? '已複製' : '複製'}
                  </button>
                  <button
                    type="button"
                    className="qr-print-btn"
                    disabled={!hasImage}
                    title={hasImage ? `列印 ${tableId} QR Code` : `找不到 ${imageKey}.png`}
                    onClick={() => printImage(imageKey, tableId)}
                  >
                    列印
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="qr-note">
        將上面的網址貼到任何 QR Code 產生器即可印出。日後若要更換導向，只需修改短網址
        <code>/t/桌號</code> 與 <code>/takeout</code> 的轉址設定。
      </p>

      {printTarget && createPortal(
        <div className="qr-print-sheet">
          <img src={printTarget.src} alt={`${printTarget.label} QR Code`} />
        </div>,
        document.body,
      )}
    </section>
  );
}