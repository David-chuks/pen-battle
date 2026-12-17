
import { useMemo } from 'react'
import * as THREE from 'three'

type PenModelProps = {
  position: [number, number, number]
  rotation: number
  color: string
  accent: string
  design?: 'classic' | 'retractable' | 'metallic' | 'heavy'
}

export function PenModel({
  position,
  rotation,
  color,
  accent,
  design = 'classic',
}: PenModelProps) {
  const barrelRadius = design === 'heavy' ? 0.064 : 0.052
  const bodyMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: design === 'metallic' ? 0.19 : 0.25,
        metalness: design === 'metallic' ? 0.82 : 0.16,
        clearcoat: 0.9,
        clearcoatRoughness: 0.18,
      }),
    [color, design],
  )

  const accentMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: accent,
        metalness: 0.82,
        roughness: 0.22,
      }),
    [accent],
  )

  const gripMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(color).multiplyScalar(0.65),
        roughness: 0.48,
        metalness: 0.08,
      }),
    [color],
  )

  return (
    <group position={position} rotation={[0, rotation, 0]}>

      {/* Main coloured pen barrel */}
      <mesh
  rotation={[Math.PI / 2, 0, 0]}
  castShadow
  receiveShadow
  material={bodyMaterial}
>
  <cylinderGeometry args={[barrelRadius, barrelRadius, 1.68, 32]} />
</mesh>

      {/* Rear clicker */}
      <mesh
        position={[0, 0, -0.82]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        material={bodyMaterial}
      >
        <cylinderGeometry args={[0.057, 0.057, 0.16, 24]} />
      </mesh>

      {/* Metallic rear ring */}
      <mesh
        position={[0, 0, -0.70]}
        rotation={[Math.PI / 2, 0, 0]}
        material={accentMaterial}
      >
        <cylinderGeometry args={[0.055, 0.055, 0.035, 32]} />
      </mesh>

      {/* Grip section */}
      <mesh
        position={[0, 0, 0.62]}
        rotation={[Math.PI / 2, 0, 0]}
        material={gripMaterial}
      >
        <cylinderGeometry args={[design === 'retractable' ? 0.058 : barrelRadius, 0.046, design === 'retractable' ? 0.46 : 0.38, 32]} />
      </mesh>

      {/* Small grip grooves */}
      {[-0.12, -0.06, 0, 0.06, 0.12].map((offset) => (
        <mesh
          key={offset}
          position={[0, 0, 0.62 + offset]}
          rotation={[Math.PI / 2, 0, 0]}
          material={accentMaterial}
        >
          <cylinderGeometry args={[0.053, 0.053, 0.009, 24]} />
        </mesh>
      ))}

      {/* Metallic band above the grip */}
      <mesh
        position={[0, 0, 0.39]}
        rotation={[Math.PI / 2, 0, 0]}
        material={accentMaterial}
      >
        <cylinderGeometry args={[0.054, 0.054, 0.035, 32]} />
      </mesh>

      {/* Tapered front section */}
      <mesh
        position={[0, 0, 0.88]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        material={bodyMaterial}
      >
        <cylinderGeometry args={[0.046, 0.018, 0.22, 32]} />
      </mesh>

      {/* Metallic writing tip */}
      <mesh
        position={[0, 0, 1.02]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        material={accentMaterial}
      >
        <coneGeometry args={[0.019, 0.12, 24]} />
      </mesh>

      {/* Pocket clip */}
      <mesh
        position={[0.045, 0.047, -0.34]}
        castShadow
        material={accentMaterial}
      >
        <boxGeometry args={[0.018, 0.018, 0.48]} />
      </mesh>

      {/* Clip end detail */}
      <mesh
        position={[0.045, 0.047, -0.08]}
        castShadow
        material={accentMaterial}
      >
        <boxGeometry args={[0.018, 0.018, 0.10]} />
      </mesh>

      {/* Decorative barrel ring */}
      <mesh
        position={[0, 0, -0.48]}
        rotation={[Math.PI / 2, 0, 0]}
        material={accentMaterial}
      >
        <cylinderGeometry args={[0.053, 0.053, 0.025, 32]} />
      </mesh>

    </group>
  )
}
