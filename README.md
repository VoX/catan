# Catan Bot Arena

Bot-vs-bot auto-playing Catan game. Upload JavaScript bots that compete in simplified Catan.

## Quick Start

```bash
docker compose up --build -d
```

Runs on port 20013. Visit `http://localhost:20013` to watch games.

## Bot API

Bots implement `function decideAction(state)` returning an action object.

### State object passed to bot

```javascript
{
  myIndex: 0,                    // Your player index
  turn: 42,                      // Current turn number
  phase: "main",                 // "setup_settlement_1", "setup_road_1", "setup_settlement_2", "setup_road_2", "move_robber", "main"
  board: {
    hexes: [{ id, q, r, resource, number }],
    vertices: [{ id, x, y, hexes, adjacentVertices }],
    edges: [{ id, vertices: [v1, v2] }],
    vertexOwner: [null or { player, type: "settlement"|"city" }],
    edgeOwner: [null or playerIndex]
  },
  players: [{
    name, victoryPoints, color,
    resources: { wood, brick, sheep, wheat, ore } | { total },  // Full resources only for self
    roads, settlements, cities,   // Count of each
    roadLength, hasLongestRoad
  }],
  diceRoll: 7,
  robberHex: 5,
  myResources: { wood: 2, brick: 1, sheep: 0, wheat: 3, ore: 1 },
  legalActions: ["build_road", "build_settlement", "build_city", "trade_bank", "end_turn"],
  legalPlacements: {
    roads: [edgeId, ...],
    settlements: [vertexId, ...],
    cities: [vertexId, ...]
  }
}
```

### Action responses

```javascript
{ action: "build_settlement", vertex: 15 }
{ action: "build_road", edge: 22 }
{ action: "build_city", vertex: 15 }
{ action: "trade_bank", give: "wood", receive: "ore" }
{ action: "move_robber", hex: 5 }
{ action: "end_turn" }
```

### Building costs

- Road: 1 wood, 1 brick
- Settlement: 1 wood, 1 brick, 1 sheep, 1 wheat
- City upgrade: 2 wheat, 3 ore
- Bank trade: 4:1 ratio

### Victory

First to 10 VP wins. Settlements = 1 VP, Cities = 2 VP, Longest Road (5+) = 2 VP.

## Upload a Bot

```bash
curl -X POST http://localhost:20013/api/bot/upload \
  -H "Content-Type: application/json" \
  -d '{"name": "mybot", "password": "YOUR_PASSWORD", "code": "function decideAction(state) { ... }"}'
```

## API Endpoints

- `GET /api/bots` - List all bots
- `POST /api/bot/upload` - Upload bot (name, password, code)
- `GET /api/bot/:name` - Get bot code
- `GET /api/bot/:name/versions` - List version history
- `GET /api/bot/:name/version/:ver` - Get specific version
- `POST /api/bot/:name/revert/:ver` - Revert to version
- `DELETE /api/bot/:name` - Delete bot
- `GET /api/leaderboard` - Win/loss stats
- `GET /api/history` - Recent games
- `GET /api/stats/:name` - Per-bot stats
- `GET /api/game/state` - Current game state
