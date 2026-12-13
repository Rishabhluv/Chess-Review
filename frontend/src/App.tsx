import { useMemo, useState, type FormEvent } from "react";
import { Chess } from "chess.js";
import "./App.css";

interface ChessComPlayer {
  username: string;
  rating: number;
  result: string;
}

interface ChessComGame {
  url: string;
  pgn: string;
  time_control: string;
  end_time: number;
  rated: boolean;
  time_class: string;
  white: ChessComPlayer;
  black: ChessComPlayer;
}

interface EngineEvaluation {
  BestMove: string;
  Centipawns: number | null;
  MateIn: number | null;
  Depth: number;
}

interface MoveAnalysis {
  MoveNumber: number;
  PlayedMove: string;
  BestMove: string;
  Before: EngineEvaluation;
  After: EngineEvaluation;
  BestMoveAfter: EngineEvaluation;
  CentipawnLoss: number;
  Classification: string;
}

interface MoveStatistics {
  totalMoves: number;
  best: number;
  excellent: number;
  good: number;
  inaccuracy: number;
  mistake: number;
  blunder: number;
  accuracy: number;
}

interface GameStatistics {
  totalMoves: number;
  white: MoveStatistics;
  black: MoveStatistics;
}

interface GameAnalysis {
  message: string;
  moves: MoveAnalysis[];
  statistics: GameStatistics;
}

type BoardPiece = { color: "w" | "b"; type: string } | null;
type BoardPosition = BoardPiece[][];
type GameFilter = "all" | "blitz" | "rapid" | "bullet" | "daily";

interface BestMovePreview {
  board: BoardPosition;
  lastMove: { from: string; to: string };
}

const API_BASE = "http://localhost:8080";
const FILES = "abcdefgh".split("");
const GAMES_PER_PAGE = 10;

const PIECES: Record<string, string> = {
  wk: "♔",
  wq: "♕",
  wr: "♖",
  wb: "♗",
  wn: "♘",
  wp: "♙",
  bk: "♚",
  bq: "♛",
  br: "♜",
  bb: "♝",
  bn: "♞",
  bp: "♟",
};

const QUICK_PLAYERS = ["Hikaru", "DanielNaroditsky", "GothamChess"];

const DRAW_RESULTS = new Set([
  "agreed",
  "repetition",
  "stalemate",
  "insufficient",
  "50move",
  "timevsinsufficient",
]);

function getGameResult(result: string) {
  if (result === "win") return "Win";
  if (DRAW_RESULTS.has(result)) return "Draw";
  return "Loss";
}

function formatTimeControl(value: string) {
  const match = value.match(/^(\d+)(?:\+(\d+))?$/);
  if (!match) return value;

  const seconds = Number(match[1]);
  const increment = Number(match[2] || 0);
  const base = seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} sec`;

  return increment ? `${base} + ${increment}s` : base;
}

function formatDate(timestamp: number) {
  return new Date(timestamp * 1000).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatAccuracy(value: number) {
  return `${value.toFixed(1)}%`;
}

function formatEvaluation(cp: number | null, mate: number | null) {
  if (mate !== null) return `M${Math.abs(mate)}`;
  if (cp === null) return "—";

  const value = cp / 100;
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}`;
}

function getBoardData(pgn: string) {
  const source = new Chess();
  source.loadPgn(pgn);

  const history = source.history({ verbose: true });
  const replay = new Chess();

  const copyBoard = (): BoardPosition =>
    replay
      .board()
      .map((rank) =>
        rank.map((piece) =>
          piece ? { color: piece.color, type: piece.type } : null,
        ),
      );

  const positions: BoardPosition[] = [copyBoard()];
  const lastMoves: Array<{ from: string; to: string } | null> = [null];

  for (const move of history) {
    replay.move({
      from: move.from,
      to: move.to,
      promotion: move.promotion,
    });

    positions.push(copyBoard());
    lastMoves.push({ from: move.from, to: move.to });
  }

  return { positions, lastMoves };
}

