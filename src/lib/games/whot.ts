export type WhotSuit = "circle" | "triangle" | "cross" | "square" | "star";
export type WhotCard = { id: string; suit: WhotSuit | "whot"; rank: number | "whot" };
export type WhotStyle = "nigerian" | "no-defence" | "plain" | "highest-out";

export interface WhotState {
  hands: [WhotCard[], WhotCard[]];
  draw: WhotCard[];
  discard: WhotCard[];
  current: 0 | 1;
  /** Stacked Pick Two count. Each one is two cards. */
  pendingTwos: number;
  /** Stacked Pick Three count. Each one is three cards. */
  pendingFives: number;
  calledSuit: WhotSuit | null;
  /** Same player plays again (Hold On, Suspension in a 2-player game, General Market). */
  playAgain: boolean;
  winner: 0 | 1 | null;
  message: string;
  mode: "ai" | "pass";
  names: [string, string];
  style: WhotStyle;
  /** Set when the player called "last card" while going down to one card. */
  calledLast: [boolean, boolean];
}

const SUITS: WhotSuit[] = ["circle", "triangle", "cross", "square", "star"];

/** Nigerian 54-card pack. Not every number exists in every shape. Five Whot cards. */
export const WHOT_RANKS: Record<WhotSuit, readonly number[]> = {
  circle: [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14],
  triangle: [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14],
  cross: [1, 2, 3, 5, 7, 10, 11, 13, 14],
  square: [1, 2, 3, 5, 7, 10, 11, 13, 14],
  star: [1, 2, 3, 4, 5, 7, 8],
};

export const WHOT_STYLES: Array<{ id: WhotStyle; label: string; detail: string }> = [
  {
    id: "nigerian",
    label: "Nigerian",
    detail: "Hold On, Pick 2, Pick 3, Suspension, and General Market. A 2 or 5 can be defended with another 2 or 5.",
  },
  {
    id: "no-defence",
    label: "No defence",
    detail: "Same specials, but Pick 2 and Pick 3 cannot be stacked. The next player draws.",
  },
  {
    id: "plain",
    label: "Plain market",
    detail: "Match the shape or the number. The 20 (I need) calls the next shape. No pick, hold, or market effects.",
  },
  {
    id: "highest-out",
    label: "Highest number out",
    detail: "When the market is empty and someone must draw, every hand is counted. The highest total is out.",
  },
];

export function createWhot(mode: "ai" | "pass", rng: () => number = Math.random, style: WhotStyle = "nigerian"): WhotState {
  const deck = shuffle(buildDeck(), rng);
  const hands: [WhotCard[], WhotCard[]] = [[], []];
  for (let i = 0; i < 6; i++) {
    hands[0].push(deck.pop()!);
    hands[1].push(deck.pop()!);
  }
  const start = deck.pop()!;
  const state: WhotState = {
    hands,
    draw: deck,
    discard: [start],
    current: 0,
    pendingTwos: 0,
    pendingFives: 0,
    calledSuit: null,
    playAgain: false,
    winner: null,
    message: style === "plain" ? "Your turn. Match the shape or the number." : "Your turn. Match the shape or the number. Call last card when you have one left.",
    mode,
    names: ["You", mode === "ai" ? "Whot AI" : "Player 2"],
    style,
    calledLast: [false, false],
  };
  applyOpening(state, start);
  return state;
}

export function topCard(state: WhotState): WhotCard {
  return state.discard[state.discard.length - 1];
}

export function legalCards(state: WhotState, player: 0 | 1): WhotCard[] {
  if (state.winner !== null || state.current !== player) return [];
  const hand = state.hands[player];
  if (state.pendingTwos > 0) return state.style === "nigerian" ? hand.filter((card) => card.rank === 2) : [];
  if (state.pendingFives > 0) return state.style === "nigerian" ? hand.filter((card) => card.rank === 5) : [];
  return hand.filter((card) => matches(card, state));
}

