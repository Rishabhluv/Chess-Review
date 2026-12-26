import {
  isStandardGame,
  type ChessComGame,
  type GameAnalysis,
} from "./chess.ts";
 
const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8080";
 
export interface AnalysisProgress {
  done: number;
  total: number;
}
 
type AnalysisMessage =
  | ({ type: "progress" } & AnalysisProgress)
  | { type: "result"; analysis: GameAnalysis }
  | { type: "error"; error: string };
 
async function request(path: string, init?: RequestInit) {
  let response: Response;
 
  try {
    response = await fetch(`${API_BASE}/api/v1${path}`, init);
  } catch (err) {
    if (init?.signal?.aborted) throw err;
    throw new Error("Could not reach the server. Is the backend running?", {
      cause: err,
    });
  }
 
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || "The server returned an error.");
  }
 
  return response;
}
 
export async function fetchArchiveUrls(username: string): Promise<string[]> {
  const response = await request(
    `/chesscom/${encodeURIComponent(username)}/archives`,
  );
 
  return (await response.json()).archives ?? [];
}
 
export async function fetchMonthGames(
  username: string,
  year: string,
  month: string,
): Promise<ChessComGame[]> {
  const response = await request(
    `/chesscom/${encodeURIComponent(username)}/games/${year}/${month}`,
  );
 
  return (await response.json()).games ?? [];
}
 
const pastMonths = new Map<string, ChessComGame[]>();
 
// Loads the standard games of a finished month. These never change, so they
// are only requested once.
export async function fetchPastMonth(username: string, archive: string) {
  const cached = pastMonths.get(archive);
  if (cached) return cached;
 
  const [year, month] = archive.split("/").slice(-2);
  const games = (await fetchMonthGames(username, year, month)).filter(
    isStandardGame,
  );
 
  pastMonths.set(archive, games);
  return games;
}
 
// The server streams one JSON message per line: progress, then the result.
export async function analyzeGame(
  pgn: string,
  signal: AbortSignal,
  onProgress: (progress: AnalysisProgress) => void,
): Promise<GameAnalysis> {
  const response = await request("/games/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pgn }),
    signal,
  });
 
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
 
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
 
    const lines = (buffer + value).split("\n");
    buffer = lines.pop() ?? "";
 
    for (const line of lines) {
      const message: AnalysisMessage = JSON.parse(line);
 
      if (message.type === "progress") onProgress(message);
      if (message.type === "result") return message.analysis;
      if (message.type === "error") throw new Error(message.error);
    }
  }
 
  throw new Error("The analysis stopped before it finished.");
}
 