function getBestMovePreview(
  pgn: string,
  ply: number,
  bestMove: string,
): BestMovePreview | null {
  try {
    if (!bestMove.trim()) return null;

    const original = new Chess();
    original.loadPgn(pgn);

    const history = original.history({ verbose: true });
    const replay = new Chess();

    // Reconstruct the position immediately before the selected played move.
    for (let i = 0; i < ply - 1; i++) {
      const move = history[i];
      if (!move) return null;

      replay.move({
        from: move.from,
        to: move.to,
        promotion: move.promotion,
      });
    }

    const trimmedMove = bestMove.trim();

    // Stockfish commonly returns UCI notation, e.g. e2e4 or e7e8q.
    const uci = trimmedMove.match(/^([a-h][1-8])([a-h][1-8])([qrbn])?$/i);

    if (uci) {
      replay.move({
        from: uci[1].toLowerCase(),
        to: uci[2].toLowerCase(),
        promotion: uci[3]?.toLowerCase(),
      });
    } else {
      // Also support SAN notation, e.g. Nf3, Qxd5 or O-O.
      replay.move(trimmedMove);
    }

    const moves = replay.history({ verbose: true });
    const last = moves[moves.length - 1];

    if (!last) return null;

    const board: BoardPosition = replay
      .board()
      .map((rank) =>
        rank.map((piece) =>
          piece ? { color: piece.color, type: piece.type } : null,
        ),
      );

    return {
      board,
      lastMove: {
        from: last.from,
        to: last.to,
      },
    };
  } catch {
    return null;
  }
}

function getMoveSymbol(classification: string) {
  const symbols: Record<string, string> = {
    brilliant: "!!",
    great: "!",
    best: "★",
    excellent: "!",
    good: "✓",
    book: "B",
    inaccuracy: "?!",
    mistake: "?",
    blunder: "??",
    forced: "!",
  };

  return symbols[classification.toLowerCase()] || "·";
}

function getClassificationClass(classification: string) {
  const value = classification.toLowerCase();

  return [
    "brilliant",
    "great",
    "best",
    "excellent",
    "good",
    "book",
    "inaccuracy",
    "mistake",
    "blunder",
    "forced",
  ].includes(value)
    ? value
    : "neutral";
}

function getOpening(pgn: string) {
  const match = pgn.match(/\[Opening\s+"([^"]+)"\]/i);
  if (match) return match[1];

  const eco = pgn.match(/\[ECO\s+"([^"]+)"\]/i);
  return eco ? `Opening · ${eco[1]}` : "Opening not specified";
}

function getArchiveTitle(archive: string) {
  const parts = new URL(archive).pathname.split("/").filter(Boolean);
  const year = parts[parts.length - 2];
  const month = parts[parts.length - 1];

  return `${new Date(Number(year), Number(month) - 1).toLocaleString("en-US", {
    month: "long",
  })} ${year}`;
}