export function playCard(state: WhotState, player: 0 | 1, cardId: string, call?: WhotSuit, declareLast = false): WhotState {
  const next = clone(state);
  if (next.winner !== null) return next;
  if (next.current !== player) {
    next.message = `It is ${next.names[next.current]}'s turn.`;
    return next;
  }
  const hand = next.hands[player];
  const index = hand.findIndex((card) => card.id === cardId);
  if (index < 0) return next;
  const card = hand[index];
  const allowed = legalCards(next, player).some((item) => item.id === card.id);
  if (!allowed) {
    next.message = pendingHint(next);
    return next;
  }
  if (card.rank === "whot" && !call) {
    next.message = "Call a shape for the Whot card.";
    return next;
  }
  const goingToOne = next.style !== "plain" && hand.length === 2;
  hand.splice(index, 1);
  next.discard.push(card);
  next.calledSuit = card.rank === "whot" ? call! : null;
  if (card.rank === "whot") next.message = `${next.names[player]} played Whot and called ${labelSuit(call!)}.`;
  else next.message = `${next.names[player]} played ${labelCard(card)}.`;
  if (goingToOne) {
    next.calledLast[player] = declareLast;
    if (!declareLast) {
      drawInto(next, player, 2);
      next.message += " Call last card — two cards picked.";
    } else next.message += " Last card.";
  }
  applySpecial(next, player, card);
  if (hand.length === 0 && next.pendingTwos === 0 && next.pendingFives === 0) {
    next.winner = player;
    next.playAgain = false;
    next.message = `${next.names[player]} won. Check up.`;
    return next;
  }
  advance(next);
  return next;
}

export function drawForCurrent(state: WhotState): WhotState {
  const next = clone(state);
  if (next.winner !== null) return next;
  const player = next.current;
  if (legalCards(next, player).length > 0 && next.pendingTwos === 0 && next.pendingFives === 0) {
    next.message = "You still have a card you can play.";
    return next;
  }
  let count = 1;
  if (next.pendingTwos > 0) count = next.pendingTwos * 2;
  else if (next.pendingFives > 0) count = next.pendingFives * 3;
  drawInto(next, player, count);
  if (next.winner !== null) return next;
  next.pendingTwos = 0;
  next.pendingFives = 0;
  next.playAgain = false;
  next.message = `${next.names[player]} picked ${count}.`;
  advance(next);
  return next;
}

export function stepAi(state: WhotState): WhotState {
  if (state.mode !== "ai" || state.current !== 1 || state.winner !== null) return state;
  const legal = legalCards(state, 1);
  if ((state.pendingTwos > 0 || state.pendingFives > 0) && legal.length === 0) return drawForCurrent(state);
  if (legal.length === 0) return drawForCurrent(state);
  const whot = legal.find((card) => card.rank === "whot");
  const plain = legal.find((card) => card.rank !== "whot");
  const chosen = plain ?? whot!;
  const call = chosen.rank === "whot" ? bestSuit(state.hands[1]) : undefined;
  const declareLast = state.hands[1].length === 2;
  return playCard(state, 1, chosen.id, call, declareLast);
}

export function labelCard(card: WhotCard): string {
  if (card.rank === "whot") return "20 I need";
  return `${card.rank} ${labelSuit(card.suit as WhotSuit)}`;
}

/** Wild cards count as 20, the I need card. */
export function cardPoints(card: WhotCard): number {
  return card.rank === "whot" ? 20 : card.rank;
}

export function handTotal(hand: readonly WhotCard[]): number {
  return hand.reduce((sum, card) => sum + cardPoints(card), 0);
}

export function labelSuit(suit: WhotSuit): string {
  return suit.charAt(0).toUpperCase() + suit.slice(1);
}

export function specialName(card: WhotCard, style: WhotStyle = "nigerian"): string | null {
  if (style === "plain") return card.rank === "whot" ? "Whot" : null;
  if (card.rank === 1) return "Hold On";
  if (card.rank === 2) return "Pick 2";
  if (card.rank === 5) return "Pick 3";
  if (card.rank === 8) return "Suspension";
  if (card.rank === 14) return "General Market";
  if (card.rank === "whot") return "I need";
  return null;
}

export function buildDeck(): WhotCard[] {
  const cards: WhotCard[] = [];
  for (const suit of SUITS) {
    for (const rank of WHOT_RANKS[suit]) cards.push({ id: `${suit}-${rank}`, suit, rank });
  }
  for (let i = 1; i <= 5; i++) cards.push({ id: `whot-${i}`, suit: "whot", rank: "whot" });
  return cards;
}

function applyOpening(state: WhotState, start: WhotCard) {
  if (start.rank === "whot") {
    state.calledSuit = "star";
    state.message = "Opening Whot calls Star. Match Star or play another Whot.";
    return;
  }
  if (state.style === "plain") return;
  if (start.rank === 2) {
    state.pendingTwos = 1;
    state.message = state.style === "nigerian" ? "Opening Pick 2. Play a 2 to defend, or draw two." : "Opening Pick 2. Draw two.";
  } else if (start.rank === 5) {
    state.pendingFives = 1;
    state.message = state.style === "nigerian" ? "Opening Pick 3. Play a 5 to defend, or draw three." : "Opening Pick 3. Draw three.";
  } else if (start.rank === 1 || start.rank === 8) {
    state.current = 1;
    state.message = start.rank === 1 ? "Opening Hold On. Your first turn is held." : "Opening Suspension. Your first turn is skipped.";
  } else if (start.rank === 14) {
    drawInto(state, 0, 1);
    state.message = "Opening General Market. You drew one card.";
  }
}

