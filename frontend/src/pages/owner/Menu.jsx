
import { useState } from 'react';
import { compressImage } from '../../utils/imageUtils';
import './css/Menu.css';
import { getMenuImageFallback, isComboAvailable, drinkBaseName, isPlaceholderImage } from '../../data/menuData';
import { filterAdminMenuItems } from './menuEditor';

let optionUid = 0;
function nextOptionId(prefix) {
  optionUid += 1;
  return `${prefix}-${Date.now().toString(36)}-${optionUid}`;
}

export default function Menu({
  menuItems,
  form,
  editingId,
  menuMessage,
  categories,
  updateForm,
  handleSaveMenu,
  resetForm,
  handleEditMenu,
  handleToggleMenu,
  handleToggleSoldOut,
}) {
  const [imageError, setImageError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const filteredItems = filterAdminMenuItems(menuItems, { query: searchQuery, category: categoryFilter });

  const combo = form.category === 'combo';
  const parts = menuItems.filter(item => item.category !== 'combo' && item.id !== editingId);
  const choices = [...new Set([...form.includes, ...parts.map(item => item.name)])];

  // 選擇圖片並進行壓縮
  async function handleImageChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setImageError('');

    try {
      const compressedImage = await compressImage(file);

      updateForm('image', compressedImage);
    } catch (error) {
      setImageError(error.message);
    }

    // 清空 input，讓使用者可以再次選擇同一張圖片
    event.target.value = '';
  }

  // 移除目前選擇的圖片
  function handleRemoveImage() {
    updateForm('image', '');
    setImageError('');
  }

  const optionGroups = Array.isArray(form.optionGroups) ? form.optionGroups : [];
  function setOptionGroups(next) {
    updateForm('optionGroups', next);
  }
  function addOptionGroup() {
    setOptionGroups([...optionGroups, {
      id: nextOptionId('opt-group'),
      name: '新選項群組',
      type: 'single',
      required: false,
      choices: [{ id: nextOptionId('choice'), label: '選項 1', priceDelta: 0 }],
    }]);
  }
  function removeOptionGroup(groupIndex) {
    setOptionGroups(optionGroups.filter((_, index) => index !== groupIndex));
  }
  function updateOptionGroup(groupIndex, patch) {
    setOptionGroups(optionGroups.map((group, index) => (
      index === groupIndex ? { ...group, ...patch } : group
    )));
  }
  function addOptionChoice(groupIndex) {
    setOptionGroups(optionGroups.map((group, index) => (
      index === groupIndex
        ? { ...group, choices: [...(group.choices || []), { id: nextOptionId('choice'), label: '', priceDelta: 0 }] }
        : group
    )));
  }
  function removeOptionChoice(groupIndex, choiceIndex) {
    setOptionGroups(optionGroups.map((group, index) => (
      index === groupIndex
        ? { ...group, choices: (group.choices || []).filter((_, ci) => ci !== choiceIndex) }
        : group
    )));
  }
  function updateOptionChoice(groupIndex, choiceIndex, patch) {
    setOptionGroups(optionGroups.map((group, index) => (
      index === groupIndex
        ? {
            ...group,
            choices: (group.choices || []).map((choice, ci) => (
              ci === choiceIndex ? { ...choice, ...patch } : choice
            )),
          }
        : group
    )));
  }

  return (
    <section className="owner-panel menu-admin">
      <h2>🍳 菜單管理</h2>

      <form className="menu-form" onSubmit={handleSaveMenu}>
        <label>
          餐點名稱
          <input
            value={form.name}
            onChange={(e) => updateForm('name', e.target.value)}
            placeholder="例如：鮪魚蛋餅"
            required
          />
        </label>

        <label>
          餐點分類
          <select
            disabled={editingId !== null && menuItems.some(item => item.id === editingId && item.category === 'combo')}
            value={form.category}
            onChange={(e) => updateForm('category', e.target.value)}
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          {combo ? '優惠價（元）' : '價格（元）'}
          <input
            type="number"
            min="1"
            step="1"
            value={form.price}
            onChange={(e) => updateForm('price', e.target.value)}
            placeholder="例如：45"
            required
          />
        </label>

        <label>
          餐點描述
          <input
            value={form.description}
            onChange={(e) => updateForm('description', e.target.value)}
            placeholder="例如：香酥蛋餅搭配鮮嫩鮪魚"
          />
        </label>

        <label>
          標籤（用逗號或頓號分隔）
          <input value={form.tags} placeholder="招牌、人氣"
            onChange={event => updateForm('tags', event.target.value)} />
        </label>
        <label>
          供應狀態
          <select value={String(form.isAvailable)}
            onChange={event => updateForm('isAvailable', event.target.value === 'true')}>
            <option value="true">供應中</option>
            <option value="false">今日售完</option>
          </select>
        </label>
        {combo && <>
          <label>
            原價（元）
            <input type="number" min={form.price || 0} required step="1"
              value={form.originalPrice} onChange={event => updateForm('originalPrice', event.target.value)} />
          </label>
          <fieldset className="combo-parts">
            <legend>套餐內容（已選 {form.includes.length} 項）</legend>
            <p>{form.includes.join(' ＋ ') || '請勾選餐點'}</p>
            <div>
              {choices.map(name => (
                <label key={name}>
                  <input type="checkbox" checked={form.includes.includes(name)}
                    onChange={event => updateForm('includes', event.target.checked
                      ? [...form.includes, name] : form.includes.filter(part => part !== name))} />
                  {name}{!parts.some(part => part.name === name || drinkBaseName(part.name) === drinkBaseName(name)) && '（已移除）'}
                </label>
              ))}
            </div>
          </fieldset>
        </>}

        <fieldset className="option-groups-field">
          <legend>客製化選項</legend>
          <div className="option-groups-head">
            <p className="option-groups-hint">顧客點餐時可選的選項群組；食物未設定時會套用預設加料選項；不要的食材可在顧客端備註框填寫。</p>
            <button type="button" onClick={addOptionGroup}>＋ 新增選項群組</button>
          </div>
          {optionGroups.length === 0 ? (
            <p className="option-groups-empty">尚未設定客製化選項。</p>
          ) : optionGroups.map((group, groupIndex) => (
            <div className="option-group-card" key={group.id || groupIndex}>
              <div className="option-group-row">
                <label>
                  群組名稱
                  <input
                    value={group.name ?? ''}
                    onChange={(e) => updateOptionGroup(groupIndex, { name: e.target.value })}
                    placeholder="例如：容量"
                  />
                </label>
                <label>
                  選擇方式
                  <select
                    value={group.type === 'multi' ? 'multi' : 'single'}
                    onChange={(e) => updateOptionGroup(groupIndex, { type: e.target.value })}
                  >
                    <option value="single">單選</option>
                    <option value="multi">多選</option>
                  </select>
                </label>
                <label className="option-group-required">
                  <input
                    type="checkbox"
                    checked={Boolean(group.required)}
                    onChange={(e) => updateOptionGroup(groupIndex, { required: e.target.checked })}
                  />
                  必選
                </label>
                <button
                  type="button"
                  className="option-delete-btn"
                  onClick={() => removeOptionGroup(groupIndex)}
                  aria-label={`刪除群組 ${group.name || groupIndex + 1}`}
                >
                  刪除群組
                </button>
              </div>
              <div className="option-choice-list">
                {(group.choices || []).map((choice, choiceIndex) => (
                  <div className="option-choice-row" key={choice.id || choiceIndex}>
                    <label>
                      選項名稱
                      <input
                        value={choice.label ?? ''}
                        onChange={(e) => updateOptionChoice(groupIndex, choiceIndex, { label: e.target.value })}
                        placeholder="例如：大"
                      />
                    </label>
                    <label>
                      加價（元）
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={choice.priceDelta ?? ''}
                        onChange={(e) => updateOptionChoice(groupIndex, choiceIndex, { priceDelta: e.target.value })}
                        placeholder="0"
                      />
                    </label>
                    <button
                      type="button"
                      className="option-delete-btn"
                      onClick={() => removeOptionChoice(groupIndex, choiceIndex)}
                      aria-label={`刪除選項 ${choice.label || choiceIndex + 1}`}
                    >
                      刪除
                    </button>
                  </div>
                ))}
                <div className="option-group-actions">
                  <button type="button" onClick={() => addOptionChoice(groupIndex)}>＋ 新增選項</button>
                </div>
              </div>
            </div>
          ))}
        </fieldset>

        <div className="menu-image-field">
          <span className="menu-image-label">餐點圖片</span>

          <input
            id="menu-image-upload"
            className="menu-image-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageChange}
          />

          <label
            htmlFor="menu-image-upload"
            className="menu-image-upload-button"
          >
          <span>選擇圖片</span>
        </label>        

          {imageError && (
            <p className="menu-image-error" role="alert">
              {imageError}
            </p>
          )}

          {form.image && (
            <div className="menu-image-preview">
              <img
                src={form.image}
                alt="餐點圖片預覽"
              />

              <button
                type="button"
                onClick={handleRemoveImage}
              >
                移除圖片
              </button>
            </div>
          )}
        </div>

        <div className="menu-form-actions">
          <button type="submit">
            {editingId !== null ? '儲存修改' : '新增餐點'}
          </button>

          {editingId !== null && (
            <button type="button" onClick={resetForm}>
              取消修改
            </button>
          )}
        </div>

        {menuMessage && (
          <p className="menu-message" role="status">
            {menuMessage}
          </p>
        )}
      </form>

      <h3>現有餐點（{menuItems.length} 項）</h3>

      <div className="menu-admin-toolbar">
        <input
          type="search"
          className="menu-admin-search"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="搜尋餐點名稱或描述"
          aria-label="搜尋餐點名稱或描述"
        />
        <select
          className="menu-admin-category"
          value={categoryFilter}
          onChange={(event) => setCategoryFilter(event.target.value)}
          aria-label="依分類篩選餐點"
        >
          <option value="all">全部分類</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <span className="menu-admin-count" role="status">
          顯示 {filteredItems.length} / {menuItems.length} 筆
        </span>
      </div>

      {filteredItems.length === 0 ? (
        <p className="menu-admin-empty">找不到符合的餐點</p>
      ) : (
      <div className="menu-admin-list">
        {filteredItems.map((item) => {
          const showImage = !isPlaceholderImage(item.image);
          const fallback = getMenuImageFallback(item.category);
          return (
          <article className="menu-admin-item" key={item.id}>
            <div className="menu-admin-main">
              <div className="menu-admin-thumb">
                {showImage ? (
                  <img src={item.image} alt={item.name} loading="lazy" />
                ) : (
                  <span
                    className="menu-admin-thumb-fallback"
                    style={{ background: fallback.gradient }}
                    aria-hidden="true"
                  >
                    {fallback.emoji}
                  </span>
                )}
              </div>
              <div className="menu-admin-info">
                <strong>{item.name}</strong>
                {item.category === 'combo' && <span>套餐 · {item.includes?.join('、')}</span>}
                {Array.isArray(item.tags) && item.tags.length > 0 && <span>{item.tags.join(' · ')}</span>}
                <span>NT$ {item.price}</span>
                <span className={item.available === false
                  ? 'menu-status is-off'
                  : (item.isAvailable === false || (item.category === 'combo' && !isComboAvailable(item, menuItems))) ? 'menu-status is-soldout' : 'menu-status is-on'}>
                  {item.available === false
                    ? '已下架'
                    : item.isAvailable === false ? '今日售完' : item.category === 'combo' && !isComboAvailable(item, menuItems) ? '內容品項停售' : '供應中'}
                </span>
              </div>
            </div>

            <div className="menu-admin-actions">
              <button
                type="button"
                className="menu-action-edit"
                onClick={() => handleEditMenu(item)}
              >
                編輯
              </button>

              <button
                type="button"
                className="menu-action-toggle"
                onClick={() => handleToggleMenu(item.id)}
              >
                {item.available === false ? '重新上架' : '下架'}
              </button>

              <button
                type="button"
                className="menu-action-soldout"
                onClick={() => handleToggleSoldOut(item.id)}
              >
                {item.isAvailable === false ? '恢復供應' : '今日售完'}
              </button>
            </div>
          </article>
          );
        })}
      </div>
      )}
    </section>
  );
}
