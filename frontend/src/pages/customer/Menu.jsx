import { createPortal } from 'react-dom';
import { watchConnection } from './connectionNotice';
import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getMenu, MENU_CATEGORIES, COMBO_CATEGORY, isItemAvailable, isComboAvailable, prepareMenuItems, getMenuImageFallback, isPlaceholderImage } from '../../data/menuData';
import { getRemoteMenu } from '../../data/menuService';
import { buildRestoreCart, restoreCartTarget } from '../../data/orderHistory';
import { submitCombinedOrders } from '../../data/guestCheckout';
import { parseFlavorOptions, cartItemKey, parseCartItemKey, itemDisplayName, itemPriceWithOptions, findMenuItemByKey } from '../../data/menuOptions';
import { buildCustomerQuery } from '../../data/customerNav';
import CartModal from './CartModal';
import { placeOrder, payGuestOrder, cancelGuestOrder, getActiveOrderCount, getQueueAhead, statusLabel, createOrderId } from '../../data/orderService';
import { fetchPickupSchedule, findNextAvailableSlot } from '../../data/pickupService';
import { ORDER_TYPE, ORDER_MODE, TAKEOUT_SEAT, normalizeOrderType, normalizeMode, orderTypeLabel, isPaidOrder, shortOrderId, formatOrderNo } from '../../data/orderTypes';
import { supabase, rpc } from '../../lib/supabase';
import { useAuth } from '../../auth/authContext';
import { useCustomerOrders } from './customerOrderContext';
import { useEscapeKey } from '../../utils/useEscapeKey';
import { useLikes } from '../../utils/useLikes';
import { isPreparingStatus, getCountdownText, getCountdownTarget } from '../../utils/pickupCountdown';
import { readFavorites, saveFavorites, toggleFavorite, isFavorite, filterFavoriteItems } from '../../utils/favorites';
import { averageRating } from '../../reviews/reviewSummary';
import { activeTabScrollLeft } from './tabScroll';
import categoryOmeletImage from '../../assets/menu/egg-pancake.jpg';
import categoryToastImage from '../../assets/menu/toast.jpg';
import categoryBurgerImage from '../../assets/menu/burger.jpg';
import './css/Menu.css';

// 沒有實際圖片（或仍是 placeholder）的分類，改用實拍餐點照；其餘分類維持 emoji/色塊。
const CATEGORY_DEFAULT_IMAGES = {
  omelet: categoryOmeletImage,
  toast: categoryToastImage,
  burger: categoryBurgerImage,
};

// 超值套餐只合併到顧客端選單，不改動 getMenu() 輸出。
const CUSTOMER_CATEGORIES = [COMBO_CATEGORY, ...MENU_CATEGORIES];

const ITEM_NOTE_MAX = 50;
const ORDER_NOTE_MAX = 100;
const FAVORITES_CATEGORY_ID = 'favorites';

// 列出購物車中已售完或下架的品項名稱，提醒顧客移除後再結帳。
function unavailableCartNames(cartMap, menuItems) {
  const names = Object.entries(cartMap || {})
    .filter(([, qty]) => Number(qty) > 0)
    .map(([key]) => { const { id, flavor } = parseCartItemKey(key); return { item: menuItems.find(i => i.id === id), flavor }; })
    .filter(({ item }) => item && (!isItemAvailable(item) || (item.category === 'combo' && !isComboAvailable(item, menuItems))))
    .map(({ item, flavor }) => itemDisplayName(item.name, flavor));
  return [...new Set(names)];
}

const CART_TTL_MS = 2 * 60 * 60 * 1000; // 購物車閒置 2 小時自動清空
const cartStorageKey = (mode, seat) => `breakfast_cart_v1:${mode}:${seat}`;
const subCartStorageKey = (seat) => `breakfast_subcart_v1:${seat}`;
const cartTimeKey = (key) => `${key}:updatedAt`;