function matches(card: WhotCard, state: WhotState): boolean {
  if (card.rank === "whot") return true;
  const top = topCard(state);
  if (top.rank === "whot" || state.calledSuit) return card.suit === state.calledSuit;
  return card.suit === top.suit || card.rank === top.rank;
}

function applySpecial(state: WhotState, player: 0 | 1, card: WhotCard) {
  if (state.style === "plain" || card.rank === "whot") {
    state.playAgain = false;
    return;
  }
  const other = (player === 0 ? 1 : 0) as 0 | 1;
  if (card.rank === 1) {
    state.playAgain = true;
    state.message += " Hold On.";
  } else if (card.rank === 8) {
    state.playAgain = true;
    state.message += " Suspension.";
  } else if (card.rank === 14) {
    drawInto(state, other, 1);
    state.playAgain = true;
    state.message += " General Market.";
  } else if (card.rank === 2) {
    state.playAgain = false;
    state.pendingFives = 0;
    state.pendingTwos += 1;
    state.message += state.style === "nigerian" ? ` Pick 2 (stack ${state.pendingTwos * 2}).` : " Pick 2.";
  } else if (card.rank === 5) {
    state.playAgain = false;
    state.pendingTwos = 0;
    state.pendingFives += 1;
    state.message += state.style === "nigerian" ? ` Pick 3 (stack ${state.pendingFives * 3}).` : " Pick 3.";
  } else {
    state.playAgain = false;
  }
}

function advance(state: WhotState) {
  if (state.playAgain) {
    state.playAgain = false;
    state.message += ` ${state.names[state.current]} plays again.`;
    return;
  }
  state.current = state.current === 0 ? 1 : 0;
}

function pendingHint(state: WhotState): string {
  if (state.pendingTwos > 0) {
    return state.style === "nigerian"
      ? `Play a 2 to defend, or pick ${state.pendingTwos * 2}.`
      : `Pick ${state.pendingTwos * 2}.`;
  }
  if (state.pendingFives > 0) {
    return state.style === "nigerian"
      ? `Play a 5 to defend, or pick ${state.pendingFives * 3}.`
      : `Pick ${state.pendingFives * 3}.`;
  }
  return "That card does not match the shape or number.";
}

function drawInto(state: WhotState, player: 0 | 1, count: number) {
  for (let i = 0; i < count; i++) {
    if (state.draw.length === 0) {
      if (state.style === "highest-out") {
        resolveHighestOut(state);
        return;
      }
      refill(state);
    }
    const card = state.draw.pop();
    if (!card) {
      if (state.style === "highest-out") resolveHighestOut(state);
      return;
    }
    state.hands[player].push(card);
  }
}

function resolveHighestOut(state: WhotState) {
  const totals = [handTotal(state.hands[0]), handTotal(state.hands[1])] as const;
  if (totals[0] === totals[1]) {
    state.winner = state.current === 0 ? 1 : 0;
    state.message = `Market is empty. Both hands total ${totals[0]}. The player who had to draw is out.`;
  } else {
    state.winner = totals[0] > totals[1] ? 1 : 0;
    state.message = `Market is empty. Hands total ${totals[0]} and ${totals[1]}. Highest number is out.`;
  }
  state.playAgain = false;
  state.pendingTwos = 0;
  state.pendingFives = 0;
}

function refill(state: WhotState) {
  const top = state.discard.pop();
  const rest = shuffle(state.discard, Math.random);
  state.discard = top ? [top] : [];
  state.draw = rest;
}

function bestSuit(hand: WhotCard[]): WhotSuit {
  const counts = new Map<WhotSuit, number>(SUITS.map((suit) => [suit, 0]));
  for (const card of hand) {
    if (card.suit !== "whot") counts.set(card.suit, (counts.get(card.suit) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

function shuffle<T>(list: T[], rng: () => number): T[] {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function clone(state: WhotState): WhotState {
  return {
    ...state,
    hands: [state.hands[0].map((card) => ({ ...card })), state.hands[1].map((card) => ({ ...card }))],
    draw: state.draw.map((card) => ({ ...card })),
    discard: state.discard.map((card) => ({ ...card })),
    calledLast: [state.calledLast[0], state.calledLast[1]],
  };
}
