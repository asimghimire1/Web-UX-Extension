/**
 * Chrome Storage Wrapper
 */

export async function getStorageValue<T>(key: string, fallback: T): Promise<T> {
  try {
    const result = await chrome.storage.local.get([key])
    return (result[key] as T) ?? fallback
  } catch {
    return fallback
  }
}

export async function setStorageValue(key: string, value: unknown): Promise<void> {
  try {
    await chrome.storage.local.set({ [key]: value })
  } catch (e) {
    console.warn('[UXE] Storage write failed:', e)
  }
}
