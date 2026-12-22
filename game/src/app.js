// BotArena UI — five screens, all driven by the real duel engine in engine.js.
import { runDuel, exportDuelLogJson, importDuelLogJson, START_CAPACITY } from "./engine.js";
import { ALL_BOTS, botById, makeTaktikVariant } from "./bots.js";

const params = new URLSearchParams(location.hash.replace(/^#/, ""));
const state = {
  screen: params.get("screen") || "arena",
  botX: params.get("x") || "taktik",
  botY: params.get("y") || "sprint",
  seed: params.get("seed") || "42",
  step: Number(params.get("step") || 17),
  playing: false,
  timer: null,
  imported: null,
};
const SCREENS = [["arena", "⚔ Arena"], ["replay", "⏪ Replay"], ["league", "🏆 Leaderboard"], ["compare", "🔬 Compare"], ["dev", "🛠 Developer"]];
const app = document.getElementById("app");
const nav = document.getElementById("nav");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function currentDuel() {
  return runDuel(state.seed, botById(state.botX), botById(state.botY));
}
function flatRows(log) {
  return log.playings.flatMap((p) => p.rows.map((r) => ({ ...r, seatA: p.seatA, seatB: p.seatB })));
}
function botOptions(selected) {
  return ALL_BOTS.map((b) => `<option value="${b.id}" ${b.id === selected ? "selected" : ""}>${b.name}</option>`).join("");
}
function seedHashHtml(log) {
  return `<div class="seedhash"><div class="big">SEED <b>${esc(log.seed)}</b> · LOG #<b>${log.hash}</b></div>
  <div style="color:#93a0c4">same seed + same bots = same log, hash proves it</div></div>`;
}
function botCard(bot, score, cap, bid, isWinner, seatLabel) {
  const pct = Math.round((cap / START_CAPACITY) * 100);
  return `<div class="botcard ${isWinner ? "win" : ""}">
    <div class="botname" style="color:${bot.color}">${bot.name}</div>
    <div class="bottag">${esc(bot.tagline)} · ${seatLabel}</div>
    <div class="score">${score}</div><div class="scorelabel">POINTS (bid − cost, summed)</div>
    <div class="capbar"><div class="capfill" style="width:${pct}%;background:${bot.color}"></div></div>
    <div class="captext">capacity ${cap} / ${START_CAPACITY} units left</div>
    <div class="bid"><small>SEALED BID REVEALED</small>${bid == null ? "PASS" : bid + " pts"}${isWinner ? " 🏆" : ""}</div>
  </div>`;
}
function rowsTable(log, upto) {
  const rows = flatRows(log).slice(0, upto + 1).slice(-9);
  const name = (id) => botById(id).name;
  return `<table><tr><th>PLAYING</th><th>ORDER</th><th>SIZE</th><th>CEILING</th><th>COST</th><th>${name(log.botX)} BID</th><th>${name(log.botY)} BID</th><th>WINNER</th><th>WHY</th></tr>
  ${rows.map((r, i) => {
    const bidX = r.seatA === log.botX ? r.bidA : r.bidB;
    const bidY = r.seatA === log.botX ? r.bidB : r.bidA;
    const winId = r.winner === "A" ? r.seatA : r.winner === "B" ? r.seatB : null;
    return `<tr class="${i === rows.length - 1 ? "cur" : ""}"><td>${r.playing}/2</td><td>#${r.orderIndex + 1}</td><td>${r.size}u</td><td>${r.ceiling}</td><td>${r.cost}</td>
    <td>${bidX ?? "pass"}</td><td>${bidY ?? "pass"}</td><td>${winId ? name(winId) : "— nobody"}</td><td>${esc(r.reason)}</td></tr>`;
  }).join("")}</table>`;
}

function renderArena() {
  const log = currentDuel();
  const rows = flatRows(log);
  state.step = Math.max(0, Math.min(rows.length - 1, state.step));
  const r = rows[state.step];
  const botX = botById(log.botX), botY = botById(log.botY);
  const xIsA = r.seatA === log.botX;
  const scoreX = xIsA ? r.scoreA : r.scoreB, scoreY = xIsA ? r.scoreB : r.scoreA;
  const capX = xIsA ? r.capA : r.capB, capY = xIsA ? r.capB : r.capA;
  const bidX = xIsA ? r.bidA : r.bidB, bidY = xIsA ? r.bidB : r.bidA;
  const winId = r.winner === "A" ? r.seatA : r.winner === "B" ? r.seatB : null;
  app.innerHTML = `
  <div class="controls">
    <div><label>Bot X</label><select id="botX">${botOptions(state.botX)}</select></div>
    <div><label>Bot Y</label><select id="botY">${botOptions(state.botY)}</select></div>
    <div><label>Seed</label><input id="seed" value="${esc(state.seed)}" size="8"></div>
    <button class="btn" id="play">${state.playing ? "⏸ Pause" : "▶ Play duel"}</button>
    <button class="btn ghost" id="back">◀ Step back</button>
    <button class="btn ghost" id="fwd">Step forward ▶</button>
    ${seedHashHtml(log)}
  </div>
  <div class="versus">
    ${botCard(botX, scoreX, capX, bidX, winId === log.botX, xIsA ? "seat A (tie priority)" : "seat B")}
    <div class="ordercard">
      <div class="num">PLAYING ${r.playing}/2 · ORDER ${r.orderIndex + 1} / 30</div>
      <div class="size">${r.size} units</div>
      <div class="ceil">price ceiling ${r.ceiling} pts · cost ${r.cost} pts</div>
      <div class="why">${winId ? botById(winId).name + " wins +" + r.profit + " pts — " : ""}${esc(r.reason)}</div>
      <div style="margin-top:10px;font-weight:800">duel total so far: ${botX.name} ${scoreX} — ${scoreY} ${botY.name}<br>
      final (both playings): ${log.totalX} — ${log.totalY}${log.winner ? " · " + botById(log.winner).name + " takes the duel" : " · draw"}</div>
    </div>
    ${botCard(botY, scoreY, capY, bidY, winId === log.botY, xIsA ? "seat B" : "seat A (tie priority)")}
  </div>
  ${rowsTable(log, state.step)}`;
  bindArena(log);
}
function bindArena(log) {
  const rows = flatRows(log);
  document.getElementById("botX").onchange = (e) => { state.botX = e.target.value; state.step = 0; render(); };
  document.getElementById("botY").onchange = (e) => { state.botY = e.target.value; state.step = 0; render(); };
  document.getElementById("seed").onchange = (e) => { state.seed = e.target.value || "42"; state.step = 0; render(); };
  document.getElementById("back").onclick = () => { stopPlay(); state.step = Math.max(0, state.step - 1); render(); };
  document.getElementById("fwd").onclick = () => { stopPlay(); state.step = Math.min(rows.length - 1, state.step + 1); render(); };
  document.getElementById("play").onclick = () => {
    if (state.playing) { stopPlay(); render(); return; }
    if (state.step >= rows.length - 1) state.step = 0;
    state.playing = true;
    state.timer = setInterval(() => {
      state.step++;
      if (state.step >= rows.length - 1) stopPlay();
      render();
    }, 650);
    render();
  };
}
function stopPlay() { state.playing = false; if (state.timer) clearInterval(state.timer); state.timer = null; }

function renderReplay() {
  const log = state.imported || currentDuel();
  const rows = flatRows(log);
  state.step = Math.max(0, Math.min(rows.length - 1, state.step));
  const r = rows[state.step];
  const winId = r.winner === "A" ? r.seatA : r.winner === "B" ? r.seatB : null;
  app.innerHTML = `
  <h2>⏪ Replay — every sealed bid, move by move</h2>
  <div class="sub">Open any finished duel from its seed and step through all 60 orders (30 orders × 2 playings, seats swapped).</div>
  <div class="replayhead">SEED <b>${esc(log.seed)}</b> · LOG #<b>${log.hash}</b></div>
  <div class="controls" style="margin-top:14px">
    <div><label>Bot X</label><select id="botX">${botOptions(state.botX)}</select></div>
    <div><label>Bot Y</label><select id="botY">${botOptions(state.botY)}</select></div>
    <div><label>Seed</label><input id="seed" value="${esc(state.seed)}" size="8"></div>
    <button class="btn ghost" id="back">◀ Prev order</button>
    <button class="btn" id="fwd">Next order ▶</button>
    <div style="font-size:19px;font-weight:800">order ${state.step + 1} / ${rows.length} · final ${log.totalX} — ${log.totalY}</div>
  </div>
  <input type="range" id="scrub" min="0" max="${rows.length - 1}" value="${state.step}">
  <div class="panel" style="margin-top:14px;font-size:19px">
    <b>Playing ${r.playing}/2, order #${r.orderIndex + 1}:</b> ${r.size} units, ceiling ${r.ceiling}, cost ${r.cost}.
    ${botById(r.seatA).name} (seat A) bid <b>${r.bidA ?? "pass"}</b>, ${botById(r.seatB).name} (seat B) bid <b>${r.bidB ?? "pass"}</b>.
    <br><b>${winId ? botById(winId).name + " won it (+" + r.profit + " pts)" : "Nobody won it"}</b> — because ${esc(r.reason)}.
    Capacity after: ${r.capA} vs ${r.capB} · running score ${r.scoreA} — ${r.scoreB}.
  </div>
  ${rowsTable(log, state.step)}`;
  document.getElementById("botX").onchange = (e) => { state.botX = e.target.value; state.imported = null; render(); };
  document.getElementById("botY").onchange = (e) => { state.botY = e.target.value; state.imported = null; render(); };
  document.getElementById("seed").onchange = (e) => { state.seed = e.target.value || "42"; state.imported = null; render(); };
  document.getElementById("back").onclick = () => { state.step = Math.max(0, state.step - 1); render(); };
  document.getElementById("fwd").onclick = () => { state.step = Math.min(rows.length - 1, state.step + 1); render(); };
  document.getElementById("scrub").oninput = (e) => { state.step = Number(e.target.value); render(); };
}

function leagueStandings() {
  const seeds = ["42", "7", "99", "1234", "2026"];
  const table = new Map(ALL_BOTS.map((b) => [b.id, { bot: b, w: 0, d: 0, l: 0, pts: 0, score: 0, duels: 0 }]));
  for (let i = 0; i < ALL_BOTS.length; i++) for (let j = i + 1; j < ALL_BOTS.length; j++) {
    for (const seed of seeds) {
      const log = runDuel(seed, ALL_BOTS[i], ALL_BOTS[j]); // both seat orders inside
      const a = table.get(ALL_BOTS[i].id), b = table.get(ALL_BOTS[j].id);
      a.score += log.totalX; b.score += log.totalY; a.duels++; b.duels++;
      if (log.winner === a.bot.id) { a.w++; b.l++; a.pts += 3; }
      else if (log.winner === b.bot.id) { b.w++; a.l++; b.pts += 3; }
      else { a.d++; b.d++; a.pts++; b.pts++; }
    }
  }
  return [...table.values()].sort((a, b) => b.pts - a.pts || b.score - a.score);
}
function renderLeague() {
  const rows = leagueStandings();
  app.innerHTML = `
  <h2>🏆 Leaderboard — round-robin of all built-in bots</h2>
  <div class="sub">Every pair duels on seeds 42, 7, 99, 1234, 2026; each duel plays the order sequence twice with seats swapped. 3 league points per win, 1 per draw.</div>
  <table><tr><th>#</th><th>BOT</th><th>STYLE</th><th>W</th><th>D</th><th>L</th><th>LEAGUE PTS</th><th>AVG SCORE / DUEL</th></tr>
  ${rows.map((r, i) => `<tr class="${i === 0 ? "cur" : ""}"><td>${i + 1}${i === 0 ? " 👑" : ""}</td>
    <td style="color:${r.bot.color};font-weight:900;font-size:19px">${r.bot.name}</td><td>${esc(r.bot.tagline)}</td>
    <td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td style="font-size:20px;font-weight:900">${r.pts}</td>
    <td>${(r.score / r.duels).toFixed(1)}</td></tr>`).join("")}</table>
  <div class="panel" style="margin-top:16px">Margin beats volume here: the winner earns its own bid minus cost, so bidding near cost wins orders
  that pay almost nothing and burns the 24 capacity units early. MARGE's patience is the lesson — change one knob and prove it on the Compare screen.</div>`;
}

function renderCompare() {
  const v1 = makeTaktikVariant("taktik-v1", "TAKTIK v1", 1.0);
  const v2 = makeTaktikVariant("taktik-v2", "TAKTIK v2", 0.55);
  const opponents = ["sprint", "marge", "sniper"].map(botById);
  const seeds = ["42", "7", "99"];
  let diffTotal = 0;
  const changed = [];
  const lines = opponents.map((opp) => {
    let s1 = 0, s2 = 0, o1 = 0, o2 = 0;
    for (const seed of seeds) {
      const a = runDuel(seed, v1, opp), b = runDuel(seed, v2, opp);
      s1 += a.totalX; o1 += a.totalY; s2 += b.totalX; o2 += b.totalY;
      const ra = flatRows(a), rb = flatRows(b);
      ra.forEach((r, i) => {
        const wa = r.winner === "A" ? r.seatA : r.winner === "B" ? r.seatB : null;
        const wb = rb[i].winner === "A" ? rb[i].seatA : rb[i].winner === "B" ? rb[i].seatB : null;
        const norm = (w, v) => (w === v.id ? "TAKTIK" : w === opp.id ? opp.name : "nobody");
        if (norm(wa, v1) !== norm(wb, v2) && changed.length < 8) {
          changed.push(`seed ${seed}, playing ${r.playing}, order #${r.orderIndex + 1} (${r.size}u, ceiling ${r.ceiling}): v1 → ${norm(wa, v1)} wins, v2 → ${norm(wb, v2)} wins`);
        }
      });
    }
    diffTotal += s2 - s1;
    return `<tr><td style="font-weight:900">vs ${opp.name}</td><td>${s1} — ${o1}</td><td>${s2} — ${o2}</td>
      <td class="${s2 - s1 >= 0 ? "diff-pos" : "diff-neg"}">${s2 - s1 >= 0 ? "+" : ""}${s2 - s1} pts</td></tr>`;
  }).join("");
  app.innerHTML = `
  <h2>🔬 Version comparison — same opponents, same seeds, one knob changed</h2>
  <div class="sub">TAKTIK v2 shades its bids 45% closer to cost than v1. Both face SPRINT, MARGE and SNIPER on seeds 42, 7, 99 — identical tasks, so every point of difference is the change.</div>
  <table><tr><th>MATCHUP</th><th>TAKTIK v1 (for — against)</th><th>TAKTIK v2 (for — against)</th><th>DIFFERENCE</th></tr>${lines}
  <tr class="cur"><td>TOTAL</td><td colspan="2">v2 ${diffTotal >= 0 ? "gains" : "loses"} across 9 duels</td>
  <td class="${diffTotal >= 0 ? "diff-pos" : "diff-neg"}" style="font-size:22px">${diffTotal >= 0 ? "+" : ""}${diffTotal} pts</td></tr></table>
  <div class="panel" style="margin-top:16px"><b>Orders where the result changed</b> (first ${changed.length}):
  <ul style="margin:10px 0 0 20px;line-height:1.7">${changed.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></div>`;
}

function renderDev() {
  const log = currentDuel();
  app.innerHTML = `
  <h2>🛠 Developer page — write a bot, export a duel</h2>
  <div class="sub">A bot is one JavaScript function. It sees only the visible state — never the opponent's sealed bid — and returns an integer bid or null to pass.</div>
  <div class="panel"><pre>// bot interface (game/src/bots.js)
export const myBot = {
  id: "mybot", name: "MYBOT", color: "#ffffff",
  tagline: "what it does",
  bid(state) {
    // state: { seed, playing, seat, orderIndex, ordersLeft,
    //          size, ceiling, cost, capacityLeft,
    //          ownScore, opponentScore, history }
    if (state.capacityLeft &lt; state.size) return null; // pass
    if (state.ceiling &lt;= state.cost) return null;     // no valid bid exists
    return state.cost + 2; // valid: above cost, not above ceiling
  },
};
// Add it to ALL_BOTS in bots.js and it appears in every screen,
// the leaderboard round-robin and version comparison.</pre></div>
  <div class="panel">
    <b>Duel log export / import</b> — full JSON of seed ${esc(log.seed)} (${botById(log.botX).name} vs ${botById(log.botY).name}, hash ${log.hash}).
    Import re-computes the hash and refuses a tampered log.
    <textarea id="logjson" rows="9" style="width:100%;margin-top:10px;font-family:ui-monospace,monospace;font-size:12px">${esc(exportDuelLogJson(log))}</textarea>
    <div style="margin-top:10px;display:flex;gap:10px">
      <button class="btn" id="export">⬇ Export duel log JSON</button>
      <button class="btn ghost" id="import">⬆ Import + verify hash, open in Replay</button>
      <span id="devmsg" style="align-self:center;font-weight:700"></span>
    </div>
  </div>`;
  document.getElementById("export").onclick = () => {
    const blob = new Blob([exportDuelLogJson(currentDuel())], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `botarena-duel-seed-${state.seed}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  document.getElementById("import").onclick = () => {
    try {
      state.imported = importDuelLogJson(document.getElementById("logjson").value);
      state.screen = "replay"; state.step = 0; render();
    } catch (e) {
      document.getElementById("devmsg").textContent = "✗ " + e.message;
    }
  };
}

function render() {
  nav.innerHTML = SCREENS.map(([id, label]) =>
    `<button data-screen="${id}" class="${state.screen === id ? "on" : ""}">${label}</button>`).join("");
  nav.querySelectorAll("button").forEach((b) => b.onclick = () => { stopPlay(); state.screen = b.dataset.screen; render(); });
  ({ arena: renderArena, replay: renderReplay, league: renderLeague, compare: renderCompare, dev: renderDev })[state.screen]();
}
render();
