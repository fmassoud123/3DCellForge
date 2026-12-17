import { useMemo, useRef } from 'react'
import { Line, RoundedBox } from '@react-three/drei'
import { seeded, pickSpherePoint } from './geometry'
import { ClickableGroup } from './ClickableGroup'

export function PlantChloroplast({ position, rotation = [0, 0, 0], scale = 1 }) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh>
        <capsuleGeometry args={[0.13, 0.5, 14, 34]} />
        <meshPhysicalMaterial color="#78b83d" roughness={0.42} clearcoat={0.35} clearcoatRoughness={0.35} />
      </mesh>
      {[-0.18, -0.09, 0, 0.09, 0.18].map((y) => (
        <mesh key={y} position={[0, y, 0.035]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.085, 0.012, 8, 28]} />
          <meshStandardMaterial color="#3f7d20" roughness={0.38} />
        </mesh>
      ))}
    </group>
  )
}

export function PlantMitochondrion({ position, rotation = [0, 0, 0], scale = 1 }) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh>
        <capsuleGeometry args={[0.095, 0.42, 12, 30]} />
        <meshStandardMaterial color="#f07832" emissive="#b84213" emissiveIntensity={0.12} roughness={0.38} />
      </mesh>
      {[-0.13, 0, 0.13].map((y) => (
        <Line
          key={y}
          points={[
            [-0.055, y - 0.04, 0.08],
            [0.055, y, 0.09],
            [-0.035, y + 0.045, 0.08],
          ]}
          color="#ffd0a8"
          lineWidth={1.4}
          transparent
          opacity={0.75}
        />
      ))}
    </group>
  )
}

export function PlantGolgi({ position, rotation = [0, 0, 0] }) {
  return (
    <group position={position} rotation={rotation}>
      {[-0.18, -0.09, 0, 0.09, 0.18].map((y, index) => (
        <RoundedBox key={y} args={[0.56 - index * 0.035, 0.05, 0.07]} radius={0.025} smoothness={4} position={[0, y, index * 0.018]}>
          <meshStandardMaterial color={index % 2 === 0 ? '#f28a72' : '#ef6f86'} roughness={0.42} />
        </RoundedBox>
      ))}
      {[0, 1, 2, 3, 4].map((index) => (
        <mesh key={index} position={[0.36 + seeded(index) * 0.16, -0.2 + index * 0.09, 0.05]}>
          <sphereGeometry args={[0.045, 18, 18]} />
          <meshStandardMaterial color="#f08b65" roughness={0.34} />
        </mesh>
      ))}
    </group>
  )
}

export function PlantCellWallPores() {
  const pores = useMemo(
    () =>
      Array.from({ length: 46 }, (_, index) => {
        const onHorizontal = index % 2 === 0
        const side = seeded(index) > 0.5 ? 1 : -1
        return {
          position: onHorizontal
            ? [(seeded(index + 10) - 0.5) * 2.85, side * (0.86 + seeded(index + 20) * 0.08), 0.29 + seeded(index + 30) * 0.05]
            : [side * (1.45 + seeded(index + 10) * 0.08), (seeded(index + 20) - 0.5) * 1.55, 0.29 + seeded(index + 30) * 0.05],
          scale: 0.018 + seeded(index + 40) * 0.018,
        }
      }),
    [],
  )

  return (
    <group>
      {pores.map((pore, index) => (
        <mesh key={index} position={pore.position} scale={[pore.scale * 1.45, pore.scale, pore.scale * 0.24]}>
          <sphereGeometry args={[1, 12, 12]} />
          <meshStandardMaterial color="#5e7f30" roughness={0.72} transparent opacity={0.62} />
        </mesh>
      ))}
    </group>
  )
}

export function PlantCellBubbles() {
  const bubbles = useMemo(
    () =>
      Array.from({ length: 30 }, (_, index) => ({
        position: [(seeded(index) - 0.5) * 2.35, (seeded(index + 50) - 0.5) * 1.25, 0.48 + seeded(index + 100) * 0.28],
        radius: 0.025 + seeded(index + 150) * 0.045,
      })),
    [],
  )

  return (
    <group>
      {bubbles.map((bubble, index) => (
        <mesh key={index} position={bubble.position}>
          <sphereGeometry args={[bubble.radius, 18, 18]} />
          <meshPhysicalMaterial
            color="#d8f8ff"
            transparent
            opacity={0.38}
            roughness={0.04}
            metalness={0}
            transmission={0.28}
            thickness={0.2}
            clearcoat={0.8}
          />
        </mesh>
      ))}
    </group>
  )
}

