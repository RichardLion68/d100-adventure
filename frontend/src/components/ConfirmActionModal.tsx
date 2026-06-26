import React from "react";

interface ConfirmActionModalProps {
  title: string;
  description: string;
  cost?: string;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  confirmLabel?: string;
  confirmDisabled?: boolean;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  title,
  description,
  cost,
  onConfirm,
  onCancel,
  confirmLabel = "Confirm",
  confirmDisabled = false,
}) => {
  const handleConfirm = () => {
    void onConfirm();
  };

  return (
    <div className="confirm-action-overlay" onClick={onCancel}>
      <div
        className="confirm-action-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="confirm-action-close"
          onClick={onCancel}
          title="Close"
        >
          ×
        </button>
        <h3 className="confirm-action-title">{title}</h3>
        <p className="confirm-action-description">{description}</p>
        {cost && <p className="confirm-action-cost">Cost: {cost}</p>}
        <div className="confirm-action-actions">
          <button className="confirm-action-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="confirm-action-confirm"
            onClick={handleConfirm}
            disabled={confirmDisabled}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
