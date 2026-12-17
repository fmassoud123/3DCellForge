import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { ContactShadows, Line, OrbitControls, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import plantCellRender from '../assets/cell-plant-render.png'
import { getModelCellId } from '../lib/cells'
import { apiUrl } from '../lib/generation'
import { exportObjectAsGlb, canUseWebGL } from '../lib/export'
import { seeded } from './geometry'
import { PlantCellModel } from './PlantCellModel'
import { CellModel } from './CellModel'

export function SceneExportBridge({ exportRoot, onExporterReady }) {
  useEffect(() => {
    if (typeof onExporterReady !== 'function') return undefined

    const exportCurrentModel = () => exportObjectAsGlb(exportRoot.current)
    onExporterReady(() => exportCurrentModel)

    return () => onExporterReady(null)
  }, [exportRoot, onExporterReady])

  return null
}

export function ProofRig() {
  const gridLines = useMemo(() => {
    const lines = []
    for (let i = -4; i <= 4; i += 1) {
      lines.push({
        key: `x-${i}`,
        points: [[-2.4, -1.42, i * 0.45], [2.4, -1.42, i * 0.45]],
      })
      lines.push({
        key: `z-${i}`,
        points: [[i * 0.45, -1.42, -1.8], [i * 0.45, -1.42, 1.8]],
      })
    }
    return lines
  }, [])

  return (
    <group>
      {gridLines.map((line) => (
        <Line key={line.key} points={line.points} color="#9a8a72" lineWidth={0.8} transparent opacity={0.24} />
      ))}
      <Line points={[[-2.55, -1.38, 0], [2.65, -1.38, 0]]} color="#d94a4a" lineWidth={3.2} transparent opacity={0.78} />
      <Line points={[[0, -1.48, 0], [0, 1.72, 0]]} color="#45a464" lineWidth={3.2} transparent opacity={0.78} />
      <Line points={[[0, -1.38, -2.05], [0, -1.38, 2.25]]} color="#3b82f6" lineWidth={3.2} transparent opacity={0.78} />
      {[0.65, 1.15, 1.65].map((radius) => (
        <mesh key={radius} rotation={[Math.PI / 2, 0, 0]} position={[0, -1.36, 0]}>
          <torusGeometry args={[radius, 0.006, 8, 96]} />
          <meshBasicMaterial color="#7c6d5a" transparent opacity={0.22} />
        </mesh>
      ))}
    </group>
  )
}

export function GeneratedGlbModel({ modelUrl, proofMode, onSelect }) {
  const gltf = useGLTF(modelUrl)
  const { object, scale } = useMemo(() => {
    const cloned = gltf.scene.clone(true)

    cloned.traverse((node) => {
      if (!node.isMesh) return
      node.castShadow = true
      node.receiveShadow = true
      if (node.material) {
        const materials = Array.isArray(node.material) ? node.material : [node.material]
        materials.forEach((material) => {
          material.side = THREE.DoubleSide
          material.envMapIntensity = Math.max(material.envMapIntensity || 0, 1.15)
          material.needsUpdate = true
        })
      }
    })

    const box = new THREE.Box3().setFromObject(cloned)
    const center = box.getCenter(new THREE.Vector3())
    const size = box.getSize(new THREE.Vector3())
    const longest = Math.max(size.x, size.y, size.z) || 1
    cloned.position.sub(center)

    return {
      object: cloned,
      scale: 3.25 / longest,
    }
  }, [gltf.scene])

  return (
    <group
      scale={scale * (proofMode ? 0.92 : 1)}
      rotation={[-0.12, -0.2, 0]}
      onClick={(event) => {
        event.stopPropagation()
        onSelect('membrane')
      }}
    >
      <primitive object={object} />
    </group>
  )
}

export function CellScene({ selectedCell, modelCellId, referenceImageUrl, generatedModelUrl, selectedOrganelle, crossSection, autoRotate, hideOthers, proofMode, renderQuality, onSelectOrganelle, onExporterReady = null }) {
  const isPlant = modelCellId === 'plant'
  const exportRoot = useRef(null)
  const dpr = renderQuality === 'high' ? [1, 2] : [1, 1.4]

  if (!canUseWebGL()) return null

  return (
    <Canvas
      camera={{ position: [0, 0.1, 5.25], fov: 35 }}
      shadows
      dpr={dpr}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.08
      }}
      fallback={<CellFallback selectedCell={selectedCell} modelCellId={modelCellId} referenceImageUrl={referenceImageUrl} selectedOrganelle={selectedOrganelle} onSelectOrganelle={onSelectOrganelle} />}
    >
      <color attach="background" args={['#f5efdf']} />
      <ambientLight intensity={0.82} />
      <directionalLight castShadow position={[4, 5, 5]} intensity={3.4} color="#fff7ed" shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-4.5, 2.6, 3]} intensity={1.65} color="#dbeafe" />
      <pointLight position={[0, -3.2, 2.4]} intensity={1.35} color="#f9a8d4" />
      <pointLight position={[-2.4, 1.2, 1.6]} intensity={0.75} color="#b8f7a6" />
      {proofMode && <ProofRig />}
      <group ref={exportRoot} name={`${selectedCell}-cell-export-root`}>
        {generatedModelUrl ? (
          <Suspense fallback={null}>
            <GeneratedGlbModel modelUrl={apiUrl(generatedModelUrl)} proofMode={proofMode} onSelect={onSelectOrganelle} />
          </Suspense>
        ) : isPlant ? (
          <PlantCellModel selected={selectedOrganelle} crossSection={crossSection} hideOthers={hideOthers} proofMode={proofMode} onSelect={onSelectOrganelle} />
        ) : (
          <CellModel cellId={modelCellId} selected={selectedOrganelle} crossSection={crossSection} hideOthers={hideOthers} proofMode={proofMode} onSelect={onSelectOrganelle} />
        )}
      </group>
      <SceneExportBridge exportRoot={exportRoot} onExporterReady={onExporterReady} />
      <ContactShadows frames={1} position={[0, -1.32, 0]} opacity={0.2} scale={5.4} blur={2.4} far={2.8} color="#8a7355" />
      <OrbitControls enablePan={false} minDistance={proofMode ? 4 : 3.3} maxDistance={proofMode ? 7.4 : 6.4} enableDamping dampingFactor={0.08} autoRotate={autoRotate || proofMode} autoRotateSpeed={proofMode ? 0.75 : 0.45} />
    </Canvas>
  )
}

