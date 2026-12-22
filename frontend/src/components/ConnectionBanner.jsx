import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMatch } from 'react-router-dom';
import { watchConnection } from '../pages/customer/connectionNotice';
import { watchService } from '../lib/serviceNotice';

const messages = {
  offline: '⚠️ 網路已中斷，畫面上的資料可能已過期。',
  online: '✅ 網路已恢復。',
  service: '⚠️ 暫時無法取得最新資料，請稍後再試。',
};

export default function ConnectionBanner() {
  // 點餐頁已有專屬提示，須等菜單同步成功後才能顯示更新完成。
  const inMenu = useMatch('/customer/menu');
  return inMenu ? null : <PageNotice />;
}

function PageNotice() {
  const [network, setNetwork] = useState(() => navigator.onLine ? '' : 'offline');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const connection = watchConnection(window, setNetwork);
    const stopService = watchService(window, setFailed);
    return () => {
      connection.stop();
      stopService();
    };
  }, []);

  const status = network === 'offline' ? 'offline' : failed ? 'service' : network;
  return <StatusBanner status={status} message={messages[status]} />;
}

export function StatusBanner({ status, message }) {
  return createPortal(
    <div role="status" aria-live="polite" aria-atomic="true">
      {status && (
        <div style={{
          position: 'fixed', top: 'calc(env(safe-area-inset-top, 0px) + 6px)',
          left: '50%', transform: 'translateX(-50%)', zIndex: 10000,
          width: 'max-content', maxWidth: '90vw', boxSizing: 'border-box',
          padding: '8px 14px', borderRadius: 12, pointerEvents: 'none',
          background: status === 'online' ? '#17613f' : '#823500',
          color: 'white', fontSize: 14, textAlign: 'center',
          boxShadow: '0 3px 12px #0002',
        }}>
          {message}
        </div>
      )}
    </div>,
    document.body
  );
}
