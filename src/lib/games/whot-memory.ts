import { buildDeck, type WhotCard, type WhotSuit } from "./whot";

export type MemoryCall = { suit: WhotSuit; number: number };

export interface MemoryCard extends WhotCard {
  out: boolean;
}

export interface MemoryState {
  cards: MemoryCard[];
  players: 2 | 3 | 4;
  scores: number[];
  callsLeft: number[];
  turn: number;
  message: string;
  winner: number | null;
}

export function callsForPlayers(players: 2 | 3 | 4): number {
  if (players === 2) return 10;
  if (players === 3) return 6;
  return 5;
}

export function scoreCall(card: Pick<WhotCard, "suit" | "rank">, call: MemoryCall): { points: 0 | 1 | 2; ko: boolean } {
  const suit = card.suit === call.suit;
  const number = card.rank === call.number;
  if (suit && number) return { points: 2, ko: true };
  if (suit || number) return { points: 1, ko: false };
  return { points: 0, ko: false };
}

export function createMemory(players: 2 | 3 | 4 = 2, rng: () => number = Math.random): MemoryState {
  const deck = shuffle(buildDeck().filter((card) => card.rank !== "whot"), rng).slice(0, 20);
  const each = callsForPlayers(players);
  return {
    cards: deck.map((card) => ({ ...card, out: false })),
    players,
    scores: Array.from({ length: players }, () => 0),
    callsLeft: Array.from({ length: players }, () => each),
    turn: 0,
    message: "Call a shape and a number, then flip one card. Nothing is reshuffled.",
    winner: null,
  };
}

export function flipMemory(state: MemoryState, index: number, call: MemoryCall): MemoryState {
  const card = state.cards[index];
  if (!card || card.out || state.winner !== null || state.callsLeft[state.turn] <= 0) return state;
  const next = {
    ...state,
    cards: state.cards.map((item) => ({ ...item })),
    scores: [...state.scores],
    callsLeft: [...state.callsLeft],
  };
  const result = scoreCall(card, call);
  next.scores[next.turn] += result.points;
  next.callsLeft[next.turn] -= 1;
  if (result.ko) {
    next.cards[index].out = true;
    next.message = `Both right. 2 points. That card stays open.`;
  } else if (result.points === 1) {
    next.message = `One right. 1 point. The card goes back face down in the same place.`;
  } else {
    next.message = `Neither matched. The card goes back face down. No reshuffle.`;
  }
  const unfinished = next.callsLeft.some((left) => left > 0) && next.cards.some((item) => !item.out);
  if (!unfinished) {
    const best = Math.max(...next.scores);
    const leaders = next.scores.map((score, player) => (score === best ? player : -1)).filter((player) => player >= 0);
    next.winner = leaders.length === 1 ? leaders[0] : next.turn;
    next.message = `Calls are finished. Seat ${next.winner + 1} leads with ${best}.`;
    return next;
  }
  next.turn = (next.turn + 1) % next.players;
  return next;
}

function shuffle<T>(list: T[], rng: () => number): T[] {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}
