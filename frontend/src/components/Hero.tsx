import Knight3D from './Knight3D'

function Hero() {
  return (
    <section className="hero">
      <div className="hero-content">
        <div className="eyebrow">
          <span className="eyebrow-dot" />
          YOUR PERSONAL CHESS ANALYST
        </div>

        <h1>
          Every move
          <br />
          tells a <span>story.</span>
        </h1>

        <p className="hero-description">
          Go beyond the result. Understand your decisions,
          discover missed opportunities and become a
          stronger player with intelligent game analysis.
        </p>

        <a href="#import" className="hero-button">
          Analyse your games <span>↗</span>
        </a>

        <div className="hero-note">
          <span>♙</span>
          Powered by Stockfish
          <span className="note-divider">·</span>
          Built for curious players
        </div>
      </div>

      <div className="hero-art">
        <div className="art-topline">
          <span>POSITION STUDY</span>
          <span>001 — 064</span>
        </div>

        <Knight3D />

        <div className="art-notation">
          <span>1. e4</span>
          <span>c5</span>
          <span>2. Nf3</span>
          <span>d6</span>
        </div>

        <div className="art-bottomline">
          <span>THE BEAUTY IS IN THE DETAILS.</span>
          <span>♟</span>
        </div>
      </div>
    </section>
  )
}

export default Hero