function App() {
  const [username, setUsername] = useState("");
  const [archives, setArchives] = useState<string[]>([]);
  const [games, setGames] = useState<ChessComGame[]>([]);
  const [selectedArchive, setSelectedArchive] = useState("");
  const [monthSearch, setMonthSearch] = useState("");
  const [gameFilter, setGameFilter] = useState<GameFilter>("all");
  const [gamePage, setGamePage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [gamesLoading, setGamesLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  const [error, setError] = useState("");
  const [gamesError, setGamesError] = useState("");
  const [analysisError, setAnalysisError] = useState("");

  const [selectedGame, setSelectedGame] = useState<ChessComGame | null>(null);
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null);
  const [selectedPly, setSelectedPly] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showBestMovePreview, setShowBestMovePreview] = useState(false);
  const [screen, setScreen] = useState<"archive" | "review">("archive");

  async function fetchArchives(e?: FormEvent, requestedUsername?: string) {
    e?.preventDefault();

    const cleanUsername = (requestedUsername ?? username).trim();

    if (!cleanUsername) {
      setError("Enter a Chess.com username to continue.");
      return;
    }

    setUsername(cleanUsername);
    setLoading(true);
    setError("");
    setArchives([]);
    setGames([]);
    setSelectedArchive("");
    setMonthSearch("");
    setGamePage(1);
    setSelectedGame(null);
    setAnalysis(null);
    setAnalysisError("");
    setGamesError("");
    setShowBestMovePreview(false);
    setScreen("archive");
    setGameFilter("all");

    try {
      const response = await fetch(
        `${API_BASE}/api/v1/chesscom/${encodeURIComponent(cleanUsername)}/archives`,
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch archives.");
      }

      setArchives(data.archives || []);

      if (!data.archives?.length) {
        setError("No game archives were found.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function fetchGames(archive: string) {
    const parts = new URL(archive).pathname.split("/").filter(Boolean);
    const year = parts[parts.length - 2];
    const month = parts[parts.length - 1];

    setSelectedArchive(archive);
    setGames([]);
    setGamesError("");
    setGamesLoading(true);
    setSelectedGame(null);
    setAnalysis(null);
    setAnalysisError("");
    setShowBestMovePreview(false);
    setGameFilter("all");
    setGamePage(1);

    try {
      const response = await fetch(
        `${API_BASE}/api/v1/chesscom/${encodeURIComponent(username.trim())}/games/${year}/${month}`,
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch games.");
      }

      setGames(data.games || []);
    } catch (err) {
      setGamesError(
        err instanceof Error ? err.message : "Something went wrong.",
      );
    } finally {
      setGamesLoading(false);
    }
  }

  async function reviewGame(game: ChessComGame) {
    setSelectedGame(game);
    setAnalysis(null);
    setAnalysisError("");
    setSelectedPly(0);
    setFlipped(false);
    setShowBestMovePreview(false);
    setScreen("review");
    setAnalyzing(true);

    try {
      const response = await fetch(`${API_BASE}/api/v1/games/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pgn: game.pgn }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to analyse game.");
      }

      setAnalysis(data);
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : "Something went wrong.",
      );
    } finally {
      setAnalyzing(false);
    }
  }

  function getOpponent(game: ChessComGame) {
    const isWhite =
      game.white.username.toLowerCase() === username.trim().toLowerCase();

    return isWhite ? game.black : game.white;
  }

  function getPlayerResult(game: ChessComGame) {
    const isWhite =
      game.white.username.toLowerCase() === username.trim().toLowerCase();

    return getGameResult(isWhite ? game.white.result : game.black.result);
  }

  const matchingArchives = useMemo(() => {
    const sortedArchives = [...archives].sort((a, b) => b.localeCompare(a));
    const query = monthSearch.trim().toLowerCase();

    if (!query) {
      return sortedArchives.slice(0, 3);
    }

    return sortedArchives.filter((archive) =>
      getArchiveTitle(archive).toLowerCase().includes(query),
    );
  }, [archives, monthSearch]);

  const visibleGames = useMemo(() => {
    if (gameFilter === "all") return games;

    return games.filter((game) => game.time_class.toLowerCase() === gameFilter);
  }, [games, gameFilter]);

  const totalGamePages = Math.ceil(visibleGames.length / GAMES_PER_PAGE);

  const paginatedGames = useMemo(() => {
    const start = (gamePage - 1) * GAMES_PER_PAGE;
    return visibleGames.slice(start, start + GAMES_PER_PAGE);
  }, [visibleGames, gamePage]);

  const boardData = useMemo(() => {
    if (!selectedGame) return null;

    try {
      return getBoardData(selectedGame.pgn);
    } catch {
      return null;
    }
  }, [selectedGame]);

  const totalPlies = analysis?.moves.length ?? 0;
  const currentMove = analysis?.moves[selectedPly - 1];

  const bestMovePreview = useMemo(() => {
    if (
      !showBestMovePreview ||
      !selectedGame ||
      !currentMove ||
      selectedPly === 0
    ) {
      return null;
    }

    return getBestMovePreview(
      selectedGame.pgn,
      selectedPly,
      currentMove.BestMove,
    );
  }, [showBestMovePreview, selectedGame, selectedPly, currentMove]);

  const currentBoard =
    showBestMovePreview && bestMovePreview
      ? bestMovePreview.board
      : boardData?.positions[selectedPly];

  const lastMove =
    showBestMovePreview && bestMovePreview
      ? bestMovePreview.lastMove
      : (boardData?.lastMoves[selectedPly] ?? null);

  const moveNumber = Math.max(1, Math.ceil(selectedPly / 2));

  const moveSide =
    selectedPly === 0
      ? "Starting position"
      : selectedPly % 2 === 1
        ? "White to play"
        : "Black to play";

  function changePly(next: number) {
    setShowBestMovePreview(false);
    setSelectedPly(Math.max(0, Math.min(totalPlies, next)));
  }

  function goToNextMistake() {
    if (!analysis) return;

    const nextIndex = analysis.moves.findIndex(
      (move, index) =>
        index >= selectedPly &&
        ["inaccuracy", "mistake", "blunder"].includes(
          move.Classification.toLowerCase(),
        ),
    );

    if (nextIndex >= 0) {
      changePly(nextIndex + 1);
    }
  }

  const classificationCounts = analysis
    ? [
        {
          label: "Best",
          symbol: "★",
          count:
            analysis.statistics.white.best + analysis.statistics.black.best,
        },
        {
          label: "Excellent",
          symbol: "!",
          count:
            analysis.statistics.white.excellent +
            analysis.statistics.black.excellent,
        },
        {
          label: "Good",
          symbol: "✓",
          count:
            analysis.statistics.white.good + analysis.statistics.black.good,
        },
        {
          label: "Inaccuracy",
          symbol: "?!",
          count:
            analysis.statistics.white.inaccuracy +
            analysis.statistics.black.inaccuracy,
        },
        {
          label: "Mistake",
          symbol: "?",
          count:
            analysis.statistics.white.mistake +
            analysis.statistics.black.mistake,
        },
        {
          label: "Blunder",
          symbol: "??",
          count:
            analysis.statistics.white.blunder +
            analysis.statistics.black.blunder,
        },
      ]
    : [];

  const evaluationPoints =
    analysis?.moves.map((move) => {
      const cp = move.After.Centipawns ?? 0;
      return Math.max(-10, Math.min(10, cp / 100));
    }) ?? [];

  const graphPoints = evaluationPoints.length
    ? evaluationPoints
        .map(
          (value, index) =>
            `${(index / Math.max(1, evaluationPoints.length - 1)) * 100},${50 - value * 4.5}`,
        )
        .join(" ")
    : "0,50 100,50";

  const displayedEvaluation =
    showBestMovePreview && bestMovePreview && currentMove
      ? formatEvaluation(
          currentMove.BestMoveAfter.Centipawns,
          currentMove.BestMoveAfter.MateIn,
        )
      : currentMove
        ? formatEvaluation(
            currentMove.After.Centipawns,
            currentMove.After.MateIn,
          )
        : "0.00";

  const evalValue =
    showBestMovePreview && bestMovePreview && currentMove
      ? (currentMove.BestMoveAfter.Centipawns ?? 0)
      : (currentMove?.After.Centipawns ?? 0);

  const evalPercent = Math.max(5, Math.min(95, 50 + evalValue / 20));

  return (
    <div className="app-shell">
      {screen === "archive" ? (
        <>
          <header className="site-header">
            <div className="header-main">
              <a className="brand" href="#top">
                <span className="brand-mark">♞</span>
                <span className="brand-copy">
                  <strong>GAMBIT</strong>
                  <small>CHESS.COM INDEX</small>
                </span>
              </a>

              <form className="header-search" onSubmit={fetchArchives}>
                <span className="search-at">@</span>
                <input
                  aria-label="Chess.com username"
                  placeholder="Chess.com username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
                <button type="submit" disabled={loading}>
                  {loading ? "Fetching…" : "Fetch archives"} <span>→</span>
                </button>
              </form>
            </div>

            <div className="header-bottom">
              <span className="header-caption">
                PLAYER ARCHIVE / PUBLIC CHESS.COM GAMES
              </span>

              <div className="quick-lookups">
                <span>QUICK LOOKUP</span>

                {QUICK_PLAYERS.map((name) => (
                  <button
                    type="button"
                    key={name}
                    onClick={() => {
                      setUsername(name);
                      fetchArchives(undefined, name);
                    }}
                  >
                    {name} →
                  </button>
                ))}
              </div>
            </div>
          </header>

          <main id="top" className="page-content">
            <section className="intro-section">
              <div className="intro-copy">
                <span className="eyebrow">
                  <i /> THE CHESS GAME INDEX
                </span>

                <h1>
                  Player
                  <br />
                  <em>— Archive.</em>
                </h1>

                <p>
                  A personal index of your Chess.com games. Browse your monthly
                  archives, choose a match, and review every move with
                  Stockfish.
                </p>
              </div>

              <div className="intro-aside">
                <span className="intro-knight">♞</span>
                <span>
                  PLAY.
                  <br />
                  REVIEW.
                  <br />
                  IMPROVE.
                </span>
              </div>
            </section>

            {error && <div className="notice notice-error">{error}</div>}

            {loading && (
              <div className="loading-panel">
                <span className="spinner" /> Fetching Chess.com archives…
              </div>
            )}

            {!archives.length && !loading && (
              <section className="empty-archive">
                <div className="empty-icon">♜</div>
                <div>
                  <span className="eyebrow">START HERE</span>
                  <h2>Your games, indexed.</h2>
                  <p>
                    Enter a Chess.com username to load public monthly archives.
                  </p>
                </div>
              </section>
            )}

            {archives.length > 0 && (
              <section className="archive-section">
                <div className="section-kicker">
                  <span>01 / PLAYER ARCHIVE</span>
                  <span>{archives.length} MONTHS AVAILABLE</span>
                </div>

                <div className="section-heading">
                  <div>
                    <h2>
                      {username}
                      <span> — Archive.</span>
                    </h2>
                    <p>Search for a month or year to find a game archive.</p>
                  </div>
                </div>

                <div className="month-search-panel">
                  <label htmlFor="month-search">FIND AN ARCHIVE</label>

                  <div className="month-search-input">
                    <span>⌕</span>
                    <input
                      id="month-search"
                      type="search"
                      placeholder="Search month or year (e.g. December 2025)"
                      value={monthSearch}
                      onChange={(e) => setMonthSearch(e.target.value)}
                    />

                    {monthSearch && (
                      <button type="button" onClick={() => setMonthSearch("")}>
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="month-search-meta">
                    {monthSearch
                      ? `${matchingArchives.length} matching month(s)`
                      : "Showing the 3 most recent months"}
                  </div>
                </div>

                {matchingArchives.length > 0 ? (
                  <div className="archive-results">
                    {matchingArchives.map((archive, index) => {
                      const active = selectedArchive === archive;

                      return (
                        <button
                          type="button"
                          key={archive}
                          className={`archive-result ${active ? "active" : ""}`}
                          onClick={() => fetchGames(archive)}
                          disabled={gamesLoading}
                        >
                          <span className="archive-result-index">
                            {String(index + 1).padStart(2, "0")}
                          </span>

                          <strong>{getArchiveTitle(archive)}</strong>

                          <span className="archive-result-status">
                            {active ? "SELECTED ✓" : "VIEW GAMES →"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="empty-search-result">
                    No archives match "{monthSearch}". Try another month or
                    year.
                  </div>
                )}
              </section>
            )}

            {selectedArchive && (
              <section className="games-section">
                <div className="section-kicker">
                  <span>02 / MATCH HISTORY</span>
                  <span>{games.length} GAMES FOUND</span>
                </div>

                <div className="section-heading">
                  <div>
                    <h2>
                      {getArchiveTitle(selectedArchive)}
                      <span>.</span>
                    </h2>
                    <p>Select a game to open its move-by-move review.</p>
                  </div>
                </div>

                <div className="game-toolbar">
                  <div className="filter-group">
                    {(
                      [
                        "all",
                        "blitz",
                        "rapid",
                        "bullet",
                        "daily",
                      ] as GameFilter[]
                    ).map((filter) => (
                      <button
                        type="button"
                        key={filter}
                        className={
                          gameFilter === filter
                            ? "filter-chip active"
                            : "filter-chip"
                        }
                        onClick={() => {
                          setGameFilter(filter);
                          setGamePage(1);
                        }}
                      >
                        {filter === "all" ? "All games" : filter}
                      </button>
                    ))}
                  </div>

                  <span className="filtered-count">
                    SHOWING{" "}
                    {visibleGames.length === 0
                      ? 0
                      : (gamePage - 1) * GAMES_PER_PAGE + 1}
                    –{Math.min(gamePage * GAMES_PER_PAGE, visibleGames.length)}{" "}
                    OF {visibleGames.length}
                  </span>
                </div>

                {gamesLoading && (
                  <div className="loading-panel">
                    <span className="spinner" /> Loading games…
                  </div>
                )}

                {gamesError && (
                  <div className="notice notice-error">{gamesError}</div>
                )}

                {!gamesLoading && !gamesError && games.length === 0 && (
                  <div className="empty-state">
                    No games found for this month.
                  </div>
                )}

                {!gamesLoading &&
                  games.length > 0 &&
                  visibleGames.length === 0 && (
                    <div className="empty-state">
                      No {gameFilter} games found.
                    </div>
                  )}

                {!gamesLoading && paginatedGames.length > 0 && (
                  <>
                    <div className="game-list">
                      {paginatedGames.map((game) => {
                        const opponent = getOpponent(game);
                        const result = getPlayerResult(game);

                        return (
                          <article className="game-entry" key={game.url}>
                            <div className="game-card">
                              <div
                                className={`result-pill ${result.toLowerCase()}`}
                              >
                                <span />
                                {result}
                              </div>

                              <div className="game-opponent">
                                <div className="opponent-avatar">
                                  {opponent.username.slice(0, 1).toUpperCase()}
                                </div>

                                <div className="opponent-info">
                                  <strong>{opponent.username}</strong>
                                  <small>{opponent.rating || "—"} rating</small>
                                </div>
                              </div>

                              <div className="game-meta">
                                <span>{formatDate(game.end_time)}</span>
                                <i />
                                <span>
                                  {formatTimeControl(game.time_control)}
                                </span>
                                <span className="meta-tag">
                                  {game.time_class}
                                </span>
                                <span className="meta-tag">
                                  {game.rated ? "Rated" : "Casual"}
                                </span>
                              </div>

                              <button
                                type="button"
                                className="review-button"
                                onClick={() => reviewGame(game)}
                              >
                                Review <span>→</span>
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    {totalGamePages > 1 && (
                      <div className="game-pagination">
                        <button
                          type="button"
                          onClick={() =>
                            setGamePage((page) => Math.max(1, page - 1))
                          }
                          disabled={gamePage === 1}
                        >
                          ← Previous
                        </button>

                        <span>
                          PAGE <strong>{gamePage}</strong> OF{" "}
                          <strong>{totalGamePages}</strong>
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            setGamePage((page) =>
                              Math.min(totalGamePages, page + 1),
                            )
                          }
                          disabled={gamePage === totalGamePages}
                        >
                          Next →
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}

            <footer className="site-footer">
              <span>GAMBIT / CHESS.COM INDEX</span>
              <span>MADE FOR THE LOVE OF THE GAME ♞</span>
            </footer>
          </main>
        </>
      ) : (
        <main className="review-page">
          <header className="review-header">
            <button
              className="archive-back"
              onClick={() => {
                setShowBestMovePreview(false);
                setScreen("archive");
              }}
            >
              ← Archive Index
            </button>

            <div className="review-brand">
              <span className="brand-mark">♞</span>
              <span>
                <strong>GAMBIT</strong>
                <small>MATCH ANALYSIS</small>
              </span>
            </div>

            <div className="review-header-meta">
              {selectedGame && (
                <>
                  <span>{formatTimeControl(selectedGame.time_control)}</span>
                  <span>{formatDate(selectedGame.end_time)}</span>
                </>
              )}
              <span className="engine-status">
                <i /> STOCKFISH ENGINE
              </span>
            </div>
          </header>

          {selectedGame && (
            <div className="review-title-row">
              <div>
                <span className="eyebrow">
                  <i /> MATCH ANALYSIS / GAME REVIEW
                </span>
                <h1>
                  Game <em>Review.</em>
                </h1>
              </div>

              <div
                className={`review-result-large ${getPlayerResult(selectedGame).toLowerCase()}`}
              >
                {getPlayerResult(selectedGame)}
              </div>
            </div>
          )}

          {analyzing && (
            <div className="loading-panel">
              <span className="spinner" /> Stockfish is analysing this game.
              This may take a moment…
            </div>
          )}

          {analysisError && (
            <div className="notice notice-error">{analysisError}</div>
          )}

          {analysis && selectedGame && (
            <>
          

              <div className="review-layout">
                <section className="board-section">
                  <div className="player-strip black-strip">
                    <span className="player-color black-color">♚</span>

                    <div className="player-identity">
                      <strong>{selectedGame.black.username}</strong>
                      <small>
                        BLACK · {selectedGame.black.rating || "Unrated"}
                      </small>
                    </div>
                  </div>

                  <div className="board-area">
                    <div className="evaluation-bar">
                      <div
                        className="eval-black"
                        style={{ height: `${100 - evalPercent}%` }}
                      />
                      <div
                        className="eval-white"
                        style={{ height: `${evalPercent}%` }}
                      />
                    </div>

                    <div className="board-and-coordinates">
                      <div className="chessboard">
                        {currentBoard &&
                          Array.from({ length: 8 }, (_, displayRank) =>
                            Array.from({ length: 8 }, (_, displayFile) => {
                              const rankIndex = flipped
                                ? 7 - displayRank
                                : displayRank;

                              const fileIndex = flipped
                                ? 7 - displayFile
                                : displayFile;

                              const piece = currentBoard[rankIndex][fileIndex];

                              const square = `${FILES[fileIndex]}${8 - rankIndex}`;

                              const isLight = (rankIndex + fileIndex) % 2 === 1;

                              const isLastMove =
                                lastMove &&
                                (square === lastMove.from ||
                                  square === lastMove.to);

                              const isPlayedMoveDestination =
                                !showBestMovePreview &&
                                currentMove &&
                                lastMove &&
                                square === lastMove.to;

                              return (
                                <div
                                  key={square}
                                  className={`board-square ${
                                    isLight ? "light" : "dark"
                                  } ${isLastMove ? "last-move" : ""}`}
                                >
                                  {displayFile === 0 && (
                                    <span className="rank-coordinate">
                                      {8 - rankIndex}
                                    </span>
                                  )}

                                  {displayRank === 7 && (
                                    <span className="file-coordinate">
                                      {FILES[fileIndex]}
                                    </span>
                                  )}

                                  {piece && (
                                    <span
                                      className={`chess-piece ${
                                        piece.color === "w"
                                          ? "white-piece"
                                          : "black-piece"
                                      }`}
                                    >
                                      {PIECES[piece.color + piece.type]}
                                    </span>
                                  )}

                                  {isPlayedMoveDestination && (
                                    <span
                                      className={`board-move-badge ${getClassificationClass(
                                        currentMove.Classification,
                                      )}`}
                                      title={currentMove.Classification}
                                    >
                                      {getMoveSymbol(
                                        currentMove.Classification,
                                      )}
                                    </span>
                                  )}
                                </div>
                              );
                            }),
                          )}
                      </div>
                    </div>

                    <span className="evaluation-label">
                      {displayedEvaluation}
                    </span>
                  </div>

                  <div className="player-strip white-strip">
                    <span className="player-color white-color">♔</span>

                    <div className="player-identity">
                      <strong>{selectedGame.white.username}</strong>
                      <small>
                        WHITE · {selectedGame.white.rating || "Unrated"}
                      </small>
                    </div>
                  </div>

                  <div className="board-controls">
                    <div className="board-navigation">
                      <button
                        title="First move"
                        onClick={() => changePly(0)}
                        disabled={selectedPly === 0}
                      >
                        |‹
                      </button>

                      <button
                        title="Previous move"
                        onClick={() => changePly(selectedPly - 1)}
                        disabled={selectedPly === 0}
                      >
                        ‹
                      </button>

                      <div className="board-position-label">
                        <strong>
                          {selectedPly === 0
                            ? "Starting position"
                            : `Move ${moveNumber}`}
                        </strong>
                        <small>
                          {selectedPly === 0 ? "Ready to play" : moveSide}
                        </small>
                      </div>

                      <button
                        title="Next move"
                        onClick={() => changePly(selectedPly + 1)}
                        disabled={selectedPly >= totalPlies}
                      >
                        ›
                      </button>

                      <button
                        title="Last move"
                        onClick={() => changePly(totalPlies)}
                        disabled={selectedPly >= totalPlies}
                      >
                        ›|
                      </button>
                    </div>

                    <button
                      type="button"
                      className={`play-best-move ${showBestMovePreview ? "preview-active" : ""}`}
                      onClick={() => {
                        if (showBestMovePreview) {
                          setShowBestMovePreview(false);
                        } else if (bestMovePreview) {
                          setShowBestMovePreview(true);
                        }
                      }}
                      disabled={!showBestMovePreview && !bestMovePreview}
                    >
                      {showBestMovePreview
                        ? "↶ Show Played Move"
                        : "▶ Play Best Move"}
                    </button>
                  </div>

                  <div className="board-extra-controls">
                    <button onClick={() => setFlipped((value) => !value)}>
                      ↻ Flip board
                    </button>

                    <button onClick={goToNextMistake}>Next mistake →</button>
                  </div>
                </section>

                <aside className="analysis-section">
                  <div className="opening-panel">
                    <span className="eyebrow">OPENING</span>
                    <h2>{getOpening(selectedGame.pgn)}</h2>
                    <p>
                      {selectedGame.time_class.toUpperCase()} ·{" "}
                      {selectedGame.rated ? "RATED GAME" : "CASUAL GAME"}
                    </p>
                  </div>

                  <div className="accuracy-panel">
                    <div className="accuracy-heading">
                      <span className="eyebrow">PLAYER ACCURACY</span>
                      <span>ESTIMATED</span>
                    </div>

                    <div className="accuracy-pair">
                      <div>
                        <span className="accuracy-dot white-dot" />
                        <small>WHITE</small>
                        <strong>
                          {formatAccuracy(analysis.statistics.white.accuracy)}
                        </strong>
                      </div>

                      <div>
                        <span className="accuracy-dot black-dot" />
                        <small>BLACK</small>
                        <strong>
                          {formatAccuracy(analysis.statistics.black.accuracy)}
                        </strong>
                      </div>
                    </div>

                    <div className="accuracy-bars">
                      <div className="accuracy-bar-white">
                        <span
                          style={{
                            width: `${analysis.statistics.white.accuracy}%`,
                          }}
                        />
                      </div>

                      <div className="accuracy-bar-black">
                        <span
                          style={{
                            width: `${analysis.statistics.black.accuracy}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="evaluation-graph-panel">
                    <div className="panel-heading">
                      <span className="eyebrow">EVALUATION TREND</span>
                      <strong>{displayedEvaluation}</strong>
                    </div>

                    <div className="evaluation-graph">
                      <div className="graph-center-line" />
                      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                        <polyline
                          points={graphPoints}
                          fill="none"
                          stroke="#a65e48"
                          strokeWidth="1.8"
                          vectorEffect="non-scaling-stroke"
                        />
                      </svg>
                    </div>

                    <div className="graph-legend">
                      <span>WHITE ADVANTAGE</span>
                      <span>BLACK ADVANTAGE</span>
                    </div>
                  </div>

                  <div className="classification-panel">
                    <div className="panel-heading">
                      <span className="eyebrow">MOVE QUALITY</span>
                      <span>{totalPlies} PLIES</span>
                    </div>

                    <div className="classification-summary">
                      {classificationCounts.map((item) => (
                        <div
                          className={`classification-count ${item.label.toLowerCase()}`}
                          key={item.label}
                        >
                          <span>{item.symbol}</span>
                          <strong>{item.count}</strong>
                          <small>{item.label}</small>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="move-list-panel">
                    <div className="move-list-heading">
                      <span className="eyebrow">MOVE BY MOVE</span>
                      <span>{totalPlies} PLIES</span>
                    </div>

                    <div className="move-list">
                      {Array.from(
                        { length: Math.ceil(analysis.moves.length / 2) },
                        (_, rowIndex) => {
                          const whiteIndex = rowIndex * 2;
                          const blackIndex = whiteIndex + 1;

                          const whiteMove = analysis.moves[whiteIndex];
                          const blackMove = analysis.moves[blackIndex];

                          return (
                            <div className="move-row" key={rowIndex}>
                              <span className="move-row-number">
                                {rowIndex + 1}.
                              </span>

                              <button
                                type="button"
                                className={
                                  selectedPly === whiteIndex + 1
                                    ? "move-cell active"
                                    : "move-cell"
                                }
                                onClick={() => changePly(whiteIndex + 1)}
                              >
                                <span>{whiteMove.PlayedMove}</span>
                                <i
                                  className={getClassificationClass(
                                    whiteMove.Classification,
                                  )}
                                >
                                  {getMoveSymbol(whiteMove.Classification)}
                                </i>
                              </button>

                              {blackMove ? (
                                <button
                                  type="button"
                                  className={
                                    selectedPly === blackIndex + 1
                                      ? "move-cell active"
                                      : "move-cell"
                                  }
                                  onClick={() => changePly(blackIndex + 1)}
                                >
                                  <span>{blackMove.PlayedMove}</span>
                                  <i
                                    className={getClassificationClass(
                                      blackMove.Classification,
                                    )}
                                  >
                                    {getMoveSymbol(blackMove.Classification)}
                                  </i>
                                </button>
                              ) : (
                                <span className="empty-move">—</span>
                              )}
                            </div>
                          );
                        },
                      )}
                    </div>
                  </div>

                  <p className="accuracy-note">
                    Accuracy is an estimated project-specific metric based on
                    average centipawn loss. It is not Chess.com's official
                    formula.
                  </p>
                </aside>
              </div>
            </>
          )}

          <footer className="site-footer">
            <span>GAMBIT / MATCH ANALYSIS</span>
            <span>MADE FOR THE LOVE OF THE GAME ♞</span>
          </footer>
        </main>
      )}
    </div>
  );
}

export default App;
