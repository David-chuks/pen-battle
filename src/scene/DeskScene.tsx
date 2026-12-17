
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { PhysicsPens } from './PhysicsPens'
import type { AiDifficulty } from './aiOpponent'

function WoodSurface({
  tableStyle,
}: {
  tableStyle: 'school' | 'dark' | 'light'
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 1024

    const ctx = canvas.getContext('2d')!

    ctx.fillStyle =
      tableStyle === 'dark'
        ? '#493020'
        : tableStyle === 'light'
          ? '#b58a58'
          : '#795638'

    ctx.fillRect(0, 0, 1024, 1024)

    for (let i = 0; i < 210; i++) {
      const y = Math.random() * 1024
      const alpha = 0.025 + Math.random() * 0.045

      ctx.strokeStyle =
        i % 3 === 0
          ? `rgba(35, 20, 11, ${alpha})`
          : `rgba(220, 177, 124, ${alpha})`

      ctx.lineWidth = 1 + Math.random() * 3
      ctx.beginPath()
      ctx.moveTo(0, y)

      ctx.bezierCurveTo(
        260,
        y - 12,
        680,
        y + 15,
        1024,
        y + (Math.random() - 0.5) * 20,
      )

      ctx.stroke()
    }

    for (let i = 0; i < 32; i++) {
      const x = Math.random() * 1024
      const y = Math.random() * 1024

      ctx.strokeStyle = `rgba(35, 22, 13, ${0.025 + Math.random() * 0.025})`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x, y)

      ctx.lineTo(
        x + 8 + Math.random() * 35,
        y + (Math.random() - 0.5) * 3,
      )

      ctx.stroke()
    }

    const map = new THREE.CanvasTexture(canvas)

    map.colorSpace = THREE.SRGBColorSpace
    map.wrapS = THREE.RepeatWrapping
    map.wrapT = THREE.RepeatWrapping
    map.anisotropy = 8

    return map
  }, [tableStyle])

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0.012, 0]}
      receiveShadow
    >
      <planeGeometry args={[6.2, 9.5]} />
      <meshStandardMaterial
        map={texture}
        roughness={0.78}
        metalness={0.02}
      />
    </mesh>
  )
}

function SchoolDesk({
  tableStyle,
}: {
  tableStyle: 'school' | 'dark' | 'light'
}) {
  const woodColor =
    tableStyle === 'dark'
      ? '#3b281d'
      : tableStyle === 'light'
        ? '#9c7449'
        : '#68472e'

  return (
    <group>
      <mesh
        position={[0, -0.13, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[6.35, 0.28, 9.65]} />
        <meshStandardMaterial
          color={woodColor}
          roughness={0.72}
        />
      </mesh>

      <WoodSurface tableStyle={tableStyle} />

      <mesh position={[0, -0.115, 4.79]} castShadow>
        <boxGeometry args={[6.25, 0.08, 0.055]} />
        <meshStandardMaterial
          color="#4d3424"
          roughness={0.65}
        />
      </mesh>

      <mesh position={[0, -0.115, -4.79]} castShadow>
        <boxGeometry args={[6.25, 0.08, 0.055]} />
        <meshStandardMaterial
          color="#4d3424"
          roughness={0.65}
        />
      </mesh>

      {[-2.75, 2.75].map((x) =>
        [-4.1, 4.1].map((z) => (
          <mesh
            key={`${x}-${z}`}
            position={[x, -1.15, z]}
            castShadow
          >
            <cylinderGeometry args={[0.075, 0.09, 2.05, 12]} />
            <meshStandardMaterial
              color="#393633"
              metalness={0.48}
              roughness={0.55}
            />
          </mesh>
        )),
      )}

      <mesh position={[0, -0.45, 4.05]} castShadow>
        <boxGeometry args={[5.4, 0.07, 0.07]} />
        <meshStandardMaterial
          color="#3d3934"
          metalness={0.4}
          roughness={0.6}
        />
      </mesh>
    </group>
  )
}

function CameraFraming({
  activeTurn,
}: {
  activeTurn: 'player' | 'opponent'
}) {
  const { camera, size } = useThree()

  const aspect = size.width / size.height
  const orbitAngle = useRef(0)

  const targetAngle = activeTurn === 'player' ? 0 : Math.PI

  useEffect(() => {
    const perspective = camera as THREE.PerspectiveCamera

    perspective.fov = aspect < 0.8 ? 48 : 44
    perspective.near = 0.1
    perspective.far = 80

    perspective.position.set(0, 7.4, 11.8)
    perspective.lookAt(0, 0, 0)
    perspective.updateProjectionMatrix()

    orbitAngle.current = 0
  }, [camera, aspect])

  useFrame((_, delta) => {
    const difference = targetAngle - orbitAngle.current

    if (Math.abs(difference) > 0.001) {
      orbitAngle.current +=
        difference * (1 - Math.exp(-3.2 * delta))

      if (Math.abs(targetAngle - orbitAngle.current) < 0.002) {
        orbitAngle.current = targetAngle
      }
    }

    const radius = 11.8

    camera.position.set(
      Math.sin(orbitAngle.current) * radius,
      7.4,
      Math.cos(orbitAngle.current) * radius,
    )

    camera.lookAt(0, 0, 0)
  })

  return null
}

type PenSetup = {
  x: number
  z: number
  angle: number
  color: string
  accent: string
  design: 'classic' | 'retractable' | 'metallic' | 'heavy'
}

type DeskSceneProps = {
  gameMode: 'local' | 'ai'
  aiDifficulty: AiDifficulty
  tableStyle: 'school' | 'dark' | 'light'
  activeTurn: 'player' | 'opponent'
  playerSetup: PenSetup
  opponentSetup: PenSetup
  onGameStatusChange: (status: {
    turn: 'player' | 'opponent'
    phase: 'player-turn' | 'simulating' | 'game-over'
    winner: 'player' | 'opponent' | null
  }) => void
}

export function DeskScene({
  onGameStatusChange,
  tableStyle,
  activeTurn,
  gameMode,
  aiDifficulty,
  playerSetup,
  opponentSetup,
}: DeskSceneProps) {
  return (
    <>
      <CameraFraming activeTurn={activeTurn} />

      <ambientLight intensity={0.65} />

      <directionalLight
        position={[-3.5, 8, 4]}
        intensity={2.1}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />

      <pointLight
        position={[3, 4, -3]}
        intensity={35}
        distance={18}
        color="#ffd8a1"
      />

      <SchoolDesk tableStyle={tableStyle} />

      <PhysicsPens
        onGameStatusChange={onGameStatusChange}
        playerSetup={playerSetup}
        opponentSetup={opponentSetup}
        gameMode={gameMode}
        aiDifficulty={aiDifficulty}
      />

      <ContactShadows
        position={[0, 0.018, 0]}
        opacity={0.32}
        scale={12}
        blur={2.8}
        far={3}
        color="#1c130d"
      />

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -1.9, 0]}
        receiveShadow
      >
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial
          color="#24211d"
          roughness={1}
        />
      </mesh>
    </>
  )
}
