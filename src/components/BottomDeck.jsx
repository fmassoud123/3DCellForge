import { useRef } from 'react'
import { Image } from 'lucide-react'
import { MICROSCOPE_IMAGES } from '../data/cells'
import { getCell } from '../lib/cells'
import { CellThumb } from './LeftSidebar'

export function BottomDeck({ selectedCell, selectedMicroscope, setSelectedMicroscope, uploadedImage, compareCell, onUploadImage, onCompare, onNotify }) {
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
