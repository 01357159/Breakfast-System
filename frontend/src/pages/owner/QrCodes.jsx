import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { DINE_IN_PATH } from '../../data/tables';
import './css/OwnerApp.css';
import './css/QrCodes.css';

const PRODUCTION_ORIGIN = 'https://breakfast-system-red.vercel.app';

const getOrigin = () => {
  if (typeof window === 'undefined') return PRODUCTION_ORIGIN;
  const { hostname, origin } = window.location;
  return hostname === 'localhost' || hostname === '127.0.0.1' ? PRODUCTION_ORIGIN : origin;
};

const qrOptions = { width: 1000, margin: 2, errorCorrectionLevel: 'M' };

// Owner tool: type a table id, generate one live QR code, preview / copy / print / download.
export default function QrCodes() {
  const [tableId, setTableId] = useState('');
  const [generated, setGenerated] = useState(null); // { label, url, src }
  const [copied, setCopied] = useState(false);
  const [printJob, setPrintJob] = useState(null); // { src, label }
  const [busy, setBusy] = useState(false);
  const origin = getOrigin();

  const generate = async (rawId) => {
    const id = String(rawId ?? '').trim();
    if (!id || busy) return;
    const url = `${origin}${DINE_IN_PATH(id)}`;
    setBusy(true);
    try {
      const src = await QRCode.toDataURL(url, qrOptions);
      setGenerated({ label: id, url, src });
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!generated) return;
    try {
      await navigator.clipboard.writeText(generated.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt('請手動複製這個網址', generated.url);
    }
  };

  const download = () => {
    if (!generated) return;
    const a = document.createElement('a');
    a.href = generated.src;
    a.download = `qr-${generated.label.replace(/\s+/g, '-')}.png`;
    a.click();
  };

  const printSingle = () => {
    if (!generated) return;
    setPrintJob({ src: generated.src, label: generated.label });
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
        <h3>輸入桌號，即時產生</h3>
        <p>輸入桌號（例如 A-13），產生後的 QR Code 可預覽、複製連結、列印或下載 PNG。</p>
        <form
          className="qr-generate-row"
          onSubmit={(event) => {
            event.preventDefault();
            generate(tableId);
          }}
        >
          <input
            type="text"
            value={tableId}
            onChange={(event) => setTableId(event.target.value)}
            placeholder="A-13"
            aria-label="桌號"
          />
          <button type="submit" disabled={busy || !tableId.trim()}>產生 QR Code</button>
        </form>
      </div>

      {generated && (
        <div className="qr-block qr-result">
          <h3>{generated.label}</h3>
          <div className="qr-result-body">
            <img className="qr-image qr-preview" src={generated.src} alt={`${generated.label} QR Code`} width="200" height="200" />
            <div className="qr-result-controls">
              <div className="qr-link-row">
                <code>{generated.url}</code>
                <button type="button" onClick={copy}>{copied ? '已複製' : '複製連結'}</button>
              </div>
              <div className="qr-result-actions">
                <button type="button" onClick={printSingle}>列印 QR Code</button>
                <button type="button" onClick={download}>下載 PNG</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <p className="qr-note">
        列印只會輸出 QR Code 圖片與桌號標籤，不會印出網址；需要連結時請按「複製連結」。QR Code 固定導向正式網域，本機預覽也可掃描。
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
