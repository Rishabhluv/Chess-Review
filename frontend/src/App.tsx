import { useLayoutEffect, useRef, useState } from "react";
import {
  analyzeGame,
  fetchArchiveUrls,
  fetchMonthGames,
  type AnalysisProgress,
} from "./api.ts";
import {
  isStandardGame,
  type ChessComGame,
  type GameAnalysis,
} from "./chess.ts";
import PlayerForm from "./components/PlayerForm.tsx";
import {
  clearSavedReviews,
  findSavedReview,
  listSavedReviews,
  loadSavedAnalysis,
  saveReview,
} from "./savedReviews.ts";
import Games from "./screens/Games.tsx";
import Home from "./screens/Home.tsx";
import Review from "./screens/Review.tsx";
import "./App.css";
 
const getMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong.";
 
function App() {
  const [screen, setScreen] = useState<"home" | "games" | "review">("home");
 
  const [player, setPlayer] = useState("");
  const [archives, setArchives] = useState<string[]>([]);
  const [archive, setArchive] = useState("");
  const [games, setGames] = useState<ChessComGame[]>([]);
  const [variantCount, setVariantCount] = useState(0);
  const [gamesLoading, setGamesLoading] = useState(false);
  const [gamesError, setGamesError] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [ratingMonths, setRatingMonths] = useState(1);
  const gamesRequest = useRef(0);
 
  const [game, setGame] = useState<ChessComGame | null>(null);
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null);
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  const [analysisError, setAnalysisError] = useState("");
  const [reviewCount, setReviewCount] = useState(0);
  const [savedReviews, setSavedReviews] = useState(listSavedReviews);
  const analysisRequest = useRef<AbortController | null>(null);
 
  // Leaving a review goes back to the same place in the list of games.
  const gamesScroll = useRef(0);
  useLayoutEffect(() => {
    if (screen === "games") {
      window.scrollTo({ top: gamesScroll.current, behavior: "instant" });
    }
  }, [screen]);
 
  // Runs a games request, ignoring its outcome if a newer one has started.
  async function loadGames(load: (isCurrent: () => boolean) => Promise<void>) {
    const request = ++gamesRequest.current;
    const isCurrent = () => request === gamesRequest.current;
 
    setGames([]);
    setVariantCount(0);
    setFilter("all");
    setPage(1);
    setGamesError("");
    setGamesLoading(true);
 
    try {
      await load(isCurrent);
    } catch (error) {
      if (isCurrent()) setGamesError(getMessage(error));
    } finally {
      if (isCurrent()) setGamesLoading(false);
    }
  }
 
  async function loadMonth(
    username: string,
    url: string,
    isCurrent: () => boolean,
  ) {
    setArchive(url);
 
    const [year, month] = url.split("/").slice(-2);
    const allGames = await fetchMonthGames(username, year, month);
    if (!isCurrent()) return;
 
    const standardGames = allGames.filter(isStandardGame);
 
    setGames(standardGames);
    setVariantCount(allGames.length - standardGames.length);
  }
 
  function openPlayer(username: string) {
    gamesScroll.current = 0;
    window.scrollTo({ top: 0, behavior: "instant" });
    setPlayer(username);
    setArchives([]);
    setArchive("");
    setScreen("games");
 
    void loadGames(async (isCurrent) => {
      const urls = (await fetchArchiveUrls(username)).toReversed();
      if (!isCurrent()) return;
      if (urls.length === 0) throw new Error("This player has no games yet.");
 
      setArchives(urls);
      await loadMonth(username, urls[0], isCurrent);
    });
  }
 
  async function reviewGame(nextGame: ChessComGame) {
    // Opening another game cancels the previous analysis.
    analysisRequest.current?.abort();
    const request = new AbortController();
    analysisRequest.current = request;
 
    const saved = findSavedReview(savedReviews, nextGame);
    const savedAnalysis = saved ? loadSavedAnalysis(saved) : null;
 
    if (screen === "games") gamesScroll.current = window.scrollY;
 
    setGame(nextGame);
    setAnalysis(savedAnalysis);
    setProgress(null);
    setAnalysisError("");
    setReviewCount((count) => count + 1);
    setScreen("review");
    window.scrollTo({ top: 0, behavior: "instant" });
 
    if (savedAnalysis) return;
 
    try {
      const result = await analyzeGame(
        nextGame.pgn,
        request.signal,
        setProgress,
      );
 
      setAnalysis(result);
      setSavedReviews(saveReview(nextGame, result));
    } catch (error) {
      if (!request.signal.aborted) setAnalysisError(getMessage(error));
    }
  }
 
  return (
    <>
      <header className="top-bar">
        <button type="button" className="brand" onClick={() => setScreen("home")}>
          <img src="/pieces/wN.svg" alt="" />
          Gambit
        </button>
 
        {screen === "review" && player && (
          <button
            type="button"
            className="button-quiet back"
            onClick={() => setScreen("games")}
          >
            ‹ Back to games
          </button>
        )}
 
        {screen !== "home" && (
          <PlayerForm
            loading={gamesLoading}
            onSubmit={openPlayer}
            label="Go"
          />
        )}
      </header>
 
      {screen === "home" && (
        <Home
          loading={gamesLoading}
          savedReviews={savedReviews}
          onPlayer={openPlayer}
          onReview={reviewGame}
          onClearReviews={() => {
            clearSavedReviews();
            setSavedReviews([]);
          }}
        />
      )}
 
      {screen === "games" && (
        <Games
          player={player}
          archives={archives}
          archive={archive}
          games={games}
          variantCount={variantCount}
          loading={gamesLoading}
          error={gamesError}
          filter={filter}
          page={page}
          ratingMonths={ratingMonths}
          savedReviews={savedReviews}
          onArchive={(url) =>
            loadGames((isCurrent) => loadMonth(player, url, isCurrent))
          }
          onFilter={(name) => {
            setFilter(name);
            setPage(1);
          }}
          onPage={setPage}
          onRatingMonths={setRatingMonths}
          onReview={reviewGame}
        />
      )}
 
      {screen === "review" && game && (
        <Review
          key={reviewCount}
          game={game}
          analysis={analysis}
          progress={progress}
          error={analysisError}
          onRetry={() => reviewGame(game)}
        />
      )}
    </>
  );
}
 
export default App;