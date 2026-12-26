import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getBoardData,
  getGameResult,
  getLineMoves,
  getOpening,
  getWhiteEvaluation,
} from "../src/chess.ts";
 
const evaluation = (Centipawns: number | null, MateIn: number | null) => ({
  BestMove: "",
  Depth: 14,
  Line: null,
  Centipawns,
  MateIn,
});
 
test("evaluations are shown from White's point of view", () => {
  // After White's move the engine scores the position for Black.
  assert.equal(getWhiteEvaluation(evaluation(-150, null), "w").label, "+1.50");
  assert.equal(getWhiteEvaluation(evaluation(-150, null), "b").label, "-1.50");
  assert.equal(getWhiteEvaluation(evaluation(0, null), "w").label, "0.00");
});
 
test("mates count as winning for the right side", () => {
  assert.deepEqual(getWhiteEvaluation(evaluation(null, -2), "w"), {
    pawns: 10,
    label: "M2",
  });
  assert.deepEqual(getWhiteEvaluation(evaluation(null, 5), "w"), {
    pawns: -10,
    label: "-M5",
  });
  assert.deepEqual(getWhiteEvaluation(evaluation(null, 0), "b"), {
    pawns: -10,
    label: "#",
  });
});
 
test("results are read from the player's side", () => {
  assert.equal(getGameResult("win"), "Win");
  assert.equal(getGameResult("resigned"), "Loss");
  assert.equal(getGameResult("stalemate"), "Draw");
});
 
test("games can start from a custom position", () => {
  const pgn =
    '[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 b - - 0 1"]\n\n1... Kd7 2. e4 *';
  const { positions, lastMoves } = getBoardData(pgn);
 
  assert.equal(positions.length, 3);
  assert.equal(positions[0].find(({ square }) => square === "e8")?.type, "k");
  assert.deepEqual(lastMoves[1], { from: "e8", to: "d7", captured: false });
});
 
const at = (pieces: { id: string; square: string }[], square: string) =>
  pieces.find((piece) => piece.square === square)?.id;
 
test("pieces keep their identity through every kind of move", () => {
  const { positions } = getBoardData(
    "1. e4 a6 2. e5 d5 3. exd6 a5 4. Nf3 a4 5. Be2 a3 6. O-O axb2 7. dxc7 bxa1=Q *",
  );
  const last = positions[positions.length - 1];
 
  assert.equal(at(positions[5], "d6"), "e2"); // captured en passant
  assert.equal(at(positions[5], "d5"), undefined);
  assert.equal(at(last, "g1"), "e1"); // castled
  assert.equal(at(last, "f1"), "h1");
  assert.equal(at(last, "a1"), "a7"); // promoted
  assert.equal(last.find(({ square }) => square === "a1")?.type, "q");
});
 
test("engine lines are played from any position", () => {
  const { fens, positions } = getBoardData("1. e4 e5 2. Nf3 *");
  const line = getLineMoves(fens[1], positions[1], ["c7c5", "g1f3", "a1a8"]);
 
  assert.deepEqual(line.map(({ san }) => san), ["c5", "Nf3"]);
  assert.deepEqual(line[0].lastMove, { from: "c7", to: "c5" });
  assert.equal(at(line[1].pieces, "f3"), "g1");
  assert.deepEqual(getLineMoves(fens[1], positions[1], null), []);
});
 
test("opening names are read from Chess.com links", () => {
  const open = (slug: string) =>
    getOpening(`[ECOUrl "https://www.chess.com/openings/${slug}"]`);
 
  assert.equal(open("Slav-Defense-4...a6-5.Bd3-dxc4"), "Slav Defense");
  assert.equal(open("Trompowsky-Attack...3.e3-e6"), "Trompowsky Attack");
  assert.equal(open("Modern-Defense-with-1-d4"), "Modern Defense");
  assert.equal(open("Undefined"), "");
  assert.equal(getOpening("1. e4 e5"), "");
});
 