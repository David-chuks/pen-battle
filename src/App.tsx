
import { useState, Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { Environment } from '@react-three/drei'
import { DeskScene } from './scene/DeskScene'
import { SetupBoard } from './scene/SetupBoard'
import type { AiDifficulty } from './scene/aiOpponent'

type PenChoice = 'classic' | 'retractable' | 'metallic' | 'heavy'
type TableChoice = 'school' | 'dark' | 'light'
type GameMode = 'local' | 'ai'

type SetupPen = {
  x: number
  z: number
  angle: number
  design: PenChoice
}

type GameStatus = {
  turn: 'player' | 'opponent'
  phase: 'player-turn' | 'simulating' | 'game-over'
  winner: 'player' | 'opponent' | null
}

const penOptions: {
  id: PenChoice
  name: string
  detail: string
  color: string
  accent: string
}[] = [
  { id: 'classic', name: 'Classic ballpoint', detail: 'The familiar school pen', color: '#a52f2b', accent: '#d8d1c6' },
  { id: 'retractable', name: 'Retractable', detail: 'Rubber grip and click top', color: '#2875a9', accent: '#c8d0d8' },
  { id: 'metallic', name: 'Metallic', detail: 'Metal-look barrel', color: '#aeb7c1', accent: '#e7c987' },
  { id: 'heavy', name: 'Heavy plastic', detail: 'Chunkier coloured barrel', color: '#477b55', accent: '#d8d1c6' },
]

const tableOptions: {
  id: TableChoice
  name: string
  detail: string
}[] = [
  { id: 'school', name: 'Classic school desk', detail: 'Warm familiar wood' },
  { id: 'dark', name: 'Dark walnut', detail: 'Deep brown finish' },
  { id: 'light', name: 'Light oak', detail: 'Pale natural wood' },
]

const difficultyOptions: {
  id: AiDifficulty
  name: string
  detail: string
}[] = [
  { id: 'easy', name: 'Easy', detail: 'A relaxed opponent with less accurate shots' },
  { id: 'medium', name: 'Medium', detail: 'A balanced opponent that considers its shots' },
  { id: 'hard', name: 'Hard', detail: 'A more strategic opponent that tests your positioning' },
]

const defaultPlayer: SetupPen = {
  x: -0.35,
  z: 2.55,
  angle: 0,
  design: 'classic',
}

const defaultOpponent: SetupPen = {
  x: 0.65,
  z: -2.55,
  angle: 0,
  design: 'retractable',
}

function findAiStartingPosition(player: SetupPen): SetupPen {
  const candidates = [
    { x: -2.1, z: -3.25 },
    { x: 0, z: -3.35 },
    { x: 2.1, z: -3.25 },
    { x: -2.35, z: -2.35 },
    { x: 0, z: -2.5 },
    { x: 2.35, z: -2.35 },
    { x: -2.1, z: -1.45 },
    { x: 0, z: -1.55 },
    { x: 2.1, z: -1.45 },
  ]

  const valid = candidates.filter(
    (point) => Math.hypot(point.x - player.x, point.z - player.z) >= 2.25,
  )

  const choices = valid.length ? valid : candidates

  const best = choices.reduce((winner, point) =>
    Math.hypot(point.x - player.x, point.z - player.z) >
    Math.hypot(winner.x - player.x, winner.z - player.z)
      ? point
      : winner,
    choices[0],
  )

  return { ...defaultOpponent, ...best, angle: 0 }
}

function LoadingScene() {
  return <div className="loading">Setting up the desk…</div>
}

function getPen(id: PenChoice) {
  return penOptions.find((pen) => pen.id === id)!
}

export default function App() {
  const [screen, setScreen] = useState<'menu' | 'mode' | 'setup' | 'match'>('menu')
  const [gameMode, setGameMode] = useState<GameMode>('local')
  const [table, setTable] = useState<TableChoice>('school')
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>('medium')

  const [player, setPlayer] = useState<SetupPen>(defaultPlayer)
  const [opponent, setOpponent] = useState<SetupPen>(defaultOpponent)
  const [editingPlayer, setEditingPlayer] = useState<'player' | 'opponent'>('player')

  const [setupError, setSetupError] = useState('')
  const [matchId, setMatchId] = useState(0)

  const [gameStatus, setGameStatus] = useState<GameStatus>({
    turn: 'player',
    phase: 'player-turn',
    winner: null,
  })

  const isGameOver = gameStatus.phase === 'game-over'
  const activeSetup = editingPlayer === 'player' ? player : opponent

  const updateSetupPen = (
    which: 'player' | 'opponent',
    patch: Partial<SetupPen>,
  ) => {
    if (which === 'player') {
      const next = { ...player, ...patch }
      setPlayer(next)

      if (gameMode === 'ai') {
        setOpponent(findAiStartingPosition(next))
      }
    } else {
      setOpponent({ ...opponent, ...patch })
    }
  }

  const startMatch = () => {
    const startingOpponent = gameMode === 'ai'
      ? findAiStartingPosition(player)
      : opponent

    if (Math.hypot(
      player.x - startingOpponent.x,
      player.z - startingOpponent.z,
    ) < 2.1) {
      setSetupError('The pens are too close together. Move them farther apart before starting.')
      return
    }

    setOpponent(startingOpponent)
    setSetupError('')
    setMatchId((id) => id + 1)
    setGameStatus({ turn: 'player', phase: 'player-turn', winner: null })
    setScreen('match')
  }

  const returnToSetup = () => setScreen('setup')

  const playerStyle = getPen(player.design)
  const opponentStyle = getPen(opponent.design)

  let statusMessage = ''

  if (isGameOver) {
    statusMessage = 'Ready for another match?'
  } else if (gameStatus.phase === 'simulating') {
    statusMessage = 'Waiting for both pens to stop moving…'
  } else if (gameStatus.turn === 'player') {
    statusMessage = gameMode === 'ai'
      ? 'Your turn: flick the red pen.'
      : 'Player 1: flick the red pen.'
  } else {
    statusMessage = gameMode === 'ai'
      ? 'The AI is lining up its shot…'
      : 'Player 2: flick the blue pen.'
  }

  let matchHeading = 'One flick changes everything.'

  if (isGameOver) {
    if (gameStatus.winner === null) {
      matchHeading = 'It’s a draw.'
    } else if (gameStatus.winner === 'player') {
      matchHeading = 'Player 1 wins!'
    } else if (gameMode === 'ai') {
      matchHeading = 'The AI wins!'
    } else {
      matchHeading = 'Player 2 wins!'
    }
  }

  let turnLabel = ''

  if (isGameOver) {
    if (gameStatus.winner === null) {
      turnLabel = 'MATCH DRAW'
    } else if (gameStatus.winner === 'player') {
      turnLabel = 'PLAYER 1 WINS'
    } else {
      turnLabel = gameMode === 'ai' ? 'AI WINS' : 'PLAYER 2 WINS'
    }
  } else if (gameStatus.phase === 'simulating') {
    turnLabel = 'PENS IN MOTION'
  } else if (gameStatus.turn === 'player') {
    turnLabel = 'PLAYER 1 · RED'
  } else {
    turnLabel = gameMode === 'ai' ? 'AI TURN' : 'PLAYER 2 · BLUE'
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">P</span>
          <span>PEN BATTLE</span>
        </div>

        <div className="phase-label">
          {screen === 'match'
            ? isGameOver ? 'MATCH COMPLETE' : 'LIVE MATCH'
            : 'THE CLASSIC GAME'}
          <span>01</span>
        </div>
      </header>

      {screen === 'menu' && (
        <section className="welcome-screen">
          <div className="welcome-art">
            <div className="art-glow" />
            <div className="art-pen red-art" />
            <div className="art-pen blue-art" />
          </div>

          <p className="eyebrow">THE CLASSIC GAME, REIMAGINED</p>
          <h1 className="welcome-title">One flick changes everything.</h1>
          <p className="subcopy welcome-copy">
            A little skill. A little strategy. One pen against another.
          </p>

          <button className="primary-button" onClick={() => setScreen('mode')}>
            PLAY PEN BATTLE <span>→</span>
          </button>
        </section>
      )}

      {screen === 'mode' && (
        <section className="setup-page mode-page">
          <button className="back-button" onClick={() => setScreen('menu')}>
            ← Back
          </button>

          <p className="eyebrow">CHOOSE YOUR CHALLENGE</p>
          <h1>How do you want to play?</h1>

          <div className="mode-grid">
            <button
              className="mode-card"
              onClick={() => {
                setGameMode('local')
                setSetupError('')
                setEditingPlayer('player')
                setScreen('setup')
              }}
            >
              <span className="mode-icon">Ⅱ</span>
              <strong>Local 2 Player</strong>
              <span>Challenge someone sharing your device.</span>
              <small>AVAILABLE NOW</small>
            </button>

            <button
              className="mode-card"
              onClick={() => {
                setGameMode('ai')
                setSetupError('')
                setEditingPlayer('player')
                setOpponent(findAiStartingPosition(player))
                setScreen('setup')
              }}
            >
              <span className="mode-icon">◎</span>
              <strong>Play vs AI</strong>
              <span>Challenge a computer-controlled opponent.</span>
              <small>AVAILABLE NOW</small>
            </button>
          </div>
        </section>
      )}

      {screen === 'setup' && (
        <section className="setup-page setup-page-visual">
          <button className="back-button" onClick={() => setScreen('mode')}>
            ← Back to game modes
          </button>

          <p className="eyebrow">MATCH SETUP</p>
          <h1>Make the table yours.</h1>

          <div className="setup-grid visual-setup-grid">
            <div className="setup-card">
              <h2>1. Choose your pens</h2>

              <div className="player-tabs">
                <button
                  className={editingPlayer === 'player' ? 'active' : ''}
                  onClick={() => setEditingPlayer('player')}
                >
                  {gameMode === 'ai' ? 'YOUR PEN' : 'Player 1 · Red'}
                </button>

                {gameMode === 'local' && (
                  <button
                    className={editingPlayer === 'opponent' ? 'active' : ''}
                    onClick={() => setEditingPlayer('opponent')}
                  >
                    Player 2 · Blue
                  </button>
                )}
              </div>

              <div className="pen-options">
                {penOptions.map((pen) => (
                  <button
                    key={pen.id}
                    className={`pen-option ${activeSetup.design === pen.id ? 'selected' : ''}`}
                    onClick={() => updateSetupPen(editingPlayer, { design: pen.id })}
                  >
                    <span className="pen-swatch" style={{ background: pen.color }} />
                    <span>
                      <strong>{pen.name}</strong>
                      <small>{pen.detail}</small>
                    </span>
                    {activeSetup.design === pen.id && <b>✓</b>}
                  </button>
                ))}
              </div>

              <p className="setup-note">
                {gameMode === 'ai'
                  ? 'Choose your pen. The AI selects its own starting position and uses the blue pen.'
                  : 'Choose a design for each player. Pen performance and unlocks will be added in a later update.'}
              </p>

              {gameMode === 'ai' && (
                <>
                  <h2 className="position-heading">2. Choose AI difficulty</h2>

                  <div className="table-options">
                    {difficultyOptions.map((difficulty) => (
                      <button
                        key={difficulty.id}
                        className={`table-option ${aiDifficulty === difficulty.id ? 'selected' : ''}`}
                        onClick={() => setAiDifficulty(difficulty.id)}
                      >
                        <strong>{difficulty.name}</strong>
                        <small>{difficulty.detail}</small>
                      </button>
                    ))}
                  </div>
                </>
              )}

              <h2 className="position-heading">
                {gameMode === 'ai' ? '3.' : '2.'} Choose your table
              </h2>

              <div className="table-options">
                {tableOptions.map((item) => (
                  <button
                    key={item.id}
                    className={`table-option ${table === item.id ? 'selected' : ''}`}
                    onClick={() => setTable(item.id)}
                  >
                    <span className={`table-swatch ${item.id}`} />
                    <strong>{item.name}</strong>
                    <small>{item.detail}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="setup-card position-card">
              <h2>{gameMode === 'ai' ? '4.' : '3.'} Position your pens</h2>

              <div className="player-tabs">
                <button
                  className={editingPlayer === 'player' ? 'active' : ''}
                  onClick={() => setEditingPlayer('player')}
                >
                  {gameMode === 'ai' ? 'YOUR PEN' : 'Player 1 · Red'}
                </button>

                {gameMode === 'local' && (
                  <button
                    className={editingPlayer === 'opponent' ? 'active' : ''}
                    onClick={() => setEditingPlayer('opponent')}
                  >
                    Player 2 · Blue
                  </button>
                )}
              </div>

              <SetupBoard
                player={player}
                opponent={opponent}
                editingPlayer={editingPlayer}
                aiMode={gameMode === 'ai'}
                onSelectPlayer={setEditingPlayer}
                onUpdate={updateSetupPen}
                colors={{
                  player: getPen(player.design).color,
                  opponent: getPen(opponent.design).color,
                }}
              />

              <p className="setup-note">
                {gameMode === 'ai'
                  ? 'Drag your pen and use its circular handle to rotate it. The AI will choose a valid position across the desk.'
                  : 'Select a player, then drag their pen directly on the desk. Use the circular handle to choose any starting angle.'}
              </p>
            </div>
          </div>

          {setupError && <p className="setup-error">{setupError}</p>}

          <button className="primary-button start-button" onClick={startMatch}>
            START MATCH <span>→</span>
          </button>
        </section>
      )}

      {screen === 'match' && (
        <>
          <section className="game-stage" aria-label="Pen Battle 3D tabletop">
            <div className="scene-vignette" />

            <Suspense fallback={<LoadingScene />}>
              <Canvas
                shadows
                dpr={[1, 1.75]}
                camera={{
                  position: [0, 8.6, 10.8],
                  fov: 43,
                  near: 0.1,
                  far: 80,
                }}
                gl={{ antialias: true, alpha: false }}
              >
                <color attach="background" args={['#25221d']} />
                <Environment preset="warehouse" environmentIntensity={0.35} />

                <DeskScene
                  key={matchId}
                  onGameStatusChange={setGameStatus}
                  activeTurn={gameStatus.turn}
                  gameMode={gameMode}
                  aiDifficulty={aiDifficulty}
                  tableStyle={table}
                  playerSetup={{
                    ...player,
                    color: playerStyle.color,
                    accent: playerStyle.accent,
                  }}
                  opponentSetup={{
                    ...opponent,
                    color: opponentStyle.color,
                    accent: opponentStyle.accent,
                  }}
                />
              </Canvas>
            </Suspense>

            <div className="scene-caption">
              <span className="caption-dot" />
              <span>AFTER SCHOOL · TABLE 01</span>
            </div>

            <div
              className={`player-tag ${
                gameStatus.turn === 'player'
                  ? 'player-tag-opponent'
                  : 'player-tag-you'
              }`}
            >
              <span className="tag-dot opponent-dot" />
              <span>{gameMode === 'ai' ? 'AI OPPONENT' : 'PLAYER 2 · BLUE'}</span>
            </div>

            <div
              className={`player-tag ${
                gameStatus.turn === 'player'
                  ? 'player-tag-you'
                  : 'player-tag-opponent'
              }`}
            >
              <span className="tag-dot you-dot" />
              <span>PLAYER 1 · RED</span>
            </div>

            <div className="turn-indicator">
              <span
                className={`turn-indicator-dot ${
                  isGameOver
                    ? 'game-over-dot'
                    : gameStatus.phase === 'simulating'
                      ? 'moving-dot'
                      : gameStatus.turn === 'player'
                        ? 'you-dot'
                        : 'opponent-dot'
                }`}
              />
              <span>{turnLabel}</span>
            </div>
          </section>

          <footer className="bottom-panel">
            <div>
              <p className="eyebrow">
                {isGameOver ? 'MATCH FINISHED' : 'THE CLASSIC GAME, REIMAGINED'}
              </p>
              <h1>{matchHeading}</h1>
              <p className="subcopy">{statusMessage}</p>
            </div>

            <div className="match-actions">
              {isGameOver && (
                <button className="primary-button compact-button" onClick={startMatch}>
                  RESTART MATCH
                </button>
              )}

              <button className="secondary-button" onClick={returnToSetup}>
                BACK TO SETUP
              </button>
            </div>
          </footer>
        </>
      )}
    </main>
  )
}
