
import { useEffect, useRef } from 'react'
import {
  useFrame,
  useThree,
  type ThreeEvent,
} from '@react-three/fiber'
import * as THREE from 'three'
import { PenModel } from './PenModel'
import { takeAiTurn, type AiDifficulty } from './aiOpponent'

import {
  createPenPhysics,
  disposePenPhysics,
  stepPenPhysics,
  flickPenAtPoint,
  type PenPhysicsWorld,
  type PenPhysicsBody,
} from '../physics/penPhysics'

type GamePhase = 'player-turn' | 'simulating' | 'game-over'
type PlayerTurn = 'player' | 'opponent'

type GameStatus = {
  turn: PlayerTurn
  phase: GamePhase
  winner: PlayerTurn | null
}

type PenSetup = {
  x: number
  z: number
  angle: number
  color: string
  accent: string
  design: 'classic' | 'retractable' | 'metallic' | 'heavy'
}

type PhysicsPensProps = {
  gameMode: 'local' | 'ai'
  aiDifficulty: AiDifficulty
  onGameStatusChange: (status: GameStatus) => void
  playerSetup: PenSetup
  opponentSetup: PenSetup
}

type PointerSample = {
  x: number
  y: number
  time: number
}

type DragState = {
  pointerId: number
  pen: PenPhysicsBody
  samples: PointerSample[]
  contactX: number
  contactY: number
}

const PEN_HALF_LENGTH = 0.99
const SELECTION_TOLERANCE = 0.27
const FLICK_SENSITIVITY = 0.25

const LINEAR_SETTLE_THRESHOLD = 0.08
const ANGULAR_SETTLE_THRESHOLD = 0.12
const SETTLE_DURATION = 0.6

const TABLE_HALF_WIDTH = 3.1
const TABLE_HALF_LENGTH = 4.75
const FALL_DURATION = 0.9

type FallAnimation = {
  active: boolean
  complete: boolean
  elapsed: number
  startX: number
  startY: number
  startZ: number
  startRotationX: number
  startRotationY: number
  startRotationZ: number
  directionX: number
  directionZ: number
}

function createFallAnimation(): FallAnimation {
  return {
    active: false,
    complete: false,
    elapsed: 0,
    startX: 0,
    startY: 0.062,
    startZ: 0,
    startRotationX: 0,
    startRotationY: 0,
    startRotationZ: 0,
    directionX: 0,
    directionZ: 0,
  }
}

function getPenContactPoint(
  x: number,
  y: number,
  pen: PenPhysicsBody,
) {
  const position = pen.body.translation()
  const rotation = pen.body.rotation()

  const cos = Math.cos(rotation)
  const sin = Math.sin(rotation)

  const dx = x - position.x
  const dy = y - position.y

  const localX = dx * cos + dy * sin
  const localY = -dx * sin + dy * cos

  const clampedX = THREE.MathUtils.clamp(
    localX,
    -0.056,
    0.056,
  )

  const clampedY = THREE.MathUtils.clamp(
    localY,
    -PEN_HALF_LENGTH,
    PEN_HALF_LENGTH,
  )

  return {
    x: position.x + clampedX * cos - clampedY * sin,
    y: position.y + clampedX * sin + clampedY * cos,
  }
}

function isPointerNearPen(
  x: number,
  z: number,
  pen: PenPhysicsBody,
) {
  const position = pen.body.translation()
  const rotation = pen.body.rotation()

  const centerX = position.x
  const centerZ = -position.y

  const renderRotation = rotation - Math.PI

  const axisX = Math.sin(renderRotation)
  const axisZ = Math.cos(renderRotation)

  const startX = centerX - axisX * PEN_HALF_LENGTH
  const startZ = centerZ - axisZ * PEN_HALF_LENGTH

  const endX = centerX + axisX * PEN_HALF_LENGTH
  const endZ = centerZ + axisZ * PEN_HALF_LENGTH

  const lineX = endX - startX
  const lineZ = endZ - startZ

  const lengthSquared = lineX * lineX + lineZ * lineZ

  const projection = Math.max(
    0,
    Math.min(
      1,
      ((x - startX) * lineX + (z - startZ) * lineZ) /
        lengthSquared,
    ),
  )

  const closestX = startX + projection * lineX
  const closestZ = startZ + projection * lineZ

  const distance = Math.hypot(x - closestX, z - closestZ)

  return distance <= SELECTION_TOLERANCE
}

