import { useMemo, useRef } from 'react'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import { CELL_TYPES, CELL_BODY } from '../data/cells'
import { seeded, pickSpherePoint } from './geometry'
import { ClickableGroup } from './ClickableGroup'

export function CellBodyGeometry({ kind }) {
  if (kind === 'box') return <boxGeometry args={[1.9, 1.42, 0.9, 10, 10, 4]} />
  if (kind === 'capsule') return <capsuleGeometry args={[0.42, 2.38, 18, 64]} />
  return <sphereGeometry args={[1.32, 96, 96]} />
}

export function CellSpecificStructures({ cellId, onSelect }) {
  if (cellId === 'neuron') {
    return (
      <group>
        <ClickableGroup id="membrane" onSelect={onSelect}>
          {[
            [
              [-0.72, 0.2, 0.12],
              [-1.46, 0.72, 0.05],
              [-2.18, 0.94, -0.08],
            ],
            [
              [-0.54, -0.08, 0.16],
              [-1.28, -0.54, 0.08],
              [-2.18, -0.86, -0.08],
            ],
            [
              [-0.34, 0.38, 0.12],
              [-0.88, 1.02, 0.04],
              [-1.34, 1.44, -0.05],
            ],
            [
              [0.64, 0.02, 0.08],
              [1.55, 0.02, 0.02],
              [2.65, -0.05, -0.04],
              [3.34, 0.16, -0.1],
            ],
          ].map((points, index) => (
            <Line key={index} points={points} color="#8b5cf6" lineWidth={3.2} transparent opacity={0.68} />
          ))}
          {[
            [-2.18, 0.94, -0.08],
            [-2.18, -0.86, -0.08],
            [-1.34, 1.44, -0.05],
            [3.34, 0.16, -0.1],
          ].map((position, index) => (
            <mesh key={index} position={position}>
              <sphereGeometry args={[0.08, 20, 20]} />
              <meshStandardMaterial color="#a78bfa" emissive="#6d28d9" emissiveIntensity={0.16} roughness={0.34} />
            </mesh>
          ))}
        </ClickableGroup>
      </group>
    )
  }

  if (cellId === 'bacteria') {
    const dna = Array.from({ length: 28 }, (_, index) => {
      const x = index * 0.07 - 0.95
      return [x, Math.sin(index * 0.9) * 0.16, 0.22]
    })

    return (
      <group>
        <ClickableGroup id="granules" onSelect={onSelect}>
          <Line points={dna} color="#5b7fdf" lineWidth={3} transparent opacity={0.78} />
          {Array.from({ length: 32 }, (_, index) => (
            <mesh key={index} position={[(seeded(index) - 0.5) * 2.2, (seeded(index + 20) - 0.5) * 0.48, 0.24 + seeded(index + 40) * 0.2]}>
              <sphereGeometry args={[0.025 + seeded(index + 60) * 0.018, 12, 12]} />
              <meshStandardMaterial color={index % 2 ? '#2f9a7d' : '#5b82c4'} roughness={0.42} />
            </mesh>
          ))}
        </ClickableGroup>
        <ClickableGroup id="membrane" onSelect={onSelect}>
          <Line points={[[1.54, -0.05, 0.02], [2.18, -0.22, -0.05], [2.8, -0.02, -0.1], [3.38, 0.2, -0.14]]} color="#52b788" lineWidth={3.4} transparent opacity={0.72} />
          {[-0.8, -0.42, 0, 0.42, 0.8].map((x, index) => (
            <Line
              key={x}
              points={[
                [x, 0.35, 0.02],
                [x + (index % 2 ? 0.08 : -0.08), 0.68, -0.05],
              ]}
              color="#69c6a9"
              lineWidth={1.8}
              transparent
              opacity={0.64}
            />
          ))}
        </ClickableGroup>
      </group>
    )
  }

  if (cellId === 'muscle') {
    return (
      <group>
        <ClickableGroup id="membrane" onSelect={onSelect}>
          {[-1.08, -0.78, -0.48, -0.18, 0.12, 0.42, 0.72, 1.02].map((x) => (
            <Line key={x} points={[[x, -0.38, 0.26], [x + 0.16, 0.38, 0.26]]} color="#f8c4ca" lineWidth={2.2} transparent opacity={0.84} />
          ))}
          <Line points={[[-1.48, 0.1, 0.25], [-0.5, 0.18, 0.28], [0.5, 0.13, 0.28], [1.48, 0.2, 0.25]]} color="#ffe2e5" lineWidth={2.4} transparent opacity={0.72} />
        </ClickableGroup>
      </group>
    )
  }

  if (cellId === 'epithelial') {
    return (
      <ClickableGroup id="membrane" onSelect={onSelect}>
        {[-0.72, -0.36, 0, 0.36, 0.72].map((x) => (
          <Line key={x} points={[[x, 0.58, 0.38], [x + 0.03, 0.92, 0.38]]} color="#b96363" lineWidth={2} transparent opacity={0.64} />
        ))}
        {[-0.46, 0, 0.46].map((x) => (
          <Line key={x} points={[[x, -0.62, 0.42], [x, 0.62, 0.42]]} color="#f7d4cd" lineWidth={1.6} transparent opacity={0.72} />
        ))}
      </ClickableGroup>
    )
  }

  if (cellId === 'white-blood') {
    return (
      <ClickableGroup id="membrane" onSelect={onSelect}>
        {[
          [-1.38, -0.08, 0.02, -0.5],
          [1.36, 0.18, 0.04, 0.52],
          [-0.3, 1.24, -0.02, 1.55],
          [0.38, -1.18, -0.02, -1.48],
        ].map(([x, y, z, angle], index) => (
          <mesh key={index} position={[x, y, z]} rotation={[0.2, 0.08, angle]}>
            <capsuleGeometry args={[0.11, 0.38, 10, 24]} />
            <meshPhysicalMaterial color="#d7dfef" transparent opacity={0.64} roughness={0.36} clearcoat={0.35} />
          </mesh>
        ))}
      </ClickableGroup>
    )
  }

  if (cellId === 'animal') {
    return (
      <ClickableGroup id="granules" onSelect={onSelect}>
        {[[-0.68, 0.64, 0.36], [0.72, -0.38, 0.4], [0.45, 0.62, 0.28]].map((position, index) => (
          <mesh key={index} position={position} scale={[0.22, 0.16, 0.16]}>
            <sphereGeometry args={[1, 28, 28]} />
            <meshPhysicalMaterial color="#8cc9dd" transparent opacity={0.46} roughness={0.08} clearcoat={0.7} />
          </mesh>
        ))}
      </ClickableGroup>
    )
  }

  return null
}

