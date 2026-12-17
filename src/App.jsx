import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  BookOpen,
  Box,
  Camera,
  ChevronDown,
  CircleDot,
  Dna,
  Eye,
  Grid3X3,
  Heart,
  Image,
  Layers3,
  Library,
  Move3D,
  RotateCcw,
  Settings,
  Sparkles as SparklesIcon,
  Upload,
  X,
} from 'lucide-react'
import {
  CELL_TYPES,
  ORGANELLES,
  MICROSCOPE_IMAGES,
  WORKSPACE_PANELS,
} from './data/cells'
import {
  SETTINGS_STORAGE_KEY,
  DEFAULT_SETTINGS,
  CUSTOM_CELL_STORAGE_KEY,
  GENERATION_PROVIDER_OPTIONS,
} from './data/config'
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
  getAvailableOrganelleIds,
  getDefaultOrganelle,
  getOrganelleDetail,
  getGenerationPrompt,
  getGeneratedModelUrl,
  createCustomCell,
} from './lib/cells'
import {
  fileToDataUrl,
  getProviderPlan,
  getProviderLabel,
  create3dGeneration,
  waitFor3dModel,
} from './lib/generation'
import {
  downloadJson,
  downloadBlob,
  downloadCanvasImage,
  canUseWebGL,
} from './lib/export'
import { CellScene, CellFallback } from './scene/CellScene'
import './App.css'

function CellThumb({ cell, selected }) {
  return (
    <span
      className={`cell-thumb ${cell.custom ? 'custom-cell' : cell.id} ${selected ? 'selected' : ''}`}
      style={{ '--cell-accent': cell.accent, '--thumb-image': cell.imageUrl ? `url(${cell.imageUrl})` : undefined }}
    >
      <span />
    </span>
  )
}

function LeftSidebar({ selectedCell, setSelectedCell, selectedOrganelle, setSelectedOrganelle, customCells }) {
  const cells = getAllCells(customCells)
  const availableOrganelles = getAvailableOrganelleIds(selectedCell)

  return (
    <aside className="left-rail">
      <section className="panel cell-types-panel">
        <header className="panel-title">
          <span>
            <SparklesIcon size={14} />
            Cell Types
          </span>
          <ChevronDown size={14} />
        </header>
        <div className="cell-list">
          {cells.map((cell) => (
            <button
              key={cell.id}
              type="button"
              className={selectedCell === cell.id ? 'cell-row active' : 'cell-row'}
              onClick={() => setSelectedCell(cell.id)}
            >
              <CellThumb cell={cell} selected={selectedCell === cell.id} />
              <span>
                <strong>{cell.name}</strong>
                <small>{cell.type}</small>
              </span>
              {selectedCell === cell.id && <Heart size={13} fill="currentColor" />}
            </button>
          ))}
        </div>
      </section>

      <section className="panel organelles-panel">
        <header className="panel-title">
          <span>
            <CircleDot size={14} />
            Organelles
          </span>
          <ChevronDown size={14} />
        </header>
        <div className="organelle-list">
          {availableOrganelles.map((id) => (
            <button
              key={id}
              type="button"
              className={selectedOrganelle === id ? 'organelle-row active' : 'organelle-row'}
              onClick={() => setSelectedOrganelle(id)}
              style={{ '--dot': ORGANELLES[id].accent }}
            >
              <span className="dot" />
              {ORGANELLES[id].label}
            </button>
          ))}
        </div>
      </section>
    </aside>
  )
}

function ViewerControls({ crossSection, setCrossSection, viewMode, setViewMode }) {
  const modes = [
    { id: 'solid', icon: Box, label: 'Solid' },
    { id: 'layers', icon: Layers3, label: 'Layers' },
    { id: 'focus', icon: CircleDot, label: 'Focus' },
  ]

  return (
    <div className="viewer-controls">
      <span>View Mode</span>
      <div className="mode-buttons">
        {modes.map((mode) => {
          const Icon = mode.icon
          return (
            <button
              key={mode.id}
              type="button"
              className={viewMode === mode.id ? 'active' : ''}
              onClick={() => setViewMode(mode.id)}
              title={mode.label}
            >
              <Icon size={17} />
            </button>
          )
        })}
      </div>
      <label className="toggle-row">
        <span>Cross-Section</span>
        <input type="checkbox" checked={crossSection} onChange={(event) => setCrossSection(event.target.checked)} />
        <i />
      </label>
    </div>
  )
}

