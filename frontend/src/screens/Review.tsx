import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { AnalysisProgress } from "../api.ts";
import {
  CLASSIFICATIONS,
  formatAccuracy,
  formatDate,
  formatTimeControl,
  getBoardData,
  getLineMoves,
  getOpening,
  getRating,
  getWhiteEvaluation,
  MISTAKES,
  type ChessComGame,
  type GameAnalysis,
  type LineMove,
  type MoveAnalysis,
  type Rating,
} from "../chess.ts";
import Badge from "../components/Badge.tsx";
import Board from "../components/Board.tsx";
import EvaluationGraph from "../components/EvaluationGraph.tsx";
import { explainMove } from "../explain.ts";
 
// These get a full badge in the move list. Others get a small dot.
const NOTABLE = ["Brilliant", "Great", ...MISTAKES];
// Moves this good need no suggestion.
const NO_SUGGESTION = ["Brilliant", "Great", "Best", "Book"];
// Longer lines are hard to follow and less certain.
const LINE_MOVES = 5;
 
interface ReviewProps {
  game: ChessComGame;
  analysis: GameAnalysis | null;
  progress: AnalysisProgress | null;
  error: string;
  onRetry: () => void;
}
 
function getScore(game: ChessComGame, color: "white" | "black") {
  const other = color === "white" ? "black" : "white";
  if (game[color].result === "win") return "1";
  if (game[other].result === "win") return "0";
  return game[color].result ? "½" : "";
}
 
