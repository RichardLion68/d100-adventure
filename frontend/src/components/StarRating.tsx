import { useState, useCallback, useEffect } from "react";

interface StarRatingProps {
  /** Total number of stars to display */
  totalStars?: number;
  /** How many stars should be shaded on initial render */
  initialShaded?: number;
  /** Optional label shown above the stars */
  label?: string;
  /** Callback when star count changes */
  onChange?: (count: number) => void;
  /** Compact mode for tight spaces */
  compact?: boolean;
  /** Color theme for the stars */
  color?: string;
}

export default function StarRating({
  totalStars = 5,
  initialShaded = 0,
  label,
  onChange,
  compact = false,
  color = "#b8860b",
}: StarRatingProps) {
  const clampedInitial = Math.min(Math.max(0, initialShaded), totalStars);
  const [shaded, setShaded] = useState(clampedInitial);

  useEffect(() => {
    setShaded(clampedInitial);
  }, [clampedInitial]);

  const shade = useCallback(() => {
    const newShaded = Math.min(shaded + 1, totalStars);
    setShaded(newShaded);
    onChange?.(newShaded);
  }, [shaded, totalStars, onChange]);

  const reset = useCallback(() => {
    setShaded(clampedInitial);
    onChange?.(clampedInitial);
  }, [clampedInitial, onChange]);

  const starSize = compact ? 14 : 18;
  const gap = compact ? 4 : 6;

  return (
    <div
      className="star-rating-wrapper"
      style={{
        display: "inline-flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: compact ? "4px" : "8px",
        padding: compact ? "2px 4px" : "4px 8px",
        background: "var(--surface-raised)",
        border: "1px solid var(--border-light)",
        borderRadius: "6px",
        position: "relative",
      }}
    >
      {label && (
        <p
          style={{
            fontSize: compact ? "0.7rem" : "0.8rem",
            color: "var(--text-secondary)",
            letterSpacing: "0.04em",
            textTransform: "uppercase",
            fontWeight: 600,
            margin: 0,
          }}
        >
          {label}
        </p>
      )}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: compact ? "4px" : "8px",
        }}
      >
        <button
          style={{
            background: "transparent",
            border: "none",
            cursor: shaded >= totalStars ? "not-allowed" : "pointer",
            padding: "0 2px",
            fontSize: compact ? "1rem" : "1.2rem",
            fontWeight: 700,
            color: color,
            opacity: shaded >= totalStars ? 0.25 : 1,
            lineHeight: 1,
            transition: "opacity 0.15s ease, transform 0.1s ease",
          }}
          onClick={shade}
          disabled={shaded >= totalStars}
          aria-label="Shade one more star"
          onMouseDown={(e) => (e.currentTarget.style.transform = "scale(0.9)")}
          onMouseUp={(e) => (e.currentTarget.style.transform = "scale(1)")}
          onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
        >
          +
        </button>

        <div
          style={{
            display: "flex",
            gap: `${gap}px`,
            alignItems: "center",
          }}
          role="img"
          aria-label={`${shaded} out of ${totalStars} stars`}
        >
          {Array.from({ length: totalStars }, (_, i) => (
            <StarIcon
              key={i}
              filled={i < shaded}
              size={starSize}
              color={color}
            />
          ))}
        </div>

        <button
          style={{
            background: "transparent",
            border: "none",
            cursor: shaded === clampedInitial ? "not-allowed" : "pointer",
            padding: "0 2px",
            fontSize: compact ? "0.8rem" : "0.9rem",
            color: "var(--text-secondary)",
            opacity: shaded === clampedInitial ? 0.25 : 0.6,
            lineHeight: 1,
            transition: "opacity 0.15s ease",
          }}
          onClick={reset}
          disabled={shaded === clampedInitial}
          aria-label="Reset stars to initial value"
        >
          ↺
        </button>
      </div>
    </div>
  );
}

function StarIcon({
  filled,
  size,
  color,
}: {
  filled: boolean;
  size: number;
  color: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{
        transition: "transform 0.15s ease, filter 0.2s ease",
        filter: filled ? `drop-shadow(0 0 3px ${color}80)` : "none",
      }}
    >
      <polygon
        points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"
        fill={filled ? color : "transparent"}
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
        opacity={filled ? 1 : 0.25}
      />
    </svg>
  );
}