function CenterStage({ selectedCell, selectedOrganelle, setSelectedOrganelle, crossSection, setCrossSection, labelVisible, renderQuality, customCells, onNotify, onExport, onExporterReady, onRetryGeneration }) {
  const [viewMode, setViewMode] = useState('layers')
  const [autoRotate, setAutoRotate] = useState(false)
  const [isIsolated, setIsIsolated] = useState(false)
  const [hideOthers, setHideOthers] = useState(false)
  const [proofMode, setProofMode] = useState(false)
  const [resetNonce, setResetNonce] = useState(0)
  const [capturePulse, setCapturePulse] = useState(false)
  const cell = getCell(selectedCell, customCells)
  const modelCellId = cell.custom ? cell.template : selectedCell
  const referenceImageUrl = cell.custom ? cell.imageUrl : ''
  const generatedModelUrl = getGeneratedModelUrl(cell)
  const generation = cell.custom ? cell.generation : null
  const generationProviderLabel = getProviderLabel(generation?.provider)
  const generationFailureTitle = generation?.requestedProvider === 'auto' ? '3D generation failed' : `${generationProviderLabel} generation failed`
  const detail = getOrganelleDetail(selectedCell, selectedOrganelle)
  const webglAvailable = canUseWebGL()
  const generationPending = cell.custom && !generatedModelUrl && generation?.status && !['failed', 'local'].includes(generation.status)
  const generationFailed = cell.custom && !generatedModelUrl && generation?.status === 'failed'

  function handleRotate() {
    const next = !autoRotate
    setAutoRotate(next)
    onNotify(next ? 'Auto rotate enabled' : 'Auto rotate paused')
  }

  function handleIsolate() {
    const next = !isIsolated
    setIsIsolated(next)
    if (next) setViewMode('focus')
    onNotify(next ? `${detail.title} focus mode` : 'Focus mode off')
  }

  function handleHideOthers() {
    const next = !hideOthers
    setHideOthers(next)
    onNotify(next ? `Showing ${detail.title} with cell shell` : 'All structures visible')
  }

  function handleResetView() {
    setAutoRotate(false)
    setIsIsolated(false)
    setHideOthers(false)
    setProofMode(false)
    setViewMode('layers')
    setResetNonce((value) => value + 1)
    onNotify('View reset')
  }

  function handleProofMode() {
    const next = !proofMode
    setProofMode(next)
    if (next) {
      setViewMode('focus')
      setHideOthers(false)
      setAutoRotate(true)
    }
    onNotify(next ? '3D proof mode: axes, grid, exploded meshes' : '3D proof mode off')
  }

  function handleScreenshot() {
    const ok = downloadCanvasImage(`${selectedCell}-${selectedOrganelle}.png`)
    setCapturePulse(true)
    window.setTimeout(() => setCapturePulse(false), 280)
    onNotify(ok ? 'Screenshot downloaded' : 'Screenshot unavailable in this browser')
  }

  return (
    <section className="stage-panel">
      <div className="stage-title">
        <div>
          <h1>{cell.name}</h1>
          <p>{cell.type}</p>
        </div>
      </div>
      <ViewerControls crossSection={crossSection} setCrossSection={setCrossSection} viewMode={viewMode} setViewMode={setViewMode} />
      <div className={`cell-viewer ${viewMode} ${isIsolated ? 'is-isolated' : ''}`}>
        <CellFallback selectedCell={selectedCell} modelCellId={modelCellId} referenceImageUrl={referenceImageUrl} selectedOrganelle={selectedOrganelle} onSelectOrganelle={setSelectedOrganelle} />
        {!generationFailed && (
          <CellScene
            key={`${selectedCell}-${resetNonce}`}
            selectedCell={selectedCell}
            modelCellId={modelCellId}
            referenceImageUrl={referenceImageUrl}
            generatedModelUrl={generatedModelUrl}
            selectedOrganelle={selectedOrganelle}
            crossSection={crossSection}
            autoRotate={autoRotate}
            hideOthers={hideOthers}
            proofMode={proofMode}
            renderQuality={renderQuality}
            onSelectOrganelle={setSelectedOrganelle}
            onExporterReady={onExporterReady}
          />
        )}
      </div>
      {referenceImageUrl && (
        <div className="custom-reference-layer">
          <img src={referenceImageUrl} alt={`${cell.name} uploaded reference`} />
          <span>{generatedModelUrl ? `Source image used for ${generationProviderLabel} 3D generation` : `Source image for ${generationProviderLabel} generation`}</span>
        </div>
      )}
      {generationPending && (
        <div className="generation-overlay">
          <strong>{generation.status === 'uploading' ? `Uploading to ${generationProviderLabel}` : `Generating with ${generationProviderLabel}`}</strong>
          <span>{generation.message || 'Waiting for AI-generated GLB...'}</span>
          <div className="generation-meter">
            <i />
          </div>
        </div>
      )}
      {generationFailed && (
        <div className="generation-overlay failed">
          <strong>{generationFailureTitle}</strong>
          <span>{generation.message || 'The saved upload failed before a GLB was returned.'}</span>
          <button type="button" onClick={() => onRetryGeneration?.(cell.id)}>Retry Generation</button>
        </div>
      )}
      <button type="button" className={proofMode ? 'proof-launcher active' : 'proof-launcher'} onClick={handleProofMode} aria-pressed={proofMode}>
        <Box size={15} />
        3D Proof
      </button>
      {proofMode && (
        <div className="proof-badge">
          <strong>LIVE WEBGL 3D</strong>
          <span>{generatedModelUrl ? `${generationProviderLabel} GLB · OrbitControls · GLB export` : referenceImageUrl ? `${generationProviderLabel} task pending · fallback 3D scaffold` : 'Exploded meshes · XYZ axes · GLB export'}</span>
        </div>
      )}
      {labelVisible && (
        <button type="button" className="stage-label" style={{ '--label-color': detail.accent }} onClick={() => setSelectedOrganelle(selectedOrganelle)}>
          <span />
          {detail.title}
        </button>
      )}
      <div className="stage-status">
        {generatedModelUrl ? `${generationProviderLabel} GLB loaded` : generationFailed ? `${generationProviderLabel} failed; source image shown` : referenceImageUrl ? `${generationProviderLabel} ${generation?.status || 'pending'}` : webglAvailable ? 'WebGL live 3D' : 'Fallback image'} · {autoRotate || proofMode ? 'Auto rotate' : 'Manual orbit'} · {viewMode}
      </div>
      {capturePulse && <div className="capture-pulse" />}
      <div className="stage-toolbar">
        <button type="button" className={autoRotate ? 'active' : ''} onClick={handleRotate} aria-pressed={autoRotate}>
          <Move3D size={14} />
          Rotate
        </button>
        <button type="button" className={isIsolated ? 'active' : ''} onClick={handleIsolate} aria-pressed={isIsolated}>
          <Eye size={14} />
          Isolate
        </button>
        <button type="button" className={hideOthers ? 'active' : ''} onClick={handleHideOthers} aria-pressed={hideOthers}>
          <Layers3 size={14} />
          Hide Others
        </button>
        <button type="button" onClick={handleResetView}>
          <RotateCcw size={14} />
          Reset View
        </button>
        <button type="button" className={proofMode ? 'active proof-active' : ''} onClick={handleProofMode} aria-pressed={proofMode}>
          <Box size={14} />
          3D Proof
        </button>
        <span />
        <button type="button" onClick={handleScreenshot}>
          <Camera size={14} />
          Screenshot
        </button>
        <button type="button" onClick={onExport}>
          <Upload size={14} />
          3D Export
        </button>
      </div>
    </section>
  )
}

