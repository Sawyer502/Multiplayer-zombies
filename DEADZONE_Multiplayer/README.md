# DEADZONE — Multiplayer

This version replaces the unavailable `claude.use('room')` integration with a Socket.IO lobby server.

## Features
- DEADZONE intro screen
- Public lobby browser and public lobby creation
- Private lobbies with six-character invite codes
- Lobby roster and host-only Start Game control
- Solo play remains available
- Host-authoritative zombie/wave simulation with player-state synchronization

## Run locally
1. Install Node.js 18 or newer.
2. In this folder, run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:3000` in two browser tabs/devices to test multiplayer.

## Deploy to Render
Create a **Web Service** from this project repository. Render will detect `package.json`.
- Build command: `npm install`
- Start command: `npm start`
- Runtime: Node

Use the Render service URL for the game. Both the game and Socket.IO server are served from the same origin, so no separate multiplayer URL is needed.

## Important
Public lobbies are listed only while the server process is running. This starter uses in-memory lobby storage; restarting/redeploying the server clears active lobbies. It is intended for small friend groups and casual rooms, not a large public matchmaking service. The game itself still runs in each player's browser; the server coordinates rooms and relays player/world state.


## Lobby player limit

Public and private lobbies are both limited to **4 players maximum**. The limit is enforced by the server, so clients cannot create larger rooms by changing browser-side settings.
