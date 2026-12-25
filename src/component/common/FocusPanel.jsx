import React, { useEffect, useRef } from "react";

/**
 * In-game panel that replaces the screen it was opened from, so there is
 * nothing behind it to trap focus away from. It announces itself as a dialog
 * and takes focus when it appears.
 *
 * Focus goes to the panel, not its first button: a game-over screen can appear
 * while the player is still pressing Space to shoot, which would press it.
 */
export function FocusPanel({ label, onEscape, className, children }) {
  const panelRef = useRef(null);

  useEffect(() => {
    panelRef.current.focus({ preventScroll: true });
  }, []);

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={label}
      tabIndex={-1}
      className={className}
      style={{ outline: "none" }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && onEscape) {
          event.stopPropagation();
          onEscape();
        }
      }}
    >
      {children}
    </div>
  );
}
