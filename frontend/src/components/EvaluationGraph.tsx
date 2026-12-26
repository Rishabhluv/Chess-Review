import { useState, type PointerEvent } from "react";
import { getRating, getWhiteEvaluation, type MoveAnalysis } from "../chess.ts";
 
// Ratings worth finding at a glance. The rest would bury them.
const MARKED = ["Brilliant", "Great", "Mistake", "Miss", "Blunder"];
 
interface EvaluationGraphProps {
  moves: MoveAnalysis[];
  ply: number;
  onSelect: (ply: number) => void;
}
 
function EvaluationGraph({ moves, ply, onSelect }: EvaluationGraphProps) {
  const [hovered, setHovered] = useState<number | null>(null);
 
  const points = [
    { x: 0, y: 50, label: "0.00" },
    ...moves.map((move, index) => {
      const { pawns, label } = getWhiteEvaluation(move.After, move.Color);
      return {
        x: ((index + 1) / moves.length) * 100,
        y: 50 - pawns * 4.7,
        label,
      };
    }),
  ];
 
  const line = points.map(({ x, y }) => `${x},${y}`).join(" L");
  const active = points[hovered ?? ply];
  const activeMove = moves[(hovered ?? ply) - 1];
 
  function findPly(event: PointerEvent<HTMLElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - left) / width));
 
    return Math.round(ratio * moves.length);
  }
 
  // Arrow keys and the move list reach every point this pointer area does.
  return (
    <div
      className="graph"
      role="img"
      aria-label="Evaluation after every move. White is better above the middle line."
      onPointerMove={(event) => setHovered(findPly(event))}
      onPointerLeave={() => setHovered(null)}
      onPointerUp={(event) => onSelect(findPly(event))}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path className="graph-area" d={`M0,100 L${line} L100,100 Z`} />
        <line className="graph-middle" x1="0" x2="100" y1="50" y2="50" />
      </svg>
 
      <span className="graph-cursor" style={{ left: `${active.x}%` }} />
 
      {moves.map((move, index) => {
        const rating = getRating(move.Classification);
        if (!rating || !MARKED.includes(rating.label)) return null;
 
        return (
          <span
            key={move.MoveNumber}
            className="graph-dot"
            data-rating={rating.key}
            style={{
              left: `${points[index + 1].x}%`,
              top: `${points[index + 1].y}%`,
            }}
          />
        );
      })}
 
      {hovered !== null && (
        <div
          className="graph-tooltip"
          style={{
            left: `${active.x}%`,
            transform: `translateX(-${active.x}%)`,
          }}
        >
          <strong>{active.label}</strong>
          <span>
            {activeMove
              ? `${activeMove.PlayedMove} · ${activeMove.Classification}`
              : "Start"}
          </span>
        </div>
      )}
    </div>
  );
}
 
export default EvaluationGraph;