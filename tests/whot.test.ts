import { describe, expect, it } from "vitest";
import { buildDeck, createWhot, legalCards, playCard, WHOT_RANKS } from "../src/lib/games/whot";

describe("nigerian whot", () => {
  it("deals the 54-card pack, not 1–14 in every shape", () => {
    const deck = buildDeck();
    expect(deck).toHaveLength(54);
    expect(deck.filter((card) => card.rank === "whot")).toHaveLength(5);
    expect(WHOT_RANKS.cross).not.toContain(4);
    expect(WHOT_RANKS.cross).not.toContain(8);
    expect(WHOT_RANKS.square).toContain(13);
    expect(WHOT_RANKS.star).not.toContain(14);
    expect(deck.some((card) => card.suit === "square" && card.rank === 6)).toBe(false);
  });

  it("lets a 2 defend Pick Two only in the Nigerian style", () => {
    const nigerian = createWhot("pass", () => 0, "nigerian");
    nigerian.current = 0;
    nigerian.pendingTwos = 1;
    nigerian.pendingFives = 0;
    nigerian.hands[0] = [
      { id: "circle-2", suit: "circle", rank: 2 },
      { id: "circle-3", suit: "circle", rank: 3 },
    ];
    expect(legalCards(nigerian, 0).map((card) => card.rank)).toEqual([2]);
    const stacked = playCard(nigerian, 0, "circle-2");
    expect(stacked.pendingTwos).toBe(2);
    expect(stacked.current).toBe(1);

    const plain = createWhot("pass", () => 0, "no-defence");
    plain.current = 0;
    plain.pendingTwos = 1;
    plain.pendingFives = 0;
    plain.hands[0] = [{ id: "circle-2", suit: "circle", rank: 2 }];
    expect(legalCards(plain, 0)).toHaveLength(0);
  });

  it("treats 5 as Pick Three and 8 as Suspension", () => {
    const state = createWhot("pass", () => 0, "nigerian");
    state.current = 0;
    state.pendingTwos = 0;
    state.pendingFives = 0;
    state.discard = [{ id: "circle-5", suit: "circle", rank: 5 }];
    state.hands[0] = [{ id: "star-5", suit: "star", rank: 5 }];
    const picked = playCard(state, 0, "star-5");
    expect(picked.pendingFives).toBe(1);
    expect(picked.message).toMatch(/Pick 3/i);

    const held = createWhot("pass", () => 0, "nigerian");
    held.current = 0;
    held.pendingTwos = 0;
    held.pendingFives = 0;
    held.discard = [{ id: "circle-8", suit: "circle", rank: 8 }];
    held.hands[0] = [{ id: "star-8", suit: "star", rank: 8 }, { id: "star-1", suit: "star", rank: 1 }];
    const skipped = playCard(held, 0, "star-8");
    expect(skipped.current).toBe(0);
    expect(skipped.message).toMatch(/Suspension/i);
  });

  it("makes General Market draw for the other player and keeps the turn", () => {
    const state = createWhot("pass", () => 0, "nigerian");
    state.current = 0;
    state.pendingTwos = 0;
    state.pendingFives = 0;
    const before = state.hands[1].length;
    state.discard = [{ id: "circle-14", suit: "circle", rank: 14 }];
    state.hands[0] = [{ id: "cross-14", suit: "cross", rank: 14 }, { id: "cross-1", suit: "cross", rank: 1 }];
    const next = playCard(state, 0, "cross-14");
    expect(next.hands[1].length).toBe(before + 1);
    expect(next.current).toBe(0);
    expect(next.message).toMatch(/General Market/i);
  });

  it("does not give specials an effect in plain market", () => {
    const state = createWhot("pass", () => 0, "plain");
    state.current = 0;
    state.pendingTwos = 0;
    state.pendingFives = 0;
    state.discard = [{ id: "circle-2", suit: "circle", rank: 2 }];
    state.hands[0] = [{ id: "star-2", suit: "star", rank: 2 }, { id: "star-7", suit: "star", rank: 7 }];
    const next = playCard(state, 0, "star-2");
    expect(next.pendingTwos).toBe(0);
    expect(next.current).toBe(1);
  });

  it("picks two when a player goes to one card without calling last card", () => {
    const state = createWhot("pass", () => 0, "nigerian");
    state.current = 0;
    state.pendingTwos = 0;
    state.pendingFives = 0;
    state.playAgain = false;
    state.discard = [{ id: "circle-3", suit: "circle", rank: 3 }];
    state.hands[0] = [
      { id: "star-3", suit: "star", rank: 3 },
      { id: "star-7", suit: "star", rank: 7 },
    ];
    const missed = playCard(state, 0, "star-3", undefined, false);
    expect(missed.hands[0].length).toBe(3);
    expect(missed.message).toMatch(/last card/i);
    const called = playCard(state, 0, "star-3", undefined, true);
    expect(called.hands[0]).toHaveLength(1);
    expect(called.calledLast[0]).toBe(true);
  });
});
