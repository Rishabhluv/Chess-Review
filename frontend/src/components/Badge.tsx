import type { ReactNode } from "react";
import type { Rating } from "../chess.ts";
 
const path = (d: string) => <path d={d} fill="currentColor" />;
const text = (value: string) => (
  <text x="12" y="17" textAnchor="middle" fontSize="14" fontWeight="800">
    {value}
  </text>
);
 
const SYMBOLS: Record<Rating["key"], ReactNode> = {
  brilliant: text("!!"),
  great: text("!"),
  book: path(
    "M6 6.5c2-.8 4-.6 5.4.5v10.6c-1.5-1-3.4-1.2-5.4-.5zM18 6.5c-2-.8-4-.6-5.4.5v10.6c1.5-1 3.4-1.2 5.4-.5z",
  ),
  best: path(
    "M12 5l2.06 4.45 4.86.58-3.59 3.33.95 4.8L12 15.77l-4.28 2.39.95-4.8-3.59-3.33 4.86-.58z",
  ),
  excellent: path(
    "M6 11h2.5v7H6zM9.5 11.3l3-5.8c1.2 0 1.9.9 1.7 2.1L13.8 10h3.4c.9 0 1.5.8 1.3 1.7l-1.1 5c-.2.8-.8 1.3-1.6 1.3H9.5z",
  ),
  good: path("M10.3 17.3l-4.6-4.6 1.7-1.7 2.9 2.9 6.3-6.3 1.7 1.7z"),
  inaccuracy: text("?!"),
  mistake: text("?"),
  miss: path(
    "M8.2 6.5L12 10.3l3.8-3.8 1.7 1.7L13.7 12l3.8 3.8-1.7 1.7L12 13.7l-3.8 3.8-1.7-1.7L10.3 12 6.5 8.2z",
  ),
  blunder: text("??"),
};
 
// The coloured symbol for a move rating. Pass a title when no text next to
// the badge names the rating.
function Badge({ rating, title }: { rating: Rating; title?: string }) {
  return (
    <svg
      className="badge"
      data-rating={rating.key}
      viewBox="0 0 24 24"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <circle cx="12" cy="12" r="12" className="badge-fill" />
      {SYMBOLS[rating.key]}
    </svg>
  );
}
 
export default Badge;