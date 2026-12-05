"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CardFace } from "@/components/games/WhotBoard";
import { GameSettings } from "@/components/games/GameSettings";
import {
  aiAct,
  callJackpot,
  callSuspect,
  createJackpot,
  partnerOf,
  passCard,
  pressSignal,
  SIGNAL_COLOURS,
  spelled,
  type JackpotState,
} from "@/lib/games/jackpot";

const RULES = [
  "You sit at the bottom. Your partner is across the top. The opponents sit on the left and the right.",
  "Pass one card. Collect four of one shape.",
  "Press a colour once per round. It switches on that colour on your partner's row and stays on until the next round.",
  "Jackpot: right adds a letter, wrong loses a letter. Each pair shares 3 Suspect calls.",
];

const SIDES = [
  "bottom-0 left-1/2 w-[70%] -translate-x-1/2 items-center text-center",
  "right-0 top-1/2 w-[28%] -translate-y-1/2 items-center text-center",
  "top-0 left-1/2 w-[62%] -translate-x-1/2 items-center text-center",
  "left-0 top-1/2 w-[28%] -translate-y-1/2 items-center text-center",
];

export function JackpotBoard() {
  const [state, setState] = useState<JackpotState | null>(null);
  const [humans, setHumans] = useState<[boolean, boolean, boolean, boolean]>([true, false, false, false]);

  useEffect(() => {
    setState(createJackpot());
  }, []);

  useEffect(() => {
    if (!state || state.winner !== null || humans[state.turn]) return;
    const timer = window.setTimeout(() => setState((current) => (current ? aiAct(current) : current)), 450);
    return () => window.clearTimeout(timer);
  }, [state, humans]);

  if (!state) return <div className="text-sm font-bold text-white" data-testid="jackpot-board">Dealing…</div>;

  const view = humans[state.turn] ? state.turn : 0;
  const partner = partnerOf(view);
  const playing = state.turn === view && state.winner === null;

  function toggleHuman(player: number) {
    if (player === 0) return;
    setHumans((current) => {
      const next = [...current] as [boolean, boolean, boolean, boolean];
      next[player] = !next[player];
      return next;
    });
  }

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="jackpot-board">
      <div className="flex items-center justify-between gap-2">
        <GameSettings storageKey="jackpot" rules={RULES} onRestart={() => setState(createJackpot())} />
        <Link href="/games" aria-label="Exit" className="grid h-8 w-8 place-items-center rounded-full bg-red-600 text-lg font-black text-white">×</Link>
      </div>
      <div className="relative mx-auto mt-1 aspect-square w-full max-w-[20rem] shrink-0" data-testid="jackpot-table">
        {SIDES.map((place, slot) => {
          const player = (view + slot) % 4;
          const mine = player === view;
          const isPartner = player === partner;
          const role = mine ? "You" : isPartner ? "Partner" : "Opponent";
          return (
            <div
              key={slot}
              data-testid={mine ? "side-you" : isPartner ? "side-partner" : `side-opponent-${player}`}
              className={`absolute flex flex-col gap-1 rounded-2xl p-1.5 ${place} ${mine ? "bg-white text-black" : "bg-black text-white ring-1 ring-white"}`}
            >
              <p className="text-[10px] font-black leading-tight">{role} · {spelled(state.letters[player % 2])}</p>
              <div className="flex justify-center gap-1" data-testid={`lights-${player}`}>
                {state.lights[player].map((on, colour) => (
                  <span
                    key={colour}
                    data-testid={on ? `light-on-${player}-${colour}` : `light-off-${player}-${colour}`}
                    className="h-3.5 w-3.5 rounded-full border border-black/40"
                    style={{ background: on ? SIGNAL_COLOURS[colour] : "#1f2937" }}
                  />
                ))}
              </div>
              {mine && (
                <div className="flex w-full gap-1" data-testid="signal-colours">
                  {SIGNAL_COLOURS.map((colour, index) => (
                    <button
                      key={colour}
                      type="button"
                      aria-label={`Signal colour ${index + 1}`}
                      disabled={!playing || state.lights[partner][index]}
                      className="h-5 min-w-5 flex-1 rounded-full disabled:opacity-30"
                      style={{ background: colour }}
                      onClick={() => setState((current) => (current ? pressSignal(current, view, index) : current))}
                    />
                  ))}
                </div>
              )}
              {!mine && player !== 0 && (
                <button type="button" className="text-[9px] font-black" onClick={() => toggleHuman(player)}>
                  {humans[player] ? "Player" : "AI"}
                </button>
              )}
            </div>
          );
        })}
        <div className="absolute left-1/2 top-1/2 grid w-[34%] -translate-x-1/2 -translate-y-1/2 gap-1">
          <button type="button" className="rounded-full bg-[#3DDC97] py-1.5 text-[10px] font-black text-black" disabled={!playing} onClick={() => setState((current) => (current ? callJackpot(current, view) : current))}>
            Jackpot
          </button>
          <button type="button" className="rounded-full bg-white py-1.5 text-[10px] font-black text-black" disabled={!playing} onClick={() => setState((current) => (current ? callSuspect(current, view) : current))}>
            Suspect {state.suspects[view % 2]}
          </button>
        </div>
      </div>
      <div className="mt-1 flex min-h-0 flex-1 items-end justify-center gap-1" data-testid="jackpot-hand">
        {state.hands[view].map((card) => (
          <button key={card.id} type="button" className="w-[18%] max-w-[4.4rem]" disabled={!playing} onClick={() => setState((current) => (current ? passCard(current, view, card.id) : current))}>
            <CardFace card={card} />
          </button>
        ))}
      </div>
    </div>
  );
}
