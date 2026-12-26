import { Chess, type Color, type Move, type Square } from "chess.js";
import { getWhiteEvaluation, playLine, type MoveAnalysis } from "./chess.ts";
 
const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAMES: Record<string, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};
const NUMBERS = ["", "a", "two", "three", "four", "five", "six", "seven", "eight"];
 
interface Exchange {
  net: number; // material won minus material lost, in pawns
  won: string[];
  lost: string[];
  promoted?: string; // what the player's pawn became
  conceded?: string; // what the opponent's pawn became
}
 
// What happens later in a line says little about the move that started it, so
// counting stops here unless the pieces are still being exchanged.
const EXCHANGE_LENGTH = 4;
// Material only explains a move when the evaluation agrees. This is the least
// it must fall, in centipawns, for each pawn of material.
const MIN_FALL = 50;
 
// Adds up the material a player wins and loses at the start of a line, up to
// a point where neither side is in the middle of capturing.
function getExchange(moves: Move[], player: Color): Exchange {
  let settled: Exchange = { net: 0, won: [], lost: [] };
  let current = settled;
 
  const isQuiet = (move?: Move) => !move?.captured && !move?.promotion;
 
  for (const [index, move] of moves.entries()) {
    const own = move.color === player;
    const next = { ...current, won: [...current.won], lost: [...current.lost] };
 
    if (move.captured) {
      (own ? next.won : next.lost).push(move.captured);
      next.net += own ? VALUES[move.captured] : -VALUES[move.captured];
    }
 
    if (move.promotion) {
      const gain = VALUES[move.promotion] - VALUES.p;
      next.net += own ? gain : -gain;
      if (own) next.promoted = move.promotion;
      else next.conceded = move.promotion;
    }
 
    current = next;
 
    const following = moves[index + 1];
    if (following ? isQuiet(following) : isQuiet(move)) {
      settled = current;
      if (index >= EXCHANGE_LENGTH) break;
    }
  }
 
  return cancelEvenTrades(settled);
}
 
function cancelEvenTrades(exchange: Exchange): Exchange {
  const won = [...exchange.won];
 
  const lost = exchange.lost.filter((piece) => {
    const same = won.indexOf(piece);
    const match =
      same >= 0
        ? same
        : won.findIndex((other) => piece !== "p" && VALUES[other] === VALUES[piece]);
    if (match < 0) return true;
 
    won.splice(match, 1);
    return false;
  });
 
  return { ...exchange, won, lost };
}
 
// Turns ["r", "p", "p"] into "a rook and two pawns".
function listPieces(pieces: string[]) {
  const names = ["q", "r", "b", "n", "p"].flatMap((type) => {
    const count = pieces.filter((piece) => piece === type).length;
    return count > 0
      ? [`${NUMBERS[count]} ${NAMES[type]}${count > 1 ? "s" : ""}`]
      : [];
  });
 
  return names.length > 1
    ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
    : names[0];
}
 
const describeTrade = (gone: string[], back: string[]) =>
  back.length > 0
    ? `${listPieces(gone)} for ${listPieces(back)}`
    : listPieces(gone);
 
// Returns the pieces a move attacks that cannot all be saved, or nothing
// when it attacks fewer than two.
function getForkedPieces(move: Move): string[] {
  const game = new Chess(move.after);
  const opponent = move.color === "w" ? "b" : "w";
  const attacker = VALUES[move.promotion ?? move.piece];
 
  const targets = game
    .board()
    .flat()
    .filter((piece) => piece !== null)
    .filter(({ color, type, square }) => {
      if (color !== opponent) return false;
      if (!game.attackers(square, move.color).includes(move.to)) return false;
 
      return (
        type === "k" ||
        VALUES[type] > attacker ||
        (VALUES[type] >= VALUES.n && game.attackers(square, opponent).length === 0)
      );
    })
    .map(({ type }) => type);
 
  // An attacker that can simply be taken is not much of a fork.
  const safe = game.moves({ verbose: true }).every(({ to }) => to !== move.to);
 
  return safe && targets.length > 1 ? targets : [];
}
 
