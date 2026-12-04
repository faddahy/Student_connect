"use client";

import { useEffect, useState } from "react";
import { GameSettings } from "@/components/games/GameSettings";
import { labelSuit, type WhotSuit } from "@/lib/games/whot";
import { createMemory, flipMemory, type MemoryCall, type MemoryState } from "@/lib/games/whot-memory";

const SUITS: WhotSuit[] = ["circle", "triangle", "cross", "square", "star"];
const NUMBERS = [1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14];
const RULES = [
  "20 random Whot cards lie face down. No reshuffle.",
  "Call a shape and a number, then flip one card.",
  "One correct part is 1 point and the card goes back. Both correct is 2 points and that card stays open.",
  "Two players get 10 calls each, three get 6, four get 5.",
];

export function MemoryBoard() {
  const [players, setPlayers] = useState<2 | 3 | 4>(2);
  const [state, setState] = useState<MemoryState | null>(null);
  const [call, setCall] = useState<MemoryCall>({ suit: "circle", number: 1 });
  const [flash, setFlash] = useState<number | null>(null);

  useEffect(() => {
    setState(createMemory(players));
  }, [players]);

  function restart(count: 2 | 3 | 4 = players) {
    setPlayers(count);
    setFlash(null);
    setState(createMemory(count));
  }

  if (!state) return <div className="text-sm font-bold text-white" data-testid="memory-board">Dealing…</div>;

  function flip(index: number) {
    if (!state || state.cards[index]?.out || state.winner !== null) return;
    setFlash(index);
    const next = flipMemory(state, index, call);
    window.setTimeout(() => {
      setState(next);
      setFlash(null);
    }, 700);
  }

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="memory-board">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1">
          {([2, 3, 4] as const).map((count) => (
            <button key={count} type="button" className={`rounded-full px-2 py-1 text-xs font-black ${players === count ? "bg-[#3DDC97] text-black" : "bg-white text-black"}`} onClick={() => restart(count)}>
              {count}
            </button>
          ))}
        </div>
        <GameSettings storageKey="whot-memory" rules={RULES} onRestart={() => restart()} />
      </div>
      <p className="mt-1 text-xs font-bold text-white">
        Seat {state.turn + 1} · {state.callsLeft[state.turn]} calls · {state.scores.map((score, index) => `${index + 1}:${score}`).join(" ")}
      </p>
      <div className="mt-1 flex gap-1">
        <select className="input h-8 py-0 text-xs text-black" aria-label="Called shape" value={call.suit} onChange={(event) => setCall({ ...call, suit: event.target.value as WhotSuit })}>
          {SUITS.map((suit) => <option key={suit} value={suit}>{labelSuit(suit)}</option>)}
        </select>
        <select className="input h-8 py-0 text-xs text-black" aria-label="Called number" value={call.number} onChange={(event) => setCall({ ...call, number: Number(event.target.value) })}>
          {NUMBERS.map((number) => <option key={number}>{number}</option>)}
        </select>
      </div>
      <div className="mt-2 grid grid-cols-5 gap-1">
        {state.cards.map((card, index) => {
          const open = card.out || flash === index;
          return (
            <button
              key={card.id}
              type="button"
              className="grid h-10 place-items-center rounded-md text-[10px] font-black"
              style={{ background: open ? "#ffffff" : "#111827", color: open ? "#0b1220" : "#ffffff" }}
              onClick={() => flip(index)}
            >
              {open ? `${card.rank === "whot" ? 20 : card.rank} ${card.suit.slice(0, 1).toUpperCase()}` : "?"}
            </button>
          );
        })}
      </div>
      <p className="mt-1 line-clamp-2 text-xs text-white">{state.message}</p>
    </div>
  );
}
