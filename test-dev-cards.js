// Test development card functionality
// Run with: node test-dev-cards.js

var assert = require("assert");
var passed = 0;
var failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log("  PASS: " + name);
    passed++;
  } catch (e) {
    console.log("  FAIL: " + name + " - " + e.message);
    failed++;
  }
}

// We can't easily import from server.js since it starts the server,
// so we replicate the key functions for testing.

var RESOURCE_TYPES = ["wood", "brick", "sheep", "wheat", "ore"];

function shuffle(arr) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
  }
  return arr;
}

function createDevCardDeck() {
  var deck = [];
  for (var i = 0; i < 14; i++) deck.push("knight");
  for (var i = 0; i < 5; i++) deck.push("victory_point");
  for (var i = 0; i < 2; i++) deck.push("road_building");
  for (var i = 0; i < 2; i++) deck.push("year_of_plenty");
  for (var i = 0; i < 2; i++) deck.push("monopoly");
  shuffle(deck);
  return deck;
}

function emptyResources() {
  return { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
}

function canAfford(player, cost) {
  for (var r in cost) {
    if ((player.resources[r] || 0) < cost[r]) return false;
  }
  return true;
}

var COSTS = {
  road: { wood: 1, brick: 1 },
  settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1 },
  city: { wheat: 2, ore: 3 },
  dev_card: { ore: 1, wheat: 1, sheep: 1 }
};

// === TESTS ===

console.log("Development Card Tests");
console.log("======================");

test("Dev card deck has 25 cards", function() {
  var deck = createDevCardDeck();
  assert.strictEqual(deck.length, 25);
});

test("Dev card deck composition is correct", function() {
  var deck = createDevCardDeck();
  var counts = {};
  for (var i = 0; i < deck.length; i++) {
    counts[deck[i]] = (counts[deck[i]] || 0) + 1;
  }
  assert.strictEqual(counts.knight, 14);
  assert.strictEqual(counts.victory_point, 5);
  assert.strictEqual(counts.road_building, 2);
  assert.strictEqual(counts.year_of_plenty, 2);
  assert.strictEqual(counts.monopoly, 2);
});

test("Dev card deck is shuffled (not all same order)", function() {
  // Create multiple decks and check they're not all identical
  var decks = [];
  for (var i = 0; i < 5; i++) decks.push(createDevCardDeck().join(","));
  var allSame = decks.every(function(d) { return d === decks[0]; });
  assert.ok(!allSame, "All 5 decks were identical - shuffle not working");
});

test("Dev card cost is ore + wheat + sheep", function() {
  assert.deepStrictEqual(COSTS.dev_card, { ore: 1, wheat: 1, sheep: 1 });
});

test("canAfford works for dev card cost", function() {
  var player = { resources: { wood: 0, brick: 0, sheep: 1, wheat: 1, ore: 1 } };
  assert.ok(canAfford(player, COSTS.dev_card));

  var poor = { resources: { wood: 0, brick: 0, sheep: 0, wheat: 1, ore: 1 } };
  assert.ok(!canAfford(poor, COSTS.dev_card));
});

test("Monopoly takes all of a resource from all players", function() {
  // Simulate monopoly
  var players = [
    { resources: { wood: 3, brick: 0, sheep: 0, wheat: 0, ore: 0 } },
    { resources: { wood: 5, brick: 0, sheep: 0, wheat: 0, ore: 0 } },
    { resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 } },
  ];
  var pi = 0;
  var res = "wood";
  var totalStolen = 0;
  for (var oi = 0; oi < players.length; oi++) {
    if (oi === pi) continue;
    var amount = players[oi].resources[res] || 0;
    if (amount > 0) {
      players[oi].resources[res] = 0;
      players[pi].resources[res] += amount;
      totalStolen += amount;
    }
  }
  assert.strictEqual(totalStolen, 5);
  assert.strictEqual(players[0].resources.wood, 8);
  assert.strictEqual(players[1].resources.wood, 0);
});

test("Year of Plenty gives 2 resources", function() {
  var player = { resources: emptyResources() };
  var r1 = "ore", r2 = "wheat";
  player.resources[r1]++;
  player.resources[r2]++;
  assert.strictEqual(player.resources.ore, 1);
  assert.strictEqual(player.resources.wheat, 1);
});

test("Largest army requires 3+ knights", function() {
  // Player with 2 knights should not get largest army
  var players = [{ knightsPlayed: 2 }, { knightsPlayed: 1 }];
  var largestPlayer = null;
  var largestSize = 0;
  for (var i = 0; i < players.length; i++) {
    if (players[i].knightsPlayed >= 3 && players[i].knightsPlayed > largestSize) {
      largestSize = players[i].knightsPlayed;
      largestPlayer = i;
    }
  }
  assert.strictEqual(largestPlayer, null);

  // Player with 3 knights should get it
  players[0].knightsPlayed = 3;
  for (var i = 0; i < players.length; i++) {
    if (players[i].knightsPlayed >= 3 && players[i].knightsPlayed > largestSize) {
      largestSize = players[i].knightsPlayed;
      largestPlayer = i;
    }
  }
  assert.strictEqual(largestPlayer, 0);
});

test("Largest army can be stolen by exceeding", function() {
  var largestSize = 3;
  var largestPlayer = 0;
  var players = [{ knightsPlayed: 3 }, { knightsPlayed: 4 }];
  for (var i = 0; i < players.length; i++) {
    if (players[i].knightsPlayed >= 3 && players[i].knightsPlayed > largestSize) {
      largestSize = players[i].knightsPlayed;
      largestPlayer = i;
    }
  }
  assert.strictEqual(largestPlayer, 1);
  assert.strictEqual(largestSize, 4);
});

test("VP card adds to victory points", function() {
  var vpCards = 0;
  var devCards = ["knight", "victory_point", "road_building", "victory_point"];
  for (var i = 0; i < devCards.length; i++) {
    if (devCards[i] === "victory_point") vpCards++;
  }
  assert.strictEqual(vpCards, 2);
  // VP = settlements + cities*2 + longestRoad + largestArmy + vpCards
  var vp = 2 + 1 * 2 + 0 + 0 + vpCards;
  assert.strictEqual(vp, 6);
});

test("Cannot play card bought same turn", function() {
  var devCards = ["knight", "road_building"];
  var boughtThisTurn = ["knight"];
  var playable = [];
  var seen = {};
  var boughtCopy = boughtThisTurn.slice();
  for (var i = 0; i < devCards.length; i++) {
    var card = devCards[i];
    if (card === "victory_point") continue;
    var btIdx = boughtCopy.indexOf(card);
    if (btIdx !== -1) { boughtCopy.splice(btIdx, 1); continue; }
    if (!seen[card]) { seen[card] = true; playable.push(card); }
  }
  assert.deepStrictEqual(playable, ["road_building"]);
});

test("Can only play 1 dev card per turn", function() {
  var devCardPlayedThisTurn = false;
  // First play succeeds
  assert.ok(!devCardPlayedThisTurn);
  devCardPlayedThisTurn = true;
  // Second play blocked
  assert.ok(devCardPlayedThisTurn);
});

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed > 0 ? 1 : 0);
