import React, { useState } from "react";
import ProjectVideos from "./ProjectVideos";

function Rules() {
  return (
    <>
      <div className="eyebrow">SILENT TEAM CHESS</div>
      <h2>How to play</h2>
      <ol className="rules">
        <li>
          <strong>Pick your pieces.</strong> The host chooses a mode for
          everyone. Play up to the room’s piece limit (1–16), or all pieces of one
          type on your side. Tap a person icon to see who plays that piece. Bots
          play the rest.
        </li>
        <li>
          <strong>Keep your plans to yourself.</strong> There’s no team chat.
          Coordinate by reading the board.
        </li>
        <li>
          <strong>The first legal move takes the turn.</strong> Select any of
          your pieces and choose a highlighted square. The move plays
          immediately.
        </li>
        <li>
          <strong>Watch your shared clock.</strong> Waiting for a teammate uses
          your team’s time. Running out loses the match.
        </li>
        <li>
          <strong>Lost all your pieces?</strong> Tap a + on your team to take
          over an available AI piece. The clock keeps running.
        </li>
        <li>
          <strong>Standard chess rules apply.</strong> Checkmate, castling, en
          passant and promotion are all supported.
        </li>
        <li>
          <strong>Make team decisions together.</strong> All humans on a team
          must resign for it to lose. Every human in the match must agree to a
          draw. AI abstains.
        </li>
      </ol>
      <p className="analysis-note">
        Only spectators can see AI plans during play. Everyone can review the
        game afterward.
      </p>
    </>
  );
}

export default function PlayGuide() {
  const [tab, setTab] = useState("guide");
  return (
    <div className="play-guide">
      <div
        className="guide-tabs"
        role="group"
        aria-label="Learn about the game"
      >
        <button aria-pressed={tab === "guide"} onClick={() => setTab("guide")}>
          Quick guide
        </button>
        <button aria-pressed={tab === "video"} onClick={() => setTab("video")}>
          Videos
        </button>
      </div>
      {tab === "guide" ? <Rules /> : <ProjectVideos />}
    </div>
  );
}
