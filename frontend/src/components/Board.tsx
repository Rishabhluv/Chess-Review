import type { Piece, Rating } from "../chess.ts";
import Badge from "./Badge.tsx";
 
const FILES = "abcdefgh";
const INDEXES = [0, 1, 2, 3, 4, 5, 6, 7];
 
interface SquarePair {
  from: string;
  to: string;
}
 
interface BoardProps {
  pieces: Piece[];
  lastMove: SquarePair | null;
  rating?: Rating;
  arrow?: SquarePair; // the move to suggest
  flipped: boolean;
  label: string;
}
 
function Board({ pieces, lastMove, rating, arrow, flipped, label }: BoardProps) {
  const order = flipped ? INDEXES.toReversed() : INDEXES;
 
  // Counts columns from the left and rows from the top, as displayed.
  const locate = (square: string) => {
    const column = FILES.indexOf(square[0]);
    const row = 8 - Number(square[1]);
    return flipped ? { x: 7 - column, y: 7 - row } : { x: column, y: row };
  };
  const placeAt = (square: string) => {
    const { x, y } = locate(square);
    return { transform: `translate(${x * 100}%, ${y * 100}%)` };
  };
 
  return (
    <div className="board" role="img" aria-label={label}>
      {order.map((rank, row) =>
        order.map((file, column) => {
          const square = `${FILES[file]}${8 - rank}`;
          const shade = (rank + file) % 2 === 0 ? "light" : "dark";
          const moved = square === lastMove?.from || square === lastMove?.to;
 
          return (
            <div
              key={square}
              className={`square ${shade} ${moved ? "moved" : ""}`}
            >
              {column === 0 && <span className="rank">{8 - rank}</span>}
              {row === 7 && <span className="file">{FILES[file]}</span>}
            </div>
          );
        }),
      )}
 
      {}
      {pieces.map(({ id, color, type, square }) => (
        <img
          key={`${id}${flipped}`}
          className={`piece ${square === lastMove?.to ? "moving" : ""}`}
          src={`/pieces/${color}${type.toUpperCase()}.svg`}
          alt=""
          draggable={false}
          style={placeAt(square)}
        />
      ))}
 
      {arrow && <Arrow from={locate(arrow.from)} to={locate(arrow.to)} />}
 
      {rating && lastMove && (
        <div
          key={`${lastMove.from}${lastMove.to}${rating.key}`}
          className="board-badge"
          style={placeAt(lastMove.to)}
        >
          <Badge rating={rating} />
        </div>
      )}
    </div>
  );
}
 
interface Point {
  x: number;
  y: number;
}
 
// Drawn pointing right from the first square, then turned into place.
function Arrow({ from, to }: { from: Point; to: Point }) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  const neck = length - 0.38;
 
  return (
    <svg className="arrow" viewBox="0 0 8 8" aria-hidden="true">
      <path
        transform={`translate(${from.x + 0.5} ${from.y + 0.5}) rotate(${angle})`}
        d={`M.3-.09H${neck}V-.25L${length} 0L${neck} .25V.09H.3Z`}
      />
    </svg>
  );
}
 
export default Board;