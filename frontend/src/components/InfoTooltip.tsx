import React, { useState } from "react";

type TooltipSize = "small" | "medium" | "large" | "xlarge";

const SIZE_MAP: Record<TooltipSize, string> = {
  small: "280px",
  medium: "420px",
  large: "560px",
  xlarge: "700px",
};

interface InfoTooltipProps {
  /** Title displayed in the modal header */
  title: string;
  /** Informational body text displayed in the modal */
  info: React.ReactNode;
  /** Optional size preset for the tooltip modal width. Defaults to "medium". */
  size?: TooltipSize;
}

/**
 * InfoTooltip Component
 *
 * Renders a small 'i' with a circle around it that, when clicked,
 * opens a modal displaying a title and informational text.
 * Use this beside any element that needs additional explanation.
 */
const InfoTooltip: React.FC<InfoTooltipProps> = ({
  title,
  info,
  size = "medium",
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <span
        className="info-tooltip-trigger"
        onClick={() => setIsOpen(true)}
        role="button"
        tabIndex={0}
        aria-label={`Info about ${title}`}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setIsOpen(true);
          }
        }}
      >
        i
      </span>

      {isOpen && (
        <div className="info-tooltip-overlay" onClick={() => setIsOpen(false)}>
          <div
            className="info-tooltip-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: SIZE_MAP[size] }}
          >
            <button
              className="info-tooltip-close"
              onClick={() => setIsOpen(false)}
              aria-label="Close"
            >
              ×
            </button>
            <h3 className="info-tooltip-title">{title}</h3>
            <div className="info-tooltip-info">{info}</div>
          </div>
        </div>
      )}
    </>
  );
};

export default InfoTooltip;
