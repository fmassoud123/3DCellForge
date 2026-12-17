import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { MICROSCOPE_IMAGES } from './data/cells'
import { SETTINGS_STORAGE_KEY, DEFAULT_SETTINGS, CUSTOM_CELL_STORAGE_KEY } from './data/config'
import {
  loadStoredValue,
  storeValue,
  normalizeSettings,
} from './lib/storage'
import {
  getAllCells,
  getCell,
  getCustomCell,
  getCellProfile,
  getDefaultOrganelle,
  getOrganelleDetail,
  getGenerationPrompt,
  createCustomCell,
} from './lib/cells'
import {
  fileToDataUrl,
  getProviderPlan,
  getProviderLabel,
  create3dGeneration,
  waitFor3dModel,
} from './lib/generation'
import { downloadJson, downloadBlob } from './lib/export'
import { LeftSidebar } from './components/LeftSidebar'
import { CenterStage } from './components/CenterStage'
import { DetailPanel } from './components/DetailPanel'
import { BottomDeck } from './components/BottomDeck'
import { StudioHeader } from './components/StudioHeader'
import { WorkspaceDrawer } from './components/WorkspaceDrawer'
import { StatusToast } from './components/StatusToast'
import './App.css'

function App() {
  const [selectedCell, setSelectedCell] = useState('plant')
  const [selectedOrganelle, setSelectedOrganelle] = useState('nucleus')
  const [crossSection, setCrossSection] = useState(true)
  const [activePanel, setActivePanel] = useState(null)
  const [toast, setToast] = useState('Plant cell ready')
  const [favoriteKey, setFavoriteKey] = useState('')
  const [labelVisible, setLabelVisible] = useState(() => loadStoredValue('bio-demo-label-visible', true))
  const [selectedMicroscope, setSelectedMicroscope] = useState(MICROSCOPE_IMAGES[0].label)
  const [uploadedImage, setUploadedImage] = useState(null)
  const [sceneExporter, setSceneExporter] = useState(null)
  const [customCells, setCustomCells] = useState(() => loadStoredValue(CUSTOM_CELL_STORAGE_KEY, []))
  const [compareCell, setCompareCell] = useState(getCellProfile('plant').compareTarget)
  const [galleryItems, setGalleryItems] = useState(() => loadStoredValue('bio-demo-gallery', []))
  const [notes, setNotes] = useState(() => loadStoredValue('bio-demo-notes', {}))
  const [settings, setSettings] = useState(() => normalizeSettings(loadStoredValue(SETTINGS_STORAGE_KEY, DEFAULT_SETTINGS)))
  const allCells = useMemo(() => getAllCells(customCells), [customCells])

  useEffect(() => {
    storeValue('bio-demo-gallery', galleryItems)
  }, [galleryItems])

  useEffect(() => {
    storeValue('bio-demo-notes', notes)
  }, [notes])

  useEffect(() => {
    storeValue(SETTINGS_STORAGE_KEY, settings)
  }, [settings])

  useEffect(() => {
    storeValue('bio-demo-label-visible', labelVisible)
  }, [labelVisible])

  useEffect(() => {
    storeValue(CUSTOM_CELL_STORAGE_KEY, customCells)
  }, [customCells])

  function handleSelectCell(cellId) {
    setSelectedCell(cellId)
    setSelectedOrganelle(getDefaultOrganelle(cellId))
    setCompareCell((current) => (current === cellId ? getCellProfile(cellId).compareTarget : current))
    setToast(`${getCell(cellId).name} loaded`)
  }

  async function handleExport() {
    const cell = getCell(selectedCell)
    const detail = getOrganelleDetail(selectedCell, selectedOrganelle)

    if (!sceneExporter) {
      downloadJson(`${selectedCell}-cell-export.json`, {
        cell,
        selectedOrganelle,
        detail,
        crossSection,
        selectedMicroscope,
        exportedAt: new Date().toISOString(),
        fallbackReason: 'WebGL model exporter is not available in this browser.',
      })
      setToast('WebGL unavailable; metadata exported')
      return
    }

    setToast('Preparing GLB export')
    try {
      const glb = await sceneExporter()
      downloadBlob(`${selectedCell}-${selectedOrganelle}.glb`, glb)
      setToast(`${cell.name} GLB downloaded`)
    } catch (error) {
      console.error(error)
      downloadJson(`${selectedCell}-cell-export.json`, {
        cell,
        selectedOrganelle,
        detail,
        crossSection,
        selectedMicroscope,
        exportedAt: new Date().toISOString(),
        fallbackReason: error instanceof Error ? error.message : 'GLB export failed.',
      })
      setToast('GLB failed; metadata exported')
    }
  }

  function updateCustomCell(cellId, patch) {
    setCustomCells((current) => {
      const next = current.map((cell) => (
        cell.id === cellId
          ? {
              ...cell,
              ...(typeof patch === 'function' ? patch(cell) : patch),
            }
          : cell
      ))
      storeValue(CUSTOM_CELL_STORAGE_KEY, next)
      return next
    })
  }

  async function generateCustomCellModel(customCell, imageUrl, fileName, requestedProvider = settings.generationProvider) {
    const providers = getProviderPlan(requestedProvider)
    const errors = []

    for (const provider of providers) {
      const label = getProviderLabel(provider)

      try {
        updateCustomCell(customCell.id, (cell) => ({
          generation: {
            ...cell.generation,
            provider,
            requestedProvider,
            status: 'uploading',
            modelUrl: '',
            rawModelUrl: '',
            message: `Sending image to ${label}.`,
          },
        }))
        setToast(`Creating ${label} image-to-3D task`)

        const task = await create3dGeneration({
          provider,
          imageDataUrl: imageUrl,
          fileName,
          prompt: getGenerationPrompt(customCell),
        })

        updateCustomCell(customCell.id, (cell) => ({
          generation: {
            ...cell.generation,
            provider,
            requestedProvider,
            status: 'processing',
            taskId: task.taskId,
            message: `${label} is generating the GLB model.`,
          },
        }))
        setToast(`${label} task started: ${String(task.taskId).slice(0, 8)}`)

        const finalStatus = await waitFor3dModel(task.taskId, provider, (status) => {
          updateCustomCell(customCell.id, (cell) => ({
            generation: {
              ...cell.generation,
              provider,
              requestedProvider,
              status: status.status || 'processing',
              taskId: task.taskId,
              message: status.progress ? `${label} progress ${status.progress}%` : `${label} status: ${status.status || 'processing'}`,
            },
          }))
        })

        updateCustomCell(customCell.id, (cell) => ({
          generation: {
            ...cell.generation,
            provider,
            requestedProvider,
            status: 'success',
            taskId: task.taskId,
            modelUrl: finalStatus.modelUrl,
            rawModelUrl: finalStatus.rawModelUrl,
            message: `${label} GLB loaded.`,
          },
        }))
        setToast(`${customCell.name} ${label} 3D model ready`)
        return
      } catch (error) {
        const message = error instanceof Error ? error.message : `${label} generation failed.`
        errors.push(`${label}: ${message}`)

        if (provider !== providers[providers.length - 1]) {
          updateCustomCell(customCell.id, (cell) => ({
            generation: {
              ...cell.generation,
              provider,
              requestedProvider,
              status: 'processing',
              message: `${label} failed; trying ${getProviderLabel(providers[providers.indexOf(provider) + 1])}.`,
            },
          }))
          setToast(`${label} failed; trying backup provider`)
        }
      }
    }

    throw new Error(errors.join(' | '))
  }

  async function handleRetryGeneration(cellId) {
    const cell = getCustomCell(cellId, customCells)
    if (!cell?.imageUrl) {
      setToast('No source image to retry')
      return
    }

    setSelectedCell(cell.id)
    setSelectedOrganelle(getDefaultOrganelle(cell.id))
    setToast('Retrying 3D generation')

    try {
      await generateCustomCellModel(cell, cell.imageUrl, `${cell.name}.png`)
    } catch (error) {
      console.error(error)
      updateCustomCell(cell.id, (current) => ({
        generation: {
          ...current.generation,
          requestedProvider: settings.generationProvider,
          status: 'failed',
          modelUrl: '',
          rawModelUrl: '',
          message: error instanceof Error ? error.message : '3D generation failed.',
        },
      }))
      setToast(error instanceof Error ? error.message : 'Image-to-3D generation failed')
    }
  }

  async function handleUploadImage(file) {
    setToast('Uploading image for 3D generation')
    let customCell = null
    try {
      const imageUrl = await fileToDataUrl(file)
      customCell = createCustomCell(file.name, imageUrl)
      customCell.generation = {
        ...customCell.generation,
        provider: settings.generationProvider,
        requestedProvider: settings.generationProvider,
        status: 'uploading',
        message: 'Sending image to backend.',
      }
      const nextCustomCells = [customCell, ...customCells].slice(0, 8)

      setCustomCells(nextCustomCells)
      storeValue(CUSTOM_CELL_STORAGE_KEY, nextCustomCells)
      setUploadedImage({ name: file.name, url: imageUrl })
      setSelectedCell(customCell.id)
      setSelectedOrganelle(getDefaultOrganelle(customCell.id))
      setCompareCell(customCell.template)
      setActivePanel('Library')
      await generateCustomCellModel(customCell, imageUrl, file.name)
    } catch (error) {
      console.error(error)
      if (customCell) {
        updateCustomCell(customCell.id, (cell) => ({
          generation: {
            ...cell.generation,
            requestedProvider: settings.generationProvider,
            status: 'failed',
            message: error instanceof Error ? error.message : '3D generation failed.',
          },
        }))
      }
      setToast(error instanceof Error ? error.message : 'Image-to-3D generation failed')
    }
  }

  function handleSaveGallery() {
    const item = {
      id: `${Date.now()}-${selectedCell}-${selectedOrganelle}`,
      cellId: selectedCell,
      organelleId: selectedOrganelle,
      microscope: selectedMicroscope,
      createdAt: new Date().toISOString(),
    }
    setGalleryItems((items) => [item, ...items].slice(0, 12))
    setToast('View saved to Gallery')
  }

  function handleClearGallery() {
    setGalleryItems([])
    setToast('Gallery cleared')
  }

  function handleUpdateNote(noteKey, value) {
    setNotes((current) => {
      const next = { ...current }
      if (value.trim()) next[noteKey] = value
      else delete next[noteKey]
      return next
    })
  }

  function handleOpenCompare(cellId) {
    setCompareCell(cellId)
    setActivePanel('Compare')
    setToast(`${getCell(selectedCell).name} compared with ${getCell(cellId).name}`)
  }

  return (
    <main className={settings.compactUi ? 'studio-shell compact-ui' : 'studio-shell'}>
      <motion.div className="studio-window" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.38 }}>
        <StudioHeader activePanel={activePanel} setActivePanel={setActivePanel} onNotify={setToast} />
        <WorkspaceDrawer
          activePanel={activePanel}
          selectedCell={selectedCell}
          selectedOrganelle={selectedOrganelle}
          compareCell={compareCell}
          allCells={allCells}
          galleryItems={galleryItems}
          notes={notes}
          settings={settings}
          labelVisible={labelVisible}
          crossSection={crossSection}
          selectedMicroscope={selectedMicroscope}
          uploadedImage={uploadedImage}
          favoriteKey={favoriteKey}
          onClose={() => setActivePanel(null)}
          onSelectCell={handleSelectCell}
          onSelectOrganelle={setSelectedOrganelle}
          onSetCompareCell={(cellId) => {
            setCompareCell(cellId)
            setToast(`${getCell(cellId).name} set as comparison target`)
          }}
          onSaveGallery={handleSaveGallery}
          onClearGallery={handleClearGallery}
          onUpdateNote={handleUpdateNote}
          onUpdateSettings={setSettings}
          onSetLabelVisible={setLabelVisible}
          onSetCrossSection={setCrossSection}
          onExport={handleExport}
          onNotify={setToast}
        />
        <StatusToast message={toast} />
        <div className="studio-grid">
          <LeftSidebar
            selectedCell={selectedCell}
            setSelectedCell={handleSelectCell}
            selectedOrganelle={selectedOrganelle}
            setSelectedOrganelle={setSelectedOrganelle}
            customCells={customCells}
          />
          <CenterStage
            selectedCell={selectedCell}
            selectedOrganelle={selectedOrganelle}
            setSelectedOrganelle={setSelectedOrganelle}
            crossSection={crossSection}
            setCrossSection={setCrossSection}
            labelVisible={labelVisible}
            renderQuality={settings.quality}
            customCells={customCells}
            onNotify={setToast}
            onExport={handleExport}
            onExporterReady={setSceneExporter}
            onRetryGeneration={handleRetryGeneration}
          />
          <DetailPanel
            selectedCell={selectedCell}
            selectedOrganelle={selectedOrganelle}
            favoriteKey={favoriteKey}
            setFavoriteKey={setFavoriteKey}
            labelVisible={labelVisible}
            setLabelVisible={setLabelVisible}
            onNotify={setToast}
          />
          <BottomDeck
            selectedCell={selectedCell}
            selectedMicroscope={selectedMicroscope}
            setSelectedMicroscope={setSelectedMicroscope}
            uploadedImage={uploadedImage}
            onUploadImage={handleUploadImage}
            compareCell={compareCell}
            onCompare={handleOpenCompare}
            onNotify={setToast}
          />
        </div>
      </motion.div>
    </main>
  )
}

export default App
