import {
  CELL_DETAIL_OVERRIDES,
  CELL_PROFILES,
  CELL_TYPES,
  DEFAULT_ORGANELLE_BY_CELL,
  ORGANELLES,
  ORGANELLE_ORDER,
  SEEDED_GENERATED_CELLS,
} from '../data/cells'
import { CUSTOM_CELL_STORAGE_KEY } from '../data/config'
import { loadStoredValue } from './storage'

export function getStoredCustomCells() {
  return loadStoredValue(CUSTOM_CELL_STORAGE_KEY, [])
}

export function getAllCells(customCells = getStoredCustomCells()) {
  const activeCustomCells = customCells.filter((cell) => cell.generation?.status !== 'failed')
  const failedCustomCells = customCells.filter((cell) => cell.generation?.status === 'failed')

  return [...activeCustomCells, ...SEEDED_GENERATED_CELLS, ...failedCustomCells, ...CELL_TYPES]
}

export function getCell(cellId, customCells = getStoredCustomCells()) {
  return getAllCells(customCells).find((cell) => cell.id === cellId) ?? CELL_TYPES[1]
}

export function getCustomCell(cellId, customCells = getStoredCustomCells()) {
  return [...customCells, ...SEEDED_GENERATED_CELLS].find((cell) => cell.id === cellId)
}

export function getModelCellId(cellId, customCells = getStoredCustomCells()) {
  return getCustomCell(cellId, customCells)?.template ?? cellId
}

export function getCellProfile(cellId, customCells = getStoredCustomCells()) {
  const customCell = getCustomCell(cellId, customCells)
  if (customCell) {
    const baseProfile = CELL_PROFILES[customCell.template] ?? CELL_PROFILES.animal
    const hasGeneratedModel = Boolean(customCell.generation?.modelUrl)
    return {
      ...baseProfile,
      summary: hasGeneratedModel
        ? `AI-generated GLB from the uploaded image, using ${getCell(customCell.template).name} biology as context.`
        : `Uploaded image queued for image-to-3D generation; fallback scaffold is ${getCell(customCell.template).name}.`,
      comparison: hasGeneratedModel
        ? 'This custom sample is loaded as a real generated GLB in the WebGL viewer.'
        : `This custom sample will use the ${getCell(customCell.template).name} fallback while generation is running.`,
      occurs: 'Uploaded by user as a custom microscope reference.',
      organelles: baseProfile.organelles,
    }
  }

  return CELL_PROFILES[cellId] ?? CELL_PROFILES['white-blood']
}

export function getAvailableOrganelleIds(cellId) {
  return getCellProfile(cellId).organelles ?? ORGANELLE_ORDER
}

export function getDefaultOrganelle(cellId) {
  const available = getAvailableOrganelleIds(cellId)
  const preferred = DEFAULT_ORGANELLE_BY_CELL[cellId] ?? available[0]
  return available.includes(preferred) ? preferred : available[0]
}

export function getOrganelleDetail(cellId, organelleId) {
  return {
    ...ORGANELLES[organelleId],
    ...(CELL_DETAIL_OVERRIDES[cellId]?.[organelleId] ?? {}),
  }
}

export function getGenerationPrompt(cell) {
  const base = getCell(cell.template)
  return [
    `A high quality educational 3D biological model of a ${base.name}.`,
    'Make it a single integrated specimen, not a flat relief, not a display base.',
    'Preserve the recognizable major biological structures and use clean PBR materials.',
    'Style: polished interactive science app, clear organelles, soft studio lighting.',
  ].join(' ')
}

export function getGeneratedModelUrl(cell) {
  return cell.custom ? cell.generation?.modelUrl || '' : ''
}

export function cleanFileName(fileName) {
  return fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim()
}

export function inferCellTemplate(fileName) {
  const name = fileName.toLowerCase()
  if (name.includes('plant') || name.includes('leaf') || name.includes('chloroplast')) return 'plant'
  if (name.includes('bacteria') || name.includes('bacillus') || name.includes('microbe')) return 'bacteria'
  if (name.includes('neuron') || name.includes('nerve')) return 'neuron'
  if (name.includes('muscle') || name.includes('fiber')) return 'muscle'
  if (name.includes('epithelial') || name.includes('tissue')) return 'epithelial'
  if (name.includes('blood') || name.includes('immune') || name.includes('wbc')) return 'white-blood'
  return 'animal'
}

export function createCustomCell(fileName, imageUrl) {
  const template = inferCellTemplate(fileName)
  const base = getCell(template)
  const name = cleanFileName(fileName) || 'Uploaded Cell'

  return {
    id: `custom-${Date.now()}`,
    name: name.length > 20 ? `${name.slice(0, 20)}...` : name,
    type: `Uploaded ${base.name}`,
    accent: base.accent,
    custom: true,
    template,
    imageUrl,
    generation: {
      provider: 'tripo',
      requestedProvider: 'tripo',
      status: 'queued',
      taskId: '',
      modelUrl: '',
      rawModelUrl: '',
      message: 'Waiting for image-to-3D generation.',
    },
  }
}
