import { useRef } from "react";
import {
  formatDate,
  formatTimeControl,
  getArchiveTitle,
  getGameResult,
  getOpening,
  type ChessComGame,
} from "../chess.ts";
import RatingHistory from "../components/RatingHistory.tsx";
import { findSavedReview, type SavedReview } from "../savedReviews.ts";
 
const FILTERS = ["all", "bullet", "blitz", "rapid", "daily"];
const GAMES_PER_PAGE = 15;
 
interface GamesProps {
  player: string;
  archives: string[]; // newest first
  archive: string;
  games: ChessComGame[];
  variantCount: number;
  loading: boolean;
  error: string;
  filter: string;
  page: number;
  ratingMonths: number;
  savedReviews: SavedReview[];
  onArchive: (archive: string) => void;
  onFilter: (filter: string) => void;
  onPage: (page: number) => void;
  onRatingMonths: (months: number) => void;
  onReview: (game: ChessComGame) => void;
}
 
function Games({
  player,
  archives,
  archive,
  games,
  variantCount,
  loading,
  error,
  filter,
  page,
  ratingMonths,
  savedReviews,
  onArchive,
  onFilter,
  onPage,
  onRatingMonths,
  onReview,
}: GamesProps) {
  const list = useRef<HTMLHeadingElement>(null);
 
  function openPage(next: number) {
    onPage(next);
    list.current?.scrollIntoView();
  }
 
  const playsWhite = (game: ChessComGame) =>
    game.white.username.toLowerCase() === player.toLowerCase();
  const getResult = (game: ChessComGame) =>
    getGameResult(playsWhite(game) ? game.white.result : game.black.result);
 
  const inFilter = (name: string) =>
    name === "all" ? games : games.filter((game) => game.time_class === name);
 
  // Chess.com lists the oldest game first.
  const shownGames = inFilter(filter).toReversed();
  const pageCount = Math.ceil(shownGames.length / GAMES_PER_PAGE);
  const pageGames = shownGames.slice(
    (page - 1) * GAMES_PER_PAGE,
    page * GAMES_PER_PAGE,
  );
 
  const record = [
    { key: "win", label: "won" },
    { key: "draw", label: "drawn" },
    { key: "loss", label: "lost" },
  ].map((item) => ({
    ...item,
    count: shownGames.filter(
      (game) => getResult(game).toLowerCase() === item.key,
    ).length,
  }));
 
  const archiveIndex = archives.indexOf(archive);
  const years = [...new Set(archives.map((url) => url.split("/").at(-2)!))];
 
  return (
    <main className="games">
      <header className="games-header">
        <h1>{player}</h1>
 
        {archives.length > 0 && (
          <div className="month-picker">
            <button
              type="button"
              className="button-quiet"
              aria-label="Previous month"
              disabled={loading || archiveIndex === archives.length - 1}
              onClick={() => onArchive(archives[archiveIndex + 1])}
            >
              ‹
            </button>
 
            <select
              aria-label="Month"
              value={archive}
              onChange={(event) => onArchive(event.target.value)}
            >
              {years.map((year) => (
                <optgroup key={year} label={year}>
                  {archives
                    .filter((url) => url.split("/").at(-2) === year)
                    .map((url) => (
                      <option key={url} value={url}>
                        {getArchiveTitle(url)}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
 
            <button
              type="button"
              className="button-quiet"
              aria-label="Next month"
              disabled={loading || archiveIndex <= 0}
              onClick={() => onArchive(archives[archiveIndex - 1])}
            >
              ›
            </button>
          </div>
        )}
      </header>
 
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
 
      {loading && (
        <p className="status" role="status">
          Loading games…
        </p>
      )}
 
      {!loading && !error && (
        <>
          <div className="filters">
            {FILTERS.map((name) => {
              const count = inFilter(name).length;
              if (count === 0 && name !== "all") return null;
 
              return (
                <button
                  key={name}
                  type="button"
                  className="filter"
                  aria-pressed={filter === name}
                  onClick={() => onFilter(name)}
                >
                  {name} <span>{count}</span>
                </button>
              );
            })}
          </div>
 
          <RatingHistory
            player={player}
            archives={archives}
            archive={archive}
            games={games}
            filter={filter}
            months={ratingMonths}
            onMonths={onRatingMonths}
            onReview={(game) => onReview({ ...game, player })}
          />
 
          <h2 ref={list} className="games-title">
            Games in {getArchiveTitle(archive)}
          </h2>
 
          {shownGames.length > 0 ? (
            <div className="record">
              <div className="record-bar" aria-hidden="true">
                {record.map(
                  ({ key, count }) =>
                    count > 0 && (
                      <span
                        key={key}
                        data-result={key}
                        style={{ flexGrow: count }}
                      />
                    ),
                )}
              </div>
              <p>
                {record.map(({ key, label, count }) => (
                  <span key={key}>
                    <i data-result={key} />
                    <strong>{count}</strong> {label}
                  </span>
                ))}
              </p>
            </div>
          ) : (
            <p className="status">No games to review this month.</p>
          )}
 
          <ul className="rows">
            {pageGames.map((game) => {
              const white = playsWhite(game);
              const opponent = white ? game.black : game.white;
              const result = getResult(game);
              const saved = findSavedReview(savedReviews, game);
 
              return (
                <li key={game.url}>
                  <button
                    type="button"
                    className="row game-row"
                    onClick={() => onReview({ ...game, player })}
                  >
                    <span
                      className="result"
                      data-result={result.toLowerCase()}
                    >
                      {result}
                    </span>
                    <span className="opponent">
                      <img
                        src={`/pieces/${white ? "w" : "b"}P.svg`}
                        alt={white ? "Played White" : "Played Black"}
                        title={white ? "Played White" : "Played Black"}
                      />
                      <strong>{opponent.username}</strong>
                      <span>{opponent.rating || ""}</span>
                    </span>
                    <span className="opening">{getOpening(game.pgn)}</span>
                    <span className="time">
                      {formatTimeControl(game.time_control)}
                    </span>
                    <span className="row-date">{formatDate(game.end_time)}</span>
                    <span className="row-action">
                      {saved
                        ? `${Math.round(white ? saved.accuracy.white : saved.accuracy.black)}% accuracy`
                        : "Review"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
 
          {pageCount > 1 && (
            <nav className="pages" aria-label="Pages">
              <button
                type="button"
                className="button-quiet"
                disabled={page === 1}
                onClick={() => openPage(page - 1)}
              >
                Newer
              </button>
              <span>
                Page {page} of {pageCount}
              </span>
              <button
                type="button"
                className="button-quiet"
                disabled={page === pageCount}
                onClick={() => openPage(page + 1)}
              >
                Older
              </button>
            </nav>
          )}
 
          {variantCount > 0 && (
            <p className="status">
              {variantCount} variant {variantCount === 1 ? "game" : "games"} not
              shown. Only standard chess can be reviewed.
            </p>
          )}
        </>
      )}
    </main>
  );
}
 
export default Games;