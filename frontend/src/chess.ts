import { Chess, type Move } from "chess.js";
 
export interface ChessComPlayer {
  username: string;
  rating: number;
  result: string;
}
 
export interface ChessComGame {
  url: string;
  pgn: string;
  time_control: string;
  end_time: number;
  rated: boolean;
  time_class: string;
  white: ChessComPlayer;
  black: ChessComPlayer;
  rules?: string;
  player?: string; // whose archive the game was opened from
}
 
export interface EngineEvaluation {
  BestMove: string;
  Centipawns: number | null;
  MateIn: number | null;
  Depth: number;
  // How Stockfish expects play to continue, such as ["e2e4", "e7e5"].
  Line: string[] | null;
}
 
export interface MoveAnalysis {
  MoveNumber: number;
  Color: "w" | "b";
  PlayedMove: string;
  BestMove: string;
  Before: EngineEvaluation;
  After: EngineEvaluation;
  BestMoveAfter: EngineEvaluation;
  CentipawnLoss: number;
  Classification: string;
}
 
export interface MoveStatistics {
  totalMoves: number;
  brilliant: number;
  great: number;
  best: number;
  excellent: number;
  good: number;
  book: number;
  inaccuracy: number;
  mistake: number;
  miss: number;
  blunder: number;
  accuracy: number;
}
 
export interface GameStatistics {
  totalMoves: number;
  white: MoveStatistics;
  black: MoveStatistics;
}
 
export interface GameAnalysis {
  opening: { eco: string; name: string } | null;
  moves: MoveAnalysis[];
  statistics: GameStatistics;
}
 
// The id follows a piece through the game, so the board can animate it.
export interface Piece {
  id: string;
  color: "w" | "b";
  type: string;
  square: string;
}
 
export interface LineMove {
  san: string;
  pieces: Piece[];
  lastMove: { from: string; to: string };
}
 
// In the order Chess.com lists them, from best to worst. The verdict
// completes a sentence that starts with the move, such as "Nf3 is good".
export const CLASSIFICATIONS = [
  { key: "brilliant", label: "Brilliant", verdict: "is brilliant" },
  { key: "great", label: "Great", verdict: "is a great move" },
  { key: "book", label: "Book", verdict: "is a book move" },
  { key: "best", label: "Best", verdict: "is the best move" },
  { key: "excellent", label: "Excellent", verdict: "is excellent" },
  { key: "good", label: "Good", verdict: "is good" },
  { key: "inaccuracy", label: "Inaccuracy", verdict: "is an inaccuracy" },
  { key: "mistake", label: "Mistake", verdict: "is a mistake" },
  { key: "miss", label: "Miss", verdict: "is a miss" },
  { key: "blunder", label: "Blunder", verdict: "is a blunder" },
] as const;
 
export type Rating = (typeof CLASSIFICATIONS)[number];
 
export const MISTAKES = ["Inaccuracy", "Mistake", "Miss", "Blunder"];
 
export function getRating(classification: string): Rating | undefined {
  return CLASSIFICATIONS.find(({ label }) => label === classification);
}
 
export const DRAW_RESULTS = new Set([
  "agreed",
  "repetition",
  "stalemate",
  "insufficient",
  "50move",
  "timevsinsufficient",
]);
 
// Variants such as Chess960 cannot be replayed with standard rules.
export function isStandardGame({ rules }: ChessComGame) {
  return !rules || rules === "chess";
}
 
export function getGameResult(result: string) {
  if (result === "win") return "Win";
  if (DRAW_RESULTS.has(result)) return "Draw";
  return "Loss";
}
 
