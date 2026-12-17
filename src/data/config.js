export const SETTINGS_STORAGE_KEY = 'bio-demo-settings'

export const SETTINGS_STORAGE_VERSION = 2

export const DEFAULT_SETTINGS = {
  quality: 'balanced',
  compactUi: false,
  generationProvider: 'tripo',
  settingsVersion: SETTINGS_STORAGE_VERSION,
}

export const CUSTOM_CELL_STORAGE_KEY = 'bio-demo-custom-cells'

export const MODEL_API_BASE = import.meta.env.VITE_MODEL_API_BASE || import.meta.env.VITE_TRIPO_API_BASE || 'http://127.0.0.1:8787'

export const GENERATION_POLL_INTERVAL_MS = 3500

export const GENERATION_TIMEOUT_MS = 8 * 60 * 1000

export const GENERATION_PROVIDER_OPTIONS = [
  { id: 'auto', label: 'Auto', description: 'Tripo first, Hunyuan backup.' },
  { id: 'tripo', label: 'Tripo', description: 'Cloud generation.' },
  { id: 'hunyuan', label: 'Hunyuan', description: 'Local Hunyuan3D server.' },
]

export const GENERATION_PROVIDER_IDS = new Set(GENERATION_PROVIDER_OPTIONS.map((provider) => provider.id))
