import type { ChessComGame } from "./chess.ts";
 
// Each time class has its own Chess.com rating, so each gets its own line.
export const TIME_CLASSES = ["bullet", "blitz", "rapid", "daily"] as const;
 
export type TimeClass = (typeof TIME_CLASSES)[number];
 
export interface RatingPoint {
  time: number; // seconds
  rating: number;
  game: ChessComGame;
}
 
export interface RatingSeries {
  timeClass: TimeClass;
  points: RatingPoint[];
}
 
export function formatChange(change: number) {
  if (change === 0) return "";
  return change > 0 ? `▲ ${change}` : `▼ ${-change}`;
}
 
// Returns the player's rating after each rated game, oldest first.
export function getRatingSeries(
  games: ChessComGame[],
  player: string,
): RatingSeries[] {
  const name = player.toLowerCase();
  const rated = games
    .filter((game) => game.rated)
    .toSorted((a, b) => a.end_time - b.end_time);
 
  return TIME_CLASSES.map((timeClass) => {
    const points = rated
      .filter((game) => game.time_class === timeClass)
      .map((game) => ({
        time: game.end_time,
        rating:
          game.white.username.toLowerCase() === name
            ? game.white.rating
            : game.black.rating,
        game,
      }));
 
    return { timeClass, points };
  }).filter(({ points }) => points.length > 0);
}
 
// Keeps only the last game of each day.
export function getDailyPoints(points: RatingPoint[]) {
  const day = (point?: RatingPoint) =>
    point && new Date(point.time * 1000).toDateString();
 
  return points.filter((point, i) => day(point) !== day(points[i + 1]));
}
 
// Many games in a day draw as one spike, so a busy period shows one point per
// day. Fewer games, or only a few days of them, are shown game by game.
export function isBusy(points: RatingPoint[]) {
  return points.length > 40 && getDailyPoints(points).length > 4;
}
 
// Returns the archives in the given number of calendar months that end with
// the selected one, newest first. Months without games have no archive.
export function getArchivesInRange(
  archives: string[],
  selected: string,
  months: number,
) {
  const monthNumber = (url: string) => {
    const [year, month] = url.split("/").slice(-2).map(Number);
    return year * 12 + month;
  };
 
  const last = monthNumber(selected);
 
  return archives.filter((url) => {
    const month = monthNumber(url);
    return month <= last && month > last - months;
  });
}
 
// Returns three to six round numbers that cover the ratings.
export function getRatingTicks(low: number, high: number) {
  const step =
    [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(
      (size) => (high - low) / size <= 4,
    ) ?? 1000;
 
  const first = Math.floor(low / step);
  const last = Math.max(Math.ceil(high / step), first + 1);
 
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}
 
// Returns the start of every month, or of every week when the range is
// short, as times in seconds.
export function getDateTicks(start: number, end: number) {
  const weekly = end - start < 45 * 86400;
  const date = new Date(start * 1000);
  date.setHours(0, 0, 0, 0);
  if (!weekly) date.setDate(1);
 
  const ticks: number[] = [];
  while (date.getTime() / 1000 <= end) {
    const time = date.getTime() / 1000;
    if (time >= start) ticks.push(time);
 
    if (weekly) date.setDate(date.getDate() + 7);
    else date.setMonth(date.getMonth() + 1);
  }
 
  return ticks;
}