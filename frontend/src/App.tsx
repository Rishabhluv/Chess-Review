
import { useState } from 'react'
import './App.css'

function App() {
  const [username, setUsername] = useState('')
  const [archives, setArchives] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function fetchArchives(e: React.FormEvent) {
    e.preventDefault()

    setLoading(true)
    setError('')
    setArchives([])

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

  return (
    <div className="app">
      <header className="navbar">
        <h2>♟ Chess Review</h2>
        <span>Game Analysis Platform</span>
      </header>

      <main className="main">
        <section className="hero">
          <h1>Understand every move.</h1>
          <p>
            Analyse your chess games, discover mistakes,
            and find better moves with Stockfish.
          </p>
        </section>

        <section className="import-card">
          <h2>Import your Chess.com games</h2>
          <p>Enter your Chess.com username to get started.</p>

          <form onSubmit={fetchArchives}>
            <input
              type="text"
              placeholder="Enter Chess.com username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />

            <button type="submit" disabled={!username.trim() || loading}>
              {loading ? 'Fetching...' : 'Fetch Games'}
            </button>
          </form>

          {error && <p className="error">{error}</p>}

          {archives.length > 0 && (
            <section className="archives">
              <h3>Available Game Archives ({archives.length})</h3>

              <div className="archive-list">
                {[...archives].reverse().map((archive) => {
                  const parts = archive.split('/')
                  const year = parts[parts.length - 2]
                  const month = parts[parts.length - 1]

                  const monthName = new Date(
                    Number(year),
                    Number(month) - 1
                  ).toLocaleString('en-US', { month: 'long' })

                  return (
                    <div className="archive-item" key={archive}>
                      <span>{monthName} {year}</span>
                      <span className="archive-arrow">View games →</span>
                    </div>
                  )
                })}
              </div>
            </section>
          )}
        </section>
      </main>
    </div>
  )
}

export default App