function Review({ game, analysis, progress, error, onRetry }: ReviewProps) {
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(
    game.player?.toLowerCase() === game.black.username.toLowerCase(),
  );
  // A step of one of the engine's lines, shown instead of the game.
  const [shown, setShown] = useState<LineMove | null>(null);
  const [tab, setTab] = useState<"report" | "moves">("report");
 
  const board = useMemo(() => {
    try {
      return getBoardData(game.pgn);
    } catch {
      return null;
    }
  }, [game.pgn]);
 
  const moves = analysis?.moves ?? [];
  const move: MoveAnalysis | undefined = moves[ply - 1];
  const rating = move && getRating(move.Classification);
  const lastPly = (board?.positions.length ?? 1) - 1;
 
  const suggestsBest =
    move !== undefined &&
    move.BestMove !== move.PlayedMove &&
    !NO_SUGGESTION.includes(move.Classification);
  const isMistake = MISTAKES.includes(move?.Classification ?? "");
 
  const insight = useMemo(() => {
    if (!board || !move) return null;
 
    const { fens, positions, lastMoves } = board;
    const line = (at: number, uci: string[] | null) =>
      getLineMoves(fens[at], positions[at], uci).slice(0, LINE_MOVES);
 
    return {
      reason: isMistake
        ? explainMove(fens[ply - 1], fens[ply], move, lastMoves[ply - 1])
        : "",
      best: suggestsBest ? line(ply - 1, move.Before.Line) : [],
      replies: isMistake ? line(ply, move.After.Line) : [],
    };
  }, [board, move, ply, isMistake, suggestsBest]);
 
  const showsBestLine = shown !== null && insight!.best.includes(shown);
  const evaluation = move
    ? getWhiteEvaluation(
        showsBestLine ? move.BestMoveAfter : move.After,
        move.Color,
      )
    : { pawns: 0, label: "0.00" };
 
  function goTo(next: number) {
    setShown(null);
    setPly(Math.max(0, Math.min(lastPly, next)));
  }
 
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }
      if (event.target instanceof HTMLInputElement) return;
 
      const step =
        event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      if (step === 0) return;
 
      event.preventDefault();
      setShown(null);
      setPly((current) => Math.max(0, Math.min(lastPly, current + step)));
    }
 
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lastPly]);
 
  // Only the player's own mistakes count, when it is known who they are.
  const player = game.player?.toLowerCase();
  const playerColor =
    player === game.white.username.toLowerCase()
      ? "w"
      : player === game.black.username.toLowerCase()
        ? "b"
        : undefined;
  const nextMistake = moves.findIndex(
    ({ Classification, Color }, index) =>
      index >= ply &&
      MISTAKES.includes(Classification) &&
      (!playerColor || Color === playerColor),
  );
 
  // Goes to the player's next move with this rating, wrapping around.
  function findMove(color: "w" | "b", label: Rating["label"]) {
    const matches = moves.flatMap((item, index) =>
      item.Color === color && item.Classification === label ? [index + 1] : [],
    );
    goTo(matches.find((match) => match > ply) ?? matches[0]);
  }
 
  if (!board) {
    return (
      <main className="review-problem">
        <p className="error" role="alert">
          This game could not be displayed.
        </p>
      </main>
    );
  }
 
  const renderPlayer = (color: "white" | "black") => (
    <div className="player">
      <img src={`/pieces/${color[0]}K.svg`} alt={color} />
      <strong>{game[color].username}</strong>
      <span>{game[color].rating || ""}</span>
      <b>{getScore(game, color)}</b>
    </div>
  );
 
  const details = [
    analysis?.opening?.eco,
    game.time_control && formatTimeControl(game.time_control),
    game.end_time > 0 && formatDate(game.end_time),
  ].filter(Boolean);
 
  return (
    <main className="review">
      <section className="board-side" aria-label="Board">
        {renderPlayer(flipped ? "white" : "black")}
 
        <div className="board-row">
          <div
            className={`evaluation ${flipped ? "flipped" : ""}`}
            role="img"
            aria-label={`Evaluation ${evaluation.label}`}
          >
            <span style={{ height: `${50 + evaluation.pawns * 4.7}%` }} />
            <b className={evaluation.pawns < 0 ? "for-black" : ""}>
              {evaluation.label.replace(/^[+-]/, "").replace(/(\.\d)\d$/, "$1")}
            </b>
          </div>
 
          <Board
            pieces={shown?.pieces ?? board.positions[ply]}
            lastMove={shown?.lastMove ?? board.lastMoves[ply]}
            rating={shown ? undefined : rating}
            arrow={
              shown || rating?.label === "Excellent"
                ? undefined
                : insight?.best[0]?.lastMove
            }
            flipped={flipped}
            label={
              move
                ? `Position after ${shown?.san ?? move.PlayedMove}`
                : `Position after ${ply} moves`
            }
          />
        </div>
 
        {renderPlayer(flipped ? "black" : "white")}
      </section>
 
      <div className="controls">
        <button
          type="button"
          aria-label="First position"
          disabled={ply === 0}
          onClick={() => goTo(0)}
        >
          <StepIcon step="first" />
        </button>
        <button
          type="button"
          aria-label="Previous move"
          disabled={ply === 0}
          onClick={() => goTo(ply - 1)}
        >
          <StepIcon step="previous" />
        </button>
        <button
          type="button"
          aria-label="Next move"
          disabled={ply === lastPly}
          onClick={() => goTo(ply + 1)}
        >
          <StepIcon step="next" />
        </button>
        <button
          type="button"
          aria-label="Last position"
          disabled={ply === lastPly}
          onClick={() => goTo(lastPly)}
        >
          <StepIcon step="last" />
        </button>
        <button
          type="button"
          className="control-text"
          onClick={() => setFlipped(!flipped)}
        >
          Flip
        </button>
        <button
          type="button"
          className="control-text"
          title={playerColor && `Go to ${game.player}’s next mistake`}
          disabled={nextMistake < 0}
          onClick={() => goTo(nextMistake + 1)}
        >
          Next mistake
        </button>
      </div>
 
      <aside className="panel" aria-label="Analysis">
        <header>
          <h1>
            {analysis?.opening?.name || getOpening(game.pgn) || "Game review"}
          </h1>
          <p>{details.join(" · ")}</p>
        </header>
 
        {error && (
          <div className="panel-message">
            <p className="error" role="alert">
              {error}
            </p>
            <button type="button" className="button-primary" onClick={onRetry}>
              Try again
            </button>
          </div>
        )}
 
        {!analysis && !error && (
          <div className="panel-message" role="status">
            <p>
              {progress
                ? `Analysing position ${progress.done} of ${progress.total}`
                : "Starting Stockfish…"}
            </p>
            <progress
              aria-label="Analysis progress"
              value={progress?.done ?? 0}
              max={progress?.total ?? 1}
            />
            <p className="hint">You can look through the game while you wait.</p>
          </div>
        )}
 
        {analysis && (
          <>
            <EvaluationGraph moves={moves} ply={ply} onSelect={goTo} />
 
            <div className="verdict">
              {move && rating ? (
                <>
                  <div className="verdict-title">
                    <Badge rating={rating} />
                    <strong>
                      {move.PlayedMove} {rating.verdict}
                    </strong>
                    <b>{evaluation.label}</b>
                  </div>
 
                  {insight?.reason && <p>{insight.reason}</p>}
 
                  {insight && insight.replies.length > 0 && (
                    <EngineLine
                      label="What follows"
                      moves={insight.replies}
                      shown={shown}
                      onShow={setShown}
                    />
                  )}
                  {insight && insight.best.length > 0 && (
                    <EngineLine
                      label="Better"
                      moves={insight.best}
                      shown={shown}
                      onShow={setShown}
                    />
                  )}
                </>
              ) : (
                <>
                  <strong>Ready when you are</strong>
                  <p className="keys-hint">
                    Step through with the ← and → keys.
                  </p>
                  <p className="touch-hint">
                    Step through with the{" "}
                    <StepIcon step="previous" label="previous" /> and{" "}
                    <StepIcon step="next" label="next" /> buttons.
                  </p>
                </>
              )}
            </div>
 
            <div className="tabs" role="tablist">
              {(["report", "moves"] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  id={`tab-${name}`}
                  aria-selected={tab === name}
                  aria-controls="tab-panel"
                  onClick={() => setTab(name)}
                >
                  {name}
                </button>
              ))}
            </div>
 
            <div
              className="tab-panel"
              id="tab-panel"
              role="tabpanel"
              aria-labelledby={`tab-${tab}`}
            >
              {tab === "report" ? (
                <Report game={game} analysis={analysis} onFind={findMove} />
              ) : (
                <MoveList moves={moves} ply={ply} onSelect={goTo} />
              )}
            </div>
          </>
        )}
      </aside>
    </main>
  );
}
 
