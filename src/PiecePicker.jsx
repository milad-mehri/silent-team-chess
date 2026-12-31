import React, { useState } from "react";
import { Piece } from "./appearance";
import { groupLimit } from "../shared/seats.js";

const modes = [
  { id: "single", title: "One piece", example: "Just a knight", icons: "n" },
  { id: "group", title: "2–4 pieces", example: "Pick any mix", icons: "nr" },
  { id: "type", title: "One type", example: "All 8 pawns", icons: "ppp" },
];

export function ControlChoices({ onChoose, mode }) {
  return (
    <div
      className="control-choices"
      role="group"
      aria-label="How many pieces do you control?"
    >
      {modes.map(({ id, title, example, icons }) => (
        <button
          key={id}
          aria-pressed={id === mode}
          onClick={() => onChoose(id)}
        >
          <span className="choice-icons" aria-hidden="true">
            {[...icons].map((type, i) => (
              <Piece key={i} color="w" type={type} />
            ))}
          </span>
          <b>{title}</b>
          <small>{example}</small>
        </button>
      ))}
    </div>
  );
}

export default function PiecePicker({
  game,
  owned,
  labels,
  mode,
  changeMode,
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
        ? "Pick 2–4 pieces"
        : "Pick one piece";
  return (
    <div className="piece-picker">
      <h2>{title}</h2>
      <ControlChoices
        mode={mode}
        onChoose={(next) => {
          if (next === mode) return;
          setIds(
            owned[0]?.control === next && owned[0].color === color
              ? owned.map((p) => p.id)
              : [],
          );
          changeMode(next);
        }}
      />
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
                ids.length >= groupLimit &&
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
          disabled={ids.length < 2}
          onClick={() =>
            claim(
              team.find((p) => p.id === ids[0]),
              name,
              mode,
              ids,
            )
          }
        >
          {ids.length < 2
            ? ids.length
              ? "Pick one more"
              : "Pick at least two"
            : "Play these " + ids.length + " pieces"}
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
