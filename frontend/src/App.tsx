
import { useState, type FormEvent } from 'react'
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

const drawResults = new Set([
  'agreed',
  'repetition',
  'stalemate',
  'insufficient',
  '50move',
  'timevsinsufficient',
])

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

  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60

  const base = remainingSeconds === 0
    ? `${minutes} min`
    : `${seconds} sec`

  return increment > 0 ? `${base} + ${increment}s` : base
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

  async function fetchArchives(e: FormEvent) {
    e.preventDefault()

    setLoading(true)
    setError('')
    setArchives([])
    setGames([])
    setSelectedArchive('')

    try {
      const response = await fetch(
        `http://localhost:8080/api/v1/chesscom/${encodeURIComponent(username.trim())}/archives`
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch archives')
      }

      setArchives(data.archives || [])
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong'
      )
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
      setGamesError(
        err instanceof Error ? err.message : 'Something went wrong'
      )
    } finally {
      setGamesLoading(false)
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

  function formatDate(timestamp: number) {
    return new Date(timestamp * 1000).toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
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

  return (
   <div className="app">
  <Navbar />

  <main className="main">
    <Hero />

    {/* Keep your existing import-card and its contents here */}
  </main>
</div>
  )
}

export default App
