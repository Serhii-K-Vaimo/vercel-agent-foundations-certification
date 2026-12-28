export const SHOP_CHAT_KEY = "shop-chat";
export const ADMIN_CHAT_KEY = "admin-chat";

// Storage can be blocked or full. The chat must then still work, only without resume.
export const storage = {
  get(key: string) {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      sessionStorage.setItem(key, value);
    } catch {}
  },
  remove(key: string) {
    try {
      sessionStorage.removeItem(key);
    } catch {}
  },
};

export function chatStorageKeys(storageKey: string) {
  return {
    messagesKey: `${storageKey}:messages`,
    runKey: `${storageKey}:run`,
  };
}

export function clearSavedChat(storageKey: string) {
  const { messagesKey, runKey } = chatStorageKeys(storageKey);
  storage.remove(messagesKey);
  storage.remove(runKey);
}
