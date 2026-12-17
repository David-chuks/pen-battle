
import RAPIER from '@dimforge/rapier2d-compat'

const TABLE_WIDTH = 6.2
const TABLE_LENGTH = 9.5

const PEN_HALF_WIDTH = 0.056
const PEN_HALF_LENGTH = 0.99

export type PenPhysicsBody = {
  body: RAPIER.RigidBody
  eliminated: boolean
}

export type PenPhysicsWorld = {
  world: RAPIER.World
  player: PenPhysicsBody
  opponent: PenPhysicsBody
}

let initialization: Promise<void> | null = null

async function initializeRapier() {
  if (!initialization) {
    initialization = RAPIER.init()
  }

  await initialization
}

function createPen(
  world: RAPIER.World,
  x: number,
  z: number,
  rotation: number,
): PenPhysicsBody {
  // Rapier uses X/Y. We map its Y axis to the tabletop's negative Z.
  const physicsY = -z
  const physicsRotation = Math.PI + rotation

  const bodyDescription = RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(x, physicsY)
    .setRotation(physicsRotation)
    .setLinearDamping(0.75)
    .setAngularDamping(1.4)

  const body = world.createRigidBody(bodyDescription)

  const collider = RAPIER.ColliderDesc.cuboid(
    PEN_HALF_WIDTH,
    PEN_HALF_LENGTH,
  )
    .setDensity(1)
    .setFriction(0.7)
    .setRestitution(0.12)

  world.createCollider(collider, body)

  return {
    body,
    eliminated: false,
  }
}

export type PenStartConfig = { x: number; z: number; angle: number }

export async function createPenPhysics(
  playerStart: PenStartConfig = { x: -0.35, z: 2.55, angle: 0.12 },
  opponentStart: PenStartConfig = { x: 0.65, z: -2.55, angle: -0.22 },
): Promise<PenPhysicsWorld> {
  await initializeRapier()

  const world = new RAPIER.World({ x: 0, y: 0 })

  world.timestep = 1 / 60

  const opponent = createPen(
    world,
    opponentStart.x,
    opponentStart.z,
    opponentStart.angle,
  )

  const player = createPen(
    world,
    playerStart.x,
    playerStart.z,
    playerStart.angle,
  )

  return {
    world,
    player,
    opponent,
  }
}

export function stepPenPhysics(physics: PenPhysicsWorld) {
  physics.world.step()
}


export function flickPenAtPoint(
  pen: PenPhysicsBody,
  velocityX: number,
  velocityY: number,
  pointX: number,
  pointY: number,
) {
  if (pen.eliminated) return

  const MAX_FLICK_SPEED = 12

  const speed = Math.sqrt(
    velocityX * velocityX + velocityY * velocityY,
  )

  const scale = speed > MAX_FLICK_SPEED
    ? MAX_FLICK_SPEED / speed
    : 1

  pen.body.applyImpulseAtPoint(
    {
      x: velocityX * scale,
      y: velocityY * scale,
    },
    {
      x: pointX,
      y: pointY,
    },
    true,
  )
}

// Keep the original function for compatibility.
export function flickPen(
  pen: PenPhysicsBody,
  velocityX: number,
  velocityY: number,
) {
  const position = pen.body.translation()

  flickPenAtPoint(
    pen,
    velocityX,
    velocityY,
    position.x,
    position.y,
  )
}


export function disposePenPhysics(physics: PenPhysicsWorld) {
  physics.world.free()
}

export function isPenOutsideTable(body: RAPIER.RigidBody): boolean {
  const position = body.translation()
  const rotation = body.rotation()

  const cos = Math.abs(Math.cos(rotation))
  const sin = Math.abs(Math.sin(rotation))

  // Calculate the pen's rotated footprint.
  const extentX =
    PEN_HALF_WIDTH * cos + PEN_HALF_LENGTH * sin

  const extentY =
    PEN_HALF_WIDTH * sin + PEN_HALF_LENGTH * cos

  const halfTableWidth = TABLE_WIDTH / 2
  const halfTableLength = TABLE_LENGTH / 2

  // The complete pen footprint must leave the table.
  return (
    position.x - extentX > halfTableWidth ||
    position.x + extentX < -halfTableWidth ||
    position.y - extentY > halfTableLength ||
    position.y + extentY < -halfTableLength
  )
}
