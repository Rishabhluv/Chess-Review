import assert from "node:assert/strict";
import { test } from "node:test";
import type { ChessComGame } from "../src/chess.ts";
import {
  getArchivesInRange,
  getDailyPoints,
  getDateTicks,
  getRatingSeries,
  getRatingTicks,
  isBusy,
} from "../src/ratings.ts";
 
const at = (day: number, hour: number) =>
  new Date(2026, 0, day, hour).getTime() / 1000;
 
const game = (
  end_time: number,
  rating: number,
  options: Partial<ChessComGame> & { black?: boolean } = {},
) => {
  const me = { username: "Me", rating, result: "win" };
  const other = { username: "Other", rating: 1, result: "resigned" };
 
  return {
    end_time,
    rated: true,
    time_class: "blitz",
    ...options,
    white: options.black ? other : me,
    black: options.black ? me : other,
  } as ChessComGame;
};
 
test("ratings follow the player whatever colour they had", () => {
  const [blitz] = getRatingSeries(
    [game(at(2, 9), 1510, { black: true as never }), game(at(1, 9), 1500)],
    "me",
  );
 
  assert.deepEqual(blitz.points.map((point) => point.rating), [1500, 1510]);
});
 
test("time classes are separate and unrated games are ignored", () => {
  const series = getRatingSeries(
    [
      game(at(1, 9), 1500),
      game(at(1, 10), 1200, { time_class: "bullet" }),
      game(at(1, 11), 1800, { time_class: "rapid", rated: false }),
    ],
    "Me",
  );
 
  assert.deepEqual(series.map((item) => item.timeClass), ["bullet", "blitz"]);
});
 
test("daily points keep the last game of each day", () => {
  const [blitz] = getRatingSeries(
    [game(at(1, 9), 1500), game(at(1, 20), 1520), game(at(2, 9), 1511)],
    "Me",
  );
 
  assert.deepEqual(
    getDailyPoints(blitz.points).map((point) => point.rating),
    [1520, 1511],
  );
});
 
test("only busy periods are shown day by day", () => {
  const play = (days: number, perDay: number) =>
    getRatingSeries(
      Array.from({ length: days * perDay }, (_, i) =>
        game(at(1 + Math.floor(i / perDay), 1 + (i % perDay)), 1500),
      ),
      "Me",
    )[0].points;
 
  assert.equal(isBusy(play(10, 10)), true);
  assert.equal(isBusy(play(10, 2)), false);
  assert.equal(isBusy(play(3, 20)), false);
});
 
test("ranges use calendar months across years", () => {
  const archives = ["2026/02", "2026/01", "2025/11", "2025/10"].map(
    (month) => `https://api.chess.com/pub/player/me/games/${month}`,
  );
 
  // November is three months before February, so it is outside the range.
  assert.deepEqual(
    getArchivesInRange(archives, archives[0], 3),
    archives.slice(0, 2),
  );
  assert.deepEqual(getArchivesInRange(archives, archives[1], 1), [archives[1]]);
});
 
test("rating ticks are round and cover the range", () => {
  assert.deepEqual(getRatingTicks(1487, 1612), [1450, 1500, 1550, 1600, 1650]);
  assert.deepEqual(getRatingTicks(1500, 1500), [1500, 1505]);
});
 
test("date ticks are weekly for a month and monthly for longer", () => {
  assert.equal(getDateTicks(at(1, 0), at(31, 0)).length, 5);
  assert.equal(getDateTicks(at(1, 0), at(100, 0)).length, 4);
});
 