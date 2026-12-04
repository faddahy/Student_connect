import { buildDeck, type WhotCard, type WhotSuit } from "./whot";

export const JACKPOT_WORD = ["J", "A", "C", "K", "P", "O", "T"] as const;
export const SIGNAL_COLOURS = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7"] as const;

export interface JackpotState {
  hands: [WhotCard[], WhotCard[], WhotCard[], WhotCard[]];
  draw: WhotCard[];
  turn: number;
  lights: boolean[][];
  letters: [number, number];
  suspects: [number, number];
  winner: 0 | 1 | null;
  message: string;
  lastSignal: { from: number; colour: number } | null;
}

export function partnerOf(player: number): number {
  return (player + 2) % 4;
}

export function teamOf(player: number): 0 | 1 {
  return (player % 2) as 0 | 1;
}

export function shapeCounts(hand: readonly WhotCard[]): Map<WhotSuit, number> {
  const counts = new Map<WhotSuit, number>();
  for (const card of hand) {
    if (card.suit === "whot") continue;
    counts.set(card.suit, (counts.get(card.suit) ?? 0) + 1);
  }
  return counts;
}

export function hasFourOfAShape(hand: readonly WhotCard[]): boolean {
  return [...shapeCounts(hand).values()].some((count) => count >= 4);
}

function teamHasFour(state: JackpotState, team: 0 | 1): boolean {
  return hasFourOfAShape(state.hands[team]) || hasFourOfAShape(state.hands[team + 2]);
}

export function createJackpot(rng: () => number = Math.random): JackpotState {
  const deck = shuffle(buildDeck(), rng);
  const hands: JackpotState["hands"] = [[], [], [], []];
  for (let round = 0; round < 5; round += 1) {
    for (let player = 0; player < 4; player += 1) {
      const card = deck.pop();
      if (card) hands[player].push(card);
    }
  }
  return {
    hands,
    draw: deck,
    turn: 0,
    lights: [[false, false, false, false, false], [false, false, false, false, false], [false, false, false, false, false], [false, false, false, false, false]],
    letters: [0, 0],
    suspects: [3, 3],
    winner: null,
    message: "Pass one card. Collect four of one shape. The five lights are the signal.",
    lastSignal: null,
  };
}

export function passCard(state: JackpotState, player: number, cardId: string): JackpotState {
  if (state.winner !== null || player !== state.turn) return state;
  const hand = state.hands[player];
  const index = hand.findIndex((card) => card.id === cardId);
  if (index < 0) return state;
  const next = clone(state);
  const [card] = next.hands[player].splice(index, 1);
  const receiver = (player + 1) % 4;
  next.hands[receiver].push(card);
  const drawn = next.draw.pop();
  if (drawn) next.hands[player].push(drawn);
  next.turn = receiver;
  next.message = `Seat ${player + 1} passed one card to seat ${receiver + 1}.`;
  return next;
}

/** Lights that colour on the partner's board. Every seat can see the boards. */
export function pressSignal(state: JackpotState, player: number, colour: number): JackpotState {
  if (state.winner !== null || colour < 0 || colour > 4) return state;
  const next = clone(state);
  const mate = partnerOf(player);
  next.lights[mate][colour] = true;
  next.lastSignal = { from: player, colour };
  next.message = `Seat ${player + 1} lit light ${colour + 1} on seat ${mate + 1}. Every player can see it.`;
  return next;
}

export function callJackpot(state: JackpotState, player: number): JackpotState {
  if (state.winner !== null) return state;
  const next = clone(state);
  const team = teamOf(player);
  if (teamHasFour(next, team)) {
    next.letters[team] = Math.min(7, next.letters[team] + 1);
    next.message = next.letters[team] === 7
      ? `${JACKPOT_WORD.join("")}. That pair wins.`
      : `Jackpot. The pair gains ${JACKPOT_WORD[next.letters[team] - 1]}.`;
  } else {
    next.letters[team] = Math.max(0, next.letters[team] - 1);
    next.message = "Wrong Jackpot. That pair loses a letter.";
  }
  if (next.letters[team] === 7) next.winner = team;
  return next;
}

export function callSuspect(state: JackpotState, player: number): JackpotState {
  if (state.winner !== null) return state;
  const next = clone(state);
  const team = teamOf(player);
  if (next.suspects[team] <= 0) {
    next.message = "This pair has used its 3 shared Suspect calls and cannot stop the other pair.";
    return next;
  }
  next.suspects[team] -= 1;
  const other = (team === 0 ? 1 : 0) as 0 | 1;
  if (teamHasFour(next, other)) {
    next.message = `Suspect wasted. The other pair does have four. ${next.suspects[team]} shared calls left.`;
  } else {
    next.letters[other] = Math.max(0, next.letters[other] - 1);
    next.message = `Suspect. The other pair loses a letter. ${next.suspects[team]} shared calls left.`;
  }
  return next;
}

export function spelled(count: number): string {
  return JACKPOT_WORD.slice(0, count).join("-") || "—";
}

function clone(state: JackpotState): JackpotState {
  return {
    ...state,
    hands: state.hands.map((hand) => hand.map((card) => ({ ...card }))) as JackpotState["hands"],
    draw: [...state.draw],
    lights: state.lights.map((row) => [...row]),
    letters: [state.letters[0], state.letters[1]],
    suspects: [state.suspects[0], state.suspects[1]],
    lastSignal: state.lastSignal ? { ...state.lastSignal } : null,
  };
}

function shuffle<T>(list: T[], rng: () => number): T[] {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}