function DetailPanel({ selectedCell, selectedOrganelle, favoriteKey, setFavoriteKey, labelVisible, setLabelVisible, onNotify }) {
  const detail = getOrganelleDetail(selectedCell, selectedOrganelle)
  const currentKey = `${selectedCell}:${selectedOrganelle}`
  const isFavorite = favoriteKey === currentKey

  function toggleFavorite() {
    const next = isFavorite ? '' : currentKey
    setFavoriteKey(next)
    onNotify(isFavorite ? `${detail.title} removed from favorites` : `${detail.title} saved to favorites`)
  }

  function toggleLabel() {
    const next = !labelVisible
    setLabelVisible(next)
    onNotify(next ? 'Stage label visible' : 'Stage label hidden')
  }

  return (
    <aside className="right-rail">
      <section className="panel detail-panel">
        <header className="detail-title">
          <span>Organelle Details</span>
          <button type="button" className={isFavorite ? 'detail-fav active' : 'detail-fav'} onClick={toggleFavorite} aria-pressed={isFavorite}>
            <Heart size={15} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
        </header>
        <div className="detail-heading">
          <div className="cluster-icon" style={{ '--cluster': detail.accent }}>
            <span />
            <span />
            <span />
            <span />
          </div>
          <div>
            <h2>{detail.title}</h2>
            <p>{detail.subtitle}</p>
          </div>
        </div>
        <dl className="detail-grid">
          <div>
            <dt>Size</dt>
            <dd>{detail.size}</dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd>{detail.location}</dd>
          </div>
          <div>
            <dt>Visible in LM</dt>
            <dd>{detail.visible}</dd>
          </div>
          <div>
            <dt>Label</dt>
            <dd>
              <button type="button" className={labelVisible ? 'mini-toggle active' : 'mini-toggle'} onClick={toggleLabel} aria-pressed={labelVisible} aria-label="Toggle label" />
              <span className="color-dot" style={{ background: detail.accent }} />
            </dd>
          </div>
        </dl>
      </section>

      <section className="panel notes-panel">
        <header className="panel-title">
          <span>Biological Notes</span>
        </header>
        <p>{detail.note}</p>
        <blockquote>{detail.funFact ?? 'Some white blood cells can change shape to squeeze between blood vessel walls and reach infected tissue.'}</blockquote>
      </section>

      <section className="panel occurs-panel">
        <header className="panel-title">
          <span>Where It Occurs</span>
        </header>
        <div className="body-map">
          <div className="body-line" />
          <div className="body-figure" />
          <div className="target-cell">
            <span />
          </div>
        </div>
      </section>
    </aside>
  )
}