export function PlantReticulum() {
  const lines = useMemo(
    () => [
      [
        [0.14, 0.55, 0.58],
        [0.38, 0.7, 0.62],
        [0.78, 0.65, 0.58],
        [1.04, 0.47, 0.54],
      ],
      [
        [0.06, 0.26, 0.6],
        [0.38, 0.12, 0.66],
        [0.86, 0.2, 0.62],
        [1.12, 0.02, 0.57],
      ],
      [
        [0.1, -0.08, 0.62],
        [0.36, -0.18, 0.7],
        [0.78, -0.1, 0.64],
        [1.02, -0.24, 0.58],
      ],
      [
        [0.12, 0.42, 0.5],
        [-0.12, 0.26, 0.58],
        [-0.38, 0.12, 0.54],
      ],
    ],
    [],
  )

  return (
    <group>
      {lines.map((points, index) => (
        <Line key={index} points={points} color={index % 2 ? '#326eb2' : '#6d46bd'} lineWidth={2.1} transparent opacity={0.7} />
      ))}
    </group>
  )
}

export function PlantCellModel({ selected, crossSection, onSelect, hideOthers, proofMode }) {
  const group = useRef()
  const show = (id) => !hideOthers || id === selected || id === 'membrane'
  const proofOffset = (id) => {
    if (!proofMode) return [0, 0, 0]
    return {
      nucleus: [0.34, 0.18, 0.46],
      granules: [-0.2, -0.04, 0.32],
      mitochondria: [-0.42, 0.08, 0.56],
      chloroplasts: [0.24, -0.18, 0.72],
    }[id] ?? [0, 0, 0]
  }
  const ribosomes = useMemo(
    () =>
      Array.from({ length: 92 }, (_, index) => {
        const point = pickSpherePoint(index + 20, 1)
        return {
          position: [point[0] * 1.4, point[1] * 0.84, 0.34 + seeded(index + 70) * 0.25],
          radius: 0.018 + seeded(index + 120) * 0.018,
          color: ['#d59a3d', '#8561bd', '#d76f7e', '#5aa4b5'][index % 4],
        }
      }),
    [],
  )

  const fibers = useMemo(
    () => [
      [
        [-1.25, -0.58, 0.42],
        [-0.5, -0.38, 0.5],
        [0.24, -0.56, 0.48],
        [1.1, -0.35, 0.46],
      ],
      [
        [-1.18, 0.45, 0.42],
        [-0.3, 0.24, 0.52],
        [0.55, 0.48, 0.48],
        [1.2, 0.25, 0.44],
      ],
      [
        [-0.95, -0.1, 0.5],
        [-0.2, 0.05, 0.56],
        [0.72, -0.03, 0.5],
      ],
    ],
    [],
  )

  return (
    <group ref={group} scale={1.12} rotation={[-0.54, -0.18, 0.02]}>
        <ClickableGroup id="membrane" onSelect={onSelect}>
          <RoundedBox args={[3.45, 2.16, 0.42]} radius={0.18} smoothness={8} position={[0, 0, 0.02]}>
            <meshPhysicalMaterial color="#87a944" roughness={0.46} clearcoat={0.55} clearcoatRoughness={0.42} sheen={0.35} sheenColor="#dbe68e" />
          </RoundedBox>
          <PlantCellWallPores />
          <RoundedBox args={[3.08, 1.78, 0.46]} radius={0.16} smoothness={8} position={[0, 0, 0.16]}>
            <meshPhysicalMaterial
              color="#7fb59d"
              transparent
              opacity={crossSection ? 0.48 : 0.62}
              roughness={0.24}
              metalness={0.02}
              transmission={0.12}
              depthWrite={false}
              clearcoat={0.6}
              clearcoatRoughness={0.18}
            />
          </RoundedBox>
          {selected === 'membrane' && (
            <RoundedBox args={[3.55, 2.26, 0.48]} radius={0.2} smoothness={8} position={[0, 0, 0.2]}>
              <meshBasicMaterial color="#6b9844" wireframe transparent opacity={0.24} />
            </RoundedBox>
          )}
        </ClickableGroup>

        {show('granules') && (
        <ClickableGroup id="granules" onSelect={onSelect} position={proofOffset('granules')}>
          <mesh position={[-0.5, -0.05, 0.48]} rotation={[0.02, -0.1, -0.18]} scale={[0.58, 0.92, 0.16]}>
            <sphereGeometry args={[0.7, 56, 56]} />
            <meshPhysicalMaterial color="#6cc8ee" transparent opacity={0.84} roughness={0.08} clearcoat={0.88} clearcoatRoughness={0.08} transmission={0.1} />
          </mesh>
          <PlantGolgi position={[0.48, -0.38, 0.62]} rotation={[0, 0, 0.08]} />
          <PlantCellBubbles />
          {ribosomes.map((ribosome, index) => (
            <mesh key={index} position={ribosome.position}>
              <sphereGeometry args={[ribosome.radius, 12, 12]} />
              <meshStandardMaterial color={ribosome.color} roughness={0.35} />
            </mesh>
          ))}
        </ClickableGroup>
        )}

        {show('nucleus') && (
        <ClickableGroup id="nucleus" onSelect={onSelect} position={[0.55 + proofOffset('nucleus')[0], 0.38 + proofOffset('nucleus')[1], 0.6 + proofOffset('nucleus')[2]]}>
          <mesh scale={[0.56, 0.5, 0.28]}>
            <sphereGeometry args={[0.58, 72, 72]} />
            <meshPhysicalMaterial color="#8d55c7" roughness={0.36} clearcoat={0.35} transparent opacity={0.9} />
          </mesh>
          <mesh position={[0.06, -0.02, 0.18]} scale={[0.17, 0.17, 0.14]}>
            <sphereGeometry args={[1, 40, 40]} />
            <meshStandardMaterial color="#5a2f96" roughness={0.28} />
          </mesh>
          {[0.62, 0.78, 0.94].map((radius, index) => (
            <mesh key={radius} rotation={[Math.PI / 2, 0, 0.05 * index]} position={[0, 0, -0.02 - index * 0.015]}>
              <torusGeometry args={[radius, 0.018, 8, 90]} />
              <meshStandardMaterial color={index % 2 ? '#6e45b8' : '#304f9b'} roughness={0.4} />
            </mesh>
          ))}
          <PlantReticulum />
          {selected === 'nucleus' && (
            <mesh scale={[0.77, 0.68, 0.36]}>
              <sphereGeometry args={[0.62, 48, 48]} />
              <meshBasicMaterial color="#8d55c7" wireframe transparent opacity={0.32} />
            </mesh>
          )}
        </ClickableGroup>
        )}

        {show('mitochondria') && (
        <ClickableGroup id="mitochondria" onSelect={onSelect} position={proofOffset('mitochondria')}>
          <PlantMitochondrion position={[-1.1, 0.48, 0.58]} rotation={[0.2, 0.18, -0.42]} scale={0.82} />
          <PlantMitochondrion position={[1.2, 0.3, 0.56]} rotation={[0.2, -0.18, 0.62]} scale={0.88} />
          <PlantMitochondrion position={[-0.85, -0.78, 0.55]} rotation={[0.15, 0.2, 1.45]} scale={0.82} />
        </ClickableGroup>
        )}

        {show('granules') && (
        <ClickableGroup id="granules" onSelect={onSelect} position={proofOffset('chloroplasts')}>
          <PlantChloroplast position={[-1.18, -0.38, 0.58]} rotation={[0.15, -0.22, -0.9]} scale={1.05} />
          <PlantChloroplast position={[-1.02, 0.76, 0.54]} rotation={[0.2, -0.1, -1.12]} scale={0.95} />
          <PlantChloroplast position={[1.15, -0.58, 0.55]} rotation={[0.16, 0.12, 0.82]} scale={1.03} />
          <PlantChloroplast position={[1.02, 0.7, 0.5]} rotation={[0.18, -0.16, 0.98]} scale={0.9} />
          {fibers.map((points, index) => (
            <Line key={index} points={points} color={index % 2 ? '#5f7fcb' : '#68a173'} lineWidth={1.5} transparent opacity={0.55} />
          ))}
        </ClickableGroup>
        )}
    </group>
  )
}
