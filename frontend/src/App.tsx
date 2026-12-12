
import { useState, type FormEvent } from 'react'
import { Chess } from 'chess.js'
import './App.css'
import Navbar from './components/Navbar'
import Hero from './components/Hero'

interface ChessComPlayer {
  username: string
  rating: number
  result: string
}

interface ChessComGame {
  url: string
  pgn: string
  time_control: string
  end_time: number
  rated: boolean
  time_class: string
  white: ChessComPlayer
  black: ChessComPlayer
}

interface MoveAnalysis {
  MoveNumber: number
  PlayedMove: string
  BestMove: string
  Before: {
    BestMove: string
    Centipawns: number | null
    MateIn: number | null
    Depth: number
  }
  After: {
    BestMove: string
    Centipawns: number | null
    MateIn: number | null
    Depth: number
  }
  BestMoveAfter: {
    BestMove: string
    Centipawns: number | null
    MateIn: number | null
    Depth: number
  }
  CentipawnLoss: number
  Classification: string
}

interface GameAnalysis {
  message: string
  moves: MoveAnalysis[]
}

type BoardPiece = {
  color: 'w' | 'b'
  type: string
} | null

const drawResults = new Set([
  'agreed',
  'repetition',
  'stalemate',
  'insufficient',
  '50move',
  'timevsinsufficient',
])

const pieceSymbols: Record<string, string> = {
  wk: '♚',
  wq: '♛',
  wr: '♜',
  wb: '♝',
  wn: '♞',
  wp: '♟',

  bk: '♚',
  bq: '♛',
  br: '♜',
  bb: '♝',
  bn: '♞',
  bp: '♟',
}

function getGameResult(result: string) {
  if (result === 'win') return 'Win'
  if (drawResults.has(result)) return 'Draw'
  return 'Loss'
}

function formatTimeControl(timeControl: string) {
  const match = timeControl.match(/^(\d+)(?:\+(\d+))?$/)
  if (!match) return timeControl

  const seconds = Number(match[1])
  const increment = Number(match[2] || 0)

  const base = seconds % 60 === 0
    ? `${seconds / 60} min`
    : `${seconds} sec`

  return increment > 0 ? `${base} + ${increment}s` : base
}