export function CellFallback({ selectedCell, modelCellId, referenceImageUrl, selectedOrganelle, onSelectOrganelle }) {
  const visualCellId = modelCellId ?? getModelCellId(selectedCell)
  const fallbackGranules = Array.from({ length: 34 }, (_, index) => ({
    left: 26 + seeded(index) * 50,
    top: 22 + seeded(index + 80) * 52,
    size: 5 + seeded(index + 140) * 8,
    tone: index % 5,
  }))

  if (referenceImageUrl) {
    return (
      <div className="cell-fallback upload-render-fallback" aria-label="Uploaded cell image fallback">
        <img src={referenceImageUrl} alt="Uploaded cell reference" />
      </div>
    )
  }

  if (visualCellId === 'plant') {
    return (
      <div className="cell-fallback plant-render-fallback" aria-label="Plant cell image fallback">
        <img src={plantCellRender} alt="Detailed plant cell fallback render" />
      </div>
    )
  }

  return (
    <div className="cell-fallback" aria-label="Cell illustration fallback">
      <button
        type="button"
        className={selectedOrganelle === 'membrane' ? `fallback-cell-body ${visualCellId} active` : `fallback-cell-body ${visualCellId}`}
        onClick={() => onSelectOrganelle('membrane')}
      >
        <span className="fallback-texture" />
        <span className="fallback-nucleus-one" onClick={(event) => {
          event.stopPropagation()
          onSelectOrganelle('nucleus')
        }} />
        <span className="fallback-nucleus-two" onClick={(event) => {
          event.stopPropagation()
          onSelectOrganelle('nucleus')
        }} />
        <span className="fallback-er" />
        <span className="fallback-mito one" onClick={(event) => {
          event.stopPropagation()
          onSelectOrganelle('mitochondria')
        }} />
        <span className="fallback-mito two" onClick={(event) => {
          event.stopPropagation()
          onSelectOrganelle('mitochondria')
        }} />
        <span className="fallback-lysosomes" onClick={(event) => {
          event.stopPropagation()
          onSelectOrganelle('lysosome')
        }} />
        {fallbackGranules.map((granule, index) => (
          <span
            key={index}
            className={`fallback-granule tone-${granule.tone}`}
            style={{
              left: `${granule.left}%`,
              top: `${granule.top}%`,
              width: `${granule.size}px`,
              height: `${granule.size}px`,
            }}
            onClick={(event) => {
              event.stopPropagation()
              onSelectOrganelle('granules')
            }}
          />
        ))}
      </button>
    </div>
  )
}
