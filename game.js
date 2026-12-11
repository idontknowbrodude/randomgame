(() => {
  "use strict";

  const SAVE_KEY = "house-of-chance-save-v1";
  const ADMIN_CODE = "112212";
  const SPIN_COST = 5;
  const DOUBLE_DOWN_BET = 10;
  const BLACKJACK_BET = 20;
  const POKER_BET = 35;
  const BOT_ROUND_SECONDS = 6;
  const ROULETTE_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  const ROULETTE_RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const CARD_SUITS = ["♠", "♥", "♦", "♣"];
  const CARD_RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
  const REBIRTH_TARGET = 1_000_000;
  const STOCKS = [
    { ticker: "LUX", name: "Lucky Lux", base: 128, history: [128, 128, 128, 128, 128, 128, 128, 128] },
    { ticker: "CHP", name: "Chip Holdings", base: 76, history: [76, 76, 76, 76, 76, 76, 76, 76] },
    { ticker: "NVA", name: "Nova Leisure", base: 214, history: [214, 214, 214, 214, 214, 214, 214, 214] },
  ];
  const REEL_SYMBOLS = ["🍒", "🍋", "🔔", "🍀", "7", "💎"];
  const STORY = [
    {
      kicker: "IT STARTED WITH A BAD NIGHT",
      title: "One last spin.",
      text: "The casino lights blur together. Your last few bills disappear into the machine, and the dealer is already looking over your shoulder.",
      art: "casino",
    },
    {
      kicker: "THE WALK OF SHAME",
      title: "Turns out, you're broke.",
      text: "They show you the door. Outside, the rain starts. You promise yourself you'll never let anyone else own the house again.",
      art: "kicked",
    },
    {
      kicker: "THEN YOU SEE IT",
      title: "Your very own slot machine!",
      text: "A glowing ad in a shop window. Your anger hardens into a plan: the people who threw you out will watch you own the whole block. No landlord. No velvet rope. Just you—and the beginning of a much bigger plan.",
      art: "ad",
    },
  ];

  const freshState = () => ({
    cash: 24,
    lifetime: 24,
    rebirths: 0,
    slots: { count: 1, level: 1, idle: false, spinProgress: 0, lastSymbols: ["🍒", "7", "🍋"], reels: [["🍒", "7", "🍋"]] },
    doubleDown: { owned: false, lastSymbols: ["🔔", "7", "💎"] },
    blackjack: { count: 0, bots: 0, botProgress: 0, hand: null, botHands: [], lastResult: "" },
    poker: { count: 0, bots: 0, botProgress: 0, hand: null, botHands: [], lastResult: "" },
    roulette: { rotation: 0, lastNumber: null, spinning: false, pending: null },
    minigames: { chicken: null, chickenResult: "", cupPong: "", iceFishing: "" },
    computer: false,
    shares: { LUX: 0, CHP: 0, NVA: 0 },
    stocks: STOCKS.map((stock) => ({ price: stock.base, history: [...stock.history], previous: stock.base })),
    warehouse: { manual: 0, automatic: 0, doubleDown: false, spins: 0, spinProgress: 0, lastSymbols: ["🍒", "7", "🍋"] },
    storySeen: false,
    lastTickAt: Date.now(),
    feed: [{ icon: "✳", text: "Your first machine is ready. Make it count.", kind: "", time: Date.now() }],
    spins: 0,
  });

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!saved || typeof saved !== "object") return freshState();
      const initial = freshState();
      const slots = saved.slots || {};
      const slotCount = Number.isInteger(slots.count) ? Math.max(0, slots.count) : initial.slots.count;
      return {
        ...initial,
        ...saved,
        roulette: {
          ...initial.roulette,
          ...(saved.roulette || {}),
          spinning: false,
          pending: saved.roulette?.pending || null,
        },
        minigames: {
          ...initial.minigames,
          ...(saved.minigames || {}),
          chicken: Number.isFinite(saved.minigames?.chicken?.bet) && saved.minigames.chicken.bet > 0
            && Number.isInteger(saved.minigames.chicken.steps) && saved.minigames.chicken.steps >= 0
            ? saved.minigames.chicken
            : null,
        },
        slots: {
          ...initial.slots,
          ...slots,
          count: slotCount,
          spinProgress: Number.isFinite(slots.spinProgress) ? slots.spinProgress : initial.slots.spinProgress,
          lastSymbols: Array.isArray(slots.lastSymbols) ? slots.lastSymbols : initial.slots.lastSymbols,
          reels: Array.from({ length: slotCount }, (_, index) =>
            Array.isArray(slots.reels?.[index]) ? slots.reels[index] : (slots.lastSymbols || initial.slots.lastSymbols)),
        },
        doubleDown: { ...initial.doubleDown, ...(saved.doubleDown || {}) },
        blackjack: {
          ...initial.blackjack,
          ...(saved.blackjack || {}),
          botProgress: Number.isFinite(saved.blackjack?.botProgress) ? saved.blackjack.botProgress : 0,
          botHands: Array.isArray(saved.blackjack?.botHands) ? saved.blackjack.botHands : initial.blackjack.botHands,
        },
        poker: {
          ...initial.poker,
          ...(saved.poker || {}),
          botProgress: Number.isFinite(saved.poker?.botProgress) ? saved.poker.botProgress : 0,
          botHands: Array.isArray(saved.poker?.botHands) ? saved.poker.botHands : initial.poker.botHands,
        },
        shares: { ...initial.shares, ...(saved.shares || {}) },
        warehouse: {
          ...initial.warehouse,
          ...(saved.warehouse || {}),
          doubleDown: saved.warehouse?.doubleDown === true,
          lastSymbols: Array.isArray(saved.warehouse?.lastSymbols) ? saved.warehouse.lastSymbols : initial.warehouse.lastSymbols,
        },
        stocks: initial.stocks.map((stock, index) => {
          const previous = saved.stocks?.[index];
          return previous && Number.isFinite(previous.price)
            ? { ...stock, ...previous, history: Array.isArray(previous.history) ? previous.history.slice(-24) : stock.history }
            : stock;
        }),
        feed: Array.isArray(saved.feed) ? saved.feed.slice(0, 8) : initial.feed,
      };
    } catch (error) {
      console.warn("Could not load the saved game; starting a fresh run.", error);
      return freshState();
    }
  }

  const money = (value) => `$${Math.floor(value).toLocaleString("en-US")}`;
  const preciseMoney = (value) => `$${Number(value).toFixed(2)}`;
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);

  let state = loadState();
  const restoredRouletteSpin = state.roulette.pending;
  if (restoredRouletteSpin) settleRouletteSpin(restoredRouletteSpin);
  const loadTime = Date.now();
  const offlineSeconds = Math.min(8 * 60 * 60, Math.max(0, (loadTime - (state.lastTickAt || loadTime)) / 1000));
  advanceBots(offlineSeconds);
  const offlineFloorTime = state.slots.idle && state.slots.count > 0
    ? offlineSeconds + state.slots.spinProgress
    : 0;
  const offlineFloorRounds = Math.floor(offlineFloorTime / 3);
  state.slots.spinProgress = offlineFloorTime % 3;
  const offlineWarehouseTime = state.warehouse.automatic > 0
    ? offlineSeconds + state.warehouse.spinProgress
    : 0;
  const offlineWarehouseRolls = Math.floor(offlineWarehouseTime / 3);
  state.warehouse.spinProgress = offlineWarehouseTime % 3;
  const offlineFloorRolls = emptyAutoSpinResults();
  const offlineWarehouseResults = emptyAutoSpinResults();
  for (let round = 0; round < Math.max(offlineFloorRounds, offlineWarehouseRolls); round += 1) {
    const firstLane = round % 2 === 0 ? "floor" : "warehouse";
    for (const lane of [firstLane, firstLane === "floor" ? "warehouse" : "floor"]) {
      if (lane === "floor" && round < offlineFloorRounds) {
        mergeAutoSpinResults(offlineFloorRolls, runAutomaticRolls(state.slots.count, 1));
      } else if (lane === "warehouse" && round < offlineWarehouseRolls) {
        mergeAutoSpinResults(offlineWarehouseResults, runAutomaticRolls(state.warehouse.automatic, 1));
      }
    }
  }
  state.warehouse.spins += offlineWarehouseResults.spins;
  if (offlineWarehouseResults.lastSymbols) state.warehouse.lastSymbols = offlineWarehouseResults.lastSymbols;
  offlineFloorRolls.machineSymbols.forEach((symbols, index) => {
    if (symbols) state.slots.reels[index] = symbols;
  });
  if (offlineFloorRolls.lastSymbols) state.slots.lastSymbols = offlineFloorRolls.lastSymbols;
  if (offlineFloorRolls.spins > 0) addAutoSpinActivity("Floor", offlineFloorRolls);
  if (offlineWarehouseResults.spins > 0) addAutoSpinActivity("Warehouse", offlineWarehouseResults);
  state.lastTickAt = loadTime;
  let lastSaveAt = Date.now();
  let toastTimer;
  let spinning = false;
  let progressVersion = 0;
  let adminFooterClicks = 0;
  let scene = 0;
  const toast = document.getElementById("toast");

  function createDeck() {
    const deck = CARD_SUITS.flatMap((suit) => CARD_RANKS.map((rank) => ({ rank, suit })));
    for (let index = deck.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [deck[index], deck[swapIndex]] = [deck[swapIndex], deck[index]];
    }
    return deck;
  }

  function cardValue(card) {
    if (card.rank === "A") return 11;
    if (["K", "Q", "J"].includes(card.rank)) return 10;
    return Number(card.rank);
  }

  function blackjackTotal(cards) {
    let total = cards.reduce((sum, card) => sum + cardValue(card), 0);
    let aces = cards.filter((card) => card.rank === "A").length;
    while (total > 21 && aces > 0) {
      total -= 10;
      aces -= 1;
    }
    return total;
  }

  function isNaturalBlackjack(cards) {
    return cards.length === 2 && blackjackTotal(cards) === 21;
  }

  function resolveBlackjack(player, dealer, bet) {
    const playerTotal = blackjackTotal(player);
    const dealerTotal = blackjackTotal(dealer);
    const playerNatural = isNaturalBlackjack(player);
    const dealerNatural = isNaturalBlackjack(dealer);
    if (playerTotal > 21) return { outcome: "Dealer wins", payout: 0, playerTotal, dealerTotal };
    if (playerNatural && dealerNatural) return { outcome: "Push", payout: bet, playerTotal, dealerTotal };
    if (playerNatural) return { outcome: "Blackjack!", payout: bet * 2.5, playerTotal, dealerTotal };
    if (dealerNatural) return { outcome: "Dealer blackjack", payout: 0, playerTotal, dealerTotal };
    if (dealerTotal > 21 || playerTotal > dealerTotal) return { outcome: "You win", payout: bet * 2, playerTotal, dealerTotal };
    if (playerTotal === dealerTotal) return { outcome: "Push", payout: bet, playerTotal, dealerTotal };
    return { outcome: "Dealer wins", payout: 0, playerTotal, dealerTotal };
  }

  function playDealerHand(deck, hand) {
    while (blackjackTotal(hand) < 17) hand.push(deck.pop());
    return hand;
  }

  function pokerRank(cards) {
    const ranks = cards.map((card) => card.rank === "A" ? 14 : card.rank === "K" ? 13 : card.rank === "Q" ? 12 : card.rank === "J" ? 11 : Number(card.rank));
    const counts = new Map();
    ranks.forEach((rank) => counts.set(rank, (counts.get(rank) || 0) + 1));
    const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
    const values = ranks.slice().sort((a, b) => b - a);
    const flush = cards.every((card) => card.suit === cards[0].suit);
    const unique = [...new Set(ranks)].sort((a, b) => b - a);
    const straightHigh = unique.length === 5 && unique[0] - unique[4] === 4 ? unique[0]
      : unique.join(",") === "14,5,4,3,2" ? 5 : 0;
    if (flush && straightHigh) return [8, straightHigh];
    if (groups[0][1] === 4) return [7, groups[0][0], groups[1][0]];
    if (groups[0][1] === 3 && groups[1][1] === 2) return [6, groups[0][0], groups[1][0]];
    if (flush) return [5, ...values];
    if (straightHigh) return [4, straightHigh];
    if (groups[0][1] === 3) return [3, groups[0][0], ...groups.slice(1).map(([rank]) => rank).sort((a, b) => b - a)];
    if (groups[0][1] === 2 && groups[1][1] === 2) return [2, Math.max(groups[0][0], groups[1][0]), Math.min(groups[0][0], groups[1][0]), groups[2][0]];
    if (groups[0][1] === 2) return [1, groups[0][0], ...groups.slice(1).map(([rank]) => rank).sort((a, b) => b - a)];
    return [0, ...values];
  }

  function comparePokerRanks(first, second) {
    for (let index = 0; index < Math.max(first.length, second.length); index += 1) {
      const difference = (first[index] || 0) - (second[index] || 0);
      if (difference) return Math.sign(difference);
    }
    return 0;
  }

  function pokerHandName(rank) {
    return ["High card", "One pair", "Two pair", "Three of a kind", "Straight", "Flush", "Full house", "Four of a kind", "Straight flush"][rank[0]];
  }

  function pokerPayoutMultiplier(category) {
    return [1.2, 1.5, 2, 3, 4, 5, 8, 15, 25][category];
  }

  function pokerHoldIndices(cards) {
    const groups = new Map();
    cards.forEach((card, index) => {
      const rank = card.rank;
      if (!groups.has(rank)) groups.set(rank, []);
      groups.get(rank).push(index);
    });
    const paired = [...groups.values()].filter((indices) => indices.length > 1).flat();
    if (paired.length) return paired;
    const highest = cards.reduce((best, card, index) => cardValue(card) > cardValue(cards[best]) ? index : best, 0);
    return [highest];
  }

  function drawPokerHand(cards, keepIndices, deck) {
    const kept = new Set(keepIndices);
    return cards.map((card, index) => kept.has(index) ? card : null).filter(Boolean)
      .concat(cards.filter((_, index) => !kept.has(index)).map(() => deck.pop()));
  }

  function runBotRounds(kind, rounds) {
    const table = state[kind];
    const bet = kind === "blackjack" ? BLACKJACK_BET : POKER_BET;
    const summary = { hands: 0, net: 0 };
    for (let round = 0; round < rounds; round += 1) {
      for (let bot = 0; bot < table.bots; bot += 1) {
        if (state.cash < bet) break;
        const deck = createDeck();
        let player;
        let dealer;
        let payout = 0;
        let outcome;
        if (kind === "blackjack") {
          player = [deck.pop(), deck.pop()];
          dealer = [deck.pop(), deck.pop()];
          while (blackjackTotal(player) < 17) player.push(deck.pop());
          playDealerHand(deck, dealer);
          const result = resolveBlackjack(player, dealer, bet);
          payout = result.payout;
          outcome = result.outcome;
        } else {
          const initialPlayer = Array.from({ length: 5 }, () => deck.pop());
          const initialDealer = Array.from({ length: 5 }, () => deck.pop());
          player = drawPokerHand(initialPlayer, pokerHoldIndices(initialPlayer), deck);
          dealer = drawPokerHand(initialDealer, pokerHoldIndices(initialDealer), deck);
          const playerRank = pokerRank(player);
          const dealerRank = pokerRank(dealer);
          const comparison = comparePokerRanks(playerRank, dealerRank);
          outcome = comparison > 0 ? `${pokerHandName(playerRank)} beats ${pokerHandName(dealerRank)}`
            : comparison < 0 ? `${pokerHandName(dealerRank)} beats ${pokerHandName(playerRank)}`
              : "Push";
          payout = comparison > 0 ? bet * pokerPayoutMultiplier(playerRank[0]) : comparison === 0 ? bet : 0;
        }
        state.cash -= bet;
        state.cash += payout;
        state.lifetime += payout;
        summary.hands += 1;
        summary.net += payout - bet;
        table.botHands[bot] = { player, dealer, outcome };
        table.lastResult = outcome;
      }
    }
    if (summary.hands > 0) {
      const name = kind === "blackjack" ? "Blackjack" : "Poker";
      const netText = `${summary.net >= 0 ? "+" : "−"}${preciseMoney(Math.abs(summary.net))}`;
      addFeed(`${name} DealerBot · ${summary.hands} hand${summary.hands === 1 ? "" : "s"} · ${netText} net`, summary.net >= 0 ? "win" : "loss", "♟");
    }
    return summary;
  }

  function advanceBots(seconds) {
    for (const kind of ["blackjack", "poker"]) {
      const table = state[kind];
      if (table.bots < 1) {
        table.botProgress = 0;
        continue;
      }
      const time = table.botProgress + seconds;
      const rounds = Math.floor(time / BOT_ROUND_SECONDS);
      table.botProgress = time % BOT_ROUND_SECONDS;
      if (rounds > 0) runBotRounds(kind, rounds);
    }
  }

  function slotPayoutMultiplier(result) {
    if (result.every((symbol) => symbol === "💎")) return 100;
    if (result.every((symbol) => symbol === "7")) return 30;
    if (result[0] === result[1] && result[1] === result[2]) return 12;
    if (result[0] === result[1] || result[1] === result[2] || result[0] === result[2]) return 2;
    return 0;
  }

  function runAutomaticRolls(machineCount, rounds) {
    const result = { ...emptyAutoSpinResults(), machineSymbols: Array(machineCount).fill(null) };
    for (let round = 0; round < rounds; round += 1) {
      for (let machine = 0; machine < machineCount; machine += 1) {
        if (state.cash < SPIN_COST) break;
        const symbols = Array.from({ length: 3 }, () => REEL_SYMBOLS[Math.floor(Math.random() * REEL_SYMBOLS.length)]);
        const payout = SPIN_COST * slotPayoutMultiplier(symbols) * (1 + (state.slots.level - 1) * 0.15);
        state.cash -= SPIN_COST;
        if (payout > 0) {
          state.cash += payout;
          state.lifetime += payout;
        }
        result.spins += 1;
        result.net += payout - SPIN_COST;
        result.lastSymbols = symbols;
        result.machineSymbols[machine] = symbols;
      }
    }
    return result;
  }

  function emptyAutoSpinResults() {
    return { spins: 0, net: 0, lastSymbols: null, machineSymbols: [] };
  }

  function mergeAutoSpinResults(total, next) {
    total.spins += next.spins;
    total.net += next.net;
    if (next.lastSymbols) total.lastSymbols = next.lastSymbols;
    next.machineSymbols.forEach((symbols, index) => {
      if (symbols) total.machineSymbols[index] = symbols;
    });
  }

  function addAutoSpinActivity(location, result) {
    const net = `${result.net >= 0 ? "+" : "−"}${preciseMoney(Math.abs(result.net))}`;
    addFeed(`${location} auto-spins · ${result.spins} roll${result.spins === 1 ? "" : "s"} · ${net} net`, result.net >= 0 ? "win" : "loss", result.net >= 0 ? "✦" : "−");
  }

  function slotCabinet({ type, index, title, bet, symbols, automatic }) {
    const prefix = type === "penny" ? `penny-${index}` : "double-down";
    const mode = automatic ? (state.cash >= bet ? "AUTO-SPINNING" : `NEEDS $${bet} BET`) : "MANUAL MODE";
    return `<div class="slot-machine ${automatic && state.cash >= bet ? "auto-spinning" : ""}" data-slot-machine="${type}-${index}">
      <div class="cabinet-marquee"><span class="marquee-lights"></span><span class="marquee-title">${title}</span><span class="marquee-subtitle">WIN BIG • STAY LUCKY</span></div>
      <div class="slot-topline"><span>✦ &nbsp; GRAND JACKPOT <b>${money(bet * 100)}</b></span><span class="slot-mode">${mode}</span></div>
      <div class="reels" aria-label="${title} reels">
        ${symbols.map((symbol, reelIndex) => `<div class="reel" id="${prefix}-reel-${reelIndex + 1}"><div class="reel-strip"><span class="reel-symbol">${escapeHtml(symbol)}</span></div></div>`).join("")}
      </div>
      <div class="slot-payout"><span>BET $${bet} PER SPIN</span><span>TOP PRIZE <b>100×</b></span></div>
      <button class="spin-button" data-action="spin" data-slot-type="${type}" data-slot-index="${index}" ${state.cash < bet || spinning ? "disabled" : ""}>
        <span class="spin-icon">✳</span> SPIN THE REELS <span class="button-shortcut">−$${bet}</span>
      </button>
      <span class="cabinet-base">${title.toUpperCase()} · EST. TONIGHT</span>
    </div>`;
  }

  function renderSlotMachines() {
    const container = document.getElementById("slot-machines");
    if (container.dataset.count !== String(state.slots.count)) {
      container.innerHTML = state.slots.count > 0
        ? state.slots.reels.map((symbols, index) => slotCabinet({
          type: "penny", index, title: "LUCKY PENNY", bet: SPIN_COST, symbols, automatic: state.slots.idle,
        })).join("")
        : `<div class="slot-empty">All Lucky Penny machines are in the Warehouse.</div>`;
      container.dataset.count = String(state.slots.count);
    }
    container.querySelectorAll(".slot-machine").forEach((machine) => {
      machine.classList.toggle("auto-spinning", state.slots.idle && state.cash >= SPIN_COST);
      machine.querySelector(".slot-mode").textContent = state.slots.idle
        ? state.cash >= SPIN_COST ? "AUTO-SPINNING" : "NEEDS $5 BET"
        : "MANUAL MODE";
      machine.querySelector(".spin-button").disabled = state.cash < SPIN_COST || spinning;
    });
  }

  function renderDoubleDown() {
    const panel = document.getElementById("double-down-panel");
    panel.classList.toggle("hidden", !state.doubleDown.owned || state.warehouse.doubleDown);
    if (!state.doubleDown.owned || state.warehouse.doubleDown) return;
    const container = document.getElementById("double-down-machine");
    if (container.dataset.built !== "true") {
      container.innerHTML = slotCabinet({
        type: "double-down",
        index: 0,
        title: "DOUBLE DOWN",
        bet: DOUBLE_DOWN_BET,
        symbols: state.doubleDown.lastSymbols,
        automatic: false,
      });
      container.dataset.built = "true";
    }
    container.querySelector(".spin-button").disabled = state.cash < DOUBLE_DOWN_BET || spinning;
  }

  function showSlotReels(type, index, symbols) {
    const prefix = type === "penny" ? `penny-${index}` : "double-down";
    ["one", "two", "three"].forEach((reel, symbolIndex) => {
      document.getElementById(`${prefix}-reel-${symbolIndex + 1}`).querySelector(".reel-strip").innerHTML = `<span class="reel-symbol">${escapeHtml(symbols[symbolIndex])}</span>`;
    });
  }

  function save() {
    try {
      state.lastTickAt = Date.now();
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      lastSaveAt = Date.now();
      document.getElementById("save-status").textContent = "SAVED LOCALLY";
      document.getElementById("warehouse-save-status").textContent = "SAVED LOCALLY";
      document.getElementById("minigames-save-status").textContent = "SAVED LOCALLY";
    } catch (error) {
      document.getElementById("save-status").textContent = "SAVE UNAVAILABLE";
      document.getElementById("warehouse-save-status").textContent = "SAVE UNAVAILABLE";
      document.getElementById("minigames-save-status").textContent = "SAVE UNAVAILABLE";
      console.warn("Could not save the game.", error);
    }
  }

  function addFeed(text, kind = "", icon = "✳") {
    state.feed.unshift({ text, kind, icon, time: Date.now() });
    state.feed = state.feed.slice(0, 6);
  }

  function notify(message, jackpot = false) {
    toast.textContent = message;
    toast.classList.toggle("jackpot", jackpot);
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
  }

  function relativeTime(timestamp) {
    const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
    if (seconds < 5) return "NOW";
    if (seconds < 60) return `${seconds}S`;
    return `${Math.floor(seconds / 60)}M`;
  }

  function pennySlotCount() {
    return state.slots.count + state.warehouse.manual + state.warehouse.automatic;
  }

  function priceFor(kind) {
    const items = {
      slot: { base: 160, count: pennySlotCount() },
      slotUpgrade: { base: 220, level: state.slots.level - 1 },
      auto: { base: 480, owned: state.slots.idle },
      doubleDown: { base: 900, owned: state.doubleDown.owned },
      blackjack: { base: 2400, count: state.blackjack.count },
      poker: { base: 8000, count: state.poker.count },
      blackjackBot: { base: 4200, bots: state.blackjack.bots },
      pokerBot: { base: 14000, bots: state.poker.bots },
      computer: { base: 125000, owned: state.computer },
    };
    const item = items[kind];
    if (kind === "slot") return Math.floor(item.base * Math.pow(1.6, item.count - 1));
    if (kind === "slotUpgrade") return Math.floor(item.base * Math.pow(1.75, item.level));
    if (kind === "auto") return item.owned ? 0 : item.base;
    if (kind === "doubleDown") return item.owned ? 0 : item.base;
    if (kind === "blackjack") return Math.floor(item.base * Math.pow(1.75, item.count));
    if (kind === "poker") return Math.floor(item.base * Math.pow(1.8, item.count));
    if (kind === "blackjackBot") return Math.floor(item.base * Math.pow(1.8, item.bots));
    if (kind === "pokerBot") return Math.floor(item.base * Math.pow(1.85, item.bots));
    return item.base;
  }

  function shopItem({ key, icon, name, desc, price, disabled = false, owned = false, gated = false, action }) {
    const button = gated
      ? `<span class="shop-gated">1 REBIRTH</span>`
      : `<button class="shop-buy ${owned ? "is-owned" : ""}" data-action="${action}" ${disabled || owned ? "disabled" : ""}>${owned ? "OWNED" : money(price)}</button>`;
    return `<div class="shop-item" data-item="${key}">
      <span class="shop-item-icon">${icon}</span>
      <span class="shop-item-info"><span class="shop-item-name">${name}</span><span class="shop-item-desc">${desc}</span></span>
      ${button}
    </div>`;
  }

  function renderShop() {
    const availableComputer = state.rebirths >= 1;
    const rows = [
      shopItem({
        key: "slot", icon: "✳", name: "Lucky Penny Slot", desc: `Add a machine · Owned: ${pennySlotCount()}`,
        price: priceFor("slot"), disabled: state.cash < priceFor("slot"), action: "buy-slot",
      }),
      shopItem({
        key: "slotUpgrade", icon: "↗", name: "Tune-up Kit", desc: "Upgrade all slots · boosts payouts",
        price: priceFor("slotUpgrade"), disabled: state.cash < priceFor("slotUpgrade"), action: "upgrade-slot",
      }),
      shopItem({
        key: "auto", icon: "⟳", name: "Auto-Spinner", desc: state.slots.idle ? "Auto-spins every 3 sec · $5 bet per roll" : "Auto-spin every slot · $5 bet per roll",
        price: priceFor("auto"), disabled: state.cash < priceFor("auto"), owned: state.slots.idle, action: "buy-auto",
      }),
      shopItem({
        key: "doubleDown", icon: "✦", name: "Double Down Slot", desc: state.doubleDown.owned ? "A high-stakes $10 machine on the floor" : "Add a new machine · $10 per spin",
        price: priceFor("doubleDown"), disabled: state.cash < priceFor("doubleDown"), owned: state.doubleDown.owned, action: "buy-double-down",
      }),
      shopItem({
        key: "blackjack", icon: "♠", name: "Blackjack Table", desc: `Play a hand · Owned: ${state.blackjack.count}`,
        price: priceFor("blackjack"), disabled: state.cash < priceFor("blackjack"), action: "buy-blackjack",
      }),
      state.blackjack.count ? shopItem({
        key: "blackjackBot", icon: "♟", name: "Blackjack DealerBot", desc: `Auto-plays a $20 hand every 6 sec · Bots: ${state.blackjack.bots}/${state.blackjack.count}`,
        price: priceFor("blackjackBot"), disabled: state.cash < priceFor("blackjackBot") || state.blackjack.bots >= state.blackjack.count,
        owned: state.blackjack.bots >= state.blackjack.count, action: "buy-blackjack-bot",
      }) : "",
      shopItem({
        key: "poker", icon: "♣", name: "Poker Table", desc: `Play a hand · Owned: ${state.poker.count}`,
        price: priceFor("poker"), disabled: state.cash < priceFor("poker"), action: "buy-poker",
      }),
      state.poker.count ? shopItem({
        key: "pokerBot", icon: "♟", name: "Poker DealerBot", desc: `Auto-plays a $35 hand every 6 sec · Bots: ${state.poker.bots}/${state.poker.count}`,
        price: priceFor("pokerBot"), disabled: state.cash < priceFor("pokerBot") || state.poker.bots >= state.poker.count,
        owned: state.poker.bots >= state.poker.count, action: "buy-poker-bot",
      }) : "",
      availableComputer ? shopItem({
        key: "computer", icon: "⌘", name: "Market Computer", desc: "Unlock the live stock market",
        price: priceFor("computer"), disabled: state.cash < priceFor("computer"), owned: state.computer, action: "buy-computer",
      }) : shopItem({
        key: "computer-locked", icon: "⌘", name: "Market Computer", desc: "Unlock the live stock market",
        price: 0, gated: true,
      }),
    ];
    document.getElementById("shop-list").innerHTML = rows.join("");
  }

  function renderTables() {
    const container = document.getElementById("game-cards");
    const snapshot = JSON.stringify(["blackjack", "poker"].map((kind) => {
      const { count, bots, hand, botHands, lastResult } = state[kind];
      return { count, bots, hand, botHands, lastResult };
    }).concat([state.cash < BLACKJACK_BET, state.cash < POKER_BET]));
    if (container.dataset.snapshot === snapshot) {
      container.querySelectorAll('[data-action="play-blackjack"]').forEach((button) => {
        button.disabled = state.cash < BLACKJACK_BET;
      });
      container.querySelectorAll('[data-action="play-poker"]').forEach((button) => {
        button.disabled = state.cash < POKER_BET;
      });
      return;
    }
    const renderCard = (kind, index) => {
      const isBlackjack = kind === "blackjack";
      const table = state[kind];
      const hasBot = index < table.bots;
      const name = isBlackjack ? "Blackjack" : "Poker Room";
      const symbol = isBlackjack ? "♠" : "♣";
      const description = isBlackjack ? "Hit or stand against the dealer. A natural blackjack pays 2.5×."
        : "Five-card draw. Hold up to three cards, draw, then beat the dealer.";
      const hand = !hasBot && table.hand?.tableIndex === index ? table.hand : null;
      const botHand = hasBot ? table.botHands[index] : null;
      let board;
      let actions;
      if (hasBot) {
        board = `<div class="table-scene bot-scene"><div class="table-felt"><span class="felt-mark">${symbol}</span><div class="dealer-avatar">♟<i></i></div><div class="hand-label">DEALER</div><div class="table-cards">${(botHand?.dealer || []).map((card) => `<span class="playing-card ${["♥", "♦"].includes(card.suit) ? "red-card" : ""}">${card.rank}${card.suit}</span>`).join("")}</div><div class="hand-label">BOT HAND</div><div class="table-cards">${(botHand?.player || []).map((card) => `<span class="playing-card ${["♥", "♦"].includes(card.suit) ? "red-card" : ""}">${card.rank}${card.suit}</span>`).join("")}</div><div class="bot-status"><i></i> ${state.cash >= (isBlackjack ? BLACKJACK_BET : POKER_BET) ? `BOT PLAYING · ${escapeHtml(botHand?.outcome || "NEXT HAND IN 6 SEC")}` : "WAITING FOR BET"}</div></div></div>`;
        actions = `<div class="table-actions"><button class="table-play" disabled>BOT PLAYS THIS TABLE</button></div>`;
      } else if (isBlackjack && hand) {
        const dealerCards = hand.dealer.map((card, cardIndex) => cardIndex === 1 && hand.phase === "playing"
          ? `<span class="playing-card card-back">✦</span>`
          : `<span class="playing-card ${["♥", "♦"].includes(card.suit) ? "red-card" : ""}">${card.rank}${card.suit}</span>`).join("");
        board = `<div class="table-scene"><div class="table-felt"><span class="felt-mark">♠</span><div class="dealer-avatar">DEALER</div><div class="hand-label">DEALER ${hand.phase === "done" ? blackjackTotal(hand.dealer) : ""}</div><div class="table-cards">${dealerCards}</div><div class="hand-label player-label">YOU · ${blackjackTotal(hand.player)}</div><div class="table-cards">${hand.player.map((card) => `<span class="playing-card ${["♥", "♦"].includes(card.suit) ? "red-card" : ""}">${card.rank}${card.suit}</span>`).join("")}</div><div class="bot-status">${escapeHtml(hand.outcome || "YOUR TURN")}</div></div></div>`;
        actions = hand.phase === "playing"
          ? `<div class="table-actions"><button class="table-play" data-action="blackjack-hit">HIT</button><button class="table-play" data-action="blackjack-stand">STAND</button></div>`
          : `<div class="table-actions"><button class="table-play" data-action="play-blackjack" data-table-index="${index}" ${state.cash < BLACKJACK_BET ? "disabled" : ""}>DEAL AGAIN · $20</button></div>`;
      } else if (!isBlackjack && hand) {
        const canHold = hand.phase === "draw";
        const playerCards = hand.player.map((card, cardIndex) => `<button class="playing-card ${["♥", "♦"].includes(card.suit) ? "red-card" : ""} ${hand.held.includes(cardIndex) ? "held" : ""}" ${canHold ? `data-action="poker-toggle-card" data-card-index="${cardIndex}"` : "disabled"}>${card.rank}${card.suit}${canHold && hand.held.includes(cardIndex) ? "<small>HOLD</small>" : ""}</button>`).join("");
        board = `<div class="table-scene"><div class="table-felt"><span class="felt-mark">♣</span><div class="dealer-avatar">DEALER</div><div class="table-cards">${(hand.phase === "showdown" ? hand.dealer : []).map((card) => `<span class="playing-card ${["♥", "♦"].includes(card.suit) ? "red-card" : ""}">${card.rank}${card.suit}</span>`).join("") || `<span class="card-back">✦ ✦ ✦ ✦ ✦</span>`}</div><div class="hand-label player-label">YOUR HAND · ${hand.phase === "showdown" ? escapeHtml(pokerHandName(pokerRank(hand.player))) : "CHOOSE UP TO 3 TO HOLD"}</div><div class="table-cards">${playerCards}</div><div class="bot-status">${escapeHtml(hand.outcome || (canHold ? "SELECT CARDS TO KEEP" : "HAND COMPLETE"))}</div></div></div>`;
        actions = canHold
          ? `<div class="table-actions"><button class="table-play" data-action="poker-draw">DRAW & SHOWDOWN</button></div>`
          : `<div class="table-actions"><button class="table-play" data-action="play-poker" data-table-index="${index}" ${state.cash < POKER_BET ? "disabled" : ""}>DEAL AGAIN · $35</button></div>`;
      } else {
        const activeHand = table.hand?.phase === (isBlackjack ? "playing" : "draw");
        board = `<div class="table-scene ${hasBot ? "bot-scene" : ""}"><div class="table-felt"><span class="felt-mark">${symbol}</span><div class="dealer-avatar">${hasBot ? "♟" : "DEALER"}</div><div class="table-cards"><span class="card-back">✦</span><span class="card-back">✦</span></div><div class="hand-label">READY FOR A HAND</div><div class="table-cards"><span class="card-back">✦</span><span class="card-back">✦</span></div></div></div>`;
        actions = `<div class="table-actions"><button class="table-play" data-action="${isBlackjack ? "play-blackjack" : "play-poker"}" data-table-index="${index}" ${activeHand || state.cash < (isBlackjack ? BLACKJACK_BET : POKER_BET) ? "disabled" : ""}>${isBlackjack ? "DEAL BLACKJACK · $20" : "DEAL POKER · $35"}</button></div>`;
      }
      const botsLabel = hasBot ? `DEALERBOT · WAGER $${isBlackjack ? BLACKJACK_BET : POKER_BET} / HAND` : "PLAYER SEAT";
      return `<article class="game-card ${hasBot ? "has-bot" : "has-player"}">
        <div class="game-card-header"><span class="game-symbol">${symbol}</span><span class="table-label">${hasBot ? "BOT TABLE" : "LIVE TABLE"} · ${index + 1}</span></div>
        <h3>${name}</h3><p>${description}</p>
        ${board}${actions}
        <div class="table-income"><span>${botsLabel}</span><b>${hasBot ? "ACTIVE" : "YOUR TURN"}</b></div>
      </article>`;
    };
    const cards = [];
    for (const kind of ["blackjack", "poker"]) {
      const table = state[kind];
      if (table.count > 0) {
        for (let index = 0; index < table.count; index += 1) cards.push(renderCard(kind, index));
      } else {
        const blackjack = kind === "blackjack";
        cards.push(`<article class="game-card">
          <div class="game-card-header"><span class="game-symbol">${blackjack ? "♠" : "♣"}</span><span class="table-label">NOT OWNED</span></div>
          <h3>${blackjack ? "Blackjack" : "Poker Room"}</h3>
          <p>${blackjack ? "Hit or stand against the dealer. A natural blackjack pays 2.5×." : "Five-card draw. Hold up to three cards, draw, then beat the dealer."}</p>
          <div class="table-scene locked-scene"><div class="table-felt"><span class="felt-mark">${blackjack ? "♠" : "♣"}</span><span class="locked-table-copy">BUY A TABLE TO OPEN</span></div></div>
          <div class="table-actions"><button class="table-play" disabled>BUY FROM GAMBLEHOUSE</button></div>
          <div class="table-income"><span>WAITING TO OPEN</span><b>LOCKED</b></div>
        </article>`);
      }
    }
    container.innerHTML = cards.join("");
    container.dataset.snapshot = snapshot;
  }

  function rouletteColor(number) {
    return number === 0 ? "green" : ROULETTE_RED.has(number) ? "red" : "black";
  }

  function settleRouletteSpin(spinData) {
    const color = rouletteColor(spinData.number);
    const won = spinData.choice === "number"
      ? spinData.number === spinData.targetNumber
      : spinData.choice === color || (spinData.choice === "even" && spinData.number !== 0 && spinData.number % 2 === 0)
        || (spinData.choice === "odd" && spinData.number % 2 === 1);
    const multiplier = spinData.choice === "number" ? 36 : 2;
    state.roulette.lastNumber = spinData.number;
    state.roulette.rotation = spinData.rotation;
    state.roulette.pending = null;
    state.roulette.spinning = false;
    if (won) {
      const payout = spinData.bet * multiplier;
      earn(payout, `Roulette · ${spinData.number} ${color} · ${money(payout)} payout`, "win", "◉");
    } else {
      addFeed(`Roulette · ${spinData.number} ${color} · lost ${preciseMoney(spinData.bet)}`, "loss", "◉");
    }
  }

  function minigameBet() {
    const raw = document.getElementById("minigame-bet").value.trim();
    const bet = Number(raw);
    if (!raw || !Number.isFinite(bet) || bet <= 0 || bet > state.cash) {
      notify("Enter a positive bet you can cover with your bankroll.");
      return null;
    }
    return bet;
  }

  function chickenMultiplier(steps) {
    return 1.2 ** steps;
  }

  function renderMinigames() {
    const chicken = state.minigames.chicken;
    document.getElementById("minigame-cash").textContent = money(state.cash);
    const chickenStatus = document.getElementById("chicken-status");
    const chickenTrail = document.getElementById("chicken-trail");
    chickenStatus.textContent = chicken
      ? `Step ${chicken.steps} · ${chickenMultiplier(chicken.steps).toFixed(2)}× · bet ${preciseMoney(chicken.bet)}`
      : state.minigames.chickenResult || "Set a bet, then guide your chicken across the road.";
    const visibleStep = Math.min(chicken?.steps || 0, 7);
    chickenTrail.innerHTML = Array.from({ length: 8 }, (_, index) =>
      `<span class="road-step ${chicken && index < visibleStep ? "crossed" : ""}">${index < visibleStep ? "✓" : index === visibleStep && chicken ? "🐔" : "·"}</span>`).join("");
    document.getElementById("chicken-start").classList.toggle("hidden", Boolean(chicken));
    document.getElementById("chicken-cross").classList.toggle("hidden", !chicken);
    document.getElementById("chicken-cashout").classList.toggle("hidden", !chicken || chicken.steps < 1);
    document.getElementById("chicken-cross").disabled = !chicken || !Number.isFinite(chickenMultiplier((chicken?.steps || 0) + 1));
    document.getElementById("chicken-cashout").disabled = !chicken || !Number.isFinite(chicken.bet * chickenMultiplier(chicken.steps));
    document.getElementById("cup-pong-status").textContent = state.minigames.cupPong || "Pick a cup and see if you sink the winning shot.";
    document.getElementById("ice-fishing-status").textContent = state.minigames.iceFishing || "Choose a hole and see what bites.";
    document.querySelectorAll(".cup-choice, .ice-hole").forEach((button) => { button.disabled = false; });
    document.getElementById("cup-pong-status").classList.toggle("mini-result", Boolean(state.minigames.cupPong));
    document.getElementById("ice-fishing-status").classList.toggle("mini-result", Boolean(state.minigames.iceFishing));
  }

  function startChickenRoad() {
    if (state.minigames.chicken) return;
    const bet = minigameBet();
    if (bet === null || !charge(bet)) return;
    state.minigames.chicken = { bet, steps: 0 };
    addFeed(`Chicken Road · started with a ${preciseMoney(bet)} bet.`, "", "🐔");
    save();
    render();
  }

  function crossChickenRoad() {
    const run = state.minigames.chicken;
    if (!run) return;
    if (Math.random() < 0.2) {
      state.minigames.chicken = null;
      state.minigames.chickenResult = "The road got you. Your bet is lost.";
      addFeed(`Chicken Road · lost ${preciseMoney(run.bet)} after ${run.steps} safe step${run.steps === 1 ? "" : "s"}.`, "loss", "🐔");
      notify("The chicken got caught. Better luck next crossing.");
    } else {
      run.steps += 1;
      state.minigames.chickenResult = "";
      addFeed(`Chicken Road · safely crossed step ${run.steps}.`, "win", "🐔");
      notify(`Safe crossing! Cash out at ${chickenMultiplier(run.steps).toFixed(2)}× or keep going.`);
    }
    save();
    render();
  }

  function cashOutChickenRoad() {
    const run = state.minigames.chicken;
    if (!run || run.steps < 1) return;
    const payout = run.bet * chickenMultiplier(run.steps);
    if (!earn(payout, `Chicken Road · cashed out at ${chickenMultiplier(run.steps).toFixed(2)}× · ${money(payout)} payout`, "win", "🐔")) return;
    state.minigames.chicken = null;
    state.minigames.chickenResult = `Cashed out at ${chickenMultiplier(run.steps).toFixed(2)}× — ${money(payout)} paid.`;
    notify(`Cashed out for ${money(payout)}!`, true);
    save();
    render();
  }

  function playCupPong(cupIndex) {
    if (!Number.isInteger(cupIndex) || cupIndex < 0 || cupIndex > 5) return;
    const bet = minigameBet();
    if (bet === null || !charge(bet)) return;
    const winningCup = Math.floor(Math.random() * 6);
    if (cupIndex === winningCup) {
      const payout = bet * 4;
      if (!earn(payout, `Cup Pong · sunk cup ${cupIndex + 1} · ${money(payout)} payout`, "win", "🥤")) {
        state.cash += bet;
        return;
      }
      state.minigames.cupPong = `Sunk it! Cup ${winningCup + 1} pays 4× — ${money(payout)}.`;
      notify(`Cup Pong! You won ${money(payout)}.`, true);
    } else {
      state.minigames.cupPong = `Missed. The winning cup was ${winningCup + 1}; your ${preciseMoney(bet)} bet is lost.`;
      addFeed(`Cup Pong · missed cup ${cupIndex + 1}; winning cup ${winningCup + 1}.`, "loss", "🥤");
      notify("Missed the cup. Try another shot.");
    }
    save();
    render();
  }

  function playIceFishing(holeIndex) {
    if (!Number.isInteger(holeIndex) || holeIndex < 0 || holeIndex > 4) return;
    const bet = minigameBet();
    if (bet === null || !charge(bet)) return;
    const catches = [0, 0, 1.5, 2, 5];
    const multiplier = catches[Math.floor(Math.random() * catches.length)];
    if (multiplier > 0) {
      const payout = bet * multiplier;
      if (!earn(payout, `Ice Fishing · caught a ${multiplier}× fish · ${money(payout)} payout`, "win", "🐟")) {
        state.cash += bet;
        return;
      }
      state.minigames.iceFishing = `A ${multiplier}× fish! Hole ${holeIndex + 1} paid ${money(payout)}.`;
      notify(`Nice catch! You won ${money(payout)}.`, multiplier >= 5);
    } else {
      state.minigames.iceFishing = `No bite at hole ${holeIndex + 1}. Your ${preciseMoney(bet)} bet is lost.`;
      addFeed(`Ice Fishing · no bite at hole ${holeIndex + 1}.`, "loss", "🐟");
      notify("No bite this time. Keep fishing.");
    }
    save();
    render();
  }

  function renderRoulette() {
    const wheel = document.getElementById("roulette-wheel");
    if (wheel.dataset.built !== "true") {
      const slice = 360 / ROULETTE_ORDER.length;
      wheel.style.background = `conic-gradient(${ROULETTE_ORDER.map((number, index) =>
        `${rouletteColor(number)} ${index * slice}deg ${(index + 1) * slice}deg`).join(",")})`;
      wheel.innerHTML = `${ROULETTE_ORDER.map((number, index) =>
        `<span class="roulette-number ${rouletteColor(number)}" style="--angle:${index * slice}deg">${number}</span>`).join("")}<span class="roulette-hub">H✳</span>`;
      wheel.dataset.built = "true";
    }
    wheel.style.transform = `rotate(${state.roulette.rotation}deg)`;
    const numberSelect = document.getElementById("roulette-number");
    if (!numberSelect.options.length) {
      numberSelect.innerHTML = Array.from({ length: 37 }, (_, number) => `<option value="${number}">${number}</option>`).join("");
    }
    const numberBet = document.getElementById("roulette-choice").value === "number";
    numberSelect.disabled = !numberBet;
    numberSelect.hidden = !numberBet;
    document.getElementById("roulette-number-label").hidden = !numberBet;
    const betInput = document.getElementById("roulette-bet");
    betInput.max = state.cash;
    document.getElementById("roulette-spin-button").disabled =
      state.roulette.spinning || !Number.isFinite(Number(betInput.value)) || Number(betInput.value) <= 0 || Number(betInput.value) > state.cash;
    const result = document.getElementById("roulette-result");
    if (state.roulette.spinning) {
      result.textContent = "The wheel is spinning…";
      result.className = "roulette-result";
    } else if (state.roulette.lastNumber === null) {
      result.textContent = "Place your bet";
      result.className = "roulette-result";
    } else {
      const number = state.roulette.lastNumber;
      result.textContent = `${number} · ${rouletteColor(number).toUpperCase()}`;
      result.className = `roulette-result ${rouletteColor(number)}`;
    }
  }

  function spinRoulette() {
    if (state.roulette.spinning) return;
    const bet = Number(document.getElementById("roulette-bet").value);
    const choice = document.getElementById("roulette-choice").value;
    const targetNumber = Number(document.getElementById("roulette-number").value);
    if (!["red", "black", "even", "odd", "number"].includes(choice)
      || (choice === "number" && (!Number.isInteger(targetNumber) || targetNumber < 0 || targetNumber > 36))
      || !Number.isFinite(bet) || bet <= 0 || bet > state.cash) {
      notify("Enter a bet you can cover with your bankroll.");
      return;
    }
    if (!charge(bet)) return;
    const number = Math.floor(Math.random() * 37);
    const index = ROULETTE_ORDER.indexOf(number);
    const sectorCenter = (index + 0.5) * (360 / ROULETTE_ORDER.length);
    const start = state.roulette.rotation;
    const rotation = Math.ceil((start + 5 * 360 + sectorCenter) / 360) * 360 - sectorCenter;
    const spinData = { bet, choice, targetNumber, number, rotation };
    state.roulette.pending = spinData;
    state.roulette.spinning = true;
    state.roulette.rotation = rotation;
    const wheel = document.getElementById("roulette-wheel");
    wheel.style.transition = "none";
    wheel.style.transform = `rotate(${start}deg)`;
    void wheel.offsetWidth;
    wheel.style.transition = "transform 4.2s cubic-bezier(.12,.75,.12,1)";
    wheel.style.transform = `rotate(${rotation}deg)`;
    save();
    render();
    window.setTimeout(() => {
      if (state.roulette.pending !== spinData) return;
      settleRouletteSpin(spinData);
      save();
      render();
    }, 4200);
  }

  function stockChart(history, down) {
    const min = Math.min(...history);
    const max = Math.max(...history);
    const spread = max - min || 1;
    const points = history.map((value, index) => `${(index / (history.length - 1)) * 100},${27 - ((value - min) / spread) * 23}`).join(" ");
    return `<svg class="stock-chart ${down ? "down" : ""}" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}"></polyline></svg>`;
  }

  function renderMarket() {
    const panel = document.getElementById("market-panel");
    const locked = document.getElementById("locked-market");
    panel.classList.toggle("hidden", !state.computer);
    locked.classList.toggle("hidden", state.computer);
    document.getElementById("rebirth-stat").textContent = state.rebirths;
    if (!state.computer) return;
    document.getElementById("stock-list").innerHTML = STOCKS.map((stock, index) => {
      const current = state.stocks[index];
      const delta = current.price - current.previous;
      const percent = current.previous ? (delta / current.previous) * 100 : 0;
      const down = delta < 0;
      return `<div class="stock-row">
        <div><div class="stock-name">${stock.name}</div><div class="stock-ticker">${stock.ticker} · OWN ${state.shares[stock.ticker]}</div></div>
        <div class="stock-price">${preciseMoney(current.price)}<span class="stock-change ${down ? "down" : ""}">${delta >= 0 ? "+" : ""}${percent.toFixed(2)}%</span></div>
        ${stockChart(current.history, down)}
        <div class="stock-buttons"><button data-action="buy-stock" data-ticker="${stock.ticker}" ${state.cash < current.price ? "disabled" : ""}>BUY 1</button><button data-action="sell-stock" data-ticker="${stock.ticker}" ${state.shares[stock.ticker] < 1 ? "disabled" : ""}>SELL 1</button></div>
      </div>`;
    }).join("");
  }

  function renderActivity() {
    const feed = document.getElementById("activity-feed");
    if (!state.feed.length) {
      feed.innerHTML = `<div class="empty-feed">The floor is quiet. Time to change that.</div>`;
      return;
    }
    feed.innerHTML = state.feed.map((item) => `
      <div class="activity-item ${escapeHtml(item.kind)}"><span class="activity-icon">${escapeHtml(item.icon)}</span><span>${escapeHtml(item.text)}</span><time>${relativeTime(item.time)}</time></div>
    `).join("");
  }

  function renderWarehouse() {
    const stored = state.warehouse.manual + state.warehouse.automatic + Number(state.warehouse.doubleDown);
    document.getElementById("warehouse-nav-count").textContent = stored;
    document.getElementById("warehouse-total").textContent = stored;
    document.getElementById("warehouse-auto-count").textContent = state.warehouse.automatic;
    document.getElementById("floor-machine-count").textContent = state.slots.count;
    document.getElementById("warehouse-income").textContent = `${preciseMoney(SPIN_COST)} / ROLL`;
    document.getElementById("warehouse-spins").textContent = state.warehouse.spins.toLocaleString("en-US");
    document.getElementById("warehouse-last-roll").textContent = state.warehouse.lastSymbols.join("   ");
    document.querySelector(".warehouse-running").textContent = state.warehouse.automatic < 1
      ? "NO AUTO-SPINNERS STORED"
      : state.cash >= SPIN_COST
        ? "AUTO-SPINNING IN BACKGROUND"
        : "WAITING FOR A $5 BET";
    const storeButton = document.getElementById("warehouse-store-button");
    storeButton.disabled = state.slots.count < 1;
    const storeAllButton = document.getElementById("warehouse-store-all-button");
    storeAllButton.disabled = state.slots.count < 2;
    document.getElementById("warehouse-double-down-card").classList.toggle(
      "hidden",
      !state.doubleDown.owned || state.warehouse.doubleDown,
    );
    document.getElementById("warehouse-store-double-down-button").disabled = spinning;
    document.getElementById("warehouse-store-hint").textContent = state.slots.count < 1
      ? "No machines on the floor. Restore one from a bay to spin again."
      : state.slots.idle
        ? "Stored Auto-Spinners bet $5 every 3 seconds for a chance at a payout."
        : "This machine will be stored as manual until you buy an Auto-Spinner.";
    const bays = [];
    if (state.warehouse.doubleDown) {
      bays.push(`<article class="warehouse-bay double-down-bay">
        <div class="bay-art manual-bay"><span class="bay-light"></span><span class="bay-reels"><i>🔔</i><i>7</i><i>💎</i></span><span class="bay-plate">DOUBLE DOWN</span></div>
        <div class="bay-copy"><span class="bay-status manual-status"><i></i> STORED</span><h3>Double Down Slot</h3><p>High-stakes machine · $10 per spin.</p><p class="bay-detail">Ready to return to the floor</p></div>
        <button data-action="warehouse-retrieve-double-down" class="warehouse-action secondary">RETURN TO FLOOR <span>↗</span></button>
      </article>`);
    }
    for (let index = 0; index < state.warehouse.automatic; index += 1) {
      bays.push(`<article class="warehouse-bay auto-bay">
        <div class="bay-art"><span class="bay-light"></span><span class="bay-reels">${state.warehouse.lastSymbols.map((symbol) => `<i>${escapeHtml(symbol)}</i>`).join("")}</span><span class="bay-plate">LUCKY PENNY</span></div>
        <div class="bay-copy"><span class="bay-status"><i></i> ${state.cash >= SPIN_COST ? "AUTO-RUNNING" : "WAITING FOR $5 BET"}</span><h3>Lucky Penny · Auto #${index + 1}</h3><p>$5 bet every 3 sec for a chance at a payout.</p><p class="bay-detail">${state.warehouse.spins.toLocaleString("en-US")} warehouse spins total</p></div>
        <button data-action="warehouse-retrieve-auto" class="warehouse-action secondary">RETURN TO FLOOR <span>↗</span></button>
      </article>`);
    }
    for (let index = 0; index < state.warehouse.manual; index += 1) {
      bays.push(`<article class="warehouse-bay">
        <div class="bay-art manual-bay"><span class="bay-light"></span><span class="bay-reels"><i>🍒</i><i>7</i><i>🍋</i></span><span class="bay-plate">LUCKY PENNY</span></div>
        <div class="bay-copy"><span class="bay-status manual-status"><i></i> STORED</span><h3>Lucky Penny · Manual #${index + 1}</h3><p>Waiting in storage.</p><p class="bay-detail">Bring it back to the floor whenever you like.</p></div>
        <button data-action="warehouse-retrieve-manual" class="warehouse-action secondary">RETURN TO FLOOR <span>↗</span></button>
      </article>`);
    }
    document.getElementById("warehouse-bays").innerHTML = bays.join("");
    document.getElementById("warehouse-empty").classList.toggle("hidden", stored > 0);
    document.getElementById("warehouse-bays").classList.toggle("hidden", stored === 0);
  }

  function render() {
    document.getElementById("cash-stat").textContent = money(state.cash);
    document.getElementById("income-stat").textContent = state.blackjack.bots + state.poker.bots;
    document.getElementById("slot-level").textContent = state.slots.level;
    document.getElementById("slot-count").textContent = state.slots.count;
    const hasFloorSlots = state.slots.count > 0;
    renderSlotMachines();
    renderDoubleDown();
    if (!hasFloorSlots) document.getElementById("slot-status").textContent = "Your machine is stored. Bring one back from the Warehouse to spin.";
    const hasFloorAutoSlots = state.slots.idle && hasFloorSlots;
    document.getElementById("slot-income-note").textContent = hasFloorAutoSlots
      ? `AUTO BET ${preciseMoney(SPIN_COST)} / ROLL`
      : state.warehouse.automatic > 0
        ? `WAREHOUSE BET ${preciseMoney(SPIN_COST)} / ROLL`
        : "No passive income yet";
    document.getElementById("rebirth-stat").textContent = state.rebirths;
    const progress = Math.min(100, (state.cash / REBIRTH_TARGET) * 100);
    document.getElementById("rebirth-progress").style.width = `${progress}%`;
    document.getElementById("rebirth-progress-label").textContent = `${money(state.cash)} / $1M`;
    const rebirthButton = document.getElementById("rebirth-button");
    rebirthButton.disabled = state.cash < REBIRTH_TARGET;
    rebirthButton.innerHTML = state.cash >= REBIRTH_TARGET ? `REBIRTH NOW <span>✦</span>` : `NOT QUITE THERE YET <span>✦</span>`;
    document.getElementById("rebirth-footnote").textContent = state.cash >= REBIRTH_TARGET
      ? "Your floor resets. Your reputation stays."
      : `Reach ${money(REBIRTH_TARGET)} bankroll to rebirth.`;
    renderShop();
    renderTables();
    renderMarket();
    renderActivity();
    renderWarehouse();
    renderRoulette();
    renderMinigames();
  }

  function charge(amount) {
    if (state.cash < amount) {
      notify("Not enough bankroll for that.");
      return false;
    }
    state.cash -= amount;
    return true;
  }

  function earn(amount, reason, kind = "win", icon = "+") {
    if (!Number.isFinite(state.cash + amount) || !Number.isFinite(state.lifetime + amount)) {
      notify("That payout exceeds the game's numeric range.");
      return false;
    }
    state.cash += amount;
    state.lifetime += amount;
    addFeed(reason, kind, icon);
    return true;
  }

  function spin(type = "penny", index = 0) {
    const bet = type === "double-down" ? DOUBLE_DOWN_BET : SPIN_COST;
    if (spinning || (type === "double-down" && !state.doubleDown.owned) || (type === "penny" && index >= state.slots.count) || !charge(bet)) return;
    spinning = true;
    const prefix = type === "penny" ? `penny-${index}` : "double-down";
    const reels = [1, 2, 3].map((reelIndex) => document.getElementById(`${prefix}-reel-${reelIndex}`));
    const result = Array.from({ length: 3 }, () => REEL_SYMBOLS[Math.floor(Math.random() * REEL_SYMBOLS.length)]);
    const cabinet = reels[0].closest(".slot-machine");
    const spinVersion = progressVersion;
    cabinet.classList.remove("winner");
    cabinet.classList.add("spinning");
    document.getElementById("slot-status").textContent = "The reels are rolling...";
    render();

    const spinReel = (reel, symbol, index) => new Promise((resolve) => {
      const strip = reel.querySelector(".reel-strip");
      const stopIndex = 18 + index * 5;
      const symbols = Array.from({ length: stopIndex }, () =>
        REEL_SYMBOLS[Math.floor(Math.random() * REEL_SYMBOLS.length)]);
      symbols.push(symbol);
      strip.innerHTML = symbols.map((item) => `<span class="reel-symbol">${item}</span>`).join("");
      strip.style.transform = "translateY(0)";
      reel.classList.add("spinning");

      let animation;
      const stop = () => {
        animation?.cancel();
        strip.innerHTML = `<span class="reel-symbol">${symbol}</span>`;
        strip.style.transform = "translateY(0)";
        reel.classList.remove("spinning");
        resolve();
      };
      if (typeof strip.animate !== "function") {
        setTimeout(stop, 900 + index * 380);
        return;
      }
      const rowHeight = reel.clientHeight || reel.getBoundingClientRect().height;
      animation = strip.animate(
        [{ transform: "translateY(0)" }, { transform: `translateY(-${stopIndex * rowHeight}px)` }],
        { duration: 1000 + index * 390, easing: "cubic-bezier(.11,.76,.14,1)", fill: "forwards" },
      );
      animation.finished.then(stop, stop);
    });

    Promise.all(reels.map((reel, index) => spinReel(reel, result[index], index))).then(() => {
      if (spinVersion !== progressVersion) return;
      cabinet.classList.remove("spinning");
      if (type === "penny") {
        state.slots.reels[index] = result;
        state.slots.lastSymbols = result;
      } else state.doubleDown.lastSymbols = result;
      showSlotReels(type, index, result);
      const multiplier = slotPayoutMultiplier(result);
      state.spins += 1;
      if (multiplier) {
        const payout = bet * multiplier * (1 + (state.slots.level - 1) * 0.15);
        earn(payout, `${result.join(" ")} · slot payout ${money(payout)}`, "win", "✦");
        notify(`${multiplier}× payout! You won ${money(payout)}.`, multiplier >= 12);
        cabinet.classList.add("winner");
        document.getElementById("slot-status").textContent = `${multiplier}× payout! The floor is heating up.`;
        if (multiplier >= 12) {
          document.body.classList.add("jackpot-flash");
          setTimeout(() => {
            document.body.classList.remove("jackpot-flash");
            cabinet.classList.remove("winner");
          }, 1200);
        } else {
          setTimeout(() => cabinet.classList.remove("winner"), 900);
        }
      } else {
        addFeed("No match · the house keeps the spin.", "loss", "−");
        notify("No match this time. The next one could be yours.");
        document.getElementById("slot-status").textContent = "No match. The reels are ready again.";
      }
      spinning = false;
      state.slots.reels.forEach((symbols, machineIndex) => {
        if (type !== "penny" || machineIndex !== index) showSlotReels("penny", machineIndex, symbols);
      });
      save();
      render();
    });
  }

  function finishBlackjackHand() {
    const hand = state.blackjack.hand;
    if (!hand || hand.phase !== "playing") return;
    const result = resolveBlackjack(hand.player, hand.dealer, hand.bet);
    hand.phase = "done";
    hand.outcome = `${result.outcome} · You ${result.playerTotal}, dealer ${result.dealerTotal}`;
    if (result.payout > 0) {
      earn(result.payout, `Blackjack · ${result.outcome}, payout ${money(result.payout)}`, result.outcome === "Push" ? "" : "win", "♠");
      notify(`${result.outcome}.`);
    } else {
      addFeed(`Blackjack · ${result.outcome}. The dealer takes the $${hand.bet} bet.`, "loss", "♠");
      notify(`${result.outcome}. Better luck next hand.`);
    }
    save();
    render();
  }

  function startBlackjack(tableIndex) {
    if (tableIndex < state.blackjack.bots || state.blackjack.count <= tableIndex || state.blackjack.hand?.phase === "playing") return;
    if (!charge(BLACKJACK_BET)) return;
    const deck = createDeck();
    state.blackjack.hand = {
      tableIndex,
      bet: BLACKJACK_BET,
      player: [deck.pop(), deck.pop()],
      dealer: [deck.pop(), deck.pop()],
      deck,
      phase: "playing",
      outcome: "",
    };
    if (isNaturalBlackjack(state.blackjack.hand.player) || isNaturalBlackjack(state.blackjack.hand.dealer)) {
      finishBlackjackHand();
      return;
    }
    save();
    render();
  }

  function hitBlackjack() {
    const hand = state.blackjack.hand;
    if (!hand || hand.phase !== "playing") return;
    hand.player.push(hand.deck.pop());
    if (blackjackTotal(hand.player) >= 21) {
      if (blackjackTotal(hand.player) > 21) finishBlackjackHand();
      else standBlackjack();
      return;
    }
    save();
    render();
  }

  function standBlackjack() {
    const hand = state.blackjack.hand;
    if (!hand || hand.phase !== "playing") return;
    playDealerHand(hand.deck, hand.dealer);
    finishBlackjackHand();
  }

  function startPoker(tableIndex) {
    if (tableIndex < state.poker.bots || state.poker.count <= tableIndex || state.poker.hand?.phase === "draw") return;
    if (!charge(POKER_BET)) return;
    const deck = createDeck();
    state.poker.hand = {
      tableIndex,
      bet: POKER_BET,
      player: Array.from({ length: 5 }, () => deck.pop()),
      dealer: Array.from({ length: 5 }, () => deck.pop()),
      deck,
      held: [],
      phase: "draw",
      outcome: "",
    };
    save();
    render();
  }

  function togglePokerCard(index) {
    const hand = state.poker.hand;
    if (!hand || hand.phase !== "draw" || index < 0 || index >= hand.player.length) return;
    const heldIndex = hand.held.indexOf(index);
    if (heldIndex >= 0) hand.held.splice(heldIndex, 1);
    else if (hand.held.length < 3) hand.held.push(index);
    else notify("You can hold up to three cards.");
    save();
    render();
  }

  function drawPoker() {
    const hand = state.poker.hand;
    if (!hand || hand.phase !== "draw") return;
    hand.player = drawPokerHand(hand.player, hand.held, hand.deck);
    hand.dealer = drawPokerHand(hand.dealer, pokerHoldIndices(hand.dealer), hand.deck);
    const playerRank = pokerRank(hand.player);
    const dealerRank = pokerRank(hand.dealer);
    const comparison = comparePokerRanks(playerRank, dealerRank);
    const playerName = pokerHandName(playerRank);
    const dealerName = pokerHandName(dealerRank);
    const payout = comparison > 0 ? hand.bet * pokerPayoutMultiplier(playerRank[0]) : comparison === 0 ? hand.bet : 0;
    hand.phase = "showdown";
    hand.outcome = comparison > 0 ? `${playerName} beats ${dealerName}`
      : comparison < 0 ? `${dealerName} beats ${playerName}`
        : `Push · both have ${playerName}`;
    if (payout > 0) {
      earn(payout, `Poker · ${hand.outcome}, payout ${money(payout)}`, comparison === 0 ? "" : "win", "♣");
      notify(`${hand.outcome}.`);
    } else {
      addFeed(`Poker · ${hand.outcome}. Dealer takes the $${hand.bet} bet.`, "loss", "♣");
      notify(`${hand.outcome}. Better luck next hand.`);
    }
    save();
    render();
  }

  function rebirth() {
    if (state.cash < REBIRTH_TARGET) return;
    const reputation = state.rebirths + 1;
    const keepComputer = state.computer;
    state = freshState();
    state.rebirths = reputation;
    state.computer = keepComputer;
    state.storySeen = true;
    state.feed = [{ icon: "✦", text: `Rebirth ${reputation}. A new empire starts now.`, kind: "win", time: Date.now() }];
    save();
    render();
    notify(`Rebirth ${reputation}! Your reputation carries over.`, true);
  }

  function storeSlotMachine() {
    if (state.slots.count < 1) return;
    if (spinning) {
      notify("Wait for the current slot spin to finish before storing a machine.");
      return;
    }
    state.slots.count -= 1;
    state.slots.reels.pop();
    if (state.slots.count === 0) state.slots.spinProgress = 0;
    if (state.slots.idle) {
      if (state.warehouse.automatic === 0) state.warehouse.spinProgress = 0;
      state.warehouse.automatic += 1;
    } else state.warehouse.manual += 1;
    addFeed(state.slots.idle
      ? "An Auto-Spinner moved into the Warehouse and kept right on rolling."
      : "A Lucky Penny machine was stored for later.", "win", "▤");
    save();
    render();
    notify(state.slots.idle ? "Auto machine stored. It keeps rolling in the Warehouse." : "Machine stored. Bring it back whenever you like.");
  }

  function storeAllSlotMachines() {
    if (state.slots.count < 2) return;
    if (spinning) {
      notify("Wait for the current slot spin to finish before storing machines.");
      return;
    }
    const count = state.slots.count;
    if (state.slots.idle) {
      if (state.warehouse.automatic === 0) state.warehouse.spinProgress = 0;
      state.warehouse.automatic += count;
    } else state.warehouse.manual += count;
    state.slots.count = 0;
    state.slots.reels = [];
    state.slots.spinProgress = 0;
    addFeed(`${count} Lucky Penny machines moved into the Warehouse.`, "win", "▤");
    save();
    render();
    notify(`${count} machines stored in separate Warehouse bays.`);
  }

  function storeDoubleDownMachine() {
    if (!state.doubleDown.owned || state.warehouse.doubleDown) return;
    if (spinning) {
      notify("Wait for the current slot spin to finish before storing Double Down.");
      return;
    }
    state.warehouse.doubleDown = true;
    addFeed("The Double Down Slot moved into the Warehouse.", "win", "▤");
    save();
    render();
    notify("Double Down stored in its own Warehouse bay.");
  }

  function retrieveDoubleDownMachine() {
    if (!state.warehouse.doubleDown) return;
    state.warehouse.doubleDown = false;
    state.doubleDown.owned = true;
    addFeed("The Double Down Slot returned to the floor.", "win", "↗");
    save();
    render();
    notify("Double Down returned to the floor.");
  }

  function retrieveSlotMachine(type) {
    const inventory = type === "auto" ? "automatic" : "manual";
    if (state.warehouse[inventory] < 1) return;
    state.warehouse[inventory] -= 1;
    if (type === "auto" && state.warehouse.automatic === 0) state.warehouse.spinProgress = 0;
    if (state.slots.count === 0) state.slots.spinProgress = 0;
    state.slots.count += 1;
    state.slots.reels.push(type === "auto" ? state.warehouse.lastSymbols : ["🍒", "7", "🍋"]);
    if (type === "auto") state.slots.idle = true;
    document.getElementById("slot-status").textContent = "Welcome back. Your machine is ready.";
    addFeed(`${type === "auto" ? "Auto" : "Manual"} Lucky Penny returned to the floor.`, "win", "↗");
    save();
    render();
    notify("Machine returned to the floor.");
  }

  function showPage(page) {
    for (const name of ["floor", "warehouse", "minigames"]) {
      document.getElementById(`${name}-page`).classList.toggle("hidden", name !== page);
      document.querySelector(`[data-action="show-${name}"]`).classList.toggle("active", name === page);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function buyStock(ticker) {
    const index = STOCKS.findIndex((stock) => stock.ticker === ticker);
    if (index < 0) return;
    const price = state.stocks[index].price;
    if (!charge(price)) return;
    state.shares[ticker] += 1;
    addFeed(`Bought 1 ${ticker} share at ${preciseMoney(price)}.`, "", "↗");
    save();
    render();
  }

  function sellStock(ticker) {
    const index = STOCKS.findIndex((stock) => stock.ticker === ticker);
    if (index < 0 || state.shares[ticker] < 1) return;
    const price = state.stocks[index].price;
    state.shares[ticker] -= 1;
    earn(price, `Sold 1 ${ticker} share · ${preciseMoney(price)}`, "win", "↗");
    notify(`Sold 1 ${ticker} share for ${preciseMoney(price)}.`);
    save();
    render();
  }

  function purchase(action) {
    const items = {
      "buy-slot": { key: "slot", onBuy: () => { state.slots.count += 1; state.slots.reels.push(["🍒", "7", "🍋"]); addFeed("A new Lucky Penny slot rolls onto the floor.", "win"); } },
      "upgrade-slot": { key: "slotUpgrade", onBuy: () => { state.slots.level += 1; addFeed(`Slots upgraded to level ${state.slots.level}.`, "win", "↗"); } },
      "buy-auto": { key: "auto", onBuy: () => { state.slots.idle = true; addFeed("Auto-spinners are live. They wager $5 per roll for a chance at a payout.", "win", "⟳"); } },
      "buy-double-down": { key: "doubleDown", onBuy: () => { state.doubleDown.owned = true; addFeed("The Double Down Slot is open. It wagers $10 per spin.", "win", "✦"); } },
      "buy-blackjack": { key: "blackjack", onBuy: () => { state.blackjack.count += 1; addFeed("A Blackjack table is open for business.", "win", "♠"); } },
      "buy-blackjack-bot": { key: "blackjackBot", onBuy: () => { state.blackjack.bots += 1; addFeed("A DealerBot has taken a seat at Blackjack.", "win", "♟"); } },
      "buy-poker": { key: "poker", onBuy: () => { state.poker.count += 1; addFeed("The Poker Room is open. Bring your best poker face.", "win", "♣"); } },
      "buy-poker-bot": { key: "pokerBot", onBuy: () => { state.poker.bots += 1; addFeed("A DealerBot is dealing in the Poker Room.", "win", "♟"); } },
      "buy-computer": { key: "computer", onBuy: () => { state.computer = true; addFeed("Market Computer installed. The live market is open.", "win", "⌘"); } },
    };
    const item = items[action];
    if (!item) return;
    if (item.key === "computer" && state.rebirths < 1) {
      notify("The Computer needs one rebirth to unlock.");
      return;
    }
    if (item.key === "doubleDown" && state.doubleDown.owned) return;
    if (item.key === "blackjackBot" && state.blackjack.bots >= state.blackjack.count) return;
    if (item.key === "pokerBot" && state.poker.bots >= state.poker.count) return;
    if (item.key === "blackjackBot" && state.blackjack.hand?.phase === "playing" && state.blackjack.hand.tableIndex === state.blackjack.bots) {
      notify("Finish the current Blackjack hand before assigning a DealerBot to that table.");
      return;
    }
    if (item.key === "pokerBot" && state.poker.hand?.phase === "draw" && state.poker.hand.tableIndex === state.poker.bots) {
      notify("Finish the current Poker hand before assigning a DealerBot to that table.");
      return;
    }
    const cost = priceFor(item.key);
    if (!charge(cost)) return;
    item.onBuy();
    save();
    render();
    notify("A new investment for the floor.");
  }

  function nextStory() {
    scene += 1;
    if (scene >= STORY.length) {
      closeStory();
      return;
    }
    renderStory();
  }

  function renderStory() {
    const current = STORY[scene];
    document.getElementById("story-progress").style.width = `${((scene + 1) / STORY.length) * 100}%`;
    document.getElementById("scene-count").textContent = `0${scene + 1} / 0${STORY.length}`;
    document.getElementById("story-kicker").textContent = current.kicker;
    document.getElementById("story-title").textContent = current.title;
    document.getElementById("story-text").textContent = current.text;
    const art = document.getElementById("scene-art");
    art.className = `scene-art scene-${current.art}`;
    art.innerHTML = `<span class="scene-neon">${current.art === "ad" ? "YOUR VERY OWN SLOT MACHINE!" : current.art === "kicked" ? "PLEASE COME BACK WITH CASH" : "THE GRAND CASINO"}</span><span class="scene-figure"></span><span class="scene-object"></span>`;
    document.getElementById("story-next").innerHTML = scene === STORY.length - 1 ? `LET'S BUILD A HOUSE <span>→</span>` : `NEXT SCENE <span>→</span>`;
  }

  function closeStory() {
    document.getElementById("story-overlay").classList.add("hidden");
    state.storySeen = true;
    save();
  }

  function openStory() {
    scene = 0;
    renderStory();
    document.getElementById("story-overlay").classList.remove("hidden");
  }

  function openAdminPanel() {
    document.getElementById("roulette-bet").value = "10";
    syncAdminPanel();
    document.getElementById("admin-overlay").classList.remove("hidden");
    document.getElementById("admin-close").focus();
    renderRoulette();
  }

  function syncAdminPanel() {
    document.getElementById("admin-cash-input").value = state.cash;
    document.getElementById("admin-slot-level").value = state.slots.level;
    document.getElementById("admin-auto-spinner").checked = state.slots.idle;
    document.getElementById("admin-double-down").checked = state.doubleDown.owned;
    document.getElementById("admin-computer").checked = state.computer;
    document.getElementById("admin-blackjack-count").value = state.blackjack.count;
    document.getElementById("admin-blackjack-bots").value = state.blackjack.bots;
    document.getElementById("admin-poker-count").value = state.poker.count;
    document.getElementById("admin-poker-bots").value = state.poker.bots;
    document.getElementById("admin-rebirths").value = state.rebirths;
    document.getElementById("admin-lifetime").value = state.lifetime;
    document.getElementById("admin-spins").value = state.spins;
    document.getElementById("admin-warehouse-spins").value = state.warehouse.spins;
  }

  function readAdminNumber(id, label, min, max = Infinity, integer = false) {
    const input = document.getElementById(id);
    const raw = input.value.trim();
    const value = Number(raw);
    if (!raw || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
      notify(Number.isFinite(max)
        ? `${label} must be ${integer ? "a whole number" : "a valid amount"} between ${min.toLocaleString("en-US")} and ${max.toLocaleString("en-US")}.`
        : `${label} must be ${integer ? "a whole number" : "a valid amount"} of at least ${min.toLocaleString("en-US")}.`);
      input.focus();
      return null;
    }
    return value;
  }

  function saveAdminEdit(message) {
    save();
    render();
    syncAdminPanel();
    notify(message);
  }

  function applyAdminCash(mode) {
    const amount = readAdminNumber("admin-cash-input", "Bankroll", 0);
    if (amount === null) return;
    if (mode === "set") state.cash = amount;
    else if (mode === "add") {
      if (!Number.isFinite(state.cash + amount)) {
        notify("That bankroll exceeds the game's numeric range.");
        return;
      }
      state.cash += amount;
    } else if (amount > state.cash) {
      notify("You cannot remove more cash than the current bankroll.");
      return;
    } else state.cash -= amount;
    saveAdminEdit("Bankroll updated.");
  }

  function applyAdminSlots() {
    if (spinning) {
      notify("Wait for the current slot spin to finish before changing slot settings.");
      return;
    }
    const level = readAdminNumber("admin-slot-level", "Slot level", 1, Infinity, true);
    if (level === null) return;
    state.slots.level = level;
    saveAdminEdit("Slot settings updated.");
  }

  function applyAdminUnlocks() {
    if (state.blackjack.hand?.phase === "playing" || state.poker.hand?.phase === "draw") {
      notify("Finish active card hands before changing table or bot unlocks.");
      return;
    }
    const blackjackCount = readAdminNumber("admin-blackjack-count", "Blackjack tables", 0, 50, true);
    if (blackjackCount === null) return;
    const blackjackBots = readAdminNumber("admin-blackjack-bots", "Blackjack bots", 0, 50, true);
    if (blackjackBots === null) return;
    const pokerCount = readAdminNumber("admin-poker-count", "Poker tables", 0, 50, true);
    if (pokerCount === null) return;
    const pokerBots = readAdminNumber("admin-poker-bots", "Poker bots", 0, 50, true);
    if (pokerBots === null) return;
    if (blackjackBots > blackjackCount || pokerBots > pokerCount) {
      notify("DealerBot counts cannot exceed their table counts.");
      return;
    }
    state.slots.idle = document.getElementById("admin-auto-spinner").checked;
    const doubleDownOwned = document.getElementById("admin-double-down").checked;
    if (!doubleDownOwned) state.warehouse.doubleDown = false;
    state.doubleDown.owned = doubleDownOwned;
    state.computer = document.getElementById("admin-computer").checked;
    state.blackjack.count = blackjackCount;
    state.blackjack.bots = blackjackBots;
    state.blackjack.botHands = state.blackjack.botHands.slice(0, blackjackBots);
    state.poker.count = pokerCount;
    state.poker.bots = pokerBots;
    state.poker.botHands = state.poker.botHands.slice(0, pokerBots);
    saveAdminEdit("Unlocks updated.");
  }

  function applyAdminRebirths() {
    const rebirths = readAdminNumber("admin-rebirths", "Rebirth count", 0, Infinity, true);
    if (rebirths === null) return;
    state.rebirths = rebirths;
    saveAdminEdit("Reputation updated.");
  }

  function applyAdminStats() {
    const lifetime = readAdminNumber("admin-lifetime", "Lifetime earnings", 0);
    if (lifetime === null) return;
    const spins = readAdminNumber("admin-spins", "Slot spins", 0, Infinity, true);
    if (spins === null) return;
    const warehouseSpins = readAdminNumber("admin-warehouse-spins", "Warehouse spins", 0, Infinity, true);
    if (warehouseSpins === null) return;
    state.lifetime = lifetime;
    state.spins = spins;
    state.warehouse.spins = warehouseSpins;
    saveAdminEdit("Statistics updated.");
  }

  function restartProgress() {
    if (!window.confirm("Restart all progress? Your current saved game will be permanently replaced.")) return;
    progressVersion += 1;
    spinning = false;
    state = freshState();
    document.getElementById("slot-machines").dataset.count = "";
    document.getElementById("double-down-machine").dataset.built = "false";
    document.getElementById("admin-overlay").classList.add("hidden");
    document.body.classList.remove("jackpot-flash");
    showPage("floor");
    save();
    render();
    openStory();
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const { action } = button.dataset;
    if (action === "show-floor") showPage("floor");
    else if (action === "show-warehouse") showPage("warehouse");
    else if (action === "show-minigames") showPage("minigames");
    else if (action === "warehouse-store") storeSlotMachine();
    else if (action === "warehouse-store-all") storeAllSlotMachines();
    else if (action === "warehouse-store-double-down") storeDoubleDownMachine();
    else if (action === "warehouse-retrieve-auto") retrieveSlotMachine("auto");
    else if (action === "warehouse-retrieve-manual") retrieveSlotMachine("manual");
    else if (action === "warehouse-retrieve-double-down") retrieveDoubleDownMachine();
    else if (action === "buy-stock") buyStock(button.dataset.ticker);
    else if (action === "sell-stock") sellStock(button.dataset.ticker);
    else if (action.startsWith("buy-") || action === "upgrade-slot") purchase(action);
    else if (action === "spin") spin(button.dataset.slotType, Number(button.dataset.slotIndex));
    else if (action === "play-blackjack") startBlackjack(Number(button.dataset.tableIndex));
    else if (action === "blackjack-hit") hitBlackjack();
    else if (action === "blackjack-stand") standBlackjack();
    else if (action === "play-poker") startPoker(Number(button.dataset.tableIndex));
    else if (action === "poker-toggle-card") togglePokerCard(Number(button.dataset.cardIndex));
    else if (action === "poker-draw") drawPoker();
    else if (action === "spin-roulette") spinRoulette();
    else if (action === "chicken-start") startChickenRoad();
    else if (action === "chicken-cross") crossChickenRoad();
    else if (action === "chicken-cashout") cashOutChickenRoad();
    else if (action === "cup-pong") playCupPong(Number(button.dataset.cup));
    else if (action === "ice-fishing") playIceFishing(Number(button.dataset.hole));
    else if (action === "footer-admin") {
      adminFooterClicks += 1;
      if (adminFooterClicks === 5) {
        adminFooterClicks = 0;
        openAdminPanel();
      }
    }
    else if (action === "admin-cash-set") applyAdminCash("set");
    else if (action === "admin-cash-add") applyAdminCash("add");
    else if (action === "admin-cash-remove") applyAdminCash("remove");
    else if (action === "admin-slots-apply") applyAdminSlots();
    else if (action === "admin-unlocks-apply") applyAdminUnlocks();
    else if (action === "admin-rebirths-apply") applyAdminRebirths();
    else if (action === "admin-stats-apply") applyAdminStats();
    else if (action === "close-admin") document.getElementById("admin-overlay").classList.add("hidden");
    else if (action === "restart-progress") restartProgress();
    else if (action === "rebirth") rebirth();
    else if (action === "next-story") nextStory();
    else if (action === "skip-story") closeStory();
    else if (action === "replay-story") openStory();
    else if (action === "scroll-computer") document.querySelector('[data-item="computer"], [data-item="computer-locked"]')?.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!document.getElementById("admin-overlay").classList.contains("hidden")) {
        document.getElementById("admin-overlay").classList.add("hidden");
      } else if (!document.getElementById("story-overlay").classList.contains("hidden")) closeStory();
    }
  });

  document.addEventListener("input", (event) => {
    if (event.target.id === "roulette-bet") {
      if (event.target.value.replace(/\D/g, "").endsWith(ADMIN_CODE)) openAdminPanel();
      else renderRoulette();
    }
  });
  document.addEventListener("change", (event) => {
    if (event.target.id === "roulette-choice") renderRoulette();
  });

  function tick() {
    const now = Date.now();
    const elapsed = Math.min(5, Math.max(0, (now - state.lastTickAt) / 1000));
    state.lastTickAt = now;
    advanceBots(elapsed);
    const floorTime = state.slots.idle && state.slots.count > 0
      ? state.slots.spinProgress + elapsed
      : 0;
    const floorRounds = Math.floor(floorTime / 3);
    state.slots.spinProgress = state.slots.idle && state.slots.count > 0 ? floorTime % 3 : 0;
    const warehouseTime = state.warehouse.automatic > 0 ? state.warehouse.spinProgress + elapsed : 0;
    const warehouseRounds = Math.floor(warehouseTime / 3);
    state.warehouse.spinProgress = state.warehouse.automatic > 0 ? warehouseTime % 3 : 0;
    const floorResults = emptyAutoSpinResults();
    const warehouseResults = emptyAutoSpinResults();
    for (let round = 0; round < Math.max(floorRounds, warehouseRounds); round += 1) {
      const firstLane = round % 2 === 0 ? "floor" : "warehouse";
      for (const lane of [firstLane, firstLane === "floor" ? "warehouse" : "floor"]) {
        if (lane === "floor" && round < floorRounds) {
          mergeAutoSpinResults(floorResults, runAutomaticRolls(state.slots.count, 1));
        } else if (lane === "warehouse" && round < warehouseRounds) {
          mergeAutoSpinResults(warehouseResults, runAutomaticRolls(state.warehouse.automatic, 1));
        }
      }
    }
    if (floorResults.spins > 0) {
      state.slots.lastSymbols = floorResults.lastSymbols;
      floorResults.machineSymbols.forEach((symbols, index) => {
        if (!symbols) return;
        state.slots.reels[index] = symbols;
        if (!spinning) showSlotReels("penny", index, symbols);
      });
      addAutoSpinActivity("Floor", floorResults);
    }
    if (warehouseResults.spins > 0) {
      state.warehouse.spins += warehouseResults.spins;
      state.warehouse.lastSymbols = warehouseResults.lastSymbols;
      addAutoSpinActivity("Warehouse", warehouseResults);
    }
    state.stocks.forEach((stock) => {
      stock.previous = stock.price;
      const drift = (Math.random() - 0.49) * 0.022;
      const movement = Math.max(-stock.price * 0.035, Math.min(stock.price * 0.035, stock.price * drift));
      stock.price = Math.max(1, stock.price + movement);
      stock.history.push(stock.price);
      if (stock.history.length > 24) stock.history.shift();
    });
    if (Date.now() - lastSaveAt > 10_000) save();
    render();
  }

  render();
  if (!state.storySeen) openStory();
  if (offlineSeconds > 0 || restoredRouletteSpin) save();
  window.setInterval(tick, 1000);
})();
