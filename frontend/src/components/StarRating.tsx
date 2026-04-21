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
}

export default function StarRating({
  totalStars = 5,
  initialShaded = 0,
  label,
  onChange,
}: StarRatingProps) {
  const clampedInitial = Math.min(Math.max(0, initialShaded), totalStars);
  const [shaded, setShaded] = useState(clampedInitial);

  // Update shaded state when initialShaded prop changes (e.g., when loading a different adventurer)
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

  return (
    <div className="star-rating-wrapper">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Playfair+Display:wght@700&display=swap');

        .star-rating-wrapper {
          --gold:       #e8b84b;
          --gold-glow:  #f5d07a;
          --surface:    #1a1814;
          --border:     #2e2b24;
          --text:       #d4c9a8;

          font-family: 'DM Mono', monospace;
          display: inline-flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 12px;
          padding: 4px 6px;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 4px;
          position: relative;
          overflow: hidden;
        }

        .star-rating-wrapper::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0;
          height: 2px;
          background: linear-gradient(90deg, transparent, var(--gold), transparent);
        }

        .star-rating-label {
          font-family: 'Playfair Display', serif;
          font-size: 1.05rem;
          color: var(--text);
          letter-spacing: 0.04em;
        }

        .star-rating-row {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .star-rating-stars {
          display: flex;
          gap: 6px;
          align-items: center;
        }

        .star {
          width: 16px;
          height: 16px;
          transition: transform 0.15s ease, filter 0.2s ease;
        }

        .star--shaded {
          filter: drop-shadow(0 0 5px var(--gold-glow));
          animation: starPop 0.25s ease;
        }

        .star--empty {
          opacity: 0.22;
        }

        @keyframes starPop {
          0%   { transform: scale(1); }
          50%  { transform: scale(1.3); }
          100% { transform: scale(1); }
        }

        .star-rating-controls {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0px;
        }

        .star-btn {
          background: transparent;
          border: none;
          cursor: pointer;
          padding: 0;
          line-height: 1;
          transition: opacity 0.15s ease, transform 0.1s ease;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .star-btn:active:not(:disabled) {
          transform: scale(0.85);
        }

        .star-btn:disabled {
          cursor: not-allowed;
          opacity: 0.25;
        }

        .star-btn--shade {
          font-size: 1.4rem;
          font-weight: 700;
          color: var(--gold);
        }

        .star-btn--shade:not(:disabled):hover {
          opacity: 0.7;
        }

        .star-btn--reset {
          font-size: 1rem;
        }

        .star-btn--reset:not(:disabled):hover {
          opacity: 0.7;
        }
      `}</style>

      {label && <p className="star-rating-label">{label}</p>}

      <div className="star-rating-row">
        <div className="star-rating-controls">
          <button
            className="star-btn star-btn--shade"
            onClick={shade}
            disabled={shaded >= totalStars}
            aria-label="Shade one more star"
          >
            +
          </button>
        </div>
        <div
          className="star-rating-stars"
          role="img"
          aria-label={`${shaded} out of ${totalStars} stars`}
        >
          {Array.from({ length: totalStars }, (_, i) => (
            <StarIcon key={i} filled={i < shaded} />
          ))}
        </div>

        <div className="star-rating-controls">
          <button
            className="star-btn star-btn--reset"
            onClick={reset}
            disabled={shaded === clampedInitial}
            aria-label="Reset stars to initial value"
          >
            🔼
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Inline SVG star, no external deps ── */
function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      className={`star ${filled ? "star--shaded" : "star--empty"}`}
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <polygon
        points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"
        fill="#e8b84b"
        stroke="#e8b84b"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
