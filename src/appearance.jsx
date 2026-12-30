import React, { createContext, useContext } from "react";
export const AppearanceContext = createContext("club");
const defaults = { pieces: "club", board: "club" };
export const boardThemes = {
  club: {
    name: "Club green",
    light: "#eeeed2",
    dark: "#769656",
    variables: {
      "--square-light": "#eeeed2",
      "--square-dark": "#769656",
      "--board-border": "#dfe6cc",
    },
  },
  sage: {
    name: "Soft sage",
    light: "#e9eddf",
    dark: "#8fa17a",
    variables: {
      "--square-light": "#e9eddf",
      "--square-dark": "#8fa17a",
      "--board-border": "#e2e7d9",
    },
  },
  walnut: {
    name: "Walnut",
    light: "#f0ddbc",
    dark: "#a78058",
    variables: {
      "--square-light": "#f0ddbc",
      "--square-dark": "#a78058",
      "--board-border": "#dfcbb0",
    },
  },
  slate: {
    name: "Slate blue",
    light: "#e4e9eb",
    dark: "#8295a5",
    variables: {
      "--square-light": "#e4e9eb",
      "--square-dark": "#8295a5",
      "--board-border": "#d7dfe3",
    },
  },
};
export function readAppearance() {
  try {
    const p = JSON.parse(localStorage.getItem("hc-appearance") || "{}");
    return {
      pieces: ["club", "classic", "outline"].includes(p.pieces)
        ? p.pieces
        : defaults.pieces,
      board: boardThemes[p.board] ? p.board : defaults.board,
    };
  } catch {
    return { ...defaults };
  }
}
const paths = {
  p: (
    <>
      <circle cx="24" cy="14" r="6" />
      <path d="M20 20h8l-1 8 6 9H15l6-9z" />
    </>
  ),
  r: <path d="M12 9h7v6h3V9h5v6h3V9h7v12l-6 5 2 11H15l2-11-5-5z" />,
  n: (
    <>
      <path d="M14 37l4-11-7-1 2-10 9-6 2-5 4 7c10 3 11 15 8 26z" />
      <path d="M18 21l8-4-2 12-5 8M19 15h1" fill="none" />
    </>
  ),
  b: (
    <>
      <path d="M24 6c-2 5-10 9-10 15 0 5 4 8 8 9l-7 7h18l-7-7c4-1 8-4 8-9 0-6-8-10-10-15z" />
      <path d="M26 14l-6 10" fill="none" />
    </>
  ),
  q: (
    <>
      <path d="M13 16l6 6 5-12 5 12 6-6-4 18H17z" />
      <circle cx="12" cy="13" r="3" />
      <circle cx="24" cy="7" r="3" />
      <circle cx="36" cy="13" r="3" />
      <path d="M17 34h14l3 4H14z" />
    </>
  ),
  k: (
    <>
      <path d="M21 5h6v5h5v5h-5v6h-6v-6h-5v-5h5zM24 23c-9-12-18-2-12 5l6 8h12l6-8c6-7-3-17-12-5z" />
    </>
  ),
};
const clubPaths = {
  p: (
    <>
      <circle cx="24" cy="12" r="6.2" />
      <path d="M18 21h12l-2 5c-1 4 1 7 5 10H15c4-3 6-6 5-10z" />
      <path d="M18 21h12" className="piece-line" />
    </>
  ),
  r: (
    <>
      <path d="M11 7h7v6h4V7h4v6h4V7h7v12l-6 5v8l4 5H13l4-5v-8l-6-5z" />
      <path d="M16 21h16M17 32h14" className="piece-line" />
    </>
  ),
  n: (
    <>
      <path d="M12 37c0-7 4-12 12-16l-5-2-8 5-2-6 9-10 1-5 6 5c12 3 15 16 11 29z" />
      <path d="M23 14h-1" className="piece-line eye" />
      <path d="M27 16c5 6 3 13-2 17" className="piece-line" />
    </>
  ),
  b: (
    <>
      <circle cx="24" cy="6" r="2.2" />
      <path d="M24 10c-2 4-10 9-10 14 0 4 3 6 7 7l-6 6h18l-6-6c4-1 7-3 7-7 0-5-8-10-10-14z" />
      <path d="M27 17l-7 9" className="piece-line" />
    </>
  ),
  q: (
    <>
      <path d="M12 16l7 6 5-12 5 12 7-6-5 16 3 5H14l3-5z" />
      <circle cx="11" cy="13" r="3" />
      <circle cx="24" cy="7" r="3" />
      <circle cx="37" cy="13" r="3" />
      <path d="M17 32h14" className="piece-line" />
    </>
  ),
  k: (
    <>
      <path d="M22 4h4v5h5v4h-5v7h-4v-7h-5V9h5z" />
      <path d="M24 23c-3-8-15-7-13 1 1 5 5 8 7 11h12c2-3 6-6 7-11 2-8-10-9-13-1z" />
      <path d="M17 32h14M24 24v7" className="piece-line" />
    </>
  ),
};
export function Piece({ type, color, small = false, theme }) {
  const context = useContext(AppearanceContext),
    style = theme || context;
  return (
    <svg
      className={`piece piece-${style} ${color === "w" ? "white-piece" : "black-piece"} ${small ? "small" : ""}`}
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      <g
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeWidth={style === "outline" ? "1.2" : "1.6"}
      >
        {style === "classic" ? paths[type] : clubPaths[type]}
        {style === "classic" ? (
          <>
            <path d="M15 37h18l3 5H12z" />
            <path d="M14 39h20" fill="none" />
          </>
        ) : (
          <>
            <path d="M14 36h20l2 5H12z" />
            <path d="M15 38h18" className="piece-line" />
          </>
        )}
      </g>
    </svg>
  );
}
export function AppearanceSettings({ appearance, onChange, onClose }) {
  return (
    <>
      <h2>Customize board</h2>
      <p>Only you see these changes. They save automatically on this device.</p>
      <h3 className="appearance-label">PIECE STYLE</h3>
      <div
        className="piece-theme-grid"
        role="radiogroup"
        aria-label="Piece style"
      >
        {[
          ["club", "Club", "Chess.com-inspired"],
          ["classic", "Classic", "Traditional silhouettes"],
          ["outline", "Outline", "Light and minimal"],
        ].map(([id, title, subtitle]) => (
          <button
            role="radio"
            aria-checked={appearance.pieces === id}
            className={`piece-theme-choice ${appearance.pieces === id ? "chosen" : ""}`}
            key={id}
            onClick={() => onChange({ ...appearance, pieces: id })}
          >
            <div className="piece-theme-preview">
              <Piece type="n" color="w" theme={id} />
              <Piece type="q" color="b" theme={id} />
            </div>
            <strong>
              {title}
              {appearance.pieces === id && <span>✓</span>}
            </strong>
            <small>{subtitle}</small>
          </button>
        ))}
      </div>
      <h3 className="appearance-label">BOARD COLORS</h3>
      <div
        className="board-theme-grid"
        role="radiogroup"
        aria-label="Board colors"
      >
        {Object.entries(boardThemes).map(([id, board]) => (
          <button
            role="radio"
            aria-checked={appearance.board === id}
            className={`board-theme-choice ${appearance.board === id ? "chosen" : ""}`}
            key={id}
            onClick={() => onChange({ ...appearance, board: id })}
          >
            <div className="board-theme-preview">
              {Array.from({ length: 8 }, (_, i) => (
                <span
                  key={i}
                  style={{
                    background:
                      (Math.floor(i / 4) + (i % 4)) % 2
                        ? board.dark
                        : board.light,
                  }}
                />
              ))}
            </div>
            <strong>{board.name}</strong>
            {appearance.board === id && <span className="theme-check">✓</span>}
          </button>
        ))}
      </div>
      <div className="theme-actions">
        <button className="text-button" onClick={() => onChange(defaults)}>
          Reset to defaults
        </button>
        <button className="primary" onClick={onClose}>
          Done
        </button>
      </div>
    </>
  );
}
