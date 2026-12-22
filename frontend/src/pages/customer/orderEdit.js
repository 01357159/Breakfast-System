import { isItemAvailable, isComboAvailable } from '../../data/menuData';
import { flavorFromOrderItemName, itemDisplayName, itemPriceWithOptions } from '../../data/menuOptions';
export function available(item, menu) {
  return isItemAvailable(item) && (item.category !== 'combo' || isComboAvailable(item, menu));
}

export function lineProblem(line, menu) {
  const item = menu.find(entry => entry.id === Number(line.id));
  if (!available(item, menu)) return '已售完或下架，請移除此項。';
  const flavor = flavorFromOrderItemName(line.name, item);
  if (itemDisplayName(item.name, flavor) !== line.name || itemPriceWithOptions(item, flavor) !== line.price) {
    return '品項或價格已變更，請移除後重新選擇。';
  }
  return '';
}