export function CellModel({ cellId, selected, crossSection, onSelect, hideOthers, proofMode }) {
  const group = useRef()
  const body = CELL_BODY[cellId] ?? CELL_BODY['white-blood']
  const seedOffset = CELL_TYPES.findIndex((cell) => cell.id === cellId) * 100
  const show = (id) => !hideOthers || id === selected || id === 'membrane'
  const bodyRotation = body.kind === 'capsule' ? [0, 0, Math.PI / 2] : [0, 0, 0]
  const bodyOpacity = hideOthers && selected !== 'membrane' ? 0.24 : crossSection ? 0.42 : 0.62
  const proofOffset = (id) => {
    if (!proofMode) return [0, 0, 0]
    return {
      nucleus: [0.34, 0.18, 0.42],
      granules: [-0.28, -0.04, 0.46],
      lysosome: [0.28, 0.26, 0.58],
      mitochondria: [-0.38, -0.18, 0.62],
    }[id] ?? [0, 0, 0]
  }

  const granules = useMemo(
    () =>
      Array.from({ length: cellId === 'bacteria' ? 48 : cellId === 'muscle' ? 34 : 88 }, (_, index) => {
        const point = pickSpherePoint(index + seedOffset, body.kind === 'capsule' ? 1.1 : 1.4)
        return {
          position:
            body.kind === 'capsule'
              ? [(seeded(index + seedOffset) - 0.5) * 2.46, (seeded(index + seedOffset + 30) - 0.5) * 0.56, point[2] * 0.32]
              : [point[0] * 1.04, point[1] * 0.92, point[2] * 0.74],
          radius: 0.035 + seeded(index + 200) * 0.04,
          color: ['#d8dde8', '#b6c3dc', '#8799d6', '#dab3d2'][index % 4],
        }
      }),
    [body.kind, cellId, seedOffset],
  )

  const lysosomes = useMemo(
    () =>
      Array.from({ length: 13 }, (_, index) => ({
        position: [1.28 + seeded(index + seedOffset) * 0.34, 0.56 + seeded(index + seedOffset + 40) * 0.64, -0.16 + seeded(index + seedOffset + 80) * 0.3],
        radius: 0.06 + seeded(index + 120) * 0.035,
      })),
    [seedOffset],
  )

  const erLines = useMemo(
    () => [
      [
        [-0.18, -0.86, 0.34],
        [0.12, -0.76, 0.25],
        [0.36, -0.9, 0.32],
        [0.58, -0.72, 0.24],
        [0.8, -0.84, 0.34],
      ],
      [
        [-0.22, -1.02, 0.26],
        [0.04, -1.15, 0.22],
        [0.34, -1.04, 0.28],
        [0.62, -1.16, 0.2],
      ],
      [
        [0.02, -0.62, 0.36],
        [0.34, -0.52, 0.32],
        [0.6, -0.62, 0.38],
        [0.88, -0.5, 0.28],
      ],
    ],
    [],
  )

  return (
      <group ref={group} scale={1.22} rotation={[-0.08, -0.42, 0.05]}>
        <ClickableGroup id="membrane" onSelect={onSelect}>
          <mesh scale={body.scale} rotation={bodyRotation}>
            <CellBodyGeometry kind={body.kind} />
            <meshPhysicalMaterial
              color={body.color}
              transparent
              opacity={bodyOpacity}
              roughness={0.34}
              metalness={0.03}
              transmission={body.kind === 'capsule' ? 0.06 : 0.14}
              clearcoat={0.58}
              clearcoatRoughness={0.2}
            />
          </mesh>
          <mesh scale={body.scale.map((value) => value * 1.04)} rotation={bodyRotation}>
            <CellBodyGeometry kind={body.kind} />
            <meshBasicMaterial color="#f4f0e4" wireframe transparent opacity={selected === 'membrane' ? 0.3 : 0.12} />
          </mesh>
        </ClickableGroup>

        {crossSection && (
          <mesh position={[0.12, -0.04, 0.1]} rotation={[0, 0.05, 0]} scale={[1.58, 1.28, 1]}>
            <circleGeometry args={[1.05, 96]} />
            <meshBasicMaterial color="#f6e9dc" transparent opacity={0.32} side={THREE.DoubleSide} />
          </mesh>
        )}

        {show('nucleus') && cellId !== 'bacteria' && (
        <ClickableGroup id="nucleus" onSelect={onSelect} position={[-0.2 + proofOffset('nucleus')[0], 0.12 + proofOffset('nucleus')[1], 0.28 + proofOffset('nucleus')[2]]} rotation={[0.2, -0.12, -0.32]}>
          <mesh position={[-0.25, 0.18, 0]} scale={[0.72, 0.5, 0.44]}>
            <sphereGeometry args={[0.48, 64, 64]} />
            <meshPhysicalMaterial color="#6f3a9b" roughness={0.36} clearcoat={0.32} emissive="#4c1d95" emissiveIntensity={0.08} />
          </mesh>
          <mesh position={[0.36, -0.24, 0.04]} scale={[0.76, 0.54, 0.44]}>
            <sphereGeometry args={[0.48, 64, 64]} />
            <meshPhysicalMaterial color="#753ca8" roughness={0.36} clearcoat={0.32} emissive="#4c1d95" emissiveIntensity={0.08} />
          </mesh>
          <mesh position={[0.08, -0.02, 0.02]} scale={[0.42, 0.28, 0.28]}>
            <sphereGeometry args={[0.42, 48, 48]} />
            <meshStandardMaterial color="#8449b8" roughness={0.48} />
          </mesh>
          {selected === 'nucleus' && (
            <mesh scale={[1.42, 1.1, 0.78]} position={[0.04, -0.04, 0]}>
              <sphereGeometry args={[0.68, 48, 48]} />
              <meshBasicMaterial color="#7b4bb4" wireframe transparent opacity={0.28} />
            </mesh>
          )}
        </ClickableGroup>
        )}

        {show('granules') && (
        <ClickableGroup id="granules" onSelect={onSelect} position={proofOffset('granules')}>
          {granules.map((granule, index) => (
            <mesh key={index} position={granule.position}>
              <sphereGeometry args={[granule.radius, 18, 18]} />
              <meshStandardMaterial
                color={granule.color}
                emissive={selected === 'granules' ? '#5b82c4' : '#1e293b'}
                emissiveIntensity={selected === 'granules' ? 0.25 : 0.02}
                roughness={0.36}
              />
            </mesh>
          ))}
        </ClickableGroup>
        )}

        {show('lysosome') && cellId !== 'bacteria' && cellId !== 'muscle' && (
        <ClickableGroup id="lysosome" onSelect={onSelect} position={proofOffset('lysosome')}>
          {lysosomes.map((lysosome, index) => (
            <mesh key={index} position={lysosome.position}>
              <sphereGeometry args={[lysosome.radius, 24, 24]} />
              <meshStandardMaterial
                color={index % 2 === 0 ? '#7c3b91' : '#a15bb7'}
                emissive="#5b2470"
                emissiveIntensity={selected === 'lysosome' ? 0.45 : 0.16}
                roughness={0.3}
              />
            </mesh>
          ))}
        </ClickableGroup>
        )}

        {show('mitochondria') && cellId !== 'bacteria' && (
        <ClickableGroup id="mitochondria" onSelect={onSelect} position={proofOffset('mitochondria')}>
          {[
            [-0.78, -0.55, 0.48, 0.38],
            [0.7, 0.1, 0.46, -0.35],
            [0.96, -0.62, 0.16, 0.7],
            ...(cellId === 'muscle'
              ? [
                  [-1.18, 0.18, 0.34, -0.72],
                  [1.2, 0.24, 0.32, 0.58],
                ]
              : []),
          ].map(([x, y, z, tilt], index) => (
            <mesh key={index} position={[x, y, z]} rotation={[0.78, tilt, 0.95]} scale={selected === 'mitochondria' ? 1.08 : 1}>
              <capsuleGeometry args={[0.105, 0.42, 10, 28]} />
              <meshStandardMaterial color="#df7046" emissive="#c2410c" emissiveIntensity={0.22} roughness={0.34} />
            </mesh>
          ))}
        </ClickableGroup>
        )}

        {show('granules') && cellId !== 'bacteria' && (
        <ClickableGroup id="granules" onSelect={onSelect}>
          {erLines.map((points, index) => (
            <Line key={index} points={points} color="#d65e85" lineWidth={2.4} transparent opacity={0.78} />
          ))}
        </ClickableGroup>
        )}

        <CellSpecificStructures cellId={cellId} onSelect={onSelect} />
      </group>
  )
}