export function PhysicsPens({
  gameMode,
  aiDifficulty,
  onGameStatusChange,
  playerSetup,
  opponentSetup,
}: PhysicsPensProps) {
  const { gl } = useThree()

  const playerRef = useRef<THREE.Group>(null)
  const opponentRef = useRef<THREE.Group>(null)

  const physicsRef = useRef<PenPhysicsWorld | null>(null)
  const accumulator = useRef(0)
  const dragRef = useRef<DragState | null>(null)

  const turnRef = useRef<PlayerTurn>('player')
  const phaseRef = useRef<GamePhase>('player-turn')
  const settleTimer = useRef(0)
  const aiThinkingTimer = useRef(0)
  const aiEvaluationPending = useRef(false)
  const winnerRef = useRef<PlayerTurn | null>(null)

  const playerFallRef = useRef<FallAnimation>(createFallAnimation())
  const opponentFallRef = useRef<FallAnimation>(createFallAnimation())

  function reportGameStatus(
    turn: PlayerTurn,
    phase: GamePhase,
    winner: PlayerTurn | null,
  ) {
    onGameStatusChange({ turn, phase, winner })
  }

  useEffect(() => {
    const canvas = gl.domElement
    const previousTouchAction = canvas.style.touchAction

    canvas.style.touchAction = 'none'

    return () => {
      canvas.style.touchAction = previousTouchAction
    }
  }, [gl])

  useEffect(() => {
    let cancelled = false

    createPenPhysics(
      {
        x: playerSetup.x,
        z: playerSetup.z,
        angle: playerSetup.angle * Math.PI / 180,
      },
      {
        x: opponentSetup.x,
        z: opponentSetup.z,
        angle: opponentSetup.angle * Math.PI / 180,
      },
    )
      .then((physics) => {
        if (cancelled) {
          disposePenPhysics(physics)
          return
        }

        physicsRef.current = physics

        turnRef.current = 'player'
        phaseRef.current = 'player-turn'
        winnerRef.current = null
        settleTimer.current = 0
        aiThinkingTimer.current = 0
        aiEvaluationPending.current = false

        playerFallRef.current = createFallAnimation()
        opponentFallRef.current = createFallAnimation()

        reportGameStatus('player', 'player-turn', null)
      })
      .catch((error) => {
        console.error('Could not initialise pen physics:', error)
      })

    return () => {
      cancelled = true
      dragRef.current = null

      if (physicsRef.current) {
        disposePenPhysics(physicsRef.current)
        physicsRef.current = null
      }
    }
  }, [])

  function handlePointerDown(event: ThreeEvent<PointerEvent>) {
    const physics = physicsRef.current

    if (
      !physics ||
      dragRef.current ||
      phaseRef.current !== 'player-turn' ||
      (gameMode === 'ai' && turnRef.current === 'opponent')
    ) {
      return
    }

    const x = event.point.x
    const z = event.point.z

    const activePen =
      turnRef.current === 'player'
        ? physics.player
        : physics.opponent

    const selectedPen =
      !activePen.eliminated &&
      isPointerNearPen(x, z, activePen)
        ? activePen
        : null

    if (!selectedPen) return

    event.stopPropagation()

    gl.domElement.setPointerCapture(event.pointerId)

    const contactPoint = getPenContactPoint(
      x,
      -z,
      selectedPen,
    )

    dragRef.current = {
      pointerId: event.pointerId,
      pen: selectedPen,
      contactX: contactPoint.x,
      contactY: contactPoint.y,
      samples: [
        {
          x,
          y: -z,
          time: performance.now(),
        },
      ],
    }
  }

  function handlePointerMove(event: ThreeEvent<PointerEvent>) {
    const drag = dragRef.current

    if (!drag || drag.pointerId !== event.pointerId) return

    event.stopPropagation()

    const now = performance.now()

    drag.samples.push({
      x: event.point.x,
      y: -event.point.z,
      time: now,
    })

    drag.samples = drag.samples.filter(
      (sample) => now - sample.time <= 150,
    )
  }

  function handlePointerUp(event: ThreeEvent<PointerEvent>) {
    const drag = dragRef.current

    if (!drag || drag.pointerId !== event.pointerId) return

    event.stopPropagation()

    const now = performance.now()

    drag.samples.push({
      x: event.point.x,
      y: -event.point.z,
      time: now,
    })

    if (drag.samples.length >= 2) {
      const first = drag.samples[0]
      const last = drag.samples[drag.samples.length - 1]

      const elapsedSeconds = (last.time - first.time) / 1000

      if (elapsedSeconds > 0.001) {
        const velocityX =
          (last.x - first.x) / elapsedSeconds

        const velocityY =
          (last.y - first.y) / elapsedSeconds

        phaseRef.current = 'simulating'
        settleTimer.current = 0
        aiThinkingTimer.current = 0

        playerFallRef.current = createFallAnimation()
        opponentFallRef.current = createFallAnimation()

        reportGameStatus(
          turnRef.current,
          'simulating',
          null,
        )

        flickPenAtPoint(
          drag.pen,
          -velocityX * FLICK_SENSITIVITY,
          -velocityY * FLICK_SENSITIVITY,
          drag.contactX,
          drag.contactY,
        )
      }
    }

    if (gl.domElement.hasPointerCapture(event.pointerId)) {
      gl.domElement.releasePointerCapture(event.pointerId)
    }

    dragRef.current = null
  }

  function beginFall(
    pen: PenPhysicsBody,
    group: THREE.Group | null,
    fall: FallAnimation,
  ) {
    if (fall.active || fall.complete || !group) return

    const position = pen.body.translation()
    const velocity = pen.body.linvel()

    let directionX = 0
    let directionZ = 0

    if (Math.abs(position.x) > TABLE_HALF_WIDTH) {
      directionX = Math.sign(position.x)
    }

    if (Math.abs(position.y) > TABLE_HALF_LENGTH) {
      directionZ = -Math.sign(position.y)
    }

    const directionLength = Math.hypot(directionX, directionZ)

    if (directionLength > 0) {
      directionX /= directionLength
      directionZ /= directionLength
    } else {
      const speed = Math.hypot(velocity.x, velocity.y)

      if (speed > 0.01) {
        directionX = velocity.x / speed
        directionZ = -velocity.y / speed
      } else {
        directionZ = position.y > 0 ? -1 : 1
      }
    }

    fall.active = true
    fall.elapsed = 0
    fall.startX = group.position.x
    fall.startY = group.position.y
    fall.startZ = group.position.z
    fall.startRotationX = group.rotation.x
    fall.startRotationY = group.rotation.y
    fall.startRotationZ = group.rotation.z
    fall.directionX = directionX
    fall.directionZ = directionZ

    pen.eliminated = true
    pen.body.setEnabled(false)
  }

  function updateFall(
    group: THREE.Group | null,
    fall: FallAnimation,
    delta: number,
  ) {
    if (!group || !fall.active || fall.complete) return

    fall.elapsed += delta

    const progress = Math.min(fall.elapsed / FALL_DURATION, 1)
    const tipProgress = Math.min(progress / 0.3, 1)
    const dropProgress = Math.max(0, (progress - 0.14) / 0.86)

    const easedTip = tipProgress * tipProgress * (3 - 2 * tipProgress)
    const easedDrop = dropProgress * dropProgress * (3 - 2 * dropProgress)

    group.position.set(
      fall.startX + fall.directionX * 0.42 * easedDrop,
      fall.startY - 1.88 * easedDrop,
      fall.startZ + fall.directionZ * 0.42 * easedDrop,
    )

    group.rotation.set(
      fall.startRotationX + fall.directionZ * 1.22 * easedTip,
      fall.startRotationY,
      fall.startRotationZ - fall.directionX * 1.22 * easedTip,
    )

    if (progress >= 1) {
      fall.complete = true
      fall.active = false
    }
  }

  useFrame((_, delta) => {
    const physics = physicsRef.current
    if (!physics) return

    accumulator.current += Math.min(delta, 0.1)

    const fixedStep = 1 / 60

    while (accumulator.current >= fixedStep) {
      stepPenPhysics(physics)
      accumulator.current -= fixedStep
    }

    const playerPosition = physics.player.body.translation()
    const playerRotation = physics.player.body.rotation()

    if (
      playerRef.current &&
      !playerFallRef.current.active &&
      !playerFallRef.current.complete
    ) {
      playerRef.current.position.set(
        playerPosition.x,
        0.062,
        -playerPosition.y,
      )

      playerRef.current.rotation.y = playerRotation - Math.PI
    }

    const opponentPosition = physics.opponent.body.translation()
    const opponentRotation = physics.opponent.body.rotation()

    if (
      opponentRef.current &&
      !opponentFallRef.current.active &&
      !opponentFallRef.current.complete
    ) {
      opponentRef.current.position.set(
        opponentPosition.x,
        0.062,
        -opponentPosition.y,
      )

      opponentRef.current.rotation.y = opponentRotation - Math.PI
    }

    if (
      !physics.player.eliminated &&
      (
        Math.abs(playerPosition.x) > TABLE_HALF_WIDTH ||
        Math.abs(playerPosition.y) > TABLE_HALF_LENGTH
      )
    ) {
      beginFall(physics.player, playerRef.current, playerFallRef.current)
    }

    if (
      !physics.opponent.eliminated &&
      (
        Math.abs(opponentPosition.x) > TABLE_HALF_WIDTH ||
        Math.abs(opponentPosition.y) > TABLE_HALF_LENGTH
      )
    ) {
      beginFall(physics.opponent, opponentRef.current, opponentFallRef.current)
    }

    updateFall(playerRef.current, playerFallRef.current, delta)
    updateFall(opponentRef.current, opponentFallRef.current, delta)

    if (phaseRef.current === 'game-over') return

    const playerHasFallen = playerFallRef.current.complete
    const opponentHasFallen = opponentFallRef.current.complete

    if (playerHasFallen || opponentHasFallen) {
      phaseRef.current = 'game-over'

      if (playerHasFallen && opponentHasFallen) {
        winnerRef.current = null
      } else {
        winnerRef.current = playerHasFallen ? 'opponent' : 'player'
      }

      reportGameStatus(turnRef.current, 'game-over', winnerRef.current)
      return
    }

    // AI takes its turn after a short thinking pause.
    if (
      gameMode === 'ai' &&
      turnRef.current === 'opponent' &&
      phaseRef.current === 'player-turn'
    ) {
      aiThinkingTimer.current += delta

      if (aiThinkingTimer.current >= 0.85) {
        aiThinkingTimer.current = 0
        phaseRef.current = 'simulating'
        settleTimer.current = 0
        aiEvaluationPending.current = true

        reportGameStatus('opponent', 'simulating', null)

        void takeAiTurn(physics, aiDifficulty)
          .catch((error) => {
            console.error('AI turn failed:', error)
          })
          .finally(() => {
            aiEvaluationPending.current = false
          })
      }
    } else if (
      turnRef.current !== 'opponent' ||
      phaseRef.current !== 'player-turn'
    ) {
      aiThinkingTimer.current = 0
    }

    if (phaseRef.current === 'simulating') {
      if (aiEvaluationPending.current) {
        settleTimer.current = 0
        return
      }

      const pens = [physics.player, physics.opponent]

      const bothSettled = pens.every((pen) => {
        if (pen.eliminated) return true

        const velocity = pen.body.linvel()
        const angularVelocity = Math.abs(pen.body.angvel())
        const linearSpeed = Math.hypot(velocity.x, velocity.y)

        return (
          linearSpeed < LINEAR_SETTLE_THRESHOLD &&
          angularVelocity < ANGULAR_SETTLE_THRESHOLD
        )
      })

      if (bothSettled) {
        settleTimer.current += delta

        if (settleTimer.current >= SETTLE_DURATION) {
          turnRef.current =
            turnRef.current === 'player' ? 'opponent' : 'player'

          phaseRef.current = 'player-turn'
          settleTimer.current = 0

          reportGameStatus(turnRef.current, 'player-turn', null)
        }
      } else {
        settleTimer.current = 0
      }
    }
  })

  return (
    <>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.035, 0]}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragRef.current = null
        }}
      >
        <planeGeometry args={[200, 200]} />

        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <group ref={opponentRef}>
        <PenModel
          position={[0, 0, 0]}
          rotation={0}
          color={opponentSetup.color}
          accent={opponentSetup.accent}
          design={opponentSetup.design}
        />
      </group>

      <group ref={playerRef}>
        <PenModel
          position={[0, 0, 0]}
          rotation={0}
          color={playerSetup.color}
          accent={playerSetup.accent}
          design={playerSetup.design}
        />
      </group>
    </>
  )
}