export function formatTimeControl(value: string) {
  const daily = value.match(/^1\/(\d+)$/);
  if (daily) {
    const days = Math.round(Number(daily[1]) / 86400);
    return days === 1 ? "1 day a move" : `${days} days a move`;
  }
 
  const match = value.match(/^(\d+)(?:\+(\d+))?$/);
  if (!match) return value;
 
  const seconds = Number(match[1]);
  const increment = Number(match[2] || 0);
  const base = seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} sec`;
 
  return increment ? `${base} + ${increment}s` : base;
}
 
export function formatDate(timestamp: number) {
  return new Date(timestamp * 1000).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
 
export function formatAccuracy(value: number) {
  return `${value.toFixed(1)}%`;
}
 
// Stockfish scores the side to move, which after a move is the opponent.
// These helpers convert that score to White's point of view.
export function getWhiteEvaluation(evaluation: EngineEvaluation, mover: "w" | "b") {
  const sign = mover === "w" ? -1 : 1;
  const { Centipawns, MateIn } = evaluation;
 
  if (MateIn !== null) {
    // Mate in 0 means the opponent has just been checkmated.
    const whiteWins = MateIn === 0 ? mover === "w" : MateIn * sign > 0;
 
    return {
      pawns: whiteWins ? 10 : -10,
      label:
        MateIn === 0 ? "#" : `${whiteWins ? "" : "-"}M${Math.abs(MateIn)}`,
    };
  }
 
  const pawns = ((Centipawns ?? 0) * sign) / 100;
 
  return {
    pawns: Math.max(-10, Math.min(10, pawns)),
    label: `${pawns > 0 ? "+" : ""}${(pawns || 0).toFixed(2)}`,
  };
}
 
function getPieces(fen: string): Piece[] {
  return new Chess(fen)
    .board()
    .flat()
    .filter((piece) => piece !== null)
    .map(({ color, type, square }) => ({ id: square, color, type, square }));
}
 
function movePiece(pieces: Piece[], move: Move): Piece[] {
  const { from, to } = move;
  const captured = move.isEnPassant() ? to[0] + from[1] : to;
  const rook = move.isKingsideCastle()
    ? { from: `h${from[1]}`, to: `f${from[1]}` }
    : move.isQueensideCastle()
      ? { from: `a${from[1]}`, to: `d${from[1]}` }
      : null;
 
  return pieces
    .filter(({ square }) => square !== captured)
    .map((piece) => {
      if (piece.square === from) {
        return { ...piece, square: to, type: move.promotion ?? piece.type };
      }
 
      return piece.square === rook?.from ? { ...piece, square: rook.to } : piece;
    });
}
 
export function getBoardData(pgn: string) {
  const game = new Chess();
  game.loadPgn(pgn);
 
  const history = game.history({ verbose: true });
  const start = history[0]?.before ?? game.fen();
 
  const positions = [getPieces(start)];
  for (const move of history) {
    positions.push(movePiece(positions[positions.length - 1], move));
  }
 
  return {
    fens: [start, ...history.map((move) => move.after)],
    positions,
    lastMoves: [
      null,
      ...history.map((move) => ({
        from: move.from,
        to: move.to,
        captured: move.captured !== undefined,
      })),
    ],
  };
}
 
// Plays an engine line, stopping early if a move is not legal.
export function playLine(fen: string, line: string[] | null): Move[] {
  const game = new Chess(fen);
  const moves: Move[] = [];
 
  try {
    for (const uci of line ?? []) {
      moves.push(
        game.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci[4],
        }),
      );
    }
  } catch {
    // Keep the moves that could be played.
  }
 
  return moves;
}
 
// Returns every step of an engine line for showing on the board.
export function getLineMoves(
  fen: string,
  pieces: Piece[],
  line: string[] | null,
): LineMove[] {
  let current = pieces;
 
  return playLine(fen, line).map((move) => {
    current = movePiece(current, move);
    const { san, from, to } = move;
 
    return { san, pieces: current, lastMove: { from, to } };
  });
}
 
export function getOpening(pgn: string) {
  const name = pgn.match(/\[Opening\s+"([^"]+)"\]/i)?.[1];
  if (name) return name;
 
  // Chess.com only links to the opening, followed by moves:
  // ".../Slav-Defense-4...a6-5.Bd3" or ".../Modern-Defense-with-1-d4".
  const slug = pgn.match(/\[ECOUrl\s+"[^"]*\/openings\/([^"]+)"\]/i)?.[1] ?? "";
  if (slug === "Undefined") return "";
 
  return slug.split(/\.{3}|-with-\d|-\d/)[0].replaceAll("-", " ");
}
 
export function getArchiveTitle(archive: string) {
  const parts = new URL(archive).pathname.split("/").filter(Boolean);
  const year = parts[parts.length - 2];
  const month = parts[parts.length - 1];
 
  return `${new Date(Number(year), Number(month) - 1).toLocaleString("en-US", {
    month: "long",
  })} ${year}`;
}
 
