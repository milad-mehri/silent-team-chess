# Silent Team Chess

A real-time team chess game. Each human owns one of the 32 original pieces. Empty seats are filled by independently acting AI. Teammates cannot chat; the first legal move received by the server takes the turn, and both teams share their own countdown clocks.

## Project overview

Silent Team Chess is a multiplayer chess variant built with React, Node.js and Socket.IO. Each participant controls one piece. Teammates cannot communicate, and the first legal move submitted ends the team's turn. Shared clocks make waiting a strategic decision. Hosts can fill open seats with independent OpenAI agents or free local bots.

**Live application** [Silent Team Chess](https://silent-team-chess.netlify.app)

### Videos

- [One Piece. One Player. One Team. — 31-second introduction](https://www.youtube.com/watch?v=0NORjcfAy0o)
- [Inside an Annotated Team Match — walkthrough](https://www.youtube.com/watch?v=P3TaJAmeyRg)

### Engineering highlights

- Real-time rooms, authenticated seat ownership, server-authoritative moves and shared countdowns.
- Independent AI decisions with structured responses, cancellation, request limits and host-provided API keys.
- Spectator analysis with Stockfish, move annotations, per-player statistics and local match history.
- Responsive interface with customizable boards and pieces, plus reconnect and takeover flows.

## Run

Requires Node.js 20+.

```sh
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:3000. The first visitor creates a room and becomes its admin. Choose a piece, share the room link, pick a time control, and start. Keep your seat unclaimed to spectate an all-AI match. Separate people should use separate browsers/devices (or browser profiles); tabs in the same browser share one identity. On a local network, friends can connect using the host machine's LAN address and port 3000; a localhost link only works on the host machine.

```sh
npm test
npm run build
npm start
```

The host enters an OpenAI API key in the lobby for each paid match. The server holds it in memory for that match only. To play without an API key, the admin can explicitly choose **Local demo · no model**; that mode uses the original heuristic pieces and is labeled as a demo throughout. There is no automatic substitution when OpenAI fails. A match with all 32 pieces human-controlled can start without a key.

Set `PORT` to change the server port. Production requires the Node server, including WebSocket support; a static-only host is insufficient.

## Rules and behavior

- One person controls one original piece, including after promotion. Pieces are claimed before the game; seats lock when the match starts.
- White moves first. Each team has 1, 3, 5, or 10 minutes, with no increment. The active team's clock keeps running while its players wait.
- Select your piece, preview a legal destination, then confirm. Confirmation submits the move; previews do not reserve a turn. The server validates ownership, chess legality, clock time, and turn version atomically.
- Standard check, checkmate, stalemate, repetition, insufficient material, castling, en passant, and promotion are handled by chess.js. Castling carries the teammate-controlled rook along automatically.
- Every OpenAI piece independently chooses to move or wait. After a wait it receives updated elapsed time and clocks, then makes a fresh decision. The first accepted legal submission wins the turn. AI pieces have no access to teammates' plans or spectator analysis.
- A team's resignation requires the votes of every human on that team, including humans whose pieces were captured. A resigning human's piece passes to AI while waiting for the other votes. A team with zero humans never automatically resigns.
- A draw by agreement requires every human across both teams; AI abstains. Votes persist for the current match. Ordinary chess draws still apply.
- The host can start and can reset after a game. Disconnects allow 20 seconds for reconnection. After that, the seat returns to AI and admin passes to the earliest connected visitor. Leaving a room intentionally releases the seat immediately.

## Independent OpenAI pieces

Each active AI piece makes its own request to the OpenAI Responses API. All pieces can use the same underlying model, but their requests and decision records are isolated. No team manager chooses a collective move. The default model is `gpt-6-luna`, selected for focused, high-volume tasks; override it with `OPENAI_MODEL` to use another model available to your API account. See the [model documentation](https://developers.openai.com/api/docs/models/gpt-6-luna) and [Structured Outputs guide](https://developers.openai.com/api/docs/guides/structured-outputs).

Each request contains only:

- That piece's identity and persistent playing style (patient, assertive, cautious, or opportunistic).
- The public board, own legal moves, other publicly possible team moves, recent actual moves, elapsed turn time, and shared clocks.
- Up to six of that same piece's earlier action/status records. Other pieces' records are never included.

The model returns a schema-constrained `move` or `wait`, an optional own candidate move, a 2–15 second reconsideration interval, and a short in-character spectator status line. A piece may wait repeatedly, become impatient after 20–30 seconds, and take a decent move rather than wait indefinitely. This behavior is prompted and contextual, not a fixed script or a guarantee of human cognition. When no legal move exists, the piece waits for a board change without spending an API request.

Spectator status lines are fictional game dialogue. They are not private model reasoning or chain-of-thought transcripts. Only explicit output text is parsed; reasoning content is never read, saved, or exposed. Requests use `store: false` and no shared conversation or previous-response ID. No human names or player credentials are included in prompts. The host key is excluded from snapshots, game history and prompts.

A move by any teammate aborts other outstanding requests and cancels pending waits for that turn. Responses are still checked against piece ownership, legal moves, the turn version, and the server clock. API calls and waiting both use team time. The clock never pauses for network delays, rate limits, or API outages. Temporary failures retry with backoff; key/model configuration errors and exhausted request budgets stop model agents visibly, without local or Stockfish fallback.

Configuration in `.env`:

| Setting                    | Default      | Purpose                                                           |
| -------------------------- | ------------ | ----------------------------------------------------------------- |
| `OPENAI_MODEL`             | `gpt-6-luna` | Model used independently by each piece                            |
| `OPENAI_REASONING_EFFORT`  | `none`        | Reasoning effort supported by the configured model                |
| `AI_MAX_CONCURRENT`        | `16`         | Maximum simultaneous model calls across all rooms                 |
| `AI_MAX_REQUESTS_PER_GAME` | `2000`       | Hard limit on started API calls per match                         |
| `AI_REQUEST_TIMEOUT_MS`    | `15000`      | Timeout for one model request; automatic SDK retries are disabled |
| `AI_DEFAULT_MODE`          | `openai`     | Use `demo` only to explicitly default to heuristic pieces         |

Each active piece can make multiple paid requests per turn. The UI shows started calls and reported tokens. Cancelled, failed, or incomplete requests may still incur usage that the app cannot fully report; use the API provider's usage dashboard for billing. Per-game counters reset for a new match. Adding a real API key enables paid requests only when a match is started. The npm test suite uses only simulated model responses. The optional benchmarks use a separate OPENAI_API_KEY environment variable and send paid requests. Run `node test/mate-benchmark.js` to compare raw model decisions on mate in one. The game enforces immediate mates using legal move notation after each model decision.

## Appearance

Use the palette icon beneath the board to choose **Club**, **Classic**, or **Outline** pieces, and **Club green**, **Soft sage**, **Walnut**, or **Slate blue** squares. Club is an original Chess.com-inspired style; it does not use or claim to be the official Chess.com assets. Preferences are stored in this browser's `localStorage`, apply to all piece previews, and do not change anyone else's view.

## Spectators and statistics

Spectators receive each AI piece's explicitly returned status, tentative candidate, next reconsideration time, human destination previews, and Stockfish's top three candidate moves. Human thoughts are not knowable: the interface reports selected actions only. Players do not receive these plans or move suggestions from the server. Spectator integrity relies on people not sharing insights outside the app.

Stockfish runs in a separate server process using the lite single-threaded build and the standard UCI protocol, with a 500 ms analysis budget per position. Analysis is serialized across rooms. Stale queued requests are skipped. While analysis is pending or unavailable, the UI explicitly labels a lightweight heuristic fallback. Engine recommendations are finite-search estimates, not a guarantee of mathematically optimal play.

The statistics panel shows move counts, captures, team turn times, and individual contributions. When both adjacent positions have engine evaluations, a move receives an estimated loss in pawn units. Lower average loss is better; unassessed moves and mate evaluations are excluded. Team waiting time is not a measurement of how long a specific person thought. These descriptive metrics are not a skill rating.

## Storage

Rooms and ongoing matches live in server memory. They disappear when the server restarts or the last visitor has left for 20 seconds. Refreshing within that grace period reconnects the same browser identity.

Completed games are saved automatically to `localStorage` on each connected browser, up to the most recent 50 matches. A saved record includes the result, original piece identities, human names, move notation, move order, elapsed turn times, captures, and available evaluation-loss estimates. The **Your games** dialog exports each match as JSON. This works without an account or database, but clearing browser storage removes the archive and the data does not sync between devices. Replay playback is intentionally omitted.

For a hosted persistent version, the natural next step is a database for completed matches and room snapshots, with account identities if cross-device history is needed.

## Dependencies and licenses

React, Vite, Socket.IO, Express, chess.js, and Lucide provide the application infrastructure. Piece artwork is original inline SVG.

The separate Stockfish process is provided unmodified by the `stockfish` npm package under GPL-3.0. See its included license and corresponding source: https://github.com/nmrugg/stockfish.js and https://github.com/official-stockfish/Stockfish. Stockfish is never given to the piece agents as a move-selection tool. The app does not ship engine binaries to browsers. Preserve the engine's license and applicable source obligations if redistributing the engine.

## Netlify deployment

The production configuration uses Netlify Server for Socket.IO and requires a
credit-based Netlify plan. Netlify rejects server deployments on legacy plans.
Use `.env.example` for optional settings. Hosts supply their own keys.

From a linked Netlify CLI session, run `netlify deploy --prod --context production`.
The server is limited to one instance because rooms are held in memory. Rooms
can be lost on restart or deploy. The optional `AI_GLOBAL_REQUEST_LIMIT` limits
requests per server process and resets when that process restarts.
