function Navbar() {
  return (
    <header className="navbar">
      <a className="brand" href="/">
        <span className="brand-icon">♞</span>
        <span className="brand-name">
          chess<span>review</span>
        </span>
      </a>

      <nav className="nav-links">
        <a href="#features">Discover</a>
        <a href="#import">Import games</a>
      </nav>

      <a href="#import" className="nav-cta">
        Start reviewing <span>↗</span>
      </a>
    </header>
  )
}

export default Navbar