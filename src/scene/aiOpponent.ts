
import type { PenPhysicsBody, PenPhysicsWorld } from '../physics/penPhysics'
import {
  createPenPhysics,
  disposePenPhysics,
  flickPenAtPoint,
  stepPenPhysics,
} from '../physics/penPhysics'

const HALF_TABLE_X = 3.1
const HALF_TABLE_Y = 4.75

export type AiDifficulty = 'easy' | 'medium' | 'hard'

type Shot = {
  directionX: number
  directionY: number
  power: number
  contactX: number
  contactY: number
  score: number
}

type AimPoint = {
  x: number
  y: number
}

function edgeSafety(x: number, y: number) {
  return Math.min(
    HALF_TABLE_X - Math.abs(x),
    HALF_TABLE_Y - Math.abs(y),
  )
}

// Match the actual game: elimination begins when the pen's centre
// crosses the open table boundary.
function hasCentreCrossedTable(pen: PenPhysicsBody) {
  const position = pen.body.translation()

  return (
    Math.abs(position.x) > HALF_TABLE_X ||
    Math.abs(position.y) > HALF_TABLE_Y
  )
}

function getTargetAimPoints(target: PenPhysicsBody): AimPoint[] {
  const position = target.body.translation()
  const angle = target.body.rotation()

  const axisX = -Math.sin(angle)
  const axisY = Math.cos(angle)

  return [
    { x: position.x, y: position.y },
    { x: position.x + axisX * 0.48, y: position.y + axisY * 0.48 },
    { x: position.x - axisX * 0.48, y: position.y - axisY * 0.48 },
    { x: position.x + axisY * 0.075, y: position.y - axisX * 0.075 },
    { x: position.x - axisY * 0.075, y: position.y + axisX * 0.075 },
  ]
}

function createCandidates(
  aiPen: PenPhysicsBody,
  humanPen: PenPhysicsBody,
  difficulty: AiDifficulty,
): Shot[] {
  const aiPosition = aiPen.body.translation()
  const aimPoints = getTargetAimPoints(humanPen)

  const powers =
    difficulty === 'easy'
      ? [1.8, 2.3]
      : [1.8, 2.35, 2.9]

  const candidates: Shot[] = []

  for (const aim of aimPoints) {
    const rawX = aim.x - aiPosition.x
    const rawY = aim.y - aiPosition.y
    const distance = Math.hypot(rawX, rawY)

    if (distance < 0.001) continue

    let directionX = rawX / distance
    let directionY = rawY / distance

    // Easy mode has slightly imperfect aim.
    if (difficulty === 'easy') {
      const inaccuracy = (Math.random() - 0.5) * 0.32
      const cos = Math.cos(inaccuracy)
      const sin = Math.sin(inaccuracy)

      const adjustedX = directionX * cos - directionY * sin
      const adjustedY = directionX * sin + directionY * cos

      directionX = adjustedX
      directionY = adjustedY
    }

    for (const power of powers) {
      const side = Math.random() < 0.5 ? -1 : 1
      const offset = 0.025 + Math.random() * 0.045

      candidates.push({
        directionX,
        directionY,
        power,
        contactX: aiPosition.x - directionY * offset * side,
        contactY: aiPosition.y + directionX * offset * side,
        score: 0,
      })
    }
  }

  return candidates
}

function resetSimulationBody(
  pen: PenPhysicsBody,
  x: number,
  y: number,
  rotation: number,
) {
  pen.body.setEnabled(true)
  pen.body.setTranslation({ x, y }, true)
  pen.body.setRotation(rotation, true)
  pen.body.setLinvel({ x: 0, y: 0 }, true)
  pen.body.setAngvel(0, true)
  pen.eliminated = false
}