function BottomDeck({ selectedCell, selectedMicroscope, setSelectedMicroscope, uploadedImage, compareCell, onUploadImage, onCompare, onNotify }) {
  const fileInputRef = useRef(null)
  const selected = getCell(selectedCell)
  const compareTarget = getCell(compareCell)

  function handleMicroscopeSelect(item) {
    setSelectedMicroscope(item.label)
    onNotify(item.note)
  }

  return (
    <section className="bottom-deck">
      <div className="panel media-panel">
        <header className="panel-title">
          <span>Microscope View</span>
          <small>3</small>
        </header>
        <div className="micro-grid">
          {MICROSCOPE_IMAGES.map((item) => (
            <button
              key={item.label}
              type="button"
              className={selectedMicroscope === item.label ? `micro-card ${item.tone} active` : `micro-card ${item.tone}`}
              onClick={() => handleMicroscopeSelect(item)}
            >
              <span />
              <small>{item.label}</small>
            </button>
          ))}
          <button
            type="button"
            className={uploadedImage ? 'add-image active with-preview' : 'add-image'}
            style={uploadedImage ? { '--upload-preview': `url(${uploadedImage.url})` } : undefined}
            onClick={() => fileInputRef.current?.click()}
          >
            <Image size={16} />
            {uploadedImage?.name || 'Generate 3D'}
          </button>
          <input
            ref={fileInputRef}
            className="hidden-file-input"
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (!file) return
              onUploadImage(file)
            }}
          />
        </div>
      </div>

      <div className="panel compare-panel">
        <header className="panel-title">
          <span>Compare Cells</span>
          <small>2</small>
        </header>
        <button type="button" className="compare-box" onClick={() => onCompare(compareTarget.id)}>
          <CellThumb cell={selected} selected />
          <div>
            <strong>{selected.name.replace(' Cell', '')}</strong>
            <small>{selected.type}</small>
          </div>
          <span className="versus">VS</span>
          <CellThumb cell={compareTarget} />
          <div>
            <strong>{compareTarget.name}</strong>
            <small>{compareTarget.type.replace('Human ', '')}</small>
          </div>
        </button>
      </div>
    </section>
  )
}

function StudioHeader({ activePanel, setActivePanel, onNotify }) {
  function openPanel(panel) {
    const next = activePanel === panel ? null : panel
    setActivePanel(next)
    onNotify(next ? `${panel} opened` : `${panel} closed`)
  }

  return (
    <header className="studio-header">
      <div className="studio-brand">
        <div className="brand-mark">
          <CellThumb cell={CELL_TYPES[1]} selected />
        </div>
        <div>
          <strong>Cell Architecture Studio</strong>
          <span>Explore life at the microscopic level</span>
        </div>
      </div>
      <nav className="studio-nav">
        <button type="button" className={activePanel === 'Gallery' ? 'active' : ''} onClick={() => openPanel('Gallery')}>
          <Grid3X3 size={15} />
          Gallery
        </button>
        <button type="button" className={activePanel === 'Library' ? 'active' : ''} onClick={() => openPanel('Library')}>
          <Library size={15} />
          Library
        </button>
        <button type="button" className={activePanel === 'Notebooks' ? 'active' : ''} onClick={() => openPanel('Notebooks')}>
          <BookOpen size={15} />
          Notebooks
        </button>
        <button type="button" className={activePanel === 'Settings' ? 'active' : ''} onClick={() => openPanel('Settings')}>
          <Settings size={15} />
          Settings
        </button>
      </nav>
      <button type="button" className={activePanel === 'Profile' ? 'profile-button active' : 'profile-button'} onClick={() => openPanel('Profile')}>
        <Dna size={18} />
        <ChevronDown size={13} />
      </button>
    </header>
  )
}

