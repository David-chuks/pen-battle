import { useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'

type PenSetup = {
  x: number
  z: number
  angle: number
  design: 'classic' | 'retractable' | 'metallic' | 'heavy'
}

type SetupBoardProps = {
  player: PenSetup
  opponent: PenSetup
  editingPlayer: 'player' | 'opponent'
  aiMode?: boolean
  onSelectPlayer: (player: 'player' | 'opponent') => void
  onUpdate: (player: 'player' | 'opponent', patch: Partial<PenSetup>) => void
  colors: { player: string; opponent: string }
}

const TABLE_WIDTH = 6.2
const TABLE_LENGTH = 9.5
const PEN_LENGTH = 1.98

export function SetupBoard({ player, opponent, editingPlayer, aiMode = false, onSelectPlayer, onUpdate, colors }: SetupBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ player: 'player' | 'opponent'; mode: 'move' | 'rotate'; pointerId: number } | null>(null)

  function pointToTable(clientX: number, clientY: number) {
    const rect = boardRef.current!.getBoundingClientRect()
    const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    const pz = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height))
    return {
      x: (px - 0.5) * TABLE_WIDTH,
      z: (pz - 0.5) * TABLE_LENGTH,
    }
  }

  function begin(event: ReactPointerEvent, which: 'player' | 'opponent', mode: 'move' | 'rotate') {
    event.preventDefault()
    event.stopPropagation()
    if (aiMode && which === 'opponent') return
    onSelectPlayer(which)
    dragRef.current = { player: which, mode, pointerId: event.pointerId }
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }

  function move(event: ReactPointerEvent) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    event.preventDefault()
    const setup = drag.player === 'player' ? player : opponent
    const point = pointToTable(event.clientX, event.clientY)
    if (drag.mode === 'move') {
      // Keep the complete pen on the tabletop during setup.
      const radians = setup.angle * Math.PI / 180
      const halfX = Math.abs(Math.sin(radians)) * PEN_LENGTH / 2 + 0.12
      const halfZ = Math.abs(Math.cos(radians)) * PEN_LENGTH / 2 + 0.12
      onUpdate(drag.player, {
        x: Math.max(-TABLE_WIDTH / 2 + halfX, Math.min(TABLE_WIDTH / 2 - halfX, point.x)),
        z: Math.max(-TABLE_LENGTH / 2 + halfZ, Math.min(TABLE_LENGTH / 2 - halfZ, point.z)),
      })
    } else {
      const rect = boardRef.current!.getBoundingClientRect()
      const centerX = rect.left + ((setup.x / TABLE_WIDTH) + 0.5) * rect.width
      const centerY = rect.top + ((setup.z / TABLE_LENGTH) + 0.5) * rect.height
      const angle = Math.atan2(event.clientX - centerX, -(event.clientY - centerY)) * 180 / Math.PI
      onUpdate(drag.player, { angle: Math.round(angle) })
    }
  }

  function end(event: ReactPointerEvent) {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null
  }

  function penStyle(setup: PenSetup, color: string): CSSProperties {
    return {
      left: `${((setup.x / TABLE_WIDTH) + 0.5) * 100}%`,
      top: `${((setup.z / TABLE_LENGTH) + 0.5) * 100}%`,
      transform: `translate(-50%, -50%) rotate(${setup.angle}deg)`,
      '--pen-color': color,
    } as CSSProperties
  }

  return (
    <div className="visual-positioner">
      <div className="visual-board-wrap">
        <div className="visual-board" ref={boardRef} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
          <div className="board-grain" />
          <div className="board-edge board-edge-top" />
          <div className="board-edge board-edge-bottom" />
          <div className="board-center-line" />
          <div
            className={`setup-pen setup-pen-player ${editingPlayer === 'player' ? 'is-selected' : ''}`}
            style={penStyle(player, colors.player)}
            onPointerDown={(event) => begin(event, 'player', 'move')}
            role="button"
            aria-label="Drag Player 1 pen to position it"
          >
            <span className="setup-pen-tip" />
            {editingPlayer === 'player' && <button className="rotation-handle" aria-label="Rotate Player 1 pen" onPointerDown={(event) => begin(event, 'player', 'rotate')}><span>↻</span></button>}
          </div>
          <div
            className={`setup-pen setup-pen-opponent ${editingPlayer === 'opponent' ? 'is-selected' : ''} ${aiMode ? 'ai-controlled' : ''}`}
            style={penStyle(opponent, colors.opponent)}
            onPointerDown={(event) => begin(event, 'opponent', 'move')}
            role={aiMode ? undefined : 'button'}
            aria-label={aiMode ? 'AI starting position' : 'Drag Player 2 pen to position it'}
          >
            <span className="setup-pen-tip" />
            {editingPlayer === 'opponent' && !aiMode && <button className="rotation-handle" aria-label="Rotate Player 2 pen" onPointerDown={(event) => begin(event, 'opponent', 'rotate')}><span>↻</span></button>}
          </div>
        </div>
      </div>
      <div className="position-instructions">
        <span><b>↕</b> Drag a pen to move it</span>
        <span><b>↻</b> Drag the round handle to rotate</span>
      </div>
    </div>
  )
}
