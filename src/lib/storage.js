import { DEFAULT_SETTINGS, GENERATION_PROVIDER_IDS, SETTINGS_STORAGE_VERSION } from '../data/config'

export function loadStoredValue(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function storeValue(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can fail in private browsing; the UI should keep working.
  }
}

export function normalizeSettings(value) {
  const stored = value && typeof value === 'object' ? value : {}
  const next = { ...DEFAULT_SETTINGS, ...stored }

  if (stored.settingsVersion !== SETTINGS_STORAGE_VERSION) {
    next.generationProvider = DEFAULT_SETTINGS.generationProvider
  }

  if (!GENERATION_PROVIDER_IDS.has(next.generationProvider)) {
    next.generationProvider = DEFAULT_SETTINGS.generationProvider
  }

  next.settingsVersion = SETTINGS_STORAGE_VERSION
  return next
}
