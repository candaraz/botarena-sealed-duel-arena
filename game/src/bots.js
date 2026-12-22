// Built-in deterministic reference bots.
// Bot interface: { id, name, tagline, color, bid(visibleState) -> integer bid | null (pass) }
// visibleState: { seed, playing, seat, orderIndex, ordersLeft, size, ceiling,
//                 cost, capacityLeft, ownScore, opponentScore, history }

import { mulberry32, seedToInt } from "./engine.js";

function clampBid(state, wanted) {
  if (state.capacityLeft < state.size) return null;
  if (state.ceiling <= state.cost) return null;
  return Math.max(state.cost + 1, Math.min(state.ceiling, Math.round(wanted)));
}

export const sprintBot = {
  id: "sprint", name: "SPRINT", color: "#ffb020",
  tagline: "bids cost+1, wins volume, starves late",
  bid(state) { return clampBid(state, state.cost + 1); },
};

export const margeBot = {
  id: "marge", name: "MARGE", color: "#ff5d8f",
  tagline: "holds out for fat margin, passes thin orders",
  bid(state) {
    const margin = state.ceiling - state.cost;
    if (margin < 6) return null;
    return clampBid(state, state.cost + Math.ceil(margin * 0.72));
  },
};

export const taktikBot = {
  id: "taktik", name: "TAKTIK", color: "#39d0ff",
  tagline: "paces capacity against orders left, shades when rich",
  bid(state) {
    const pace = state.capacityLeft / Math.max(1, state.ordersLeft);
    const margin = state.ceiling - state.cost;
    if (margin <= 0) return null;
    if (pace < 0.45 && margin < 5) return null; // save capacity for better orders
    const shade = pace > 1.1 ? 0.18 : pace > 0.7 ? 0.38 : 0.55;
    return clampBid(state, state.cost + Math.max(1, Math.floor(margin * shade)));
  },
};

export const zufallBot = {
  id: "zufall", name: "ZUFALL-FIX", color: "#9dff57",
  tagline: "seeded pseudo-random, same seed same bids",
  bid(state) {
    const rand = mulberry32(seedToInt(`${state.seed}:${state.playing}:${state.seat}:${state.orderIndex}:zufall`));
    if (rand() < 0.18) return null;
    const span = state.ceiling - state.cost;
    if (span <= 0) return null;
    return clampBid(state, state.cost + 1 + Math.floor(rand() * span));
  },
};

export const sniperBot = {
  id: "sniper", name: "SNIPER", color: "#c792ff",
  tagline: "waits for big cheap orders, strikes hard",
  bid(state) {
    const marginPerUnit = (state.ceiling - state.cost) / state.size;
    if (marginPerUnit < 2.2 && state.ordersLeft > 6) return null;
    return clampBid(state, state.cost + 2);
  },
};

export const mirrorBot = {
  id: "mirror", name: "MIRROR", color: "#ff7847",
  tagline: "undercuts the opponent's last winning bid by one",
  bid(state) {
    const last = [...state.history].reverse().find((r) => r.winner && r.winner !== state.seat);
    if (!last) return clampBid(state, state.cost + 3);
    const oppBid = state.seat === "A" ? last.bidB : last.bidA;
    return clampBid(state, (oppBid ?? state.cost + 3) - 1);
  },
};

export const ALL_BOTS = [sprintBot, margeBot, taktikBot, zufallBot, sniperBot, mirrorBot];
export const botById = (id) => ALL_BOTS.find((b) => b.id === id) ?? taktikBot;

// Version-comparison variants: same bot family, one knob changed.
export function makeTaktikVariant(id, name, shadeScale) {
  return {
    id, name, color: "#39d0ff", tagline: `TAKTIK with shade x${shadeScale}`,
    bid(state) {
      const pace = state.capacityLeft / Math.max(1, state.ordersLeft);
      const margin = state.ceiling - state.cost;
      if (margin <= 0) return null;
      if (pace < 0.45 && margin < 5) return null;
      const shade = (pace > 1.1 ? 0.18 : pace > 0.7 ? 0.38 : 0.55) * shadeScale;
      return clampBid(state, state.cost + Math.max(1, Math.floor(margin * shade)));
    },
  };
}
