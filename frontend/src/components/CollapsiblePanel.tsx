import React, { useState } from "react";

interface CollapsiblePanelProps {
  title: string;
  children: React.ReactNode;
  defaultCollapsed?: boolean;
  className?: string;
}

export const CollapsiblePanel: React.FC<CollapsiblePanelProps> = ({
  title,
  children,
  defaultCollapsed = false,
  className = "",
}) => {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);

  return (
    <div
      className={`gameplay-panel collapsible-panel ${className} ${isCollapsed ? "collapsed" : ""}`}
    >
      <h3 className="panel-header" onClick={() => setIsCollapsed(!isCollapsed)}>
        {title}
        <span className="collapse-indicator">{isCollapsed ? "▼" : "▲"}</span>
      </h3>
      <div className="panel-content">{children}</div>
    </div>
  );
};