function WorkspaceDrawer({
  activePanel,
  selectedCell,
  selectedOrganelle,
  compareCell,
  allCells = CELL_TYPES,
  galleryItems,
  notes,
  settings,
  labelVisible,
  crossSection,
  selectedMicroscope,
  uploadedImage,
  favoriteKey,
  onClose,
  onSelectCell,
  onSelectOrganelle,
  onSetCompareCell,
  onSaveGallery,
  onClearGallery,
  onUpdateNote,
  onUpdateSettings,
  onSetLabelVisible,
  onSetCrossSection,
  onExport,
  onNotify,
}) {
  if (!activePanel) return null

  const cell = getCell(selectedCell)
  const compare = getCell(compareCell)
  const detail = getOrganelleDetail(selectedCell, selectedOrganelle)
  const profile = getCellProfile(selectedCell)
  const noteKey = `${selectedCell}:${selectedOrganelle}`
  const noteValue = notes[noteKey] ?? ''
  const savedFavorite = favoriteKey ? favoriteKey.replace(':', ' / ') : 'None'

  function renderContent() {
    if (activePanel === 'Gallery') {
      return (
        <div className="drawer-content">
          <div className="gallery-hero">
            <CellThumb cell={cell} selected />
            <div>
              <strong>{cell.name}</strong>
              <span>{detail.title} · {selectedMicroscope}</span>
            </div>
          </div>
          <div className="drawer-actions">
            <button type="button" className="drawer-primary" onClick={onSaveGallery}>Save View</button>
            <button type="button" className="drawer-secondary" onClick={onExport}>Export GLB</button>
          </div>
          {uploadedImage && (
            <div className="uploaded-tile" style={{ '--upload-preview': `url(${uploadedImage.url})` }}>
              <span />
              <div>
                <strong>{uploadedImage.name}</strong>
                <small>Attached microscope reference</small>
              </div>
            </div>
          )}
          <div className="drawer-list">
            {galleryItems.length === 0 ? (
              <p className="empty-state">No saved views yet.</p>
            ) : (
              galleryItems.map((item) => {
                const itemCell = getCell(item.cellId)
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="drawer-row"
                    onClick={() => {
                      onSelectCell(item.cellId)
                      onSelectOrganelle(item.organelleId)
                      onNotify('Saved view restored')
                    }}
                  >
                    <CellThumb cell={itemCell} selected={item.cellId === selectedCell} />
                    <span>
                      <strong>{itemCell.name}</strong>
                      <small>{getOrganelleDetail(item.cellId, item.organelleId).title} · {item.microscope}</small>
                    </span>
                  </button>
                )
              })
            )}
          </div>
          {galleryItems.length > 0 && <button type="button" className="drawer-secondary full" onClick={onClearGallery}>Clear Gallery</button>}
        </div>
      )
    }

    if (activePanel === 'Library') {
      return (
        <div className="drawer-content">
          <p className="drawer-copy">{profile.summary}</p>
          <div className="library-grid">
            {getAvailableOrganelleIds(selectedCell).map((id) => {
              const item = getOrganelleDetail(selectedCell, id)
              return (
                <button
                  key={id}
                  type="button"
                  className={selectedOrganelle === id ? 'library-card active' : 'library-card'}
                  onClick={() => {
                    onSelectOrganelle(id)
                    onNotify(`${item.title} selected`)
                  }}
                >
                  <span style={{ background: item.accent }} />
                  <strong>{item.title}</strong>
                  <small>{item.subtitle}</small>
                </button>
              )
            })}
          </div>
        </div>
      )
    }

    if (activePanel === 'Notebooks') {
      return (
        <div className="drawer-content">
          <label className="note-editor">
            <span>{cell.name} / {detail.title}</span>
            <textarea
              value={noteValue}
              onChange={(event) => onUpdateNote(noteKey, event.target.value)}
              placeholder="Record observations, questions, or narration notes..."
            />
          </label>
          <div className="drawer-meta inline">
            <span>{noteValue.length} chars</span>
            <span>Autosaved locally</span>
            <span>{Object.keys(notes).length} notes</span>
          </div>
        </div>
      )
    }

    if (activePanel === 'Settings') {
      return (
        <div className="drawer-content settings-list">
          <label className="settings-row">
            <span>
              <strong>Organelle Labels</strong>
              <small>Show the floating label on the stage.</small>
            </span>
            <input type="checkbox" checked={labelVisible} onChange={(event) => onSetLabelVisible(event.target.checked)} />
          </label>
          <label className="settings-row">
            <span>
              <strong>Cross-Section</strong>
              <small>Keep the cutaway view enabled.</small>
            </span>
            <input type="checkbox" checked={crossSection} onChange={(event) => onSetCrossSection(event.target.checked)} />
          </label>
          <div className="settings-row">
            <span>
              <strong>Render Quality</strong>
              <small>Balanced is faster; high uses denser DPR.</small>
            </span>
            <div className="segmented">
              {['balanced', 'high'].map((quality) => (
                <button
                  key={quality}
                  type="button"
                  className={settings.quality === quality ? 'active' : ''}
                  onClick={() => onUpdateSettings({ ...settings, quality })}
                >
                  {quality}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-row">
            <span>
              <strong>Generation Provider</strong>
              <small>{GENERATION_PROVIDER_OPTIONS.find((item) => item.id === settings.generationProvider)?.description}</small>
            </span>
            <div className="segmented provider-segmented">
              {GENERATION_PROVIDER_OPTIONS.map((provider) => (
                <button
                  key={provider.id}
                  type="button"
                  className={settings.generationProvider === provider.id ? 'active' : ''}
                  onClick={() => onUpdateSettings({ ...settings, generationProvider: provider.id })}
                >
                  {provider.label}
                </button>
              ))}
            </div>
          </div>
          <label className="settings-row">
            <span>
              <strong>Compact UI</strong>
              <small>Slightly tighter panels for smaller screens.</small>
            </span>
            <input type="checkbox" checked={settings.compactUi} onChange={(event) => onUpdateSettings({ ...settings, compactUi: event.target.checked })} />
          </label>
        </div>
      )
    }

    if (activePanel === 'Compare') {
      return (
        <div className="drawer-content">
          <div className="compare-drawer-grid">
            {[cell, compare].map((item) => {
              const itemProfile = getCellProfile(item.id)
              return (
                <div key={item.id} className="compare-card">
                  <CellThumb cell={item} selected={item.id === selectedCell} />
                  <strong>{item.name}</strong>
                  <small>{itemProfile.summary}</small>
                </div>
              )
            })}
          </div>
          <p className="drawer-copy">{profile.comparison}</p>
          <div className="cell-chip-grid">
            {allCells.filter((item) => item.id !== selectedCell).map((item) => (
              <button key={item.id} type="button" className={item.id === compareCell ? 'active' : ''} onClick={() => onSetCompareCell(item.id)}>
                {item.name.replace(' Cell', '')}
              </button>
            ))}
          </div>
          <div className="drawer-actions">
            <button type="button" className="drawer-primary" onClick={() => onSelectCell(compareCell)}>Open Compared Cell</button>
            <button type="button" className="drawer-secondary" onClick={() => onSetCompareCell(profile.compareTarget)}>Reset Target</button>
          </div>
        </div>
      )
    }

    return (
      <div className="drawer-content">
        <div className="profile-stats">
          <span><strong>{allCells.length}</strong><small>cells</small></span>
          <span><strong>{galleryItems.length}</strong><small>saved</small></span>
          <span><strong>{Object.keys(notes).length}</strong><small>notes</small></span>
        </div>
        <p className="drawer-copy">Favorite: {savedFavorite}</p>
        <p className="drawer-copy">Occurs: {profile.occurs}</p>
      </div>
    )
  }

  return (
    <motion.section className="workspace-drawer" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
      <header>
        <div>
          <strong>{activePanel}</strong>
          <span>{WORKSPACE_PANELS[activePanel]}</span>
        </div>
        <button type="button" onClick={onClose} aria-label="Close panel">
          <X size={15} />
        </button>
      </header>
      <div className="drawer-meta">
        <span>{cell.name}</span>
        <span>{detail.title}</span>
        <span>Cross-section ready</span>
      </div>
      {renderContent()}
    </motion.section>
  )
}

function StatusToast({ message }) {
  return (
    <div className="status-toast">
      <span />
      {message}
    </div>
  )
}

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
