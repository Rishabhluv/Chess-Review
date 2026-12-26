import { useState } from "react";
import { formatAccuracy, formatDate, type ChessComGame } from "../chess.ts";
import KnightScene from "../components/KnightScene.tsx";
import PlayerForm from "../components/PlayerForm.tsx";
import type { SavedReview } from "../savedReviews.ts";
 
const SUGGESTED_PLAYERS = ["Hikaru", "DanielNaroditsky", "GothamChess"];
const RECENT_REVIEWS = 5;
 
interface HomeProps {
  loading: boolean;
  savedReviews: SavedReview[];
  onPlayer: (username: string) => void;
  onReview: (game: ChessComGame) => void;
  onClearReviews: () => void;
}
 
function Home({
  loading,
  savedReviews,
  onPlayer,
  onReview,
  onClearReviews,
}: HomeProps) {
  const [showAll, setShowAll] = useState(false);
  const shownReviews = savedReviews.slice(
    0,
    showAll ? undefined : RECENT_REVIEWS,
  );
 
  return (
    <main className="home">
      <section className="hero">
        <div>
          <h1>See where the game turned.</h1>
          <p>
            Stockfish rates every move you played, from brilliant to blunder,
            and shows you what was better.
          </p>
 
          <PlayerForm loading={loading} onSubmit={onPlayer} />
 
          <p className="hero-options">
            Try{" "}
            {SUGGESTED_PLAYERS.map((name) => (
              <button
                key={name}
                type="button"
                className="text-button"
                onClick={() => onPlayer(name)}
              >
                {name}
              </button>
            ))}
          </p>
        </div>
 
        <KnightScene />
      </section>
 
      {savedReviews.length > 0 && (
        <section>
          <div className="section-title">
            <h2>Your reviews</h2>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                if (window.confirm("Delete all saved reviews?")) {
                  onClearReviews();
                }
              }}
            >
              Delete all
            </button>
          </div>
 
          <ul className="rows">
            {shownReviews.map(({ id, game, savedAt, accuracy }) => (
              <li key={id}>
                <button
                  type="button"
                  className="row saved-row"
                  onClick={() => onReview(game)}
                >
                  <strong>
                    {game.white.username} – {game.black.username}
                  </strong>
                  <span>
                    {formatAccuracy(accuracy.white)} –{" "}
                    {formatAccuracy(accuracy.black)}
                  </span>
                  <span className="row-date">{formatDate(savedAt / 1000)}</span>
                </button>
              </li>
            ))}
          </ul>
 
          {savedReviews.length > RECENT_REVIEWS && (
            <button
              type="button"
              className="button-quiet show-all"
              onClick={() => setShowAll(!showAll)}
            >
              {showAll ? "Show fewer" : `Show all ${savedReviews.length}`}
            </button>
          )}
        </section>
      )}
    </main>
  );
}
 
export default Home;