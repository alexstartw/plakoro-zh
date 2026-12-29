/** localStorage 包裝：讀取失敗或資料損毀時回傳預設值 */
export function load<T>(key: string, fallback: T, isValid: (v: unknown) => boolean = () => true): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? (parsed as T) : fallback;
  } catch (err) {
    console.warn(`[storage] 無法讀取 ${key}`, err);
    return fallback;
  }
}

export function save(key: string, value: unknown): boolean {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn(`[storage] 無法儲存 ${key}`, err);
    return false;
  }
}

export const KEYS = {
  setup: 'plakoro.setup.v1',
  game: 'plakoro.game.v1',
  overrides: 'plakoro.overrides.v1',
  prefs: 'plakoro.prefs.v1',
  photos: 'plakoro.photos.v1',
} as const;