function explainLoss(replies: Move[], exchange: Exchange, player: Color) {
  const { lost, won, conceded } = exchange;
  const reply = replies[0];
 
  if (conceded) return `It lets a pawn become a ${NAMES[conceded]}.`;
  if (lost.length === 0) return "";
 
  if (!reply || reply.color === player) {
    return `It gives up ${describeTrade(lost, won)}.`;
  }
 
  if (reply.captured && !reply.isEnPassant()) {
    const undefended =
      new Chess(reply.before).attackers(reply.to as Square, player).length === 0;
 
    if (undefended && lost.length === 1 && lost[0] === reply.captured && won.length === 0) {
      return `It leaves the ${NAMES[reply.captured]} on ${reply.to} undefended, and ${reply.san} takes it.`;
    }
  }
 
  const forked = getForkedPieces(reply);
  if (!reply.captured && forked.some((type) => lost.includes(type))) {
    const pieces = listForked(forked);
    return `It allows ${reply.san}, which attacks ${pieces} at once and wins ${describeTrade(lost, won)}.`;
  }
 
  return `It loses ${describeTrade(lost, won)}, starting with ${reply.san}.`;
}
 
function listForked(types: string[]) {
  const unique = ["k", "q", "r", "b", "n", "p"].filter((type) => types.includes(type));
  const names = unique.map((type) => {
    const count = types.filter((other) => other === type).length;
    return count > 1 ? `${NUMBERS[count]} ${NAMES[type]}s` : `the ${NAMES[type]}`;
  });
 
  return names.length > 1
    ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
    : names[0];
}
 
function describeStanding(pawns: number) {
  const size = Math.abs(pawns);
  if (size < 0.5) return "about equal";
 
  const level = size < 1.5 ? "slightly" : size < 4 ? "clearly" : "";
  if (!level) return pawns > 0 ? "winning" : "losing";
 
  return `${level} ${pawns > 0 ? "better" : "worse"}`;
}
 
// Used when no material explains a move.
function describeChange(before: number, after: number, player: Color) {
  const name = player === "w" ? "White" : "Black";
  const from = describeStanding(before);
  const to = describeStanding(after);
 
  if (from !== to) return `${name} goes from ${from} to ${to}.`;
  if (to === "about equal") return `${name} is still about equal, but a little worse off.`;
  if (after > 0) return `${name} is still ${to}, but by less.`;
  return `${name} was already ${from}, and this makes it harder.`;
}
 
// Says in one or two sentences why a move is worse than the engine's choice.
// Everything comes from comparing the engine's line after the move with its
// line after the best move. previous is the opponent's last move.
export function explainMove(
  fen: string,
  fenAfter: string,
  move: MoveAnalysis,
  previous?: { to: string; captured: boolean } | null,
): string {
  const { After, Before, BestMoveAfter, Color: player } = move;
 
  const played = new Chess(fen).move(move.PlayedMove);
  const replies = playLine(fenAfter, After.Line);
  const best = playLine(fen, Before.Line);
  const reply = replies[0]?.san;
 
  if (After.MateIn !== null && After.MateIn > 0) {
    if (After.MateIn === 1) return `It allows checkmate with ${reply}.`;
    return `It allows mate in ${After.MateIn}, starting with ${reply}.`;
  }
 
  const missedMate =
    Before.MateIn !== null && Before.MateIn > 0 && After.MateIn === null
      ? `It misses mate in ${Before.MateIn} with ${move.BestMove}.`
      : "";
 
  if (new Chess(fenAfter).isStalemate()) {
    return `${missedMate} It is stalemate, so the game is drawn.`.trim();
  }
 
  if (missedMate) return missedMate;
 
  const sign = player === "w" ? 1 : -1;
  const before = getWhiteEvaluation(BestMoveAfter, player).pawns * sign;
  const after = getWhiteEvaluation(After, player).pawns * sign;
 
  const actual = getExchange([played, ...replies], player);
  const possible = getExchange(best, player);
 
  const difference = possible.net - actual.net;
  const fall = (before - after) * 100;
 
  if (difference >= 1 && fall >= difference * MIN_FALL) {
    if (actual.net <= -1) {
      const reason = explainLoss(replies, actual, player);
      if (reason) return reason;
    }
 
    const tookBack = (move: Move) =>
      previous?.captured && move.captured && move.to === previous.to;
 
    if (possible.net >= 1 && !tookBack(played)) {
      if (previous && tookBack(best[0])) {
        return `It does not take back on ${previous.to} with ${move.BestMove}.`;
      }
      if (possible.promoted && !played.promotion) {
        return `It misses the chance to promote a pawn, starting with ${move.BestMove}.`;
      }
      if (possible.won.length > 0 && !possible.promoted) {
        return `It misses the chance to win ${describeTrade(possible.won, possible.lost)}, starting with ${move.BestMove}.`;
      }
    }
  }
 
  return describeChange(before, after, player);
}
 