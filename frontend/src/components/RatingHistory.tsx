import { useMemo } from "react";
import type { ChessComGame } from "../chess.ts";
import { getDailyPoints, getRatingSeries, isBusy } from "../ratings.ts";
import { usePastGames } from "../usePastGames.ts";
import RatingGraph from "./RatingGraph.tsx";
 
const RANGES = [1, 3, 12]; // months
 
interface RatingHistoryProps {
  player: string;
  archives: string[]; // newest first
  archive: string;
  games: ChessComGame[]; // the selected month
  filter: string;
  months: number;
  onMonths: (months: number) => void;
  onReview: (game: ChessComGame) => void;
}
 
function RatingHistory({
  player,
  archives,
  archive,
  games,
  filter,
  months,
  onMonths,
  onReview,
}: RatingHistoryProps) {
  const past = usePastGames(player, archives, archive, games, months);
 
  // Ratings are too far apart to share a scale, so only one is shown: the
  // chosen time control, or the most played when all are chosen.
  const shown = useMemo(
    () =>
      getRatingSeries(past.games, player)
        .filter(({ timeClass }) => filter === "all" || filter === timeClass)
        .toSorted((a, b) => b.points.length - a.points.length)[0],
    [past.games, player, filter],
  );
  const daily = shown !== undefined && isBusy(shown.points);
 
  return (
    <section aria-labelledby="rating-title">
      <div className="rating-header">
        <h2 id="rating-title">
          {shown ? `${shown.timeClass} rating` : "Rating"}
        </h2>
 
        <div className="ranges" role="group" aria-label="Range">
          {RANGES.map((range) => (
            <button
              key={range}
              type="button"
              aria-pressed={months === range}
              onClick={() => onMonths(range)}
            >
              {range === 1 ? "1 month" : `${range} months`}
            </button>
          ))}
        </div>
      </div>
 
      {past.error ? (
        <p className="error past-error" role="alert">
          {past.error}{" "}
          <button type="button" onClick={past.retry}>
            Try again
          </button>
        </p>
      ) : (
        !past.ready && (
          <p className="rating-note" role="status">
            Loading earlier months, {past.done} of {past.total}…
          </p>
        )
      )}
 
      {shown ? (
        <div className={past.ready ? "" : "waiting"}>
          <RatingGraph
            key={shown.timeClass}
            series={{
              timeClass: shown.timeClass,
              points: daily ? getDailyPoints(shown.points) : shown.points,
            }}
            player={player}
            onReview={onReview}
          />
 
          {daily && (
            <p className="rating-note">
              Shows the rating at the end of each day played.
            </p>
          )}
        </div>
      ) : (
        <p className="rating-note">No rated games in this period.</p>
      )}
    </section>
  );
}
 
export default RatingHistory;