function formatDate(timestamp: number) {
  return new Date(timestamp * 1000).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function formatEvaluation(cp: number | null, mate: number | null) {
  if (mate !== null) return `Mate in ${Math.abs(mate)}`
  if (cp === null) return 'N/A'

  const pawns = cp / 100
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(2)}`
}

function getBoardPositions(pgn: string): BoardPiece[][][] {
  const source = new Chess()
  source.loadPgn(pgn)

  const moves = source.history({ verbose: true })
  const replay = new Chess()

  const positions: BoardPiece[][][] = [
    replay.board().map(row => row.map(piece => piece
      ? { color: piece.color, type: piece.type }
      : null
    )),
  ]

  for (const move of moves) {
    replay.move({
      from: move.from,
      to: move.to,
      promotion: move.promotion,
    })

    positions.push(
      replay.board().map(row => row.map(piece => piece
        ? { color: piece.color, type: piece.type }
        : null
      ))
    )
  }

  return positions
}


function getMoveSymbol(classification: string) {
  const symbols: Record<string, string> = {
    brilliant: '!!',
    great: '!',
    best: '✓',
    excellent: '!',
    good: '!',
    book: '📖',
    inaccuracy: '?!',
    mistake: '?',
    blunder: '??',
    forced: '!',
  }

  return symbols[classification.toLowerCase()] || '•'
}

function getMoveDescription(move: MoveAnalysis) {
  const played = move.PlayedMove
  const best = move.BestMove
  const loss = move.CentipawnLoss
  const classification = move.Classification.toLowerCase()

  if (played === best || loss === 0) {
    return 'You played the engine’s recommended move. This is an excellent decision that maintains the position.'
  }

  if (classification === 'blunder') {
    return `This was a serious mistake. Stockfish recommends ${best} instead. Your move lost ${loss} centipawns.`
  }

  if (classification === 'mistake') {
    return `This move gives away an advantage. Stockfish preferred ${best}. The played move lost ${loss} centipawns.`
  }

  if (classification === 'inaccuracy') {
    return `This move is playable, but less accurate. Stockfish preferred ${best}, which keeps a better position.`
  }

  return `Stockfish preferred ${best} over your move. The evaluation difference is ${loss} centipawns.`
}


function App() {
  const [username, setUsername] = useState('')
  const [archives, setArchives] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [games, setGames] = useState<ChessComGame[]>([])
  const [selectedArchive, setSelectedArchive] = useState('')
  const [gamesLoading, setGamesLoading] = useState(false)
  const [gamesError, setGamesError] = useState('')

  const [analyzing, setAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState('')
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null)
  const [selectedGame, setSelectedGame] = useState<ChessComGame | null>(null)
  const [selectedMoveIndex, setSelectedMoveIndex] = useState(0)

  async function fetchArchives(e: FormEvent) {
    e.preventDefault()

    if (!username.trim()) {
      setError('Please enter a Chess.com username.')
      return
    }

    setLoading(true)
    setError('')
    setArchives([])
    setGames([])
    setSelectedArchive('')
    setAnalysis(null)
    setSelectedGame(null)

    try {
      const response = await fetch(
        `http://localhost:8080/api/v1/chesscom/${encodeURIComponent(username.trim())}/archives`
      )
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch archives')
      }

      setArchives(data.archives || [])

      if (!data.archives?.length) {
        setError('No game archives were found for this username.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  async function fetchGames(archive: string) {
    const parts = new URL(archive).pathname.split('/').filter(Boolean)
    const year = parts[parts.length - 2]
    const month = parts[parts.length - 1]

    setSelectedArchive(archive)
    setGames([])
    setGamesError('')
    setGamesLoading(true)
    setAnalysis(null)
    setSelectedGame(null)

    try {
      const response = await fetch(
        `http://localhost:8080/api/v1/chesscom/${encodeURIComponent(username.trim())}/games/${year}/${month}`
      )
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch games')
      }

      setGames(data.games || [])
    } catch (err) {
      setGamesError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setGamesLoading(false)
    }
  }

  async function reviewGame(game: ChessComGame) {
    setAnalyzing(true)
    setAnalysisError('')
    setAnalysis(null)
    setSelectedGame(game)
    setSelectedMoveIndex(0)

    try {
      const response = await fetch(
        'http://localhost:8080/api/v1/games/analyze',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ pgn: game.pgn }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to analyse game')
      }

      setAnalysis(data)
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Something went wrong'
      )
    } finally {
      setAnalyzing(false)
    }
  }

  function getOpponent(game: ChessComGame) {
    return game.white.username.toLowerCase() === username.trim().toLowerCase()
      ? game.black
      : game.white
  }

  function getPlayerResult(game: ChessComGame) {
    const player = game.white.username.toLowerCase() === username.trim().toLowerCase()
      ? game.white
      : game.black

    return getGameResult(player.result)
  }

  function getArchiveTitle(archive: string) {
    const parts = new URL(archive).pathname.split('/').filter(Boolean)
    const year = parts[parts.length - 2]
    const month = parts[parts.length - 1]

    const monthName = new Date(
      Number(year),
      Number(month) - 1
    ).toLocaleString('en-US', { month: 'long' })

    return `${monthName} ${year}`
  }

  function getArchiveParts(archive: string) {
    const [month, year] = getArchiveTitle(archive).split(' ')
    return { month, year }
  }

  let boardPositions: BoardPiece[][][] = []

  if (selectedGame) {
    try {
      boardPositions = getBoardPositions(selectedGame.pgn)
    } catch {
      boardPositions = []
    }
  }

  const currentMove = analysis?.moves[selectedMoveIndex]
  const currentBoard = boardPositions[selectedMoveIndex + 1]

  return (
    <div className="app">
      <Navbar />

      <main className="main">
        <Hero />

        {/* 01 — Connect account */}
        <section className="history-section" id="import">
          <div className="history-intro">
            <div className="history-intro-copy">
              <span className="section-eyebrow">YOUR GAME HISTORY / 01</span>
              <h2>
                Bring your games.
                <br />
                <em>Find your next move.</em>
              </h2>
              <p>
                Every match has something to teach. Bring your games
                together and take a closer look at the decisions you made.
              </p>
            </div>

            <div className="history-intro-note">
              <span className="note-symbol">♞</span>
              <span>YOUR JOURNEY<br />STARTS HERE</span>
            </div>
          </div>

          <div className="connect-card">
            <div className="connect-card-top">
              <div className="connect-brand">
                <div className="chesscom-mark">♟</div>
                <div>
                  <span className="panel-label">01 — CONNECT ACCOUNT</span>
                  <h3>Import from Chess.com</h3>
                </div>
              </div>
              <span className="connection-status">
                <span className="status-dot" />
                PUBLIC GAME DATA
              </span>
            </div>

            <form className="import-form" onSubmit={fetchArchives}>
              <label htmlFor="chess-username">CHESS.COM USERNAME</label>
              <div className="input-row">
                <div className="username-input-wrap">
                  <span className="username-prefix">@</span>
                  <input
                    id="chess-username"
                    type="text"
                    placeholder="Your Chess.com username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>

                <button type="submit" disabled={loading}>
                  {loading ? 'Fetching games...' : 'Find my games'}
                  <span>{loading ? '···' : '↗'}</span>
                </button>
              </div>
            </form>

            {error && (
              <p className="status-message error-message">{error}</p>
            )}

            <div className="connect-card-footer">
              <span>ⓘ</span>
              Your games are imported using Chess.com's public game data.
              No password or account access required.
            </div>
          </div>
        </section>

        {/* 02 — Select a period */}
        {archives.length > 0 && (
          <section className="archive-section">
            <div className="section-topline">
              <span className="section-eyebrow">02 — SELECT A PERIOD</span>
              <span className="item-count">
                {String(archives.length).padStart(2, '0')} MONTHS AVAILABLE
              </span>
            </div>

            <div className="archive-heading">
              <div>
                <h2>Your archives<span>.</span></h2>
                <p>Choose a month to revisit the games you played.</p>
              </div>
              <div className="archive-decoration">♜</div>
            </div>

            <div className="archive-grid">
              {archives.map((archive, index) => {
                const { month, year } = getArchiveParts(archive)
                const active = selectedArchive === archive

                return (
                  <button
                    key={archive}
                    className={`archive-item ${active ? 'active' : ''}`}
                    onClick={() => fetchGames(archive)}
                    disabled={gamesLoading}
                  >
                    <span className="archive-index">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="archive-date">
                      <strong>{month}</strong>
                      <small>{year}</small>
                    </span>
                    <span className="archive-arrow">
                      {active ? '✓' : '↗'}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {/* 03 — Game history */}
        {selectedArchive && (
          <section className="games-section">
            <div className="section-topline">
              <span className="section-eyebrow">03 — GAME HISTORY</span>
              <span className="item-count">
                {games.length} GAMES FOUND
              </span>
            </div>

            <div className="games-heading">
              <div>
                <h2>{getArchiveTitle(selectedArchive)}<span>.</span></h2>
                <p>Your matches, collected in one place.</p>
              </div>
              <div className="games-heading-mark">♞</div>
            </div>

            <div className="games-table">
              <div className="games-table-header">
                <span>RESULT</span>
                <span>OPPONENT</span>
                <span>MATCH DETAILS</span>
                <span>REVIEW</span>
              </div>

              {gamesLoading && (
                <div className="games-feedback">
                  <span className="loading-indicator" />
                  Loading your games...
                </div>
              )}

              {gamesError && (
                <p className="games-feedback error-message">{gamesError}</p>
              )}

              {!gamesLoading && !gamesError && games.length === 0 && (
                <p className="games-feedback">
                  No games found for this month.
                </p>
              )}

              {!gamesLoading && games.map((game) => {
                const opponent = getOpponent(game)
                const result = getPlayerResult(game)
                const isSelected = selectedGame?.url === game.url

                return (
                  <div className="game-review-wrapper" key={game.url}>
                    <article className="game-item">
                      <div className={`game-result ${result.toLowerCase()}`}>
                        <span className="result-dot" />
                        {result}
                      </div>

                      <div className="game-opponent">
                        <div className="opponent-avatar">
                          {opponent.username.charAt(0).toUpperCase()}
                        </div>
                        <div className="opponent-copy">
                          <strong>{opponent.username}</strong>
                          <span>{opponent.rating} rating</span>
                        </div>
                      </div>

                      <div className="game-details">
                        <span>{formatDate(game.end_time)}</span>
                        <span className="detail-divider" />
                        <span>{formatTimeControl(game.time_control)}</span>
                        <span className="detail-tag">{game.time_class}</span>
                        <span className="detail-tag">
                          {game.rated ? 'Rated' : 'Casual'}
                        </span>
                      </div>

                      <button
                        className="game-link"
                        onClick={() => reviewGame(game)}
                        disabled={analyzing}
                      >
                        {analyzing && isSelected
                          ? 'Analysing...'
                          : isSelected && analysis
                            ? 'Reviewed ✓'
                            : 'Review game'}
                        <span>↗</span>
                      </button>
                    </article>

                    {/* Review appears directly under its selected game */}
                    {isSelected && (
                      <div className="inline-review">
                        <div className="review-header">
                          <div>
                            <span className="section-eyebrow">GAME REVIEW</span>
                            <h3>
                              {game.white.username} vs {game.black.username}
                            </h3>
                          </div>
                          {analysis && (
                            <span className="review-evaluation">
                              {analysis.moves.length} PLIES ANALYSED
                            </span>
                          )}
                        </div>

                        {analyzing && (
                          <div className="review-loading">
                            <span className="loading-indicator" />
                            Stockfish is analysing your game...
                          </div>
                        )}

                        {analysisError && (
                          <p className="games-feedback error-message">
                            {analysisError}
                          </p>
                        )}

                        {analysis && currentBoard && (
                          <div className="review-content">
                            <div className="review-board-column">
                              <div className="review-board">
                                {currentBoard.map((rank, rankIndex) =>
                                  rank.map((piece, fileIndex) => {
                                    const square = `${'abcdefgh'[fileIndex]}${8 - rankIndex}`
                                    const isLight = (rankIndex + fileIndex) % 2 === 1

                                    return (
                                      <div
                                        key={square}
                                        className={`board-square ${isLight ? 'light' : 'dark'}`}
                                      >
                                        {fileIndex === 0 && (
                                          <span className="board-coordinate rank-coordinate">
                                            {8 - rankIndex}
                                          </span>
                                        )}

                                        {rankIndex === 7 && (
                                          <span className="board-coordinate file-coordinate">
                                            {'abcdefgh'[fileIndex]}
                                          </span>
                                        )}

                                        {piece && (
                                          <span className={`chess-piece ${piece.color === 'w' ? 'white-piece' : 'black-piece'}`}>
                                            {pieceSymbols[piece.color + piece.type]}
                                          </span>
                                        )}
                                      </div>
                                    )
                                  })
                                )}
                              </div>

                              <div className="board-navigation">
                                <button
                                  type="button"
                                  onClick={() => setSelectedMoveIndex(index => Math.max(0, index - 1))}
                                  disabled={selectedMoveIndex === 0}
                                >
                                  ← Previous
                                </button>

                                <span>
                                  Move {Math.floor(selectedMoveIndex / 2) + 1}
                                  {selectedMoveIndex % 2 === 0 ? ' · White' : ' · Black'}
                                  {' / '}
                                  {analysis.moves.length}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => setSelectedMoveIndex(index => Math.min(analysis.moves.length - 1, index + 1))}
                                  disabled={selectedMoveIndex >= analysis.moves.length - 1}
                                >
                                  Next →
                                </button>
                              </div>
                            </div>
<div className="move-explanation">
  <span className="section-eyebrow">
    MOVE {Math.floor(selectedMoveIndex / 2) + 1}
    {selectedMoveIndex % 2 === 0 ? ' · WHITE' : ' · BLACK'}
  </span>

  <div className="move-review-title">
    <h3>{currentMove?.Classification || 'Move review'}</h3>

    {currentMove && (
      <span className={`move-symbol ${currentMove.Classification.toLowerCase()}`}>
        {getMoveSymbol(currentMove.Classification)}
      </span>
    )}
  </div>

  <p>
    {currentMove && getMoveDescription(currentMove)}
  </p>

  {currentMove && (
    <div className="move-stats">
      <div>
        <span>Played move</span>
        <strong>{currentMove.PlayedMove}</strong>
      </div>

      <div>
        <span>Best move</span>
        <strong>{currentMove.BestMove}</strong>
      </div>

      <div>
        <span>Centipawn loss</span>
        <strong>{currentMove.CentipawnLoss}</strong>
      </div>

      <div>
        <span>Position evaluation</span>
        <strong>
          {formatEvaluation(
            currentMove.After.Centipawns,
            currentMove.After.MateIn
          )}
        </strong>
      </div>
    </div>
  )}

  <div className="move-navigation">
    <button
      type="button"
      onClick={() => setSelectedMoveIndex(index => Math.max(0, index - 1))}
      disabled={selectedMoveIndex === 0}
    >
      ← Previous
    </button>

    <span>
      {selectedMoveIndex + 1} / {analysis.moves.length}
    </span>

    <button
      type="button"
      onClick={() =>
        setSelectedMoveIndex(index =>
          Math.min(analysis.moves.length - 1, index + 1)
        )
      }
      disabled={selectedMoveIndex === analysis.moves.length - 1}
    >
      Next →
    </button>
  </div>
</div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

export default App
