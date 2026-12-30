import React, { useState } from "react";
import { configureAnalytics, preference } from "./analytics";

export default function AnalyticsChoice() {
  const [choice, setChoice] = useState(preference);
  const [editing, setEditing] = useState(!choice);
  function choose(value) {
    configureAnalytics(value);
    setChoice(value);
    setEditing(false);
  }
  if (location.origin !== "https://silent-team-chess.netlify.app") return null;
  return (
    <footer className="analytics-choice">
      {editing ? (
        <>
          <span>
            Allow Google Analytics cookies to measure visits, video selections
            and matches? You can play either way.
          </span>
          <button onClick={() => choose("no")}>Decline</button>
          <button onClick={() => choose("yes")}>Allow</button>
        </>
      ) : (
        <button onClick={() => setEditing(true)}>
          Analytics cookies · {choice === "yes" ? "On" : "Off"}
        </button>
      )}
    </footer>
  );
}
