function decideAction(state) {
  var res = state.myResources;
  var me = state.players[state.myIndex];
  var devCards = state.myDevCards || [];
  var playable = state.playableDevCards || [];

  // === SETUP PHASES ===
  if (state.phase.startsWith("setup_settlement")) {
    // Score vertices by resource diversity and probability
    var best = -1, bestScore = -Infinity;
    for (var i = 0; i < state.legalPlacements.settlements.length; i++) {
      var v = state.legalPlacements.settlements[i];
      var vertex = state.board.vertices[v];
      var score = 0;
      var types = {};
      for (var h = 0; h < vertex.hexes.length; h++) {
        var hex = state.board.hexes[vertex.hexes[h]];
        if (hex.resource !== "desert") {
          var prob = 6 - Math.abs(7 - hex.number);
          score += prob;
          types[hex.resource] = (types[hex.resource] || 0) + prob;
        }
      }
      // Bonus for resource diversity
      var typeCount = Object.keys(types).length;
      score += typeCount * 2;
      // Bonus for ore/wheat (needed for cities and dev cards)
      if (types.ore) score += types.ore * 0.5;
      if (types.wheat) score += types.wheat * 0.5;
      // Small random tiebreak
      score += Math.random() * 0.5;
      if (score > bestScore) { bestScore = score; best = v; }
    }
    if (best >= 0) return { action: "build_settlement", vertex: best };
  }

  if (state.phase.startsWith("setup_road")) {
    // Pick road toward best future settlement spot
    var roads = state.legalPlacements.roads;
    if (roads.length > 0) {
      var bestRoad = roads[Math.floor(Math.random() * roads.length)];
      return { action: "build_road", edge: bestRoad };
    }
  }

  // === MOVE ROBBER (on 7 roll) ===
  if (state.phase === "move_robber") {
    return pickRobberTarget(state);
  }

  // === MAIN PHASE STRATEGY ===

  // Priority 1: Play knight if we have one and robber is on our hex
  if (playable.indexOf("knight") !== -1) {
    // Check if robber is hurting us
    var robberHurtsUs = false;
    for (var si = 0; si < (me.settlements || 0); si++) {
      // We don't have vertex IDs in main state easily, but we can play knight proactively
    }
    // Play knight proactively for largest army progress or if we have 2+ knights in hand
    var knightsInHand = 0;
    for (var di = 0; di < devCards.length; di++) {
      if (devCards[di] === "knight") knightsInHand++;
    }
    if (knightsInHand > 0 && (me.knightsPlayed >= 1 || knightsInHand >= 2)) {
      var robberAction = pickRobberTarget(state);
      if (robberAction && robberAction.hex !== undefined) {
        return { action: "play_knight", hex: robberAction.hex, stealFrom: robberAction.stealFrom };
      }
    }
  }

  // Priority 2: Play Year of Plenty if we're close to building something
  if (playable.indexOf("year_of_plenty") !== -1) {
    var needed = whatDoWeNeed(res);
    if (needed) {
      return { action: "play_year_of_plenty", resource1: needed[0], resource2: needed[1] };
    }
  }

  // Priority 3: Play Monopoly if opponents likely have a lot of one resource
  if (playable.indexOf("monopoly") !== -1) {
    var bestRes = pickMonopolyResource(state);
    if (bestRes) {
      return { action: "play_monopoly", resource: bestRes };
    }
  }

  // Priority 4: Build city (best VP per cost)
  if (state.legalActions.indexOf("build_city") !== -1 && state.legalPlacements.cities.length > 0) {
    return { action: "build_city", vertex: state.legalPlacements.cities[0] };
  }

  // Priority 5: Build settlement
  if (state.legalActions.indexOf("build_settlement") !== -1 && state.legalPlacements.settlements.length > 0) {
    var bestV = pickBestSettlement(state);
    return { action: "build_settlement", vertex: bestV };
  }

  // Priority 6: Buy dev card if we can afford it and it makes sense
  if (state.legalActions.indexOf("buy_dev_card") !== -1) {
    var devCardCount = devCards.length;
    // Buy dev cards if: working toward largest army, or early/mid game
    if (me.knightsPlayed + devCardCount < 5 || state.turn < 100) {
      return { action: "buy_dev_card" };
    }
  }

  // Priority 7: Build road toward expansion
  if (state.legalActions.indexOf("build_road") !== -1 && state.legalPlacements.roads.length > 0) {
    // Only build roads if we have settlements left to place or going for longest road
    if (me.settlements < 5 || me.roadLength >= 4) {
      var road = state.legalPlacements.roads[Math.floor(Math.random() * state.legalPlacements.roads.length)];
      return { action: "build_road", edge: road };
    }
  }

  // Priority 8: Play Road Building if we have roads to place
  if (playable.indexOf("road_building") !== -1) {
    var roads = getLegalRoadsFromState(state);
    if (roads.length >= 2) {
      return { action: "play_road_building", edges: [roads[0], roads[1]] };
    } else if (roads.length === 1) {
      return { action: "play_road_building", edges: [roads[0]] };
    }
  }

  // Priority 9: Bank trade
  if (state.legalActions.indexOf("trade_bank") !== -1) {
    var trade = pickBankTrade(res);
    if (trade) {
      return { action: "trade_bank", give: trade.give, receive: trade.receive };
    }
  }

  return { action: "end_turn" };

  // === HELPER FUNCTIONS ===

  function pickRobberTarget(state) {
    var hexes = state.board.hexes;
    var best = -1, bestScore = -1;
    var bestSteal = undefined;
    for (var i = 0; i < hexes.length; i++) {
      if (i === state.robberHex || hexes[i].resource === "desert") continue;
      var prob = 6 - Math.abs(7 - hexes[i].number);
      var score = prob;
      // Check if opponents have buildings here
      var hasOpponent = false;
      var hasMe = false;
      var opponentPlayers = [];
      var hexVerts = [];
      // Find vertices of this hex
      for (var vi = 0; vi < state.board.vertices.length; vi++) {
        var v = state.board.vertices[vi];
        if (v.hexes.indexOf(i) !== -1) hexVerts.push(vi);
      }
      for (var vi = 0; vi < hexVerts.length; vi++) {
        var owner = state.board.vertexOwner[hexVerts[vi]];
        if (owner) {
          if (owner.player === state.myIndex) {
            hasMe = true;
          } else {
            hasOpponent = true;
            if (opponentPlayers.indexOf(owner.player) === -1) opponentPlayers.push(owner.player);
            score += (owner.type === "city" ? 4 : 2);
          }
        }
      }
      if (hasMe) score -= 10; // Don't rob ourselves
      if (!hasOpponent) score -= 3; // Prefer hexes with opponents
      if (score > bestScore) {
        bestScore = score;
        best = i;
        bestSteal = opponentPlayers.length > 0 ? opponentPlayers[0] : undefined;
      }
    }
    if (best >= 0) return { action: "move_robber", hex: best, stealFrom: bestSteal };
    // Fallback
    var candidates = [];
    for (var i = 0; i < hexes.length; i++) {
      if (i !== state.robberHex && hexes[i].resource !== "desert") candidates.push(i);
    }
    if (candidates.length > 0) return { action: "move_robber", hex: candidates[0] };
    return { action: "move_robber", hex: 0 };
  }

  function whatDoWeNeed(res) {
    // Check if we're 2 resources away from a city
    var cityNeed = Math.max(0, 2 - res.wheat) + Math.max(0, 3 - res.ore);
    if (cityNeed <= 2 && state.legalPlacements.cities && state.legalPlacements.cities.length > 0) {
      var needs = [];
      if (res.wheat < 2) needs.push("wheat");
      if (res.ore < 3) needs.push("ore");
      while (needs.length < 2) needs.push(res.ore <= res.wheat ? "ore" : "wheat");
      return needs;
    }
    // Check if we're 2 resources away from a settlement
    var settleNeed = Math.max(0, 1 - res.wood) + Math.max(0, 1 - res.brick) + Math.max(0, 1 - res.sheep) + Math.max(0, 1 - res.wheat);
    if (settleNeed <= 2) {
      var needs = [];
      if (res.wood < 1) needs.push("wood");
      if (res.brick < 1) needs.push("brick");
      if (res.sheep < 1) needs.push("sheep");
      if (res.wheat < 1) needs.push("wheat");
      while (needs.length < 2) needs.push("ore"); // ore is always useful for dev cards
      return needs.slice(0, 2);
    }
    // Default: get ore and wheat for dev cards
    return ["ore", "wheat"];
  }

  function pickMonopolyResource(state) {
    // Estimate what opponents have based on recent production
    // Simple heuristic: pick the resource most likely to be hoarded
    var types = ["wood", "brick", "sheep", "wheat", "ore"];
    var bestRes = null, bestScore = -1;
    for (var ti = 0; ti < types.length; ti++) {
      var r = types[ti];
      var score = 0;
      // Count how many production hexes exist for this resource with high probability
      for (var hi = 0; hi < state.board.hexes.length; hi++) {
        var hex = state.board.hexes[hi];
        if (hex.resource === r && hi !== state.robberHex) {
          var prob = 6 - Math.abs(7 - hex.number);
          score += prob;
        }
      }
      // We want resources we DON'T have much of
      score -= (res[r] || 0) * 2;
      if (score > bestScore) { bestScore = score; bestRes = r; }
    }
    return bestRes;
  }

  function pickBestSettlement(state) {
    var best = -1, bestScore = -Infinity;
    for (var i = 0; i < state.legalPlacements.settlements.length; i++) {
      var v = state.legalPlacements.settlements[i];
      var vertex = state.board.vertices[v];
      var score = 0;
      for (var h = 0; h < vertex.hexes.length; h++) {
        var hex = state.board.hexes[vertex.hexes[h]];
        if (hex.resource !== "desert") {
          score += 6 - Math.abs(7 - hex.number);
        }
      }
      if (score > bestScore) { bestScore = score; best = v; }
    }
    return best >= 0 ? best : state.legalPlacements.settlements[0];
  }

  function getLegalRoadsFromState(state) {
    return state.legalPlacements.roads || [];
  }

  function pickBankTrade(res) {
    var types = ["wood", "brick", "sheep", "wheat", "ore"];
    // Find what we have excess of
    var excess = null, excessAmt = 0;
    for (var i = 0; i < types.length; i++) {
      if (res[types[i]] >= 4 && res[types[i]] > excessAmt) {
        excessAmt = res[types[i]];
        excess = types[i];
      }
    }
    if (!excess) return null;
    // Find what we need most
    // Priority: ore > wheat > brick > wood > sheep (for city/dev card strategy)
    var priority = ["ore", "wheat", "brick", "wood", "sheep"];
    for (var i = 0; i < priority.length; i++) {
      if (priority[i] !== excess && res[priority[i]] < 2) {
        return { give: excess, receive: priority[i] };
      }
    }
    return null;
  }
}
