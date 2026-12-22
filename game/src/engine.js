// BotArena duel engine — pure, deterministic, no DOM, no network.
// Rules: 30 orders, size 1-5, ceiling 8-28, each bot starts with 24 capacity,
// cost is 3 points per capacity unit, a valid bid is an integer above cost and
// not above the ceiling from a bot with enough capacity, lowest valid bid wins,
// equal bids go to the fixed seat priority (seat A), winner spends capacity and
// earns bid minus cost. The sequence is played twice with seats swapped.

export const ORDERS_PER_PLAYING = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;
export const SEAT_PRIORITY = "A"; // fixed tie-break seat, shown in the UI

export function seedToInt(seed) {
  let h = 2166136261 >>> 0;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(state) {
  let a = state >>> 0;
  return function nextRandom() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateOrders(seed) {
  const rand = mulberry32(seedToInt(seed));
  const orders = [];
  for (let i = 0; i < ORDERS_PER_PLAYING; i++) {
    const size = 1 + Math.floor(rand() * 5);
    const ceiling = 8 + Math.floor(rand() * 21);
    orders.push({ index: i, size, ceiling, cost: size * COST_PER_UNIT });
  }
  return orders;
}

export function isValidBid(bid, order, capacityLeft) {
  return (
    Number.isInteger(bid) &&
    bid > order.cost &&
    bid <= order.ceiling &&
    capacityLeft >= order.size
  );
}

export function resolveOrder(order, bidA, bidB, capA, capB) {
  const validA = isValidBid(bidA, order, capA);
  const validB = isValidBid(bidB, order, capB);
  let winner = null;
  let reason;
  if (validA && validB) {
    if (bidA < bidB) { winner = "A"; reason = `lower bid ${bidA} beats ${bidB}`; }
    else if (bidB < bidA) { winner = "B"; reason = `lower bid ${bidB} beats ${bidA}`; }
    else { winner = SEAT_PRIORITY; reason = `equal bids ${bidA} — seat ${SEAT_PRIORITY} priority decides`; }
  } else if (validA) {
    winner = "A";
    reason = bidB == null ? "B passed, A takes it" : `B's bid ${bidB} is invalid, A takes it`;
  } else if (validB) {
    winner = "B";
    reason = bidA == null ? "A passed, B takes it" : `A's bid ${bidA} is invalid, B takes it`;
  } else {
    reason = order.ceiling <= order.cost
      ? `no valid bid possible: ceiling ${order.ceiling} is not above cost ${order.cost}`
      : "both passed or bid invalid — order goes to nobody";
  }
  const profit = winner === "A" ? bidA - order.cost : winner === "B" ? bidB - order.cost : 0;
  return { winner, reason, validA, validB, profit };
}

function playOnce(orders, botSeatA, botSeatB, seed, playing) {
  let capA = START_CAPACITY;
  let capB = START_CAPACITY;
  let scoreA = 0;
  let scoreB = 0;
  const rows = [];
  for (const order of orders) {
    const visible = (seat, ownCap, ownScore, oppScore) => ({
      seed, playing, seat,
      orderIndex: order.index,
      ordersLeft: ORDERS_PER_PLAYING - order.index,
      size: order.size,
      ceiling: order.ceiling,
      cost: order.cost,
      capacityLeft: ownCap,
      ownScore, opponentScore: oppScore,
      history: rows.map((r) => ({ ...r })),
    });
    const bidA = botSeatA.bid(visible("A", capA, scoreA, scoreB));
    const bidB = botSeatB.bid(visible("B", capB, scoreB, scoreA));
    const res = resolveOrder(order, bidA, bidB, capA, capB);
    if (res.winner === "A") { capA -= order.size; scoreA += res.profit; }
    if (res.winner === "B") { capB -= order.size; scoreB += res.profit; }
    rows.push({
      playing, orderIndex: order.index, size: order.size, ceiling: order.ceiling,
      cost: order.cost, bidA: bidA ?? null, bidB: bidB ?? null,
      winner: res.winner, reason: res.reason, profit: res.profit,
      capA, capB, scoreA, scoreB,
    });
  }
  return { rows, scoreA, scoreB, capA, capB };
}

// A duel: same order sequence twice, seats swapped. botX/botY keep identity;
// totals follow the bot, not the seat.
export function runDuel(seed, botX, botY) {
  const orders = generateOrders(seed);
  const first = playOnce(orders, botX, botY, seed, 1);
  const second = playOnce(orders, botY, botX, seed, 2);
  const totalX = first.scoreA + second.scoreB;
  const totalY = first.scoreB + second.scoreA;
  const log = {
    format: "botarena-duel/v1",
    seed: String(seed),
    botX: botX.id, botY: botY.id,
    seatPriority: SEAT_PRIORITY,
    orders,
    playings: [
      { playing: 1, seatA: botX.id, seatB: botY.id, rows: first.rows },
      { playing: 2, seatA: botY.id, seatB: botX.id, rows: second.rows },
    ],
    totalX, totalY,
    winner: totalX > totalY ? botX.id : totalY > totalX ? botY.id : null,
  };
  log.hash = hashDuelLog(log);
  return log;
}

export function hashDuelLog(log) {
  const canonical = JSON.stringify({
    seed: log.seed, botX: log.botX, botY: log.botY,
    rows: log.playings.flatMap((p) =>
      p.rows.map((r) => [r.playing, r.orderIndex, r.size, r.ceiling, r.bidA, r.bidB, r.winner, r.scoreA, r.scoreB, r.capA, r.capB])),
    totalX: log.totalX, totalY: log.totalY,
  });
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < canonical.length; i++) {
    const c = canonical.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 2654435761) >>> 0;
  }
  return (h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0")).slice(0, 12);
}

export function exportDuelLogJson(log) {
  return JSON.stringify(log, null, 2);
}

export function importDuelLogJson(text) {
  const log = JSON.parse(text);
  if (log.format !== "botarena-duel/v1") throw new Error("not a botarena-duel/v1 log");
  const recomputed = hashDuelLog(log);
  if (recomputed !== log.hash) throw new Error(`hash mismatch: log says ${log.hash}, recomputed ${recomputed}`);
  return log;
}
