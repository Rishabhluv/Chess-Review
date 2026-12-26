import assert from "node:assert/strict";
import { test } from "node:test";
import { Chess } from "chess.js";
import { playLine, type EngineEvaluation } from "../src/chess.ts";
import { explainMove } from "../src/explain.ts";
 
interface Case {
  fen: string;
  played: string;
  replies: string; // the engine's line after the played move
  best: string; // its line from the position before
  before: number | { mate: number }; // both from the player's side
  after: number | { mate: number };
  previous?: { to: string; captured: boolean };
}
 
function toUci(fen: string, line: string) {
  const game = new Chess(fen);
  return line
    .split(" ")
    .filter(Boolean)
    .map((san) => {
      const { from, to, promotion = "" } = game.move(san);
      return from + to + promotion;
    });
}
 
function explain({ fen, played, replies, best, before, after, previous }: Case) {
  const game = new Chess(fen);
  const player = game.turn();
  game.move(played);
 
  // The engine scores the side to move, so the sign changes after a move.
  const evaluation = (
    value: Case["before"],
    sign: 1 | -1,
    Line: string[] | null,
  ): EngineEvaluation => ({
    BestMove: "",
    Depth: 14,
    Centipawns: typeof value === "number" ? value * sign : null,
    MateIn: typeof value === "number" ? null : value.mate * sign,
    Line,
  });
 
  return explainMove(
    fen,
    game.fen(),
    {
      MoveNumber: 1,
      Color: player,
      PlayedMove: played,
      BestMove: best.split(" ")[0],
      Before: evaluation(before, 1, toUci(fen, best)),
      BestMoveAfter: evaluation(before, -1, null),
      After: evaluation(after, -1, toUci(game.fen(), replies)),
      CentipawnLoss: 0,
      Classification: "Blunder",
    },
    previous,
  );
}
 
// Most positions come from real games analysed at depth 14.
 
test("mates are named", () => {
  assert.equal(
    explain({
      fen: "8/4R1pk/5P2/r5Pp/5K2/8/8/8 b - - 2 75",
      played: "Kg6",
      replies: "Rxg7#",
      best: "Ra4+ Ke3 Ra3+ Kf2",
      before: -488,
      after: { mate: -1 },
    }),
    "It allows checkmate with Rxg7#.",
  );
  assert.equal(
    explain({
      fen: "8/8/6Q1/4k1K1/8/8/8/8 w - - 7 77",
      played: "Qf6+",
      replies: "Kd5 Qc3",
      best: "Qd3 Ke6 Qd4 Ke7",
      before: { mate: 6 },
      after: 598,
    }),
    "It misses mate in 6 with Qd3.",
  );
});
 
test("a stalemate is explained", () => {
  assert.equal(
    explain({
      fen: "7k/8/5KQ1/8/8/8/8/8 w - - 0 1",
      played: "Kf7",
      replies: "",
      best: "Qg7#",
      before: { mate: 1 },
      after: 0,
    }),
    "It misses mate in 1 with Qg7#. It is stalemate, so the game is drawn.",
  );
});
 
test("lost pieces are named with what was won for them", () => {
  assert.equal(
    explain({
      fen: "r1bq1rk1/2p3bp/p2p2p1/3PppP1/1pP1n2P/3QB3/PP2N3/2KR1BNR b - - 0 15",
      played: "f4",
      replies: "Qxe4 Bf5 Qf3 Qe8 Bh3 e4 Qf2 Bxh3",
      best: "Nc5 Qd2 a5 Bg2 a4 Qxb4 Na6 Qa3",
      before: -55,
      after: -235,
    }),
    "It leaves the knight on e4 undefended, and Qxe4 takes it.",
  );
  assert.equal(
    explain({
      fen: "2kq3r/pb4pp/1p2B3/3p4/8/2PP2P1/P3Q2P/R5K1 b - - 0 25",
      played: "Kc7",
      replies: "Qe5+ Qd6 Qxg7+ Kc6 Qxh8 Qxe6 Qd4 Qe2",
      best: "Kb8 Rf1 Qc7 Qd2 Re8 Rf7 Qd6 Bg4",
      before: -12,
      after: -583,
    }),
    "It loses a rook and a pawn for a bishop, starting with Qe5+.",
  );
});
 
test("a fork is described", () => {
  assert.equal(
    explain({
      fen: "r2qrbk1/5ppp/8/ppnpP3/2nN1P2/P2Q4/1P3BPP/1R1NR1K1 w - - 1 23",
      played: "Qf3",
      replies: "Nd2 Qe2 Nxb1 Ne3 Nxa3 bxa3 Ne4 Nxb5",
      best: "Qe2 Ne6 Nxe6 fxe6 Ne3 Nxe3 Bxe3 Qd7",
      before: -34,
      after: -585,
    }),
    "It allows Nd2, which attacks the queen and the rook at once and wins a rook and a pawn for a knight.",
  );
});
 
test("taking back is only mentioned when it did not happen", () => {
  const position = {
    fen: "2rqrbk1/1b3ppp/ppn2n2/2Pp4/8/1P2PNN1/PB3PPP/1BRQ1RK1 b - - 0 15",
    best: "Bxc5 Qd3 g6 Rfd1 a5 h3 Qe7",
    before: -57,
    previous: { to: "c5", captured: true },
  };
 
  assert.equal(
    explain({
      ...position,
      played: "bxc5",
      replies: "Bxf6 Qxf6 Qxd5 Red8 Qc4 Nb4 Be4 Qe7",
      after: -141,
    }),
    "Black was already slightly worse, and this makes it harder.",
  );
  assert.equal(
    explain({ ...position, played: "h6", replies: "cxb6", after: -250 }),
    "It does not take back on c5 with Bxc5.",
  );
});
 
test("material is not blamed when the evaluation barely moves", () => {
  assert.equal(
    explain({
      fen: "r2q1rk1/2p3bp/p2p2p1/3PpbP1/1pP4P/4pN2/PP2N1Q1/2KR1B1R b - - 1 18",
      played: "c6",
      replies: "Ng3 Qa5 Nxf5 Qxa2 Nxe3 Rxf3 Qxf3 e4",
      best: "Qd7 Ng3 Qa4 Nxf5 Rxf5 Qc2 Qxc2+ Kxc2",
      before: 397,
      after: 257,
    }),
    "Black is still clearly better, but by less.",
  );
});
 
test("a line that cannot be replayed keeps its legal start", () => {
  const { length } = playLine(new Chess().fen(), ["e2e4", "e2e4"]);
  assert.equal(length, 1);
});