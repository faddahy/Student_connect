import { describe, expect, it } from "vitest";
import { demoRecoveryAccepted, recoveryCodeError } from "../src/lib/recovery-code";
import { applyAutoSpend, createLudo, playRoll } from "../src/lib/games/ludo";
import { createWhot, drawForCurrent, handTotal, type WhotCard } from "../src/lib/games/whot";
import { callJackpot, callSuspect, createJackpot, hasFourOfAShape, pressSignal } from "../src/lib/games/jackpot";
import { callsForPlayers, createMemory, flipMemory, scoreCall } from "../src/lib/games/whot-memory";

describe("recovery code", () => {
  it("rejects anything that is not six digits and accepts the demo code only", () => {
    expect(recoveryCodeError("12")).toMatch(/6-digit/);
    expect(recoveryCodeError("12345a")).toMatch(/6-digit/);
    expect(recoveryCodeError("123456")).toBeNull();
    expect(demoRecoveryAccepted("123456")).toBe(true);
    expect(demoRecoveryAccepted("000000")).toBe(false);
  });
});

describe("ludo auto spend", () => {
  it("spends both dice when one piece can move and no six can bring another out", () => {
    const start = createLudo("pass", 4);
    start.tokens[0] = [10, 56, 56, 56];
    const rolled = playRoll(start, [3, 4]);
    const spent = applyAutoSpend(rolled);
    expect(spent.tokens[0][0]).toBe(17);
    expect(spent.dice).toEqual([]);
  });

  it("leaves the choice open when a six could bring another piece out", () => {
    const start = createLudo("pass", 4);
    start.tokens[0] = [10, -1, 56, 56];
    const rolled = playRoll(start, [6, 2]);
    expect(applyAutoSpend(rolled)).toBe(rolled);
    expect(rolled.dice).toEqual([6, 2]);
  });

  it("spends the exact die that takes a home-lane piece home", () => {
    const start = createLudo("pass", 4);
    start.tokens[0] = [55, 56, 56, 56];
    const rolled = playRoll(start, [1, 4]);
    const spent = applyAutoSpend(rolled);
    expect(spent.tokens[0][0]).toBe(56);
    expect(spent.winner).toBe(0);
  });
});

describe("whot highest number out", () => {
  it("counts 20 for the I need card and eliminates the higher hand when the market is empty", () => {
    const wild: WhotCard = { id: "whot-1", suit: "whot", rank: "whot" };
    expect(handTotal([wild])).toBe(20);
    const state = createWhot("pass", () => 0.2, "highest-out");
    state.hands = [
      [{ id: "star-1", suit: "star", rank: 1 }],
      [{ id: "star-8", suit: "star", rank: 8 }, { id: "circle-14", suit: "circle", rank: 14 }],
    ];
    state.discard = [{ id: "cross-3", suit: "cross", rank: 3 }];
    state.draw = [];
    state.pendingTwos = 0;
    state.pendingFives = 0;
    state.current = 0;
    const next = drawForCurrent(state);
    expect(next.winner).toBe(0);
    expect(next.message).toMatch(/Highest number is out/);
  });
});

describe("jackpot", () => {
  it("lights the partner board for every player and shares three suspect calls", () => {
    const state = createJackpot(() => 0.3);
    const lit = pressSignal(state, 0, 2);
    expect(lit.lights[2][2]).toBe(true);
    expect(lit.lights[0][2]).toBe(false);
    expect(pressSignal(lit, 0, 2)).toBe(lit);
    expect(callJackpot(lit, 0).lights[2].some(Boolean)).toBe(false);
    const four = { ...state, hands: state.hands.map((hand) => hand.map((card) => ({ ...card }))) as typeof state.hands };
    four.hands[1] = [
      { id: "a", suit: "star", rank: 1 },
      { id: "b", suit: "star", rank: 2 },
      { id: "c", suit: "star", rank: 3 },
      { id: "d", suit: "star", rank: 4 },
    ];
    expect(hasFourOfAShape(four.hands[1])).toBe(true);
    const right = callJackpot(four, 3);
    expect(right.letters[1]).toBe(1);
    const wrong = callJackpot(state, 0);
    expect(wrong.letters[0]).toBe(0);
    let suspects = state;
    for (let i = 0; i < 3; i += 1) suspects = callSuspect(suspects, 0);
    expect(suspects.suspects[0]).toBe(0);
    expect(callSuspect(suspects, 2).message).toMatch(/cannot stop/);
  });
});

describe("hide and seek", () => {
  it("scores one or two and does not move the other cards", () => {
    expect(callsForPlayers(2)).toBe(10);
    expect(callsForPlayers(3)).toBe(6);
    expect(callsForPlayers(4)).toBe(5);
    const state = createMemory(2, () => 0.4);
    expect(state.cards).toHaveLength(20);
    const card = state.cards[3];
    expect(scoreCall(card, { suit: card.suit as "star", number: card.rank as number })).toEqual({ points: 2, ko: true });
    const both = flipMemory(state, 3, { suit: card.suit as "star", number: card.rank as number });
    expect(both.cards[3].out).toBe(true);
    expect(both.scores[0]).toBe(2);
    expect(both.cards.map((item) => item.id)).toEqual(state.cards.map((item) => item.id));
    const one = flipMemory(state, 3, { suit: card.suit as "star", number: 1 === card.rank ? 2 : 1 });
    expect(one.cards[3].out).toBe(false);
    expect(one.scores[0]).toBe(1);
  });
});
