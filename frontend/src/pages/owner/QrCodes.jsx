import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  QR_HISTORY_KEY,
  TAKEOUT_LABEL,
  parseQrLabels,
  qrUrl,
  removeQrItem,
  upsertQrItem,
} from './qrHistory';
import './css/OwnerApp.css';
import './css/QrCodes.css';

const PRODUCTION_ORIGIN = 'https://breakfast-system-red.vercel.app';

const getOrigin = () => {
  if (typeof window === 'undefined') return PRODUCTION_ORIGIN;
  const { hostname, origin } = window.location;
  return hostname === 'localhost' || hostname === '127.0.0.1' ? PRODUCTION_ORIGIN : origin;
};

const qrOptions = { width: 1000, margin: 2, errorCorrectionLevel: 'M' };

const loadLabels = () => {
  try {
    return parseQrLabels(window.localStorage.getItem(QR_HISTORY_KEY));
  } catch {
    return [];
  }
};

const saveLabels = (list) => {
  try {
    window.localStorage.setItem(QR_HISTORY_KEY, JSON.stringify(list.map((item) => item.label)));
  } catch {
    // private mode / quota: history just won't survive a reload
  }
};

// Owner tool: type a table id, generate QR codes, keep them in a list (copy / print / download / remove).
export default function QrCodes() {
  const [tableId, setTableId] = useState('');
  const [isTakeout, setIsTakeout] = useState(false);
  const [qrList, setQrList] = useState([]); // [{ label, url, src }]
  const [copiedLabel, setCopiedLabel] = useState(null);
  const [printJob, setPrintJob] = useState(null); // { src, label }
  const [busy, setBusy] = useState(false);
  const origin = getOrigin();

  // Restore saved table labels on mount, regenerating their QR images asynchronously.
  useEffect(() => {
    let cancelled = false;
    const labels = loadLabels();
    if (!labels.length) return undefined;
    Promise.all(labels.map(async (label) => {
      const url = qrUrl(origin, label);
      try {
        const src = await QRCode.toDataURL(url, qrOptions);
        return { label, url, src };
      } catch {
        return null; // skip entries that fail to generate
      }
    })).then((items) => {
      if (cancelled) return;
      const restored = items.filter(Boolean);
      if (!restored.length) return;
      // Drop labels the user removed (or never saved) while restoring.
      const saved = new Set(loadLabels());
      setQrList((current) => {
        const present = new Set(current.map((item) => item.label));
        const additions = restored.filter((item) => saved.has(item.label) && !present.has(item.label));
        return additions.length ? [...current, ...additions] : current;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [origin]);

  const generate = async (rawLabel) => {
    const label = String(rawLabel ?? '').trim();
    if (!label || busy) return;
    const url = qrUrl(origin, label);
    setBusy(true);
    try {
      const src = await QRCode.toDataURL(url, qrOptions);
      setQrList((current) => {
        const next = upsertQrItem(current, { label, url, src });
        saveLabels(next);
        return next;
      });
    } finally {
      setBusy(false);
    }
  };

  const copy = async (item) => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedLabel(item.label);
      setTimeout(() => setCopiedLabel((label) => (label === item.label ? null : label)), 1500);
    } catch {
      window.prompt('請手動複製這個網址', item.url);
    }
  };

  const download = (item) => {
    const a = document.createElement('a');
    a.href = item.src;
    a.download = `qr-${item.label.replace(/\s+/g, '-')}.png`;
    a.click();
  };

  const printSingle = (item) => {
    setPrintJob({ src: item.src, label: item.label });
  };

  const remove = (label) => {
    setQrList((current) => {
      const next = removeQrItem(current, label);
      saveLabels(next);
      return next;
    });
    setCopiedLabel((current) => (current === label ? null : current));
    setPrintJob((current) => (current?.label === label ? null : current));
  };

  const clearAll = () => {
    if (!qrList.length) return;
    if (!window.confirm('確定要清除全部已產生的 QR Code？')) return;
    setQrList([]);
    saveLabels([]);
    setCopiedLabel(null);
    setPrintJob(null);
  };

  // Print only the portal sheet: wait for the image to decode, hide the app while printing, clean up afterwards.
  useEffect(() => {
    if (!printJob) return undefined;
    let cancelled = false;
    document.body.classList.add('qr-printing');
    const finish = () => {
      document.body.classList.remove('qr-printing');
      setPrintJob(null);
    };
    window.addEventListener('afterprint', finish, { once: true });

    const probe = new Image();
    probe.src = printJob.src;
    (probe.decode ? probe.decode() : Promise.resolve()).catch(() => {}).then(() => {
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
  }, [printJob]);

  return (
    <section className="owner-panel qr-panel">
      <div className="owner-panel-heading">
        <h2>QR Code 產生器</h2>
      </div>

      <div className="qr-block">
        <h3>輸入桌號或勾選外帶，即時產生</h3>
        <p>輸入桌號（例如 A-13）或勾選外帶 QR Code，產生後可複製連結、列印或下載 PNG。</p>
        <form
          className="qr-generate-row"
          onSubmit={(event) => {
            event.preventDefault();
            generate(isTakeout ? TAKEOUT_LABEL : tableId);
          }}
        >
          <input
            type="text"
            value={tableId}
            onChange={(event) => setTableId(event.target.value)}
            placeholder="A-13"
            aria-label="桌號"
            disabled={isTakeout}
          />
          <label className="qr-takeout-toggle">
            <input
              type="checkbox"
              checked={isTakeout}
              onChange={(event) => setIsTakeout(event.target.checked)}
            />
            <span>外帶 QR Code</span>
          </label>
          <button type="submit" disabled={busy || (!isTakeout && !tableId.trim())}>產生 QR Code</button>
        </form>
      </div>

      <div className="qr-block qr-list-block">
        <div className="qr-list-head">
          <h3>已產生的 QR Code（{qrList.length}）</h3>
          {qrList.length > 0 && (
            <button type="button" className="qr-clear-all" onClick={clearAll}>全部清除</button>
          )}
        </div>
        {qrList.length === 0 ? (
          <p className="qr-empty">尚未產生 QR Code</p>
        ) : (
          <ul className="qr-list">
            {qrList.map((item) => (
              <li className="qr-card" key={item.label}>
                <div className="qr-card-head">
                  <h4>{item.label}</h4>
                  <button
                    type="button"
                    className="qr-remove"
                    onClick={() => remove(item.label)}
                    aria-label={`移除 ${item.label} 的 QR Code`}
                  >
                    ✕ 移除
                  </button>
                </div>
                <img className="qr-image qr-preview" src={item.src} alt={`${item.label} QR Code`} width="180" height="180" />
                <div className="qr-result-controls">
                  <div className="qr-link-row">
                    <code>{item.url}</code>
                    <button type="button" onClick={() => copy(item)}>
                      {copiedLabel === item.label ? '已複製' : '複製連結'}
                    </button>
                  </div>
                  <div className="qr-result-actions">
                    <button type="button" onClick={() => printSingle(item)}>列印 QR Code</button>
                    <button type="button" onClick={() => download(item)}>下載 PNG</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="qr-note">
        列印只會輸出 QR Code 圖片與桌號／外帶標籤，不會印出網址；需要連結時請按「複製連結」。QR Code 固定導向正式網域，本機預覽也可掃描。
      </p>

      {printJob && createPortal(
        <div className="qr-print-sheet qr-print-sheet--single">
          <figure className="qr-print-item">
            <img src={printJob.src} alt={`${printJob.label} QR Code`} />
            <figcaption>{printJob.label}</figcaption>
          </figure>
        </div>,
        document.body,
      )}
    </section>
  );
}