interface EngineLineProps {
  label: string;
  moves: LineMove[];
  shown: LineMove | null;
  onShow: (move: LineMove | null) => void;
}
 
// Moves the engine expects. Each one can be shown on the board, and pressing
// it again goes back to the game.
function EngineLine({ label, moves, shown, onShow }: EngineLineProps) {
  return (
    <div className="engine-line" role="group" aria-label={label}>
      <span>{label}</span>
      <div>
        {moves.map((move, index) => (
          <Fragment key={index}>
            <button
              type="button"
              aria-pressed={move === shown}
              onClick={() => onShow(move === shown ? null : move)}
            >
              {move.san}
            </button>{" "}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
 
interface ReportProps {
  game: ChessComGame;
  analysis: GameAnalysis;
  onFind: (color: "w" | "b", label: Rating["label"]) => void;
}
 
function Report({ game, analysis, onFind }: ReportProps) {
  const { white, black } = analysis.statistics;
 
  const renderCount = (color: "w" | "b", rating: Rating) => {
    const count = (color === "w" ? white : black)[rating.key];
    if (count === 0) return <span className="zero">0</span>;
 
    return (
      <button
        type="button"
        title={`Go to the next ${rating.label.toLowerCase()} move`}
        onClick={() => onFind(color, rating.label)}
      >
        {count}
      </button>
    );
  };
 
  return (
    <table className="report">
      <thead>
        <tr>
          <td />
          <th scope="col">{game.white.username}</th>
          <th scope="col">{game.black.username}</th>
        </tr>
        <tr className="accuracy">
          <th scope="row">Accuracy</th>
          <td>{formatAccuracy(white.accuracy)}</td>
          <td>{formatAccuracy(black.accuracy)}</td>
        </tr>
      </thead>
      <tbody>
        {CLASSIFICATIONS.filter(
          ({ key }) => white[key] > 0 || black[key] > 0,
        ).map((rating) => (
          <tr key={rating.key}>
            <th scope="row">
              <Badge rating={rating} />
              {rating.label}
            </th>
            <td>{renderCount("w", rating)}</td>
            <td>{renderCount("b", rating)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
 
interface MoveListProps {
  moves: MoveAnalysis[];
  ply: number;
  onSelect: (ply: number) => void;
}
 
function MoveList({ moves, ply, onSelect }: MoveListProps) {
  const active = useRef<HTMLButtonElement>(null);
 
  useEffect(() => {
    const panel = active.current?.closest(".tab-panel");
    if (!panel) return;
 
    // Scrolls only the panel. On phones it is not scrollable, and moving the
    // whole page would hide the board.
    const row = active.current!.getBoundingClientRect();
    const view = panel.getBoundingClientRect();
    if (row.top < view.top) panel.scrollTop -= view.top - row.top;
    if (row.bottom > view.bottom) panel.scrollTop += row.bottom - view.bottom;
  }, [ply]);
 
  // Games from a custom position can start with Black's move.
  const offset = moves[0]?.Color === "b" ? 1 : 0;
 
  const renderMove = (index: number) => {
    const move = moves[index];
    if (!move) return <span className="no-move">{index < 0 ? "…" : ""}</span>;
 
    const rating = getRating(move.Classification);
    const selected = ply === index + 1;
 
    return (
      <button
        ref={selected ? active : undefined}
        type="button"
        aria-current={selected || undefined}
        onClick={() => onSelect(index + 1)}
      >
        {move.PlayedMove}
        {rating &&
          (NOTABLE.includes(rating.label) ? (
            <Badge rating={rating} title={rating.label} />
          ) : (
            <i data-rating={rating.key} title={rating.label} />
          ))}
      </button>
    );
  };
 
  return (
    <ol className="moves">
      {Array.from(
        { length: Math.ceil((moves.length + offset) / 2) },
        (_, row) => (
          <li key={row}>
            <span>{row + 1}</span>
            {renderMove(row * 2 - offset)}
            {renderMove(row * 2 + 1 - offset)}
          </li>
        ),
      )}
    </ol>
  );
}
 
const STEP_ICONS = {
  first: "M6 5v14M18 5l-7 7 7 7",
  previous: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  last: "M18 5v14M6 5l7 7-7 7",
};
 
function StepIcon({
  step,
  label,
}: {
  step: keyof typeof STEP_ICONS;
  label?: string;
}) {
  return (
    <svg
      className="step-icon"
      viewBox="0 0 24 24"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={STEP_ICONS[step]} />
    </svg>
  );
}
 
export default Review;