function simulateCandidate(
  simulation: PenPhysicsWorld,
  shot: Shot,
  playerStart: { x: number; y: number; rotation: number },
  opponentStart: { x: number; y: number; rotation: number },
  difficulty: AiDifficulty,
): number {
  const player = simulation.player
  const opponent = simulation.opponent

  resetSimulationBody(
    player,
    playerStart.x,
    playerStart.y,
    playerStart.rotation,
  )

  resetSimulationBody(
    opponent,
    opponentStart.x,
    opponentStart.y,
    opponentStart.rotation,
  )

  flickPenAtPoint(
    opponent,
    shot.directionX * shot.power,
    shot.directionY * shot.power,
    shot.contactX,
    shot.contactY,
  )

  let quietFrames = 0

  for (let frame = 0; frame < 180; frame++) {
    stepPenPhysics(simulation)

    const playerVelocity = player.body.linvel()
    const opponentVelocity = opponent.body.linvel()

    const playerSpeed = Math.hypot(
      playerVelocity.x,
      playerVelocity.y,
    )

    const opponentSpeed = Math.hypot(
      opponentVelocity.x,
      opponentVelocity.y,
    )

    const bothQuiet =
      playerSpeed < 0.08 &&
      opponentSpeed < 0.08 &&
      Math.abs(player.body.angvel()) < 0.12 &&
      Math.abs(opponent.body.angvel()) < 0.12

    if (bothQuiet && frame > 30) {
      quietFrames++

      if (quietFrames >= 12) break
    } else {
      quietFrames = 0
    }

    if (
      hasCentreCrossedTable(player) ||
      hasCentreCrossedTable(opponent)
    ) {
      break
    }
  }

  const playerPosition = player.body.translation()
  const opponentPosition = opponent.body.translation()

  const playerOut = hasCentreCrossedTable(player)
  const opponentOut = hasCentreCrossedTable(opponent)

  const playerSafety = edgeSafety(
    playerPosition.x,
    playerPosition.y,
  )

  const opponentSafety = edgeSafety(
    opponentPosition.x,
    opponentPosition.y,
  )

  const safetyWeight = difficulty === 'hard' ? 2.4 : 1.5

  let score =
    -playerSafety * 2.2 +
    opponentSafety * safetyWeight

  if (playerOut) score += 1000
  if (opponentOut) score -= 1500

  return score
}

function executeShot(aiPen: PenPhysicsBody, shot: Shot) {
  flickPenAtPoint(
    aiPen,
    shot.directionX * shot.power,
    shot.directionY * shot.power,
    shot.contactX,
    shot.contactY,
  )
}

export async function takeAiTurn(
  physics: PenPhysicsWorld,
  difficulty: AiDifficulty = 'medium',
): Promise<void> {
  const aiPen = physics.opponent
  const humanPen = physics.player

  if (aiPen.eliminated || humanPen.eliminated) return

  const candidates = createCandidates(
    aiPen,
    humanPen,
    difficulty,
  )

  if (candidates.length === 0) return

  // Easy uses random, slightly inaccurate shots.
  if (difficulty === 'easy') {
    const shot = candidates[
      Math.floor(Math.random() * candidates.length)
    ]

    executeShot(aiPen, shot)
    return
  }

  const playerPosition = humanPen.body.translation()
  const opponentPosition = aiPen.body.translation()

  const playerRotation = humanPen.body.rotation()
  const opponentRotation = aiPen.body.rotation()

  const playerStart = {
    x: playerPosition.x,
    y: playerPosition.y,
    rotation: playerRotation,
  }

  const opponentStart = {
    x: opponentPosition.x,
    y: opponentPosition.y,
    rotation: opponentRotation,
  }

  const simulation = await createPenPhysics(
    {
      x: playerStart.x,
      z: -playerStart.y,
      angle: playerStart.rotation - Math.PI,
    },
    {
      x: opponentStart.x,
      z: -opponentStart.y,
      angle: opponentStart.rotation - Math.PI,
    },
  )

  try {
    const evaluatedCandidates =
      difficulty === 'medium'
        ? candidates
            .sort(() => Math.random() - 0.5)
            .slice(0, 9)
        : candidates

    for (const candidate of evaluatedCandidates) {
      candidate.score = simulateCandidate(
        simulation,
        candidate,
        playerStart,
        opponentStart,
        difficulty,
      )
    }

    evaluatedCandidates.sort((a, b) => b.score - a.score)

    const shortlist =
      difficulty === 'hard'
        ? evaluatedCandidates.slice(0, 3)
        : evaluatedCandidates.slice(0, 4)

    const selected =
      shortlist[Math.floor(Math.random() * shortlist.length)]

    executeShot(aiPen, selected)
  } finally {
    disposePenPhysics(simulation)
  }
}
