import React from "react";
import {
  Play,
  Eye,
  User,
  ArrowRight,
  Clock,
  Users,
  Shuffle,
  ChevronDown,
} from "lucide-react";
import { Piece } from "./appearance";

export function Mascot() {
  return (
    <svg className="mascot" viewBox="0 0 144 140" aria-hidden="true">
      <g
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <ellipse cx="77" cy="128" rx="54" ry="5" fill="currentColor" />
        <g transform="rotate(8 78 85)" fill="#ffce57">
          <path d="M63 73Q65 90 47 108L106 108Q88 86 92 73Z" />
          <rect x="42" y="104" width="69" height="11" rx="5" />
          <path d="M44 114H109Q119 117 117 125H36Q34 117 44 114Z" />
          <circle cx="78" cy="43" r="33" />
          <rect x="51" y="69" width="53" height="11" rx="5" />
          <path
            d="M55 30Q60 21 70 20"
            stroke="#fff4c5"
            strokeWidth="5"
            fill="none"
          />
          <g fill="currentColor">
            <ellipse cx="63" cy="42" rx="2" ry="6" />
            <ellipse cx="79" cy="42" rx="2" ry="6" />
            <ellipse cx="70" cy="56" rx="4" ry="5" />
          </g>
          <path d="M58 31l8 -2m10 0 8 1" fill="none" />
          <path d="M88 51l-2 5m8-6-2 5" stroke="#e97945" />
          <path
            d="M94 85Q128 99 121 73Q118 62 105 59"
            strokeWidth="7"
            fill="none"
          />
          <path d="M57 86Q29 90 42 68" fill="none" strokeWidth="7" />
          <path
            d="M48 78Q31 69 51 59L61 58L61 46Q63 38 69 45L71 61L79 64Q85 66 81 73L71 82Q58 88 48 78Z"
            fill="#fff9e9"
          />
          <path
            d="M52 60Q64 59 60 68M43 66Q55 63 54 72M50 76l-6 -1"
            fill="none"
          />
          <path
            d="M106 63Q97 61 102 55L112 45Q120 39 122 46Q132 46 128 54Q135 61 124 68L116 70Z"
            fill="#fff9e9"
          />
          <path d="M122 46l-7 7m13 1-6 5" fill="none" />
        </g>
        <path
          d="M28 24L18 11M18 37L4 34M29 49L16 54M119 20L127 9M126 31l14-4"
          fill="none"
        />
      </g>
    </svg>
  );
}
export default function Lobby({
  game,
  host,
  connected,
  mine,
  claim,
  labels,
  setModal,
  emit,
  humans,
  watching,
  onPlay,
}) {
  const [apiKey, setApiKey] = React.useState("");
  const needsKey = game.ai.mode === "openai" && humans < 32;
  const missing = needsKey && !apiKey.trim();
  const available = game.pieces.filter((p) => !p.owner);
  return (
    <section className="lobby">
      <div className="pitch">
        <Mascot />
        <div className="kicker">Up to 32 players</div>
        <h1>One piece each.</h1>
        <ol className="quick-rules">
          <li>
            <span>
              <b>Pick a piece.</b> Its color is your team. AI plays the
              unclaimed pieces.
            </span>
          </li>
          <li>
            <span>
              <b>Play in silence.</b> On your team’s turn, anyone on your side
              can move first.
            </span>
          </li>
          <li>
            <span>
              <b>Move or wait.</b> The first move ends the turn. Waiting costs
              your team time.
            </span>
          </li>
        </ol>
        <div className="lesson-entry">
          <button onClick={() => setModal("videos")}>
            <Play size={15} fill="currentColor" />
            Watch intro or full match
          </button>
        </div>
      </div>
      <div className="role-choice">
        <button
          aria-pressed={!watching}
          onClick={() => {
            onPlay();
            if (!mine) setModal("pieces");
          }}
        >
          <User size={17} />
          Play
        </button>
        <button aria-pressed={watching} onClick={() => claim(null)}>
          <Eye size={17} />
          Spectate
        </button>
      </div>
      {watching ? (
        <p className="watch-copy">
          Watch both teams and see AI plans and suggested moves. Tap any open
          piece to join before the game starts.
        </p>
      ) : (
        <>
          <button className="choose" onClick={() => setModal("pieces")}>
            {mine ? (
              <Piece color={mine.color} type={mine.type} />
            ) : (
              <Piece color="w" type="n" />
            )}
            <span>
              <b>
                {mine
                  ? (mine.color === "w" ? "White " : "Black ") +
                    labels[mine.type] +
                    " · " +
                    mine.id.toUpperCase()
                  : "Choose a piece"}
              </b>
              <small>
                {mine
                  ? mine.name + " · Change piece or name"
                  : "Choose from a list or tap the board"}
              </small>
            </span>
            <ChevronDown size={19} />
          </button>
          <div className="options">
            <button
              disabled={!available.length}
              onClick={() =>
                claim(available[Math.floor(Math.random() * available.length)])
              }
            >
              <Shuffle size={15} />
              Random piece
            </button>
            <span>
              <Users size={15} />
              {humans} of 32 players
            </span>
          </div>
        </>
      )}
      <div className="setup" id="match-settings">
        <div className="seat-title">
          <b>Match settings</b>
          <span>{host ? "You’re the host" : "Set by the host"}</span>
        </div>
        <div className="time-title">
          <Clock size={15} />
          Shared clock per team
        </div>
        <div className="times">
          {[1, 3, 5, 10].map((min) => (
            <button
              key={min}
              disabled={!host}
              aria-pressed={game.duration === min * 60000}
              onClick={() => emit("configure", { duration: min * 60 })}
            >
              {min} min
            </button>
          ))}
        </div>
        <label className="bots">
          AI players
          <select
            disabled={!host}
            value={game.ai.mode}
            onChange={(e) => emit("configure", { aiMode: e.target.value })}
          >
            <option value="openai">OpenAI · paid</option>
            <option value="demo">Local bots · free</option>
          </select>
        </label>
        {needsKey && host && (
          <div className="host-key">
            OpenAI API key
            <input
              aria-label="OpenAI API key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="Paste your key here"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
            />
            <small>
              Your account pays for requests, even when a piece waits. The
              server keeps your key in memory for this match only.
            </small>
            {missing && (
              <button
                className="free-mode"
                disabled={!connected}
                onClick={() => emit("configure", { aiMode: "demo" })}
              >
                Play free with local bots
              </button>
            )}
          </div>
        )}
        <div className="match-dock">
          <button
            className="mobile-settings"
            onClick={() =>
              document
                .getElementById("match-settings")
                ?.scrollIntoView({ block: "start" })
            }
          >
            <b>
              {game.duration / 60000} min ·{" "}
              {humans === 32
                ? "Full room"
                : game.ai.mode === "demo"
                  ? "Free bots"
                  : "Paid AI"}
            </b>
            <span>{host ? "Edit settings" : "View settings"}</span>
          </button>
          <button
            className="primary full"
            disabled={
              !connected || ((!!mine || watching) && (!host || missing))
            }
            onClick={() =>
              !mine && !watching
                ? setModal("pieces")
                : emit(
                    "start",
                    {
                      duration: game.duration / 1000,
                      ...(needsKey && { apiKey: apiKey.trim() }),
                    },
                    () => setApiKey(""),
                  )
            }
          >
            {!connected
              ? "Reconnecting…"
              : !mine && !watching
                ? "Choose my piece"
                : !host
                  ? "Waiting for host"
                  : mine
                    ? "Start match"
                    : "Start match & watch"}
            <ArrowRight size={20} />
          </button>
        </div>
        <p className="foot">
          {host
            ? "Invite friends before you start."
            : "The host starts the match."}{" "}
          {humans < 32 && (
            <>
              AI will play {32 - humans} {humans === 31 ? "piece" : "pieces"}.
            </>
          )}
        </p>
      </div>
    </section>
  );
}
