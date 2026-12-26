import type { ChessComGame, GameAnalysis } from "./chess.ts";
 
// Reviews are kept in this browser only. Change the version whenever saved
// analyses stop matching what the backend would produce.
const PREFIX = "gambit:v1:";
const INDEX_KEY = `${PREFIX}index`;
const MAX_REVIEWS = 50;
 
export interface SavedReview {
  id: string;
  game: ChessComGame;
  savedAt: number;
  accuracy: { white: number; black: number };
}
 
function getReviewId(game: ChessComGame) {
  if (game.url) return game.url;
 
  let hash = 0;
  for (const character of game.pgn) {
    hash = (Math.imul(hash, 31) + character.charCodeAt(0)) | 0;
  }
 
  return `pgn:${hash}`;
}
 
export function findSavedReview(reviews: SavedReview[], game: ChessComGame) {
  const id = getReviewId(game);
 
  return reviews.find(
    (review) => review.id === id && review.game.pgn === game.pgn,
  );
}
 
export function listSavedReviews(): SavedReview[] {
  try {
    return JSON.parse(localStorage.getItem(INDEX_KEY) ?? "[]");
  } catch {
    return [];
  }
}
 
export function loadSavedAnalysis(review: SavedReview): GameAnalysis | null {
  try {
    const analysis: GameAnalysis | null = JSON.parse(
      localStorage.getItem(PREFIX + review.id) ?? "null",
    );
 
    // Reviews saved before engine lines were kept have to be analysed again.
    return analysis?.moves[0]?.Before.Line ? analysis : null;
  } catch {
    return null;
  }
}
 
// Saves a review and returns the updated list, newest first. The oldest
// reviews are dropped when there are too many or storage is full.
export function saveReview(
  game: ChessComGame,
  analysis: GameAnalysis,
): SavedReview[] {
  const id = getReviewId(game);
  const { white, black } = analysis.statistics;
 
  const reviews = [
    {
      id,
      game,
      savedAt: Date.now(),
      accuracy: { white: white.accuracy, black: black.accuracy },
    },
    ...listSavedReviews().filter((review) => review.id !== id),
  ];
 
  try {
    for (const review of reviews.splice(MAX_REVIEWS)) {
      localStorage.removeItem(PREFIX + review.id);
    }
 
    while (reviews.length > 0) {
      try {
        localStorage.setItem(PREFIX + id, JSON.stringify(analysis));
        localStorage.setItem(INDEX_KEY, JSON.stringify(reviews));
        break;
      } catch {
        localStorage.removeItem(PREFIX + reviews.pop()!.id);
      }
    }
  } catch {
    // Storage is unavailable, so nothing can be saved.
    return [];
  }
 
  return reviews;
}
 
export function clearSavedReviews() {
  for (const review of listSavedReviews()) {
    localStorage.removeItem(PREFIX + review.id);
  }
 
  localStorage.removeItem(INDEX_KEY);
}
 