function loadCart(key) {
  try {
    const staleAt = Number(localStorage.getItem(cartTimeKey(key)) || 0);
    if (staleAt && Date.now() - staleAt > CART_TTL_MS) {
      localStorage.removeItem(key);
      localStorage.removeItem(cartTimeKey(key));
      return {};
    }
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

// 只保留菜單上仍存在的品項，並移除數量為 0 的項目（key 可為 id 或 id::口味）。
function organizeCart(cart, menuItems) {
  const next = {};
  Object.entries(cart || {}).forEach(([key, qty]) => {
    const count = Number(qty) || 0;
    const { id } = parseCartItemKey(key);
    if (count > 0 && menuItems.some(item => item.id === id)) {
      next[key] = Math.min(99, count);
    }
  });
  return next;
}

// 會員手機末三碼可作為取餐識別預填值。
function memberRefSuffix(user) {
  const phone = user?.phone || user?.user_metadata?.phone || '';
  return String(phone).replace(/\D/g, '').slice(-3);
}

// 倒數計時獨立成元件：每秒只重繪這一小塊，不重繪整個菜單頁；order 變終止狀態時 effect 清理 interval。
function PickupCountdown({ order }) {
  const target = getCountdownTarget(order);
  const targetMs = target ? target.targetMs : null;
  const status = order?.status;
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (targetMs == null || !isPreparingStatus(status)) return undefined;
    // targetMs 由 null 變有值時，先同步一次避免第一幀用舊 now
    const syncNow = () => setNow(Date.now());
    syncNow();
    if (targetMs - Date.now() <= 0) return undefined; // 已歸零，只需顯示提醒文字
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (targetMs - current <= 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [targetMs, status]);

  const countdown = getCountdownText(order, now);
  if (!countdown) return null;
  const urgent = countdown.secondsLeft <= 0;
  return (
    <div className={`order-countdown${urgent ? ' urgent' : ''}`} role={urgent ? 'status' : undefined}>
      {countdown.text}
    </div>
  );
}

const connectionMessages = {
  offline: '⚠️ 網路已中斷，菜單與等候時間可能已過期。',
  syncing: '🔄 網路已恢復，正在更新菜單…',
  retrying: '⚠️ 菜單尚未更新，系統會自動重試。',
  online: supabase ? '✅ 網路已恢復，菜單已更新。' : '✅ 網路已恢復。',
};

export default function Menu() {
  const [connection, setConnection] = useState('');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const auth = useAuth();
  const {
    orders: myOrders,
    refresh: refreshContextOrders,
    ordersError,
    clearLocalData,
    notifyEnabled,
    notificationPermission,
    requestNotification,
    toggleNotify,
    setPickupRefOverride,
  } = useCustomerOrders();

  const orderType = normalizeOrderType(searchParams.get('type') || searchParams.get('mode'));
  const mode = normalizeMode(searchParams.get('mode'), orderType);
  const isTakeout = mode === ORDER_MODE.TAKEOUT;
  const seatParam = searchParams.get('seat') || 'A-00';
  const seatNumber = isTakeout ? TAKEOUT_SEAT : seatParam;
  // 桌邊碼會鎖定桌號，顧客不可自行改桌
  const tableId = isTakeout ? null : seatParam;

  const [menuItems, setMenuItems] = useState(() => (supabase ? [] : prepareMenuItems(getMenu())));
  const [menuLoading, setMenuLoading] = useState(() => Boolean(supabase));
  const [menuLoadError, setMenuLoadError] = useState('');
  const [searchText, setSearchText] = useState('');
  const [activeCategory, setActiveCategory] = useState(CUSTOMER_CATEGORIES[0]?.id || '');
  const [tabsAtEnd, setTabsAtEnd] = useState(false);
  const storageKey = cartStorageKey(mode, seatNumber);
  const subStorageKey = subCartStorageKey(seatNumber);
  const [cart, setCart] = useState(() => loadCart(storageKey));
  // 項目四：單品備註（`scope:itemId` → note）與整筆訂單備註（主單／外帶子單分開）
  const [itemNotes, setItemNotes] = useState({});
  const [orderNotes, setOrderNotes] = useState({ main: '', sub: '' });
  const [isCartOpen, setIsCartOpen] = useState(false);

  // 外帶取餐狀態
  const [pickupRef, setPickupRef] = useState(searchParams.get('ref') || '');
  const [pickupRefDirty, setPickupRefDirty] = useState(false);
  const [pickupType, setPickupType] = useState('ASAP');
  const [pickupTime, setPickupTime] = useState(null);
  const [estimatedReadyAt, setEstimatedReadyAt] = useState(null);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleError, setScheduleError] = useState('');

  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [orderActionBusy, setOrderActionBusy] = useState(false);
  // 訂單隊伍過長提醒視窗
  const [isQueueWarningOpen, setIsQueueWarningOpen] = useState(false);
  const [recommendedSlot, setRecommendedSlot] = useState(null);
  // 訂單狀態彈窗目前檢視的訂單（多筆進行中訂單切換）
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [reviews, setReviews] = useState([]);
  const { likes, counts: likeCounts, toggle: toggleLike } = useLikes(
    menuItems.map((item) => `menu:${item.id}`),
  );
  // 項目十一：收藏清單與按讚分開存（favorite_menu_ids）。
  const [favorites, setFavorites] = useState(readFavorites);
  const [favoriteView, setFavoriteView] = useState(false);

  // 暫存等待確認的結帳參數（隊伍過長提醒用）
  const [pendingCheckout, setPendingCheckout] = useState(null);

  const [orderError, setOrderError] = useState('');
  const [placedOrder, setPlacedOrder] = useState(null);
  const [takeoutSubOrderCart, setTakeoutSubOrderCart] = useState(() => loadCart(subStorageKey));
  const [isTakingOutSub, setIsTakingOutSub] = useState(false);
  const [lastMainOrderId, setLastMainOrderId] = useState(null);
  const [queueInfo, setQueueInfo] = useState(null);
  // 多口味／客製化選項選擇視窗與載入失敗的圖片（改顯示分類 fallback）
  const [flavorPickerItem, setFlavorPickerItem] = useState(null);
  // 目前視窗選項：{ [群組 key]: [已選 label...] }；legacy 口味使用 '__legacy__'
  const [pickerSelection, setPickerSelection] = useState({});
  // 客製化視窗的「備註」（例如不要蔥）；送出時寫入該 cart key 的 itemNotes
  const [pickerNote, setPickerNote] = useState('');
  const [brokenImages, setBrokenImages] = useState({});

  // 目前操作的購物車：內用主單或外帶子單
  const activeCart = isTakingOutSub ? takeoutSubOrderCart : cart;
  const setActiveCart = isTakingOutSub ? setTakeoutSubOrderCart : setCart;
  const activeScope = isTakingOutSub ? 'sub' : 'main';
  const activeOrderNote = orderNotes[activeScope] || '';
  // CartModal 以 itemId 取備註，這裡只取出目前購物車 scope 的備註
  const activeItemNotes = Object.fromEntries(
    Object.entries(itemNotes)
      .filter(([key]) => key.startsWith(`${activeScope}:`))
      .map(([key, value]) => [key.slice(activeScope.length + 1), value]),
  );

  // 開啟外帶子單點餐（沿用已暫存的外帶子單）
  const openTakeoutSubOrder = () => {
    setIsTakingOutSub(true);
    setIsCartOpen(false);
  };

  const categoryRefs = useRef({});
  const scrollRef = useRef(null);
  const tabsRef = useRef(null);
  const pendingScrollRef = useRef('');
  // 桌機用滑鼠拖曳分類標籤列：記住起點與是否已超過拖曳門檻（避免誤觸 chip click）
  const tabDragRef = useRef({ active: false, pointerId: null, startX: 0, startScroll: 0, moved: false });

  // 標籤列右緣漸層淡出：滾到最右（或沒有溢出）時取消，避免最後一顆被淡掉。
  const syncTabsEnd = () => {
    const el = tabsRef.current;
    if (!el) return;
    setTabsAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 2);
  };

  useEffect(() => {
    syncTabsEnd();
    const el = tabsRef.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', syncTabsEnd);
      return () => window.removeEventListener('resize', syncTabsEnd);
    }
    const observer = new ResizeObserver(syncTabsEnd);
    observer.observe(el);
    window.addEventListener('resize', syncTabsEnd);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', syncTabsEnd);
    };
  }, []);

  // 桌機垂直滾輪轉為標籤列橫向捲動；需原生非 passive listener 才能 preventDefault 不讓頁面跟著滾。
  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return undefined;
    const handleWheel = (event) => {
      if (event.ctrlKey || event.metaKey) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      if (el.scrollWidth <= el.clientWidth) return;
      event.preventDefault();
      el.scrollLeft += event.deltaY;
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  const handleTabsPointerDown = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    const el = tabsRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    tabDragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startScroll: el.scrollLeft,
      moved: false,
    };
  };

  const handleTabsPointerMove = (event) => {
    const drag = tabDragRef.current;
    if (!drag.active || event.pointerId !== drag.pointerId) return;
    const el = tabsRef.current;
    if (!el) return;
    const dx = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) > 5) {
      drag.moved = true;
      try { el.setPointerCapture(event.pointerId); } catch { /* 指標可能已失效 */ }
    }
    if (drag.moved) {
      event.preventDefault();
      el.scrollLeft = drag.startScroll - dx;
    }
  };

  const endTabsDrag = (event) => {
    const drag = tabDragRef.current;
    if (!drag.active) return;
    if (event?.pointerId != null && event.pointerId !== drag.pointerId) return;
    const el = tabsRef.current;
    if (el && drag.pointerId != null) {
      try { el.releasePointerCapture(drag.pointerId); } catch { /* 尚未 capture 或已釋放 */ }
    }
    drag.active = false;
    drag.pointerId = null;
  };

  const handleTabsClickCapture = (event) => {
    if (!tabDragRef.current.moved) return;
    tabDragRef.current.moved = false;
    event.preventDefault();
    event.stopPropagation();
  };

  // 從「我的最愛」切回一般分類時，等分類區塊重新渲染後再滾動定位。
  useEffect(() => {
    const catId = pendingScrollRef.current;
    if (!catId || favoriteView) return;
    pendingScrollRef.current = '';
    categoryRefs.current[catId]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [favoriteView]);

  const memberRef = memberRefSuffix(auth.user);
  const effectivePickupRef = pickupRefDirty ? pickupRef : (pickupRef || memberRef);

  // 菜單頁的評價摘要：公開可讀，失敗時靜默隱藏。
  useEffect(() => {
    if (!supabase) return undefined;
    let alive = true;
    rpc('list_reviews')
      .then((data) => { if (alive) setReviews(Array.isArray(data) ? data : []); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  // 顧客在購物車輸入的取餐識別也要讓上層通知輪詢看得到。
  useEffect(() => {
    setPickupRefOverride(isTakeout ? effectivePickupRef.trim() : null);
    return () => setPickupRefOverride(null);
  }, [setPickupRefOverride, isTakeout, effectivePickupRef]);

  // 菜單更新時同步整理兩個購物車，避免留下已不存在的品項
  function applyMenu(items) {
    const merged = prepareMenuItems(items);
    setMenuItems(merged);
    setCart((prev) => organizeCart(prev, merged));
    setTakeoutSubOrderCart((prev) => organizeCart(prev, merged));
  }

  // 從 Supabase 載入菜單
  useEffect(() => {
    // 未設定 Supabase 時直接使用本機菜單，避免重複連線失敗
    if (!supabase) {
      const notice = watchConnection(window, setConnection);
      const syncLocal = () => applyMenu(getMenu());
      function onStorage(event) {
        if (event.key === 'breakfast_menu' || event.key === null) syncLocal();
      }
      window.addEventListener('storage', onStorage);
      window.addEventListener('focus', syncLocal);
      return () => {
        notice.stop();
        window.removeEventListener('storage', onStorage);
        window.removeEventListener('focus', syncLocal);
      };
    }

    let alive = true;
    let running = false;

    const notice = watchConnection(window, setConnection, syncMenu);

    async function syncMenu() {
      if (running) return;

      running = true;

      try {
        const remoteMenu = await getRemoteMenu();

        if (!alive) return;

        applyMenu(remoteMenu);
        setMenuLoadError('');
        notice.recovered();
      } catch (error) {
        console.error('讀取 Supabase 菜單失敗：', error);

        if (!alive) return;

        notice.failed();
        // Supabase 讀取失敗時，暫時使用本機菜單
        applyMenu(getMenu());
        setMenuLoadError('目前無法同步最新菜單，顯示本機備用資料。');
      } finally {
        running = false;

        if (alive) {
          setMenuLoading(false);
        }
      }
    }

    // 頁面開啟時立即讀取
    syncMenu();

    // 每五秒重新讀取，取得老闆最新修改
    const timer = setInterval(() => {
      if (!document.hidden) {
        syncMenu();
      }
    }, 5000);

    return () => {
      alive = false;
      notice.stop();
      clearInterval(timer);
    };
  }, []);

  // 主單與外帶子單分別保存，重新整理頁面不會遺失
  useEffect(() => {
    try {
      localStorage.setItem(subStorageKey, JSON.stringify(takeoutSubOrderCart));
      if (Object.keys(takeoutSubOrderCart).length) {
        localStorage.setItem(cartTimeKey(subStorageKey), String(Date.now()));
      }
    } catch { /* 儲存空間不足時仍可正常點餐，只是不會保留購物車 */ }
  }, [subStorageKey, takeoutSubOrderCart]);

  // 開啟購物車、外帶子單或訂單記錄時，查詢前方訂單（內用＋外帶）
  useEffect(() => {
    if (!isCartOpen && !isTakingOutSub && !isStatusOpen) return undefined;
    let alive = true;
    const load = () => getQueueAhead()
      .then((queue) => { if (alive) setQueueInfo(queue); })
      .catch(() => {});
    load();
    const timer = setInterval(load, 15000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [isCartOpen, isTakingOutSub, isStatusOpen]);

  useEffect(() => {
    const cardElement = document.querySelector('.customer-app-card');
    if (cardElement) {
      cardElement.classList.add('menu-mode');
    }
    return () => {
      if (cardElement) {
        cardElement.classList.remove('menu-mode');
      }
    };
  }, []);

  // 取餐排程會隨隊伍自動更新（每 15 秒），內用與外帶共用同一份預估時間。
  useEffect(() => {
    let alive = true;
    let running = false;

    async function load({ silent = true } = {}) {
      if (running || document.hidden) return;
      running = true;
      if (!silent) setScheduleLoading(true);
      try {
        const schedule = await fetchPickupSchedule();
        if (!alive) return;
        setAvailableSlots(schedule.slots || []);
        setEstimatedReadyAt(schedule.estimatedReadyAt || null);
        if (schedule.queueCount != null) {
          setQueueInfo({
            count: schedule.queueCount,
            estimatedMinutes: schedule.estimatedMinutes,
            takeoutCount: schedule.takeoutCount,
            dineInCount: schedule.dineInCount,
          });
        }
        setScheduleError('');
      } catch (error) {
        if (alive) setScheduleError(error.message);
      } finally {
        running = false;
        if (alive) setScheduleLoading(false);
      }
    }

    load({ silent: false });
    const timer = setInterval(() => load(), 15000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  // 每次開啟購物車時立即重新計算預估時間（不用等輪詢）
  useEffect(() => {
    if (!isCartOpen && !isTakingOutSub) return undefined;
    let alive = true;
    fetchPickupSchedule()
      .then((schedule) => {
        if (!alive) return;
        setAvailableSlots(schedule.slots || []);
        setEstimatedReadyAt(schedule.estimatedReadyAt || null);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [isCartOpen, isTakingOutSub]);

  // 購物車依「取餐方式 + 桌號」分開保存，重新整理或誤觸上一頁都不會遺失。
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(cart)); }
    catch { /* 儲存空間不足時仍可正常點餐，只是不會保留購物車 */ }
  }, [storageKey, cart]);

  const refreshSchedule = async () => {
    setScheduleLoading(true);
    try {
      const schedule = await fetchPickupSchedule();
      setAvailableSlots(schedule.slots || []);
      setEstimatedReadyAt(schedule.estimatedReadyAt || null);
      setScheduleError('');
      return schedule;
    } catch (error) {
      setScheduleError(error.message);
      return null;
    } finally {
      setScheduleLoading(false);
    }
  };

  const handleScrollToCategory = (catId) => {
    setActiveCategory(catId);
    if (favoriteView) {
      pendingScrollRef.current = catId;
      setFavoriteView(false);
      return;
    }
    const element = categoryRefs.current[catId];
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectFavorites = () => {
    if (favoriteView) {
      // 再點一次「我的最愛」返回一般分類，並回到清單頂端對應第一個分類
      setFavoriteView(false);
      setActiveCategory(CUSTOMER_CATEGORIES[0]?.id || '');
    } else {
      setFavoriteView(true);
    }
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMenuScroll = () => {
    const container = scrollRef.current;
    if (!container || favoriteView) return;
    const containerTop = container.getBoundingClientRect().top;
    let current = CUSTOMER_CATEGORIES[0]?.id || '';
    for (const cat of CUSTOMER_CATEGORIES) {
      const element = categoryRefs.current[cat.id];
      if (element && element.getBoundingClientRect().top - containerTop <= 80) {
        current = cat.id;
      }
    }
    setActiveCategory(current);
  };

  // itemKey 可為品項 id 或 id::口味，不同口味各自維護數量。
  const handleIncrease = (itemKey) => {
    const key = String(itemKey);
    const target = findMenuItemByKey(menuItems, key);
    // 項目六：今日售完或已下架的品項不可新增到購物車；套餐內含品項售完亦不可點。
    if (!target || !isItemAvailable(target)) return;
    if (target.category === 'combo' && !isComboAvailable(target, menuItems)) return;
    setActiveCart(prev => ({
      ...prev,
      [key]: Math.min(99, (prev[key] || 0) + 1)
    }));
  };

  const LEGACY_GROUP_KEY = '__legacy__';

  const pickerGroupKey = (group, index) => group.id || `group-${index}`;

  const openPicker = (item) => {
    setFlavorPickerItem(item);
    setPickerSelection({});
    setPickerNote('');
  };

  const closePicker = () => {
    setFlavorPickerItem(null);
    setPickerSelection({});
    setPickerNote('');
  };

  const togglePickerChoice = (groupKey, label, isSingle) => {
    setPickerSelection((prev) => {
      const current = prev[groupKey] || [];
      
      if (isSingle) {
        return {
          ...prev,
          [groupKey]: current.includes(label) ? [] : [label],
        };
      }

      return {
        ...prev,
        [groupKey]: current.includes(label)
          ? current.filter((entry) => entry !== label)
          : [...current, label],
      };
    });
  };

  // 組合 flavor 字串：legacy 口味在前，再依 optionGroups 順序把已選 labels 以 ／ 連接。
  const buildPickerFlavor = (item, selection) => {
    if (!item) return '';
    const parts = [];
    const legacy = parseFlavorOptions(item);
    const legacySelected = selection[LEGACY_GROUP_KEY] || [];
    if (legacy.length > 0 && legacySelected[0]) parts.push(legacySelected[0]);
    (item.optionGroups || []).forEach((group, gi) => {
      if (!Array.isArray(group.choices)) return;
      const chosen = selection[pickerGroupKey(group, gi)] || [];
      group.choices.forEach((choice) => {
        if (chosen.includes(choice.label)) parts.push(choice.label);
      });
    });
    return parts.join('／');
  };

  const pickerRequiredMet = (item, selection) => {
    if (!item) return false;
    const legacy = parseFlavorOptions(item);
    if (legacy.length > 0 && !(selection[LEGACY_GROUP_KEY] || [])[0]) return false;
    return (item.optionGroups || []).every((group, gi) => {
      if (!group.required) return true;
      if (!Array.isArray(group.choices) || group.choices.length === 0) return true;
      return (selection[pickerGroupKey(group, gi)] || []).length > 0;
    });
  };

  // 多口味品項：選好口味後以 id::口味 加入購物車。
  // flavour 為 / 或 正斜線分隔的選項字串（例如 "大／半糖／少冰"）
  const handlePickFlavor = (item, flavor) => {
    if (!item || !isItemAvailable(item)) return;
    const flavorString = flavor || '';
    const key = cartItemKey(item.id, flavorString);
    handleIncrease(key);
    // 空白備註不覆蓋購物車裡既有的備註
    if (String(pickerNote || '').trim()) handleItemNoteChange(key, pickerNote);
    closePicker();
  };

  const clearItemNote = (itemKey) => {
    const key = `${activeScope}:${itemKey}`;
    setItemNotes(prev => {
      if (!(key in prev)) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const handleItemNoteChange = (itemKey, value) => {
    const next = String(value || '').slice(0, ITEM_NOTE_MAX);
    const key = `${activeScope}:${itemKey}`;
    setItemNotes(prev => {
      const copy = { ...prev };
      if (next.trim()) copy[key] = next;
      else delete copy[key];
      return copy;
    });
  };

  const handleDecrease = (itemKey) => {
    const key = String(itemKey);
    setActiveCart(prev => {
      const currentCount = prev[key] || 0;
      if (currentCount <= 1) {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      }
      return {
        ...prev,
        [key]: currentCount - 1
      };
    });
    if ((activeCart[key] || 0) <= 1) clearItemNote(key);
  };

  const handleRemoveItem = (itemKey) => {
    const key = String(itemKey);
    setActiveCart(prev => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    clearItemNote(key);
  };

  const handlePickupTypeChange = (nextType) => {
    setPickupType(nextType);
    if (nextType === 'ASAP') setPickupTime(null);
  };

  const handlePickupTimeChange = (time) => {
    setPickupTime(time);
    setPickupType('SCHEDULED');
  };

  const handlePickupRefChange = (value) => {
    setPickupRef(value);
    setPickupRefDirty(true);
  };

  // 只計入仍存在且可供應（未售完／未下架）的品項，避免金額與送出內容出現幽靈或售完品項。
  const isOrderableEntry = ([key]) => {
    const item = findMenuItemByKey(menuItems, key);
    return Boolean(item) && isItemAvailable(item)
      && (item.category !== 'combo' || isComboAvailable(item, menuItems));
  };
  const cartEntries = Object.entries(activeCart).filter(isOrderableEntry);
  const totalCount = cartEntries.reduce((sum, [, qty]) => sum + qty, 0);
  const totalPrice = cartEntries.reduce((sum, [key, qty]) => {
    const item = findMenuItemByKey(menuItems, key);
    return sum + (item ? itemPriceWithOptions(item, parseCartItemKey(key).flavor) * qty : 0);
  }, 0);
  const activeUnavailableNames = unavailableCartNames(activeCart, menuItems);

  // 內用主單與外帶子單各自的金額，結帳時需要分開顯示
  const mainEntries = Object.entries(cart).filter(isOrderableEntry);
  const mainCount = mainEntries.reduce((sum, [, qty]) => sum + qty, 0);
  const mainTotal = mainEntries.reduce((sum, [key, qty]) => {
    const item = findMenuItemByKey(menuItems, key);
    return sum + (item ? itemPriceWithOptions(item, parseCartItemKey(key).flavor) * qty : 0);
  }, 0);
  const subEntries = Object.entries(takeoutSubOrderCart).filter(isOrderableEntry);
  const subCount = subEntries.reduce((sum, [, qty]) => sum + qty, 0);
  const subTotal = subEntries.reduce((sum, [key, qty]) => {
    const item = findMenuItemByKey(menuItems, key);
    return sum + (item ? itemPriceWithOptions(item, parseCartItemKey(key).flavor) * qty : 0);
  }, 0);

  const query = searchText.trim().toLowerCase();
  const filteredItems = menuItems.filter(item => item.available !== false && (
    !query ||
    item.name.toLowerCase().includes(query) ||
    (item.description || '').toLowerCase().includes(query)
  ));
  const favoriteItems = favoriteView ? filterFavoriteItems(filteredItems, favorites) : [];
  const sections = favoriteView
    ? (favoriteItems.length > 0 ? [{ id: FAVORITES_CATEGORY_ID, name: '我的最愛', items: favoriteItems }] : [])
    : CUSTOMER_CATEGORIES
      .map(cat => ({ ...cat, items: filteredItems.filter(item => item.category === cat.id) }))
      .filter(section => section.items.length > 0);
  const noFavoritesYet = favoriteView && favorites.length === 0;

  // 目前分類 chip 變動時，把標籤列捲到該 chip 置中（只在分類切換時跑，不隨菜單垂直捲動重設）。
  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return;
    const chip = el.querySelector('.menu-tab-chip.active');
    if (!chip) return;
    const containerRect = el.getBoundingClientRect();
    const chipRect = chip.getBoundingClientRect();
    const left = activeTabScrollLeft({
      containerWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
      chipOffsetLeft: chipRect.left - containerRect.left + el.scrollLeft,
      chipWidth: chipRect.width,
    });
    if (typeof el.scrollTo === 'function') el.scrollTo({ left, behavior: 'smooth' });
    else el.scrollLeft = left;
  }, [activeCategory, favoriteView, query]);

  const refreshOrders = async () => {
    const next = await refreshContextOrders();
    // 前方訂單數不含自己的訂單（內用與外帶一起算）
    setQueueInfo(await getQueueAhead({ excludeIds: next.map(order => order.orderId) }));
  };

  const handleOpenStatus = async () => {
    setIsStatusOpen(true);
    setOrderError('');
    try { await refreshOrders(); }
    catch (error) { setOrderError(error.message); }
  };

  const handleCancelOrder = async (order) => {
    if (orderActionBusy) return;
    if (!window.confirm(`確定要取消訂單 ${formatOrderNo(order)} 嗎？`)) return;
    setOrderActionBusy(true);
    setOrderError('');
    try {
      await cancelGuestOrder(order.orderId);
      await refreshOrders();
    } catch (error) {
      setOrderError(error.message);
    } finally {
      setOrderActionBusy(false);
    }
  };

  // 修改＝先取消原 pending 訂單，再把品項載回對應購物車，顧客調整後重新送出。
  const handleModifyOrder = async (order) => {
    if (orderActionBusy) return;
    const restore = buildRestoreCart(order, menuItems);
    const isSubOrder = restoreCartTarget(order, { isTakeout }) === 'sub';
    const existingCart = isSubOrder ? takeoutSubOrderCart : cart;
    const existingCount = Object.values(existingCart).reduce((sum, qty) => sum + (Number(qty) || 0), 0);
    const confirmText = '將取消原訂單並把品項放回購物車，修改後請重新送出。'
      + (existingCount > 0 ? `\n目前購物車已有 ${existingCount} 項，會一併保留（數量合併）。` : '');
    if (!window.confirm(confirmText)) return;
    setOrderActionBusy(true);
    setOrderError('');
    try {
      await cancelGuestOrder(order.orderId);
    } catch (error) {
      setOrderError(error.message);
      setOrderActionBusy(false);
      return;
    }
    const scope = isSubOrder ? 'sub' : 'main';
    const mergedCart = { ...existingCart };
    Object.entries(restore.cart).forEach(([key, qty]) => {
      mergedCart[key] = Math.min(99, (Number(mergedCart[key]) || 0) + qty);
    });
    const targetKey = isSubOrder ? subStorageKey : storageKey;
    try {
      localStorage.setItem(targetKey, JSON.stringify(mergedCart));
      localStorage.setItem(cartTimeKey(targetKey), String(Date.now()));
    } catch { /* 儲存失敗時仍可從畫面狀態繼續修改 */ }
    setItemNotes(prev => {
      const next = { ...prev };
      Object.entries(restore.itemNotes).forEach(([itemKey, note]) => {
        next[`${scope}:${itemKey}`] = note;
      });
      return next;
    });
    if (restore.orderNote) {
      setOrderNotes(prev => ({ ...prev, [scope]: restore.orderNote }));
    }
    if (isSubOrder) {
      setTakeoutSubOrderCart(mergedCart);
      setIsTakingOutSub(true);
      // 重送外帶子單時仍保留原本的主單關聯
      if (order.parentOrderId) setLastMainOrderId(prev => prev || order.parentOrderId);
    } else {
      setCart(mergedCart);
    }
    setIsStatusOpen(false);
    if (restore.skipped.length > 0) {
      window.alert(`以下品項已售完或下架，未放回購物車：${restore.skipped.join('、')}`);
    }
    try { await refreshOrders(); } catch (error) { console.error('更新訂單狀態失敗：', error); }
    setOrderActionBusy(false);
  };

  const handleToggleFavorite = (id) => {
    const next = toggleFavorite(id, favorites);
    // 寫入失敗時保留原狀態，避免畫面與 localStorage 不一致
    if (!saveFavorites(next)) return;
    setFavorites(next);
  };

  const favoriteLabel = (item) => {
    const favorited = isFavorite(item.id, favorites);
    return (
      <button
        type="button"
        className={`menu-fav-btn ${favorited ? 'favorited' : ''}`}
        onClick={(event) => { event.stopPropagation(); handleToggleFavorite(item.id); }}
        aria-pressed={favorited}
        aria-label={favorited ? `★ 取消收藏 ${item.name}` : `☆ 收藏 ${item.name}`}
      >
        {favorited ? '★' : '☆'}
      </button>
    );
  };

  const likeLabel = (key, name) => {
    const liked = Boolean(likes[key]);
    const count = likeCounts[key] ?? (liked ? 1 : 0);
    return (
      <button
        type="button"
        className={`menu-like-btn ${liked ? 'liked' : ''}`}
        onClick={(event) => { event.stopPropagation(); toggleLike(key); }}
        aria-pressed={liked}
        aria-label={`${liked ? '❤️' : '🤍'} ${count} ${liked ? '取消按讚' : '按讚'} ${name}`}
      >
        {liked ? '❤️' : '🤍'} {count}
      </button>
    );
  };

  // 保留目前的 mode/tableId/seat/type/ref，Home → Menu → Reviews → Menu 往返不遺失。
  const navParams = buildCustomerQuery(searchParams);
  if (!navParams.get('type')) navParams.set('type', orderType);
  if (!navParams.get('mode')) navParams.set('mode', isTakeout ? 'takeout' : 'dine-in');
  if (!isTakeout) {
    if (!navParams.get('seat')) navParams.set('seat', seatParam);
    if (!navParams.get('tableId')) navParams.set('tableId', seatParam);
  }
  const reviewAverage = averageRating(reviews);
  const reviewStars = reviewAverage === null
    ? ''
    : '★'.repeat(Math.min(5, Math.max(1, Math.round(reviewAverage))))
      + '☆'.repeat(5 - Math.min(5, Math.max(1, Math.round(reviewAverage))));
  const reviewAriaLabel = reviewAverage === null
    ? undefined
    : `查看顧客評價（平均 ${reviewAverage.toFixed(1)} / 5，${reviews.length} 則評論）`;

  const handleBackHome = () => {
    navigate(`/customer?${navParams.toString()}`);
  };

  const clearScopeNotes = (scope) => {
    setItemNotes(prev => Object.fromEntries(
      Object.entries(prev).filter(([key]) => !key.startsWith(`${scope}:`)),
    ));
    setOrderNotes(prev => ({ ...prev, [scope]: '' }));
  };

  // 建立符合新 model 的訂單物件
  const buildOrder = ({ items, orderMode, pickupTypeValue, pickupTimeValue, parentOrderId = null, notesScope = activeScope }) => {
    const now = new Date();
    const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const orderItems = items.map(([key, qty]) => {
      const { id, flavor } = parseCartItemKey(key);
      const item = menuItems.find(i => i.id === id);
      const itemNote = String(itemNotes[`${notesScope}:${key}`] || '').trim().slice(0, ITEM_NOTE_MAX);
      const unitPrice = itemPriceWithOptions(item, flavor);
      return {
        id: item.id,
        name: itemDisplayName(item.name, flavor),
        price: unitPrice,
        qty,
        subtotal: unitPrice * qty,
        ...(itemNote ? { note: itemNote } : {}),
      };
    });
    const isTakeoutOrder = orderMode === ORDER_MODE.TAKEOUT;
    return {
      orderId: createOrderId(),
      mode: orderMode,
      orderType: isTakeoutOrder ? 'takeout' : 'dine-in',
      tableId: isTakeoutOrder ? null : tableId,
      // 外帶子單記錄來源內用桌，方便顧客在訂單頁一起看到兩筆
      ownerSeat: isTakeoutOrder ? seatNumber : null,
      parentOrderId,
      seat: isTakeoutOrder ? TAKEOUT_SEAT : seatNumber,
      pickupType: pickupTypeValue,
      pickupRef: isTakeoutOrder ? effectivePickupRef.trim() : '',
      pickupTime: pickupTimeValue,
      estimatedReadyAt,
      createdDate: dateKey,
      orderNote: String(orderNotes[notesScope] || '').trim().slice(0, ORDER_NOTE_MAX) || null,
      items: orderItems,
      totalPrice: orderItems.reduce((sum, item) => sum + item.subtotal, 0),
      status: 'pending',
      refundStatus: 'NOT_REQUIRED',
      queueNumber: null,
      createdAt: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
    };
  };

  // 結帳：送出前重新向後端確認時段仍有效，再建立訂單。
  const handleCheckout = async ({ pickupType: selectedType, skipQueueCheck = false, combine = false, paymentMethod = 'counter' } = {}) => {
    if (checkoutBusy || connection === 'offline' || !navigator.onLine) return;
    // 送出是 user gesture：順勢解鎖提示音，若尚未決定通知權限也一併詢問。
    requestNotification();

    if (activeUnavailableNames.length > 0) {
      setOrderError(`以下品項已售完或下架，請先從購物車移除後再送出：${activeUnavailableNames.join('、')}`);
      return;
    }
    if (totalCount === 0) {
      setOrderError('購物車是空的，請先選擇餐點');
      return;
    }

    const checkoutMode = isTakingOutSub ? ORDER_MODE.TAKEOUT : mode;
    const canCombine = checkoutMode === ORDER_MODE.DINE_IN && subCount > 0;
    let shouldCombine = combine;

    // 內用主單 + 外帶子單同時存在時，詢問一起或分開結帳
    if (canCombine && !skipQueueCheck) {
      shouldCombine = window.confirm(
        `外帶子單還有 ${subCount} 項（NT$ ${subTotal}）。\n\n按「確定」：內用主單與外帶子單一起送出。\n按「取消」：只結內用主單，外帶子單稍後分開結帳。`,
      );
    }

    setCheckoutBusy(true);
    setOrderError('');

    // 已選定預約時段者代表顧客已接受分流建議，不再重複彈出隊伍過長警示。
    if (!skipQueueCheck && selectedType !== 'SCHEDULED') {
      try {
        // 先確認目前製作中的訂單數量
        const activeCount = await getActiveOrderCount();

        if (activeCount >= 10) {
          setPendingCheckout({ pickupType: selectedType, combine: shouldCombine, paymentMethod });
          setIsQueueWarningOpen(true);
          setRecommendedSlot(null);
          setCheckoutBusy(false);
          // 只對外帶單推薦預約時段（內用沒有預約時段可選）
          if (checkoutMode === ORDER_MODE.TAKEOUT) {
            refreshSchedule()
              .then((schedule) => {
                if (schedule) setRecommendedSlot(findNextAvailableSlot(schedule.slots));
              })
              .catch(() => {});
          }
          return;
        }
      } catch (error) {
        setOrderError(`檢查隊伍狀態失敗：${error.message}`);
        setCheckoutBusy(false);
        return;
      }
    }

    let schedule;
    try {
      schedule = await fetchPickupSchedule();
    } catch (error) {
      setOrderError(`無法確認取餐時段：${error.message}。請稍後再試。`);
      setCheckoutBusy(false);
      return;
    }
    setAvailableSlots(schedule.slots || []);
    setEstimatedReadyAt(schedule.estimatedReadyAt || null);

    const scheduled = checkoutMode === ORDER_MODE.TAKEOUT && selectedType === 'SCHEDULED';
    let finalPickupTime = schedule.estimatedReadyAt;
    if (scheduled) {
      const slot = (schedule.slots || []).find(item => item.time === pickupTime);
      if (!slot || slot.remaining <= 0) {
        setOrderError('該時段已滿，請改選');
        setPickupTime(null);
        setCheckoutBusy(false);
        return;
      }
      finalPickupTime = slot.time;
    }

    const combined = !isTakingOutSub && shouldCombine && subCount > 0;
    const showRecovered = (order) => alert(`已確認前次訂單！\n取餐方式：${orderTypeLabel(order.orderType)}\n${order.pickupRef ? `取餐識別：${order.pickupRef}\n` : ''}預定取餐：約 ${order.pickupTime}\n總金額：$${order.totalPrice}\n目前購物車尚未送出，請再次確認送出。`);

    try {
      // Recheck both carts immediately before submitting, even if a tab missed a menu update.
      const latest = supabase ? await getRemoteMenu() : getMenu();
      const freshMenu = prepareMenuItems(latest);
      const carts = combined ? [cart, takeoutSubOrderCart] : [activeCart];
      const blocked = carts.flatMap(current => unavailableCartNames(current, freshMenu));
      const changed = carts.some(current => Object.keys(current).some(key => {
        const before = findMenuItemByKey(menuItems, key);
        const after = findMenuItemByKey(freshMenu, key);
        return !before || !after || before.price !== after.price || before.name !== after.name
          || JSON.stringify(before.includes) !== JSON.stringify(after.includes)
          || JSON.stringify(before.optionGroups) !== JSON.stringify(after.optionGroups);
      }));
      if (blocked.length || changed) {
        applyMenu(latest);
        setOrderError(blocked.length
          ? '餐點已售完或下架：' + blocked.join('、') + '。請確認購物車。'
          : '菜單已更新，請重新確認購物車。');
        return;
      }
      let submitted;
      let submittedSub = null;
      let onlinePayError = '';

      if (combined) {
        // 一起結帳：外帶子單獨立成一筆並指向內用主單；
        // 主單成功就立刻清掉主單購物車，子單失敗時重試只補送子單。
        const result = await submitCombinedOrders({
          submitMain: () => placeOrder(buildOrder({
            items: cartEntries,
            orderMode: checkoutMode,
            pickupTypeValue: scheduled ? 'scheduled' : 'asap',
            pickupTimeValue: finalPickupTime,
            parentOrderId: null,
          })),
          onMainSubmitted: (main) => {
            if (main.recoveredPrevious) {
              showRecovered(main);
              return false;
            }
            setCart({});
            clearScopeNotes('main');
            setLastMainOrderId(main.orderId);
            return true;
          },
          submitSub: (main) => placeOrder(buildOrder({
            items: subEntries,
            orderMode: ORDER_MODE.TAKEOUT,
            pickupTypeValue: 'asap',
            pickupTimeValue: schedule.estimatedReadyAt,
            parentOrderId: main.orderId,
            notesScope: 'sub',
          })),
        });
        if (result.stopped) return;
        if (result.subError) {
          setIsTakingOutSub(true);
          setIsCartOpen(true);
          setOrderError(`內用主單已送出（${formatOrderNo(result.main)}），外帶子單送出失敗：${result.subError.message}。請重試外帶子單。`);
          return;
        }
        submitted = result.main;
        submittedSub = result.sub;
      } else {
        submitted = await placeOrder(buildOrder({
          items: cartEntries,
          orderMode: checkoutMode,
          pickupTypeValue: scheduled ? 'scheduled' : 'asap',
          pickupTimeValue: finalPickupTime,
          // 分開結帳時，外帶子單仍可回溯到本次內用主單
          parentOrderId: isTakingOutSub ? lastMainOrderId : null,
        }));
        if (submitted.recoveredPrevious) {
          showRecovered(submitted);
          return;
        }
      }

      // 外帶線上付款（模擬）：送出後直接標記已付款＋已接受；失敗保留原訂單（未付款）。
      if (checkoutMode === ORDER_MODE.TAKEOUT && paymentMethod === 'online') {
        try {
          submitted = await payGuestOrder(submitted.orderId);
        } catch (error) {
          onlinePayError = '線上付款失敗：' + error.message;
        }
      }

      // API 確認成功後才重置，送出失敗時顧客的購物車會完整保留。
      // 主單（內用或純外帶）一定清空；一起結帳的外帶子單成功後才清空。
      if (!isTakingOutSub) setCart({});
      if (isTakingOutSub || combined) setTakeoutSubOrderCart({});

      // 取餐表單狀態一併歸零，回到菜單時每個品項都是 0 份
      setPickupType('ASAP');
      setPickupTime(null);
      setPickupRef('');
      setPickupRefDirty(false);
      // 送出成功才清空該張單的備註；失敗時保留在畫面讓顧客重試
      if (!isTakingOutSub) clearScopeNotes('main');
      if (isTakingOutSub || combined) clearScopeNotes('sub');
      setOrderError(onlinePayError);
      setPendingCheckout(null);
      setIsQueueWarningOpen(false);
      setQueueInfo(null);
      setLastMainOrderId(checkoutMode === ORDER_MODE.DINE_IN ? submitted.orderId : lastMainOrderId);

      setIsCartOpen(false);
      setIsTakingOutSub(false);
      setPlacedOrder({ ...submitted, subOrder: submittedSub });
    } catch (error) {
      if (error.message.includes('該時段已滿')) {
        setPickupTime(null);
        setOrderError('該時段已滿，請改選');
        try {
          const latest = await fetchPickupSchedule();
          setAvailableSlots(latest.slots || []);
          setEstimatedReadyAt(latest.estimatedReadyAt || null);
        } catch { /* 保留原始錯誤訊息，讓顧客可手動重新整理 */ }
      } else {
        setOrderError(`送出失敗：${error.message}。請重試，重試會安全地確認前次訂單。`);
      }
    } finally {
      setCheckoutBusy(false);
    }
  };

  // 顧客確認仍要送出
  const handleConfirmQueueOrder = () => {
    const options = pendingCheckout || {};
    setIsQueueWarningOpen(false);
    setPendingCheckout(null);
    setRecommendedSlot(null);
    // skipQueueCheck：已提醒過隊伍過長，不再重複檢查
    handleCheckout({ ...options, skipQueueCheck: true });
  };

  // 顧客選擇返回
  const handleBackFromQueueWarning = () => {
    setIsQueueWarningOpen(false);
    setPendingCheckout(null);
    setRecommendedSlot(null);
  };

  // 接受推薦時段：改為預約取餐、關閉警示並回到購物車讓顧客確認送出
  const handleAcceptRecommendedSlot = () => {
    if (!recommendedSlot) return;
    setPickupType('SCHEDULED');
    setPickupTime(recommendedSlot.time);
    setIsQueueWarningOpen(false);
    setPendingCheckout(null);
    setRecommendedSlot(null);
    setIsCartOpen(true);
  };

  // 收據毀損或訂單讀取失敗時，讓顧客清除本機收據後重新讀取。
  const handleClearLocalReceipts = async () => {
    if (!window.confirm('清除本機訂單收據後，此裝置將無法查看先前未完成的訂單。\n確定要清除並重新開始嗎？')) return;
    setOrderError('');
    try { await clearLocalData(); }
    catch (error) { setOrderError(error.message); }
  };

  useEscapeKey(() => setPlacedOrder(null), Boolean(placedOrder));
  useEscapeKey(handleBackFromQueueWarning, isQueueWarningOpen);
  useEscapeKey(() => setIsStatusOpen(false), isStatusOpen);

  const activeOrder = myOrders.find(order => order.orderId === selectedOrderId) || myOrders[0] || null;

  return (
    <div className="menu-container">
      {connection && createPortal(
        <div role="status" aria-live="polite" style={{
          position: 'fixed', top: 'calc(env(safe-area-inset-top, 0px) + 6px)',
          left: '50%', transform: 'translateX(-50%)', zIndex: 10000,
          width: 'max-content', maxWidth: '90vw', boxSizing: 'border-box',
          padding: '8px 14px', borderRadius: 12, pointerEvents: 'none',
          background: connection === 'online' ? '#17613f' : '#823500',
          color: 'white', fontSize: 14, textAlign: 'center',
          boxShadow: '0 3px 12px #0002',
        }}>
          {connectionMessages[connection]}
        </div>,
        document.body
      )}
      
      {/* 1. 頂部導覽列 */}
      <div className="menu-header">
        <div className="menu-header-main">
          <button className="menu-back-btn" onClick={handleBackHome} title="回到首頁">←</button>
          <span className="menu-title-text">線上點餐系統</span>
          <div className="menu-header-tags">
            {isTakingOutSub ? (
              <>
                <span className="menu-mode-tag takeout">🥡 外帶子單</span>
                <span className="menu-seat-tag">與內用主單分開結帳</span>
              </>
            ) : isTakeout ? (
              <>
                <span className="menu-mode-tag takeout">🥡 外帶</span>
                {effectivePickupRef.trim() && (
                  <span className="menu-seat-tag">{effectivePickupRef.trim()}</span>
                )}
              </>
            ) : (
              <span className="menu-seat-tag">桌號：{seatNumber}</span>
            )}
          </div>
        </div>
        <div className="menu-header-actions">
          {!isTakeout && !isTakingOutSub && (
            <button className="menu-status-check-btn" onClick={openTakeoutSubOrder}>
              🥡 加點外帶
            </button>
          )}
          {isTakingOutSub && (
            <button className="menu-status-check-btn" onClick={() => setIsTakingOutSub(false)}>
              ← 回內用
            </button>
          )}
          <button
            type="button"
            className={`menu-status-check-btn${reviewStars ? ' menu-eval-btn' : ''}`}
            onClick={() => navigate(`/customer/reviews?${navParams.toString()}`)}
            aria-label={reviewAriaLabel}
            title={reviewAriaLabel}
          >
            {reviewStars ? <span className="menu-eval-stars" aria-hidden="true">{reviewStars}</span> : '★ 評價'}
          </button>
          <button className="menu-status-check-btn" onClick={handleOpenStatus}>
            📋 訂單記錄
          </button>
        </div>
      </div>

      {/* 2. 搜尋 + 橫向分類標籤列 */}
      <div className="menu-search-row">
        <input
          className="menu-search-input"
          type="text"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder="搜尋餐點，例如：蛋餅、奶茶"
          aria-label="搜尋餐點"
        />
        {searchText && (
          <button className="menu-search-clear" onClick={() => setSearchText('')} aria-label="✕ 清除搜尋">✕</button>
        )}
      </div>

      <div
        className={`menu-tabs-horizontal${tabsAtEnd ? ' tabs-end' : ''}`}
        ref={tabsRef}
        onScroll={syncTabsEnd}
        onPointerDown={handleTabsPointerDown}
        onPointerMove={handleTabsPointerMove}
        onPointerUp={endTabsDrag}
        onPointerCancel={endTabsDrag}
        onClickCapture={handleTabsClickCapture}
      >
        <button
          type="button"
          className={`menu-tab-chip menu-fav-tab ${favoriteView ? 'active' : ''}`}
          data-cat-id={FAVORITES_CATEGORY_ID}
          onClick={handleSelectFavorites}
          aria-pressed={favoriteView}
        >
          ★ 我的最愛
        </button>
        {CUSTOMER_CATEGORIES.map(cat => (
          <button
            key={cat.id}
            data-cat-id={cat.id}
            className={`menu-tab-chip ${!favoriteView && !query && activeCategory === cat.id ? 'active' : ''}`}
            onClick={() => handleScrollToCategory(cat.id)}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* 3. 菜單列表區 */}
      <div className="menu-scroll-area" ref={scrollRef} onScroll={handleMenuScroll}>
        {menuLoadError && (
          <p className="menu-empty-message" role="alert">{menuLoadError}</p>
        )}
        {menuItems.length === 0 ? (
          <p className="menu-empty-message">{menuLoading ? '菜單載入中…' : '目前沒有可點的餐點。'}</p>
        ) : noFavoritesYet ? (
          <p className="menu-empty-message">還沒有收藏的餐點，點擊星號即可收藏</p>
        ) : sections.length === 0 ? (
          <p className="menu-empty-message">
            {query
              ? `找不到「${searchText.trim()}」相關餐點，換個關鍵字試試。`
              : (favoriteView ? '收藏的餐點目前不在菜單中。' : '目前沒有可點的餐點。')}
          </p>
        ) : (
          sections.map(section => {
            return (
              <div 
                key={section.id} 
                className="menu-category-section"
                ref={el => categoryRefs.current[section.id] = el}
              >
                <h3 className="menu-category-title">{section.name}</h3>
                
                <div className="menu-items-grid">
                  {section.items.map(item => {
                    const itemKey = cartItemKey(item.id);
                    const flavors = parseFlavorOptions(item);
                    const hasFlavors = flavors.length > 0;
                    const hasOptions = (Array.isArray(item.optionGroups) && item.optionGroups.length > 0) || hasFlavors;
                    const minRequiredExtra = (item.optionGroups || []).reduce((sum, group) => {
                      if (!group.required || !Array.isArray(group.choices) || group.choices.length === 0) return sum;
                      return sum + Math.min(...group.choices.map((choice) => Number(choice.priceDelta) || 0));
                    }, 0);
                    const qty = Object.entries(activeCart)
                      .filter(([key]) => parseCartItemKey(key).id === item.id)
                      .reduce((sum, [, count]) => sum + Number(count || 0), 0);
                    const soldOut = !isItemAvailable(item)
                      || (item.category === 'combo' && !isComboAvailable(item, menuItems));
                    const tags = Array.isArray(item.tags) ? item.tags : [];
                    const imageSrc = brokenImages[item.id]
                      ? ''
                      : (isPlaceholderImage(item.image) ? (CATEGORY_DEFAULT_IMAGES[item.category] || '') : item.image);
                    const fallback = getMenuImageFallback(item.category);
                    const cardInteractive = !soldOut && hasOptions;
                    return (
                      <div
                        key={item.id}
                        className={`menu-item-card ${soldOut ? 'sold-out' : ''} ${cardInteractive ? 'clickable' : ''}`}
                        onClick={cardInteractive ? () => openPicker(item) : undefined}
                      >
                        <div className="menu-item-text-group">
                          {(tags.length > 0 || soldOut) && (
                            <div className="menu-item-tags">
                              {tags.map(tag => (
                                <span key={tag} className="menu-item-tag">{tag}</span>
                              ))}
                              {soldOut && <span className="menu-item-tag soldout-tag">今日售完</span>}
                            </div>
                          )}
                          <h4 className="menu-item-name">{item.name}</h4>
                          <p className="menu-item-desc">{item.description || '美味推薦，現點現做'}</p>
                          {Array.isArray(item.includes) && item.includes.length > 0 && (
                            <p className="menu-item-includes">內含：{item.includes.join('、')}</p>
                          )}
                          <div className="menu-item-row">
                            <span className="menu-item-price-group">
                              {item.originalPrice > item.price && (
                                <span className="menu-item-original-price">${item.originalPrice}</span>
                              )}
                              <span className="menu-item-price">${item.price}{minRequiredExtra > 0 ? ' 起' : ''}</span>
                            </span>
                            {likeLabel(`menu:${item.id}`, item.name)}
                            {favoriteLabel(item)}
                            
                            {soldOut ? (
                              <button className="menu-plus-btn soldout" disabled onClick={(event) => event.stopPropagation()} aria-label={`${item.name} 今日售完`}>
                                售完
                              </button>
                            ) : hasOptions ? (
                              <div className="menu-flavor-control">
                                {qty > 0 && <span className="menu-flavor-qty">已選 {qty}</span>}
                                <button
                                  className="menu-plus-btn"
                                  onClick={(event) => { event.stopPropagation(); openPicker(item); }}
                                  aria-label={`+ 選擇 ${item.name} 選項`}
                                >
                                  +
                                </button>
                              </div>
                            ) : qty === 0 ? (
                              <button className="menu-plus-btn" onClick={(event) => { event.stopPropagation(); handleIncrease(itemKey); }} aria-label={`+ 加入 ${item.name}`}>
                                +
                              </button>
                            ) : (
                              <div className="menu-counter-control">
                                <button className="counter-btn" onClick={(event) => { event.stopPropagation(); handleDecrease(itemKey); }} aria-label={`- 減少 ${item.name}`}>-</button>
                                <span className="counter-num">{qty}</span>
                                <button className="counter-btn" onClick={(event) => { event.stopPropagation(); handleIncrease(itemKey); }} aria-label={`+ 增加 ${item.name}`}>+</button>
                              </div>
                            )
                            }
                          </div>
                        </div>
                        {imageSrc ? (
                          <img
                            src={imageSrc}
                            alt={item.name}
                            className="menu-item-image"
                            loading="lazy"
                            onError={() => setBrokenImages(prev => ({ ...prev, [item.id]: true }))}
                          />
                        ) : (
                          <div
                            className="menu-item-image menu-item-image-fallback"
                            style={{ background: fallback.gradient }}
                            aria-hidden="true"
                          >
                            <span>{fallback.emoji}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 售完或下架品項仍在購物車時提示移除 */}
      {activeUnavailableNames.length > 0 && (
        <div className="menu-unavailable-bar" role="alert">
          ⚠️ 以下品項已售完或下架，請從購物車移除：{activeUnavailableNames.join('、')}
        </div>
      )}

      {/* 4. 浮動購物車（外帶子單入口與主列共用同一個固定容器） */}
      {(totalCount > 0 || activeUnavailableNames.length > 0 || (!isTakeout && !isTakingOutSub && subCount > 0)) && (
        <div className="menu-footer-stack">
          {!isTakeout && !isTakingOutSub && subCount > 0 && (
            <div className="menu-sub-order-bar">
              <span>🥡 外帶子單 {subCount} 份 · NT$ {subTotal}</span>
              <button type="button" onClick={openTakeoutSubOrder}>切換填寫</button>
            </div>
          )}
          {(totalCount > 0 || activeUnavailableNames.length > 0) && (
            <button
              type="button"
              className="menu-footer-bar"
              onClick={() => setIsCartOpen(true)}
            >
              <span className="menu-cart-info">
                <span className="menu-cart-count">
                  <span className="menu-cart-label-full">🛒 {isTakingOutSub ? '外帶子單已選' : '已選'}</span>
                  <span className="menu-cart-label-short">🛒 {isTakingOutSub ? '外帶子單' : '已選'}</span>{' '}
                  <b>{totalCount}</b> 份
                </span>
                <span className="menu-total-price">總計 NT$ {totalPrice}</span>
              </span>
              <span className="menu-checkout-btn">
                查看購物車 ➔
              </span>
            </button>
          )}
        </div>
      )}

      {/* 多口味／客製化選項視窗 */}
      {flavorPickerItem && (() => {
        const item = flavorPickerItem;
        const legacyFlavors = parseFlavorOptions(item);
        const groups = (item.optionGroups || []).filter(
          (group) => Array.isArray(group.choices) && group.choices.length > 0,
        );
        const flavorString = buildPickerFlavor(item, pickerSelection);
        const pickerPrice = itemPriceWithOptions(item, flavorString);
        const canAdd = pickerRequiredMet(item, pickerSelection);
        return (
          <div className="cart-modal-overlay" onClick={closePicker}>
            <div
              className="cart-modal-content flavor-picker-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="flavor-picker-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cart-modal-header">
                <h3 id="flavor-picker-title">選擇選項</h3>
                <button type="button" className="cart-close-btn" onClick={closePicker} aria-label="✕ 關閉選項選單">✕</button>
              </div>
              <div className="flavor-picker-body">
                <p className="flavor-picker-item-name">{item.name}</p>
                <div className="flavor-picker-groups">
                  {legacyFlavors.length > 0 && (
                    <div className="flavor-picker-group" role="group" aria-label="口味">
                      <span className="flavor-picker-group-label">口味 *</span>
                      <div className="flavor-picker-choices">
                        {legacyFlavors.map((label) => {
                          const selected = (pickerSelection[LEGACY_GROUP_KEY] || []).includes(label);
                          return (
                            <button
                              key={label}
                              type="button"
                              className={`flavor-option-btn ${selected ? 'selected' : ''}`}
                              aria-pressed={selected}
                              onClick={() => togglePickerChoice(LEGACY_GROUP_KEY, label, true)}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {groups.map((group, gi) => {
                    const groupKey = pickerGroupKey(group, gi);
                    const chosen = pickerSelection[groupKey] || [];
                    const isSingle = group.type !== 'multi';
                    return (
                      <div key={groupKey} className="flavor-picker-group" role="group" aria-label={group.name}>
                        <span className="flavor-picker-group-label">
                          {group.name}{group.required ? ' *' : ''}
                        </span>
                        <div className="flavor-picker-choices">
                          {group.choices.map((choice) => {
                            const selected = chosen.includes(choice.label);
                            const delta = Number(choice.priceDelta) || 0;
                            return (
                              <button
                                key={choice.id || choice.label}
                                type="button"
                                className={`flavor-option-btn ${selected ? 'selected' : ''}`}
                                aria-pressed={selected}
                                onClick={() => togglePickerChoice(groupKey, choice.label, isSingle)}
                              >
                                {choice.label}{delta > 0 ? ` +$${delta}` : ''}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flavor-picker-note">
                  <label className="flavor-picker-group-label" htmlFor="flavor-picker-note">備註</label>
                  <textarea
                    id="flavor-picker-note"
                    className="flavor-picker-note-input"
                    value={pickerNote}
                    onChange={(event) => setPickerNote(event.target.value.slice(0, ITEM_NOTE_MAX))}
                    placeholder={item.category === 'drinks'
                      ? '例如：不要吸管、少冰'
                      : '不要什麼？例如：不要蔥、不要醬油膏'}
                    maxLength={ITEM_NOTE_MAX}
                    rows={2}
                  />
                </div>
                <div className="flavor-picker-footer">
                  <button
                    type="button"
                    className="cart-submit-btn"
                    disabled={!canAdd}
                    onClick={() => handlePickFlavor(item, flavorString)}
                  >
                    加入購物車 ${pickerPrice}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 5. 購物車彈窗 */}
      <CartModal 
        key={isCartOpen ? 'cart-open' : 'cart-closed'}
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={activeCart}
        menuItems={menuItems}
        itemNotes={activeItemNotes}
        onItemNoteChange={handleItemNoteChange}
        orderNote={activeOrderNote}
        onOrderNoteChange={(value) => setOrderNotes(prev => ({
          ...prev,
          [activeScope]: String(value || '').slice(0, ORDER_NOTE_MAX),
        }))}
        seatNumber={seatNumber}
        orderType={isTakingOutSub ? ORDER_TYPE.TAKEOUT : orderType}
        mode={isTakingOutSub ? ORDER_MODE.TAKEOUT : mode}
        isSubOrder={isTakingOutSub}
        mainSummary={!isTakingOutSub && !isTakeout ? { count: mainCount, total: mainTotal } : null}
        subSummary={!isTakingOutSub && !isTakeout && subCount > 0 ? { count: subCount, total: subTotal } : null}
        queue={queueInfo}
        pickupRef={effectivePickupRef}
        onPickupRefChange={handlePickupRefChange}
        pickupType={pickupType}
        onPickupTypeChange={handlePickupTypeChange}
        pickupTime={pickupTime}
        onPickupTimeChange={handlePickupTimeChange}
        estimatedReadyAt={estimatedReadyAt}
        availableSlots={availableSlots}
        scheduleLoading={scheduleLoading}
        scheduleError={scheduleError}
        onRefreshSchedule={refreshSchedule}
        onIncrease={handleIncrease}
        onDecrease={handleDecrease}
        onRemoveItem={handleRemoveItem}
        offline={connection === 'offline'}
        onCheckout={handleCheckout}
        busy={checkoutBusy}
        error={orderError}
      />

      {/* 6. 送出成功畫面 */}
      {placedOrder && (
        <div className="cart-modal-overlay" onClick={() => setPlacedOrder(null)}>
          <div
            className="cart-modal-content order-success"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-success-title"
            onClick={e => e.stopPropagation()}
          >
            <div className="order-success-icon" aria-hidden="true">🎉</div>
            <h3 id="order-success-title">訂單已送出！</h3>
            <p className="order-success-sub">店家接單後即可在「訂單記錄」查看製作進度</p>
            {orderError && <p role="alert" className="order-status-error">{orderError}</p>}

            <dl className="order-success-list">
              <div><dt>取餐方式</dt><dd>{orderTypeLabel(placedOrder.orderType)}</dd></div>
              {normalizeOrderType(placedOrder.orderType) === ORDER_TYPE.TAKEOUT ? (
                <>
                  {placedOrder.pickupRef && (
                    <div><dt>取餐識別</dt><dd>{placedOrder.pickupRef}</dd></div>
                  )}
                  <div>
                    <dt>{placedOrder.pickupType === 'scheduled' ? '預定取餐' : '盡快取餐'}</dt>
                    <dd>約 {placedOrder.pickupTime}</dd>
                  </div>
                </>
              ) : (
                <div><dt>桌號</dt><dd>{placedOrder.tableId || placedOrder.seat}</dd></div>
              )}
              <div><dt>總金額</dt><dd className="order-success-price">${placedOrder.totalPrice}</dd></div>
              <div><dt>訂單編號</dt><dd>{formatOrderNo(placedOrder)}</dd></div>
              <div><dt>付款狀態</dt><dd>{isPaidOrder(placedOrder) ? '已付款' : '現場付款（未付款）'}</dd></div>
            </dl>

            {placedOrder.subOrder && (
              <div className="order-success-suborder">
                <h4>🥡 外帶子單</h4>
                <dl className="order-success-list">
                  <div><dt>取餐識別</dt><dd>{placedOrder.subOrder.pickupRef || '未填'}</dd></div>
                  <div><dt>取餐方式</dt><dd>盡快取餐（約 {placedOrder.subOrder.pickupTime}）</dd></div>
                  <div><dt>總金額</dt><dd>${placedOrder.subOrder.totalPrice}</dd></div>
                  <div><dt>訂單編號</dt><dd>{formatOrderNo(placedOrder.subOrder)}</dd></div>
                  <div><dt>付款狀態</dt><dd>{isPaidOrder(placedOrder.subOrder) ? '已付款' : '現場付款（未付款）'}</dd></div>
                </dl>
              </div>
            )}
            {!placedOrder.subOrder && normalizeOrderType(placedOrder.orderType) === ORDER_TYPE.DINE_IN && subCount > 0 && (
              <p className="order-success-note">
                🥡 外帶子單尚未送出，請關閉後按「加點外帶」完成結帳。
              </p>
            )}

            <div className="order-success-actions">
              <button className="cart-submit-btn" onClick={() => { setPlacedOrder(null); handleOpenStatus(); }}>
                查看訂單狀態
              </button>
              <button className="order-success-secondary" onClick={() => setPlacedOrder(null)}>
                繼續點餐
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 訂單隊伍過長提醒視窗 */}
      {isQueueWarningOpen && (
        <div
          className="cart-modal-overlay"
          onClick={handleBackFromQueueWarning}
        >
          <div
            className="cart-modal-content queue-warning-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="queue-warning-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cart-modal-header">
              <h3 id="queue-warning-title">⏳ 訂單提醒</h3>
            </div>

            <div className="queue-warning-body">
              <p>
                目前訂單隊伍較長，需要額外等候時間。
              </p>

              <p>
                請問是否仍要送出訂單？
              </p>

              {recommendedSlot && (
                <div className="queue-warning-suggest">
                  <p>
                    建議改為預約 <b>{recommendedSlot.time}</b> 取餐，目前尚有空位
                  </p>
                  <button
                    type="button"
                    className="queue-suggest-btn"
                    onClick={handleAcceptRecommendedSlot}
                  >
                    改為此時段預約
                  </button>
                </div>
              )}
            </div>

            <div className="queue-warning-actions">
              <button
                type="button"
                className="queue-back-btn"
                onClick={handleBackFromQueueWarning}
              >
                返回
              </button>

              <button
                type="button"
                className="queue-confirm-btn"
                onClick={handleConfirmQueueOrder}
                disabled={checkoutBusy || connection === 'offline'}
              >
                {connection === 'offline' ? '⚠️ 離線中，無法送單' : '仍要送出'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. 訂單記錄面板 */}
      {isStatusOpen && (
        <div className="cart-modal-overlay" onClick={() => setIsStatusOpen(false)}>
          <div
            className="cart-modal-content order-status-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-status-title"
            onClick={e => e.stopPropagation()}
          >
            <div className="cart-modal-header">
              <h3 id="order-status-title">📋 訂單狀態</h3>
              <div className="order-status-header-actions">
                {notificationPermission === 'unsupported' ? (
                  <button
                    type="button"
                    className="menu-status-check-btn blocked"
                    disabled
                    title="此瀏覽器不支援桌面通知"
                  >
                    🔕 不支援通知
                  </button>
                ) : notificationPermission === 'denied' ? (
                  <button
                    type="button"
                    className="menu-status-check-btn blocked"
                    onClick={() => requestNotification()}
                    title="請到瀏覽器網站設定允許通知後再點此重新檢查"
                  >
                    🔕 通知已封鎖
                  </button>
                ) : notificationPermission === 'default' ? (
                  <button
                    type="button"
                    className="menu-status-check-btn"
                    onClick={toggleNotify}
                    title="點擊允許瀏覽器通知"
                  >
                    🔔 開啟通知
                  </button>
                ) : (
                  <button
                    type="button"
                    className={`menu-status-check-btn ${notifyEnabled ? 'active' : ''}`}
                    onClick={toggleNotify}
                    aria-pressed={notifyEnabled}
                  >
                    {notifyEnabled ? '🔔 通知開' : '🔕 通知關'}
                  </button>
                )}
                <button className="cart-close-btn" onClick={() => setIsStatusOpen(false)}>✕</button>
              </div>
            </div>

            {myOrders.length > 1 && (
              <div className="order-status-tabs" role="tablist" aria-label="切換訂單">
                {myOrders.map(order => (
                  <button
                    key={order.orderId}
                    type="button"
                    role="tab"
                    aria-selected={activeOrder?.orderId === order.orderId}
                    className={`order-status-tab ${activeOrder?.orderId === order.orderId ? 'active' : ''}`}
                    onClick={() => setSelectedOrderId(order.orderId)}
                  >
                    {orderTypeLabel(order.orderType)} {formatOrderNo(order)}
                  </button>
                ))}
              </div>
            )}

            <div className="cart-items-list order-status-list">
              {orderError && <p role="alert" className="order-status-error">{orderError}</p>}
              {ordersError && (
                <div role="alert" className="order-status-error">
                  <p>讀取訂單紀錄失敗：{ordersError}</p>
                  <button
                    type="button"
                    className="order-action-btn danger"
                    onClick={handleClearLocalReceipts}
                  >
                    清除本機收據重新開始
                  </button>
                </div>
              )}
              {myOrders.length === 0 ? (
                <p className="order-status-empty">目前沒有訂單紀錄</p>
              ) : (
                [activeOrder].filter(Boolean).map(order => (
                  <div key={order.orderId} className="order-status-card">
                    <div className="order-status-meta">
                      <span>編號: {formatOrderNo(order)}</span>
                      <span>{order.createdAt}</span>
                    </div>

                    <div className="order-status-line">
                      <span className={`order-status-type ${normalizeOrderType(order.orderType)}`}>
                        {orderTypeLabel(order.orderType)}
                      </span>
                      <span className="order-status-where">
                        {normalizeOrderType(order.orderType) === ORDER_TYPE.TAKEOUT
                          ? `取餐識別：${order.pickupRef || '—'}`
                          : `桌號：${order.tableId || order.seat}`}
                      </span>
                      {order.parentOrderId && (
                        <span className="order-status-parent">外帶子單 · 主單 {shortOrderId(order.parentOrderId)}</span>
                      )}
                      <span className={`order-payment-tag ${isPaidOrder(order) ? 'paid' : 'unpaid'}`}>
                        {isPaidOrder(order) ? '💳 已付款' : '💳 現場付款（未付款）'}
                      </span>
                    </div>

                    {/* 叫號顯示：外帶取餐序號在接單後才產生 */}
                    <div className="order-callout">
                      {normalizeOrderType(order.orderType) === ORDER_TYPE.TAKEOUT && order.pickupNo
                        ? `取餐序號 ${order.pickupNo}${order.pickupRef ? ` · ${order.pickupRef}` : ''}`
                        : `${formatOrderNo(order)}${order.pickupRef ? ` · ${order.pickupRef}` : ''}`}
                    </div>

                    {/* 精簡狀態顯示 */}
                    <div className="order-status-state">
                      {order.status === 'pending' && <span className="state-pending">⏳ 等待接單中</span>}
                      {isPreparingStatus(order.status) && (
                        <span className="state-accepted">🍳 製作中</span>
                      )}
                      <PickupCountdown key={`${order.orderId}:${order.status}`} order={order} />
                      {(order.status === 'completed' || order.status === 'done') && (
                        <span className="state-completed">✅ 餐點已完成請取餐</span>
                      )}
                      {(order.status === 'completed' || order.status === 'done') && supabase && (
                        <button className="menu-status-check-btn" onClick={() => navigate(`/customer/reviews?${navParams.toString()}`)}>★ 登入並評論這次用餐</button>
                      )}
                      {order.status === 'rejected' && <span className="state-rejected">❌ 已被婉拒</span>}
                      {order.status === 'cancelled' && <span className="state-rejected">🚫 已取消</span>}
                    </div>

                    {(order.status === 'pending' || order.status === 'accepted' || order.status === 'making')
                      && queueInfo && (
                        <div className="order-status-queue">
                          前方還有 <b>{queueInfo.count}</b> 筆訂單
                          （內用 {queueInfo.dineInCount ?? 0} · 外帶 {queueInfo.takeoutCount ?? 0}，
                          預估約 {queueInfo.estimatedMinutes} 分鐘）
                        </div>
                      )}

                    <div className="order-status-pickup">
                      {order.orderType === 'takeout'
                        ? `${order.pickupType === 'scheduled' ? '預定取餐' : '盡快取餐'}：`
                        : '預估完成：'}
                      <b>約 {order.pickupTime}</b>
                    </div>

                    <div className="order-status-items">
                      {order.items.map((it, idx) => (
                        <div key={idx} className="order-status-item">
                          <span>
                            {it.name} x {it.qty}
                            {it.note && <small className="order-item-note">（備註：{it.note}）</small>}
                          </span>
                          <span>${it.subtotal}</span>
                        </div>
                      ))}
                    </div>

                    {order.orderNote && (
                      <div className="order-status-note">整筆備註：{order.orderNote}</div>
                    )}

                    <div className="order-status-total">
                      總計：${order.totalPrice}
                      <span className="order-status-model">狀態：{statusLabel(order.status)}</span>
                    </div>

                    {order.status === 'pending' && (
                      <div className="order-status-actions">
                        <button
                          type="button"
                          className="order-action-btn"
                          disabled={orderActionBusy}
                          onClick={() => handleModifyOrder(order)}
                        >
                          ✏️ 修改內容
                        </button>
                        <button
                          type="button"
                          className="order-action-btn danger"
                          disabled={orderActionBusy}
                          onClick={() => handleCancelOrder(order)}
                        >
                          🗑️ 取消訂單
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="cart-modal-footer">
              <button className="cart-submit-btn" onClick={handleOpenStatus}>
                重新整理狀態
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}