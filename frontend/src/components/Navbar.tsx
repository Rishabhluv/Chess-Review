
function Navbar() {
  return (
    <header className="navbar">
      <a className="brand" href="/">
        <span className="brand-icon">♞</span>
        <span>chess<span className="brand-light">review</span></span>
      </a>

      <nav className="nav-links">
        <a href="#features">Features</a>
        <a href="#import">Import games</a>
      </nav>

      <a href="#import" className="nav-cta">
        Get started <span>↗</span>
      </a>
    </header>
  )
}

export default Navbar
