import React, { useState } from "react";
import { Piece } from "./appearance";


export const modes = [
  { id: "single", title: "One piece", example: "Just a knight", icons: "n" },
  { id: "group", title: "Any pieces", example: "Set a limit", icons: "nr" },
  { id: "type", title: "One type", example: "All 8 pawns", icons: "ppp" },
];

export function ControlChoices({ onChoose, mode, limit = 1 }) {
  const any = mode !== "type";
  return (
    <div className="flex-control">
      <div className="control-choices" role="group" aria-label="Piece selection mode">
        {[
          { id: "any", title: "Any pieces", example: "Choose a limit", icons: "nr" },
          modes[2],
        ].map(({ id, title, example, icons }) => (
          <button key={id} aria-pressed={id === "any" ? any : !any}
            onClick={() => id === "any" ? !any && onChoose("single", 1) : any && onChoose("type", 16)}>
            <span className="choice-icons" aria-hidden="true">
              {[...icons].map((type, i) => <Piece key={i} color="w" type={type} />)}
            </span>
            <b>{title}</b><small>{example}</small>
          </button>
        ))}
      </div>
      {any && (
        <label className="piece-limit">Maximum pieces per player
          <select value={limit} onChange={(e) => {
            const n = Number(e.target.value);
            onChoose(n === 1 ? "single" : "group", n);
          }}>
            {Array.from({ length: 16 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}{i === 15 ? " (whole team)" : ""}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}

export default function PiecePicker({
  game,
  owned,
  labels,
  mode,
  claim,
  inspect,
  name,
  setName,
}) {
  const [color, setColor] = useState(owned[0]?.color || "w");
  const [ids, setIds] = useState(
    owned[0]?.control === mode ? owned.map((p) => p.id) : [],
  );
  const team = game.pieces.filter((p) => p.color === color);
  const taken = (p) => p.owner && p.owner !== owned[0]?.owner;
  const groups =
    mode === "type"
      ? ["p", "n", "b", "r", "q", "k"].map((type) =>
          team.filter((p) => p.type === type),
        )
      : team.map((p) => [p]);
  const choose = (group) => {
    const first = group[0];
    const occupied = group.find(taken);
    if (occupied) return inspect(occupied);
    if (mode !== "group") return claim(first, name, mode);
    setIds(
      ids.includes(first.id)
        ? ids.filter((id) => id !== first.id)
        : [...ids, first.id],
    );
  };
  const title =
    mode === "type"
      ? "Pick a piece type"
      : mode === "group"
        ? `Pick up to ${game.pieceLimit} pieces`
        : "Pick one piece";
  return (
    <div className="piece-picker">
      <h2>{title}</h2>
      <div className="team-picker" role="group" aria-label="Choose a team">
        {["w", "b"].map((c) => (
          <button
            key={c}
            aria-pressed={c === color}
            onClick={() => {
              if (color !== c) {
                setColor(c);
                setIds([]);
              }
            }}
          >
            <span className={"team-mark " + (c === "w" ? "white" : "black")} />
            {c === "w" ? "White" : "Black"}
          </button>
        ))}
      </div>
      <p>
        {mode === "type"
          ? "Pick a type to take all of those pieces on this team."
          : mode === "group"
            ? "Choose pieces on the same team. Tap again to remove one."
            : "Pick a piece. A name means someone already plays it."}
      </p>
      {mode === "group" && (
        <label className="piece-limit">
          Quick select by type
          <select value="" onChange={(event) => {
            const type = event.target.value;
            setIds(team.filter((p) => p.type === type && !taken(p)).slice(0, game.pieceLimit).map((p) => p.id));
          }}>
            <option value="" disabled>Choose a type</option>
            {["p", "n", "b", "r", "q", "k"].map((type) => (
              <option key={type} value={type} disabled={!team.some((p) => p.type === type && !taken(p))}>{labels[type]}</option>
            ))}
          </select>
        </label>
      )}
      <div className={mode === "type" ? "type-grid" : "seat-grid"}>
        {groups.map((group) => {
          const p = group[0],
            occupied = group.find(taken);
          const picked =
            mode === "group"
              ? ids.includes(p.id)
              : group.every((x) => x.owner && !taken(x));
          const label = labels[p.type] + (group.length > 1 ? "s" : "");
          return (
            <button
              key={p.id}
              data-taken={!!occupied}
              aria-pressed={picked}
              disabled={
                mode === "group" &&
                ids.length >= game.pieceLimit &&
                !picked &&
                !occupied
              }
              onClick={() => choose(group)}
            >
              <Piece type={p.type} color={color} />
              <span>
                {mode === "type" ? group.length + " " + label : label}
              </span>
              <small>
                {occupied
                  ? occupied.name
                  : picked
                    ? mode === "group"
                      ? p.id.toUpperCase() + " ✓"
                      : "You"
                    : mode === "type"
                      ? "Open"
                      : p.id.toUpperCase()}
              </small>
            </button>
          );
        })}
      </div>
      {mode === "group" && (
        <button
          className="primary full"
          disabled={ids.length < 1}
          onClick={() =>
            claim(
              team.find((p) => p.id === ids[0]),
              name,
              mode,
              ids,
            )
          }
        >
          {ids.length === 0 ? "Pick at least one piece" : "Play these " + ids.length + (ids.length === 1 ? " piece" : " pieces")}
        </button>
      )}
      <label className="field-label">
        Your name
        <input
          value={name}
          maxLength={24}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      {owned.length > 0 && name.trim() !== owned[0].name && (
        <button className="outline-button" onClick={() => claim(owned[0])}>
          Save name
        </button>
      )}
    </div>
  );
}
