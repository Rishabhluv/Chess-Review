
import Knight3D from './Knight3D'

const board = [
  ['♜', '', '♝', '♛', '♚', '♝', '', '♜'],
  ['♟', '♟', '♟', '', '♟', '♟', '♟', '♟'],
  ['', '', '♞', '', '', '♞', '', ''],
  ['', '', '', '♟', '', '', '', ''],
  ['', '', '', '♙', '♙', '', '', ''],
  ['', '', '♘', '', '', '♘', '', ''],
  ['♙', '♙', '♙', '', '', '♙', '♙', '♙'],
  ['♖', '', '♗', '♕', '♔', '♗', '', '♖'],
]

const moves = [
  { number: '01', white: 'e4', black: 'c5' },
  { number: '02', white: 'Nf3', black: 'd6' },
  { number: '03', white: 'd4', black: 'cxd4' },
  { number: '04', white: 'Nxd4', black: 'Nf6' },
]

function Hero() {
  return (
    <section className="hero">
      <div className="hero-intro">
        <div className="eyebrow">
          <span className="eyebrow-dot" />
          THE ART OF UNDERSTANDING CHESS
        </div>

        <h1>
          Every game has
          <br />
          <span>a lesson.</span>
        </h1>

        <div className="hero-intro-bottom">
          <p>
            Go beyond the final score. Revisit your decisions,
            discover missed opportunities and understand
            the ideas behind every move.
          </p>

          <a href="#import" className="hero-button">
            Explore your games <span>↗</span>
          </a>
        </div>
      </div>

      <div className="hero-experience">
        <div className="experience-board">
          <div className="board-heading">
            <span>POSITION STUDY</span>
            <span>ILLUSTRATIVE POSITION · 001</span>
          </div>

          <div className="board-layout">
            <div className="chessboard">
              {board.flatMap((rank, row) =>
                rank.map((piece, col) => {
                  const light = (row + col) % 2 === 0

                  return (
                    <div
                      key={`${row}-${col}`}
                      className={`square ${light ? 'light' : 'dark'}`}
                    >
                      {piece && (
                        <span
                          className={
                            row < 2
                              ? 'black-piece'
                              : 'white-piece'
                          }
                        >
                          {piece}
                        </span>
                      )}
                    </div>
                  )
                })
              )}
            </div>

            <div className="evaluation-bar">
              <div className="evaluation-dark" />
              <div className="evaluation-light" />
              <span>+</span>
            </div>
          </div>

          <div className="board-footer">
            <span>WHITE TO MOVE</span>
            <span>ANALYSIS PREVIEW</span>
          </div>
        </div>

        <aside className="analysis-panel">
          <div className="analysis-heading">
            <span>MOVE HISTORY</span>
            <span>01 — 04</span>
          </div>

          <div className="move-list">
            {moves.map((move) => (
              <div className="move-row" key={move.number}>
                <span className="move-number">{move.number}</span>
                <span>{move.white}</span>
                <span>{move.black}</span>
              </div>
            ))}
          </div>

          <div className="analysis-divider" />

          <div className="knight-detail">
            <div className="knight-caption">
              <span>THE THINKING PIECE</span>
              <span>01</span>
            </div>
            <div className="knight-model">
              <Knight3D />
            </div>
            <p>Look closer. Think deeper.</p>
          </div>
        </aside>
      </div>

      <div className="hero-bottom">
        <span>01 / A NEW PERSPECTIVE ON YOUR GAMES</span>
        <span>BUILT FOR THE LOVE OF CHESS ↗</span>
      </div>
    </section>
  )
}

export default Hero
