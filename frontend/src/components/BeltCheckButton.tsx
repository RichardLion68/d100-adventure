import { useState, useCallback } from "react";
import type { FC, CSSProperties } from "react";
import { post } from "../api/client";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface BeltCheckResult {
  d10_roll: number;
  slot_hit: number;
  slot_range: string;
  item_destroyed: string | null;
  slot_was_empty: boolean;
  message: string;
}

interface BeltCheckButtonProps {
  adventurerId: string;
  /** Called after a successful belt check (e.g. to refresh belt items UI). */
  onComplete?: (result: BeltCheckResult) => void;
  /** Optional label text for the button (defaults to "Belt Check"). */
  label?: string;
  /** Optional CSS class name for styling. */
  className?: string;
  /** If true, show a preview/confirmation before executing the check. */
  confirmBefore?: boolean;
  /** If provided, overrides the d10 roll (for testing/deterministic behavior). */
  rollOverride?: number;
  /** Disable the button (e.g. during other game actions). */
  disabled?: boolean;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const BeltCheckButton: FC<BeltCheckButtonProps> = ({
  adventurerId,
  onComplete,
  label = "Belt Check",
  className,
  confirmBefore = true,
  rollOverride,
  disabled = false,
}) => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BeltCheckResult | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);

  const executeCheck = useCallback(async () => {
    setLoading(true);
    setResult(null);
    setShowConfirm(false);

    try {
      const body: Record<string, unknown> = {};
      if (rollOverride !== undefined) {
        body.roll_override = rollOverride;
      }

      const response = await post<BeltCheckResult>(
        `/adventurers/${adventurerId}/belt-check`,
        Object.keys(body).length > 0 ? body : undefined,
      );

      setResult(response);
      onComplete?.(response);
    } catch (error) {
      setResult({
        d10_roll: 0,
        slot_hit: 0,
        slot_range: "",
        item_destroyed: null,
        slot_was_empty: false,
        message:
          error instanceof Error
            ? `Belt check failed: ${error.message}`
            : "Belt check failed — unknown error",
      });
    } finally {
      setLoading(false);
    }
  }, [adventurerId, rollOverride, onComplete]);

  const handleClick = () => {
    if (confirmBefore) {
      setShowConfirm(true);
    } else {
      executeCheck();
    }
  };

  const handleConfirm = () => {
    executeCheck();
  };

  const handleCancel = () => {
    setShowConfirm(false);
  };

  const handleDismissResult = () => {
    setResult(null);
  };

  // ---------------------------------------------------------------
  // Styles
  // ---------------------------------------------------------------

  const buttonBase: CSSProperties = {
    padding: "8px 16px",
    borderRadius: "6px",
    border: "none",
    fontWeight: 600,
    fontSize: "0.8rem",
    cursor: loading || disabled ? "not-allowed" : "pointer",
    transition: "all 0.2s ease",
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
  };

  const dangerButton: CSSProperties = {
    ...buttonBase,
    background: disabled ? "var(--border-light)" : "var(--health)",
    color: "white",
    opacity: loading ? 0.6 : 1,
  };

  const confirmOverlay: CSSProperties = {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: "rgba(0,0,0,0.5)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
  };

  const confirmBox: CSSProperties = {
    background: "var(--surface)",
    borderRadius: "12px",
    padding: "24px",
    maxWidth: "400px",
    width: "90%",
    border: "1px solid var(--border-light)",
    boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
  };

  const resultBox: CSSProperties = {
    marginTop: "10px",
    padding: "12px",
    borderRadius: "8px",
    background: result?.item_destroyed
      ? "rgba(239, 68, 68, 0.1)"
      : "rgba(34, 197, 94, 0.1)",
    border: `1px solid ${
      result?.item_destroyed
        ? "rgba(239, 68, 68, 0.3)"
        : "rgba(34, 197, 94, 0.3)"
    }`,
    fontSize: "0.85rem",
    lineHeight: 1.5,
    color: "var(--text)",
  };

  return (
    <div style={{ position: "relative" }}>
      {/* Main trigger button */}
      <button
        onClick={handleClick}
        disabled={loading || disabled}
        className={className}
        style={dangerButton}
        onMouseEnter={(e) => {
          if (!loading && !disabled) {
            e.currentTarget.style.filter = "brightness(1.15)";
          }
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.filter = "none";
        }}
      >
        {loading ? (
          <>
            <span style={{ animation: "spin 1s linear infinite" }}>⚙️</span>
            Rolling...
          </>
        ) : (
          <>🎲 {label}</>
        )}
      </button>

      {/* Confirmation dialog */}
      {showConfirm && (
        <div style={confirmOverlay} onClick={handleCancel}>
          <div style={confirmBox} onClick={(e) => e.stopPropagation()}>
            <h4
              style={{
                margin: "0 0 12px",
                fontSize: "1rem",
                fontWeight: 700,
                color: "var(--health)",
              }}
            >
              ⚠️ Perform Belt Check?
            </h4>
            <p
              style={{
                margin: "0 0 16px",
                fontSize: "0.85rem",
                color: "var(--text-secondary)",
                lineHeight: 1.5,
              }}
            >
              Roll 1d10. Any item in the belt slot matching the result will be
              destroyed and removed from your Adventure Sheet.
            </p>
            <div
              style={{
                display: "flex",
                gap: "10px",
                justifyContent: "flex-end",
              }}
            >
              <button
                onClick={handleCancel}
                style={{
                  ...buttonBase,
                  background: "var(--surface-raised)",
                  color: "var(--text)",
                  border: "1px solid var(--border-light)",
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirm}
                style={{
                  ...buttonBase,
                  background: "var(--health)",
                  color: "white",
                }}
              >
                Roll 1d10
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Result display */}
      {result && !showConfirm && (
        <div style={resultBox}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: "8px",
            }}
          >
            <span style={{ flex: 1 }}>{result.message}</span>
            <button
              onClick={handleDismissResult}
              style={{
                background: "none",
                border: "none",
                color: "var(--text-secondary)",
                cursor: "pointer",
                fontSize: "1rem",
                padding: "0 4px",
                lineHeight: 1,
              }}
            >
              ✕
            </button>
          </div>
          {result.item_destroyed && (
            <div
              style={{
                marginTop: "8px",
                padding: "6px 10px",
                borderRadius: "4px",
                background: "rgba(239, 68, 68, 0.08)",
                fontWeight: 600,
                fontSize: "0.8rem",
              }}
            >
              💥 {result.item_destroyed} was destroyed!
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Default export for convenience
export default BeltCheckButton;
