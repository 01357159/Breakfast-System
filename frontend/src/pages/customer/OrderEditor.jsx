import { formatOrderNo } from '../../data/orderTypes';
import { available, lineProblem } from './orderEdit';
import './css/OrderEditor.css';

export default function OrderEditor({ draft, setDraft, menu, pending, busy, offline, error, onAdd, onSave, onClose }) {
  const { items, orderNote } = draft;
  const total = items.reduce((sum, line) => sum + line.price * line.qty, 0);
  const problems = items.map(line => lineProblem(line, menu));
  const change = (index, fields) => setDraft({
    ...draft, items: items.map((line, i) => i === index ? { ...line, ...fields } : line),
  });
  const warning = !pending ? '訂單狀態已變更，無法再修改。'
    : offline ? '離線中，請恢復連線後再儲存。'
    : !items.length ? '請至少保留一項餐點。' : '';
  return (
    <div className="cart-modal-overlay">
      <div className="cart-modal-content order-editor" role="dialog" aria-modal="true" aria-labelledby="edit-title">
        <div className="cart-modal-header">
          <h3 id="edit-title">修改訂單 {formatOrderNo(draft)}</h3>
          <button type="button" className="cart-close-btn" aria-label="關閉修改" disabled={busy} onClick={onClose}>✕</button>
        </div>
        <div className="edit-body">
          <p>儲存前原訂單仍然有效。若店家已接單，將無法修改。</p>
          <fieldset disabled={busy || !pending}>
            {items.map((line, index) => (
              <section key={index}>
                <div className="edit-row"><strong>{line.name}</strong><b>${line.price * line.qty}</b></div>
                <div className="edit-row">
                  <div className="edit-step">
                    <button disabled={line.qty <= 1} onClick={() => change(index, { qty: line.qty - 1 })} aria-label={'減少' + line.name}>−</button>
                    <span>{line.qty}</span>
                    <button disabled={line.qty >= 99 || !!problems[index]} onClick={() => change(index, { qty: line.qty + 1 })} aria-label={'增加' + line.name}>＋</button>
                  </div>
                  <button onClick={() => setDraft({ ...draft, items: items.filter((_, i) => i !== index) })}>移除</button>
                </div>
                {problems[index] && <p role="alert">{problems[index]}</p>}
                <input aria-label={line.name + '備註'} placeholder="餐點備註" maxLength={50} value={line.note || ''}
                  onChange={e => change(index, { note: e.target.value })} />
              </section>
            ))}
            <label>新增餐點
              <select value="" disabled={items.length >= 100} onChange={e => onAdd(menu.find(item => String(item.id) === e.target.value))}>
                <option value="" disabled>選擇餐點與口味</option>
                {menu.filter(item => available(item, menu)).map(item => (
                  <option key={item.id} value={item.id}>{item.name} · ${item.price}</option>
                ))}
              </select>
            </label>
            <label>整筆訂單備註
              <textarea rows={2} maxLength={100} value={orderNote || ''} onChange={e => setDraft({ ...draft, orderNote: e.target.value })} />
            </label>
          </fieldset>
        </div>
        <div className="cart-modal-footer">
          {(warning || error) && <p role="alert">{warning || error}</p>}
          <div className="cart-step-actions">
            <button className="cart-back-btn" disabled={busy} onClick={onClose}>放棄修改</button>
            <button className="cart-submit-btn" disabled={busy || !!warning || problems.some(Boolean)} onClick={onSave}>
              {busy ? '儲存中…' : '儲存修改 · $' + total}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
