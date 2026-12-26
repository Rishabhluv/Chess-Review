import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { formatDate, type ChessComGame } from "../chess.ts";
import {
  getDateTicks,
  getRatingTicks,
  formatChange,
  type RatingPoint,
  type RatingSeries,
} from "../ratings.ts";
 
const HEIGHT = 260;
const MARGIN = { top: 12, right: 14, bottom: 30, left: 48 };
 
interface RatingGraphProps {
  series: RatingSeries; // with at least one point
  player: string;
  onReview: (game: ChessComGame) => void;
}
 
function formatTick(time: number, monthly: boolean) {
  return new Date(time * 1000).toLocaleDateString("en-IN", {
    day: monthly ? undefined : "numeric",
    month: "short",
  });
}
 
function RatingGraph({ series, player, onReview }: RatingGraphProps) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  const [active, setActive] = useState<RatingPoint | null>(null);
 
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(container.current!);
    return () => observer.disconnect();
  }, []);
 
  const { timeClass, points } = series;
  const ratings = points.map((point) => point.rating);
 
  const start = points[0].time;
  const end = Math.max(points[points.length - 1].time, start + 3600);
  // Avoids spreading, which fails on very long lists.
  const low = ratings.reduce((a, b) => Math.min(a, b));
  const high = ratings.reduce((a, b) => Math.max(a, b));
  const ratingTicks = getRatingTicks(low, high);
  const bottom = ratingTicks[0];
  const top = ratingTicks[ratingTicks.length - 1];
 
  const plotWidth = Math.max(1, width - MARGIN.left - MARGIN.right);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const x = (time: number) =>
    MARGIN.left + ((time - start) / (end - start)) * plotWidth;
  const y = (rating: number) =>
    MARGIN.top + ((top - rating) / (top - bottom)) * plotHeight;
 
  // Leaves at least 60px for each date.
  const monthly = end - start >= 45 * 86400;
  const allDates = getDateTicks(start, end);
  const every = Math.ceil((allDates.length * 60) / plotWidth);
  const dates = allDates.filter((_, index) => index % every === 0);
 
  // The pointer only has to be closest in time, never on the line itself.
  function findPoint(event: MouseEvent) {
    const px = event.clientX - container.current!.getBoundingClientRect().left;
 
    return points.reduce((best, point) =>
      Math.abs(x(point.time) - px) < Math.abs(x(best.time) - px) ? point : best,
    );
  }
 
  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter" && active) {
      onReview(active.game);
      return;
    }
 
    const step =
      event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (step === 0) return;
 
    event.preventDefault();
    const index = active ? points.indexOf(active) + step : points.length - 1;
    setActive(points[Math.max(0, Math.min(points.length - 1, index))]);
  }
 
  const previous = active && points[points.indexOf(active) - 1];
  const change = active && previous ? active.rating - previous.rating : 0;
  const last = points[points.length - 1];
  const line = points
    .map((point) => `${x(point.time)},${y(point.rating)}`)
    .join(" ");
  const opponent =
    active &&
    (active.game.white.username.toLowerCase() === player.toLowerCase()
      ? active.game.black
      : active.game.white);
 
  return (
    <div
      ref={container}
      className="rating-graph"
      data-time-class={timeClass}
      role="group"
      tabIndex={0}
      aria-label={`${timeClass} rating graph. Use the left and right arrow keys to move between games and Enter to review one.`}
      onKeyDown={handleKeyDown}
      onBlur={() => setActive(null)}
      onPointerMove={(event) => {
        if (event.pointerType !== "touch") setActive(findPoint(event));
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "touch") setActive(null);
      }}
      onClick={(event) => {
        const point = findPoint(event);
        const touch =
          event.nativeEvent instanceof PointerEvent &&
          event.nativeEvent.pointerType === "touch";
 
        // The first tap shows a game and the second one opens it.
        if (touch && point !== active) setActive(point);
        else onReview(point.game);
      }}
    >
      <svg width={width} height={HEIGHT} aria-hidden="true">
        {ratingTicks.map((rating) => (
          <g key={rating}>
            <line
              className="grid-line"
              x1={MARGIN.left}
              x2={width - MARGIN.right}
              y1={y(rating)}
              y2={y(rating)}
            />
            <text x={MARGIN.left - 10} y={y(rating) + 5} textAnchor="end">
              {rating}
            </text>
          </g>
        ))}
 
        {dates.map((time) => (
          <text
            key={time}
            x={Math.max(MARGIN.left + 16, Math.min(width - 24, x(time)))}
            y={HEIGHT - 8}
            textAnchor="middle"
          >
            {formatTick(time, monthly)}
          </text>
        ))}
 
        {active && (
          <line
            className="crosshair"
            x1={x(active.time)}
            x2={x(active.time)}
            y1={MARGIN.top}
            y2={HEIGHT - MARGIN.bottom}
          />
        )}
 
        <polygon
          className="rating-area"
          points={`${x(points[0].time)},${y(bottom)} ${line} ${x(last.time)},${y(bottom)}`}
        />
        <polyline className="rating-line" points={line} />
        <circle
          className="rating-dot"
          cx={x(last.time)}
          cy={y(last.rating)}
          r="4"
        />
 
        {active && (
          <circle
            className="rating-dot"
            cx={x(active.time)}
            cy={y(active.rating)}
            r="6"
          />
        )}
      </svg>
 
      {active && opponent && (
        <div
          className="rating-tooltip"
          role="status"
          // Sits in the half of the graph that the point is not in.
          style={{
            ...(x(active.time) > width / 2
              ? { right: width - x(active.time) + 14 }
              : { left: x(active.time) + 14 }),
            ...(y(active.rating) < HEIGHT / 2
              ? { bottom: MARGIN.bottom + 6 }
              : { top: MARGIN.top }),
          }}
        >
          <p>
            <strong>{active.rating}</strong> {formatChange(change)}
          </p>
          <span>{formatDate(active.time)}</span>
          <span>Review game vs {opponent.username}</span>
        </div>
      )}
    </div>
  );
}
 
export default RatingGraph;