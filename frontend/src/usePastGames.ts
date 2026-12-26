import { useEffect, useMemo, useState } from "react";
import { fetchPastMonth } from "./api.ts";
import type { ChessComGame } from "./chess.ts";
import { getArchivesInRange } from "./ratings.ts";
 
// Adds the months before the selected one to its games. Until they have
// loaded, only the selected month's games are returned.
export function usePastGames(
  player: string,
  archives: string[], // newest first
  archive: string,
  games: ChessComGame[], // the selected month
  months: number,
) {
  const [older, setOlder] = useState<{ key: string; games: ChessComGame[] }>({
    key: "",
    games: [],
  });
  const [progress, setProgress] = useState({ key: "", done: 0 });
  const [failure, setFailure] = useState({ key: "", message: "" });
  const [attempt, setAttempt] = useState(0);
 
  // The selected month is already loaded. The key names the others.
  const urls = getArchivesInRange(archives, archive, months).filter(
    (url) => url !== archive,
  );
  const key = urls.join(" ");
  const ready = older.key === key;
 
  useEffect(() => {
    let cancelled = false;
 
    async function load() {
      const loaded: ChessComGame[] = [];
 
      // Chess.com asks for one request at a time.
      for (const [index, url] of key.split(" ").filter(Boolean).entries()) {
        loaded.push(...(await fetchPastMonth(player, url)));
        if (cancelled) return;
        setProgress({ key, done: index + 1 });
      }
 
      setOlder({ key, games: loaded });
    }
 
    load().catch((err: unknown) => {
      if (cancelled) return;
      setFailure({
        key: `${key}#${attempt}`,
        message:
          err instanceof Error ? err.message : "Older games did not load.",
      });
    });
 
    return () => {
      cancelled = true;
    };
  }, [key, player, attempt]);
 
  const allGames = useMemo(
    () => (ready ? [...older.games, ...games] : games),
    [ready, older, games],
  );
 
  return {
    games: allGames,
    ready,
    done: progress.key === key ? progress.done : 0,
    total: urls.length,
    error: failure.key === `${key}#${attempt}` ? failure.message : "",
    retry: () => setAttempt(attempt + 1),
  };
}