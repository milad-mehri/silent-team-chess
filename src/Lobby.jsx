import React from "react";
import {
  Eye,
  User,
  ArrowRight,
  Clock,
  Shuffle,
  ChevronDown,
} from "lucide-react";
import { ControlChoices, modes } from "./PiecePicker";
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
  owned,
  openPicker,
  changeMode,
  claim,
  name,
  rename,
  labels,
  emit,
  claimedCount,
  watching,
  onPlay,
}) {
  const [showModes, setShowModes] = React.useState(false);
  const [draftName, setDraftName] = React.useState(null);
  const [apiKey, setApiKey] = React.useState("");
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [starting, setStarting] = React.useState(false);
  const control = modes.find((m) => m.id === game.controlMode);
  const needsKey = game.ai.mode === "openai" && claimedCount < 32;
  const available = game.pieces.filter((p) => !p.owner);
  const ready = !!mine || watching;
  const freeStart = needsKey && !apiKey.trim();
  const mode =
    claimedCount === 32
      ? "All human"
      : game.ai.mode === "demo" || (host && freeStart && !settingsOpen)
        ? "Stockfish"
        : "OpenAI";
  React.useEffect(() => {
    if (!connected) setStarting(false);
  }, [connected]);
  const start = () => {
    if (!ready) {
      openPicker();
      return;
    }
    const options = { duration: game.duration / 1000 };
    if (needsKey && !freeStart) options.apiKey = apiKey.trim();
    setStarting(true);
    const submit = () =>
      emit(
        "start",
        options,
        () => {
          setApiKey("");
          setStarting(false);
        },
        () => setStarting(false),
      );
    if (freeStart) {
      emit("configure", { aiMode: "demo" }, submit, () => setStarting(false));
    } else {
      submit();
    }
  };
  return (
    <section className="lobby">
      <div className="pitch">
        <Mascot />
        <div className="lobby-brand">Silent Team Chess</div>
        <h1>Play as a team</h1>
        <p>
          You and your teammates share a clock. No talking. The first move ends
          your team’s turn.
        </p>
      </div>
      <div className="role-choice">
        <button
          aria-pressed={!watching}
          onClick={() => {
            onPlay();
            if (!mine) openPicker();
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
      <div
        className={mine && !showModes ? "first-choice compact" : "first-choice"}
      >
        {mine && host && (
          <button
            className="mode-summary"
            aria-expanded={showModes}
            onClick={() => setShowModes(!showModes)}
          >
            {game.controlMode === "type" ? "One type" : `Up to ${game.pieceLimit} piece${game.pieceLimit === 1 ? "" : "s"}`} per player{" "}
            <span>{showModes ? "Close" : "Change mode"}</span>
          </button>
        )}
        {host ? (
          <>
            <h2 className="control-heading">Choose a mode for everyone</h2>
            <ControlChoices
              mode={game.controlMode}
              limit={game.pieceLimit}
              onChoose={(mode, limit) => {
                setShowModes(false);
                changeMode(mode, limit);
              }}
            />
          </>
        ) : (
          <div className="room-mode">
            <b>{game.controlMode === "type" ? "One type" : `Up to ${game.pieceLimit} piece${game.pieceLimit === 1 ? "" : "s"}`} per player</b>
            <span>
              Host’s choice ·{" "}
              {control.id === "type"
                ? "For example, all 8 pawns"
                : control.example}
            </span>
          </div>
        )}
        {!mine && !watching && !host && (
          <button className="primary full pick-action" onClick={openPicker}>
            {game.controlMode === "single"
              ? "Pick a piece"
              : game.controlMode === "group"
                ? "Pick your pieces"
                : "Pick a piece type"}
            <ArrowRight size={18} />
          </button>
        )}
      </div>
      {watching ? (
        <p className="watch-copy">
          Watch both teams and see what each bot plans to do.
        </p>
      ) : (
        <>
          {draftName !== null ? (
            <form
              className="name-editor"
              onSubmit={(event) => {
                event.preventDefault();
                const value = draftName.trim();
                if (!value) return;
                rename(value);
                setDraftName(null);
              }}
            >
              <input
                autoFocus
                aria-label="Your name"
                value={draftName}
                maxLength={24}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setDraftName(null);
                }}
              />
              <button disabled={!draftName.trim()}>Save</button>
            </form>
          ) : (
            <button className="name-button" onClick={() => setDraftName(name)}>
              <User size={15} /> <span>{name}</span> <b>Edit name</b>
            </button>
          )}
          {mine && (
            <button className="choose" onClick={() => openPicker()}>
              <Piece color={mine.color} type={mine.type} />
              <span>
                <b>
                  {mine.color === "w" ? "White" : "Black"}{" "}
                  {owned.length === 1
                    ? labels[mine.type] + " · " + mine.id.toUpperCase()
                    : mine.control === "type"
                      ? labels[mine.type] + "s · " + owned.length
                      : "· " + owned.length + " pieces"}
                </b>
                <small>Change selection</small>
              </span>
              <ChevronDown size={19} />
            </button>
          )}
          {!mine && (
            <div className="options">
              <span>Bots play untaken pieces</span>
              {game.controlMode === "single" && (
                <button
                  disabled={!available.length}
                  onClick={() =>
                    claim(
                      available[Math.floor(Math.random() * available.length)],
                    )
                  }
                >
                  <Shuffle size={15} />
                  Random piece
                </button>
              )}
            </div>
          )}
        </>
      )}
      <div className={ready ? "setup" : "setup choosing"} id="match-settings">
        <button
          className="settings-toggle"
          aria-expanded={settingsOpen}
          aria-controls="match-options"
          onClick={() => setSettingsOpen(!settingsOpen)}
        >
          <Clock size={16} />
          <span>
            {game.duration / 60000} min per team · {mode}
          </span>
          <ChevronDown size={17} />
        </button>
        <div id="match-options" hidden={!settingsOpen}>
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
          {claimedCount < 32 && (
            <label className="bots">
              AI players
              <select
                disabled={!host}
                value={game.ai.mode}
                onChange={(e) => emit("configure", { aiMode: e.target.value })}
              >
                <option value="openai">OpenAI · paid</option>
                <option value="demo">Stockfish · free</option>
              </select>
            </label>
          )}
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
            </div>
          )}
        </div>
        <div className="match-dock">
          <button
            className="mobile-settings"
            aria-controls="match-options"
            aria-expanded={settingsOpen}
            onClick={() => {
              setSettingsOpen(!settingsOpen);
              if (settingsOpen) return;
              document
                .getElementById("match-settings")
                ?.scrollIntoView({ block: "start" });
            }}
          >
            <b>
              {game.duration / 60000} min · {mode}
            </b>
            <span>{settingsOpen ? "Close settings" : "Settings"}</span>
          </button>
          <button
            className="primary full"
            disabled={!connected || starting || (ready && !host)}
            onClick={start}
          >
            {!connected
              ? "Reconnecting…"
              : starting
                ? "Starting…"
                : !ready
                  ? "Choose pieces"
                  : !host
                    ? "Waiting for host"
                    : freeStart
                      ? "Start with Stockfish"
                      : mine
                        ? "Start match"
                        : "Start & watch"}
            <ArrowRight size={20} />
          </button>
        </div>
        {host && ready && freeStart && !settingsOpen && (
          <button className="paid-option" onClick={() => setSettingsOpen(true)}>
            Use OpenAI with my API key
          </button>
        )}
      </div>
    </section>
  );
}
