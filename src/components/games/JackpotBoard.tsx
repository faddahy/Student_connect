"use client";

import { useEffect, useState } from "react";
import { CardFace } from "@/components/games/WhotBoard";
import { GameSettings } from "@/components/games/GameSettings";
import {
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
  "Four players sit centred on the four sides. On your phone you are always bottom-centre, your partner is top-centre, and the opponents are left-centre and right-centre.",
  "Pass one card each turn and collect four of one shape.",
  "Your five lights sit on your own side. Pressing a colour blinks that light on your partner's side. Everyone can see it.",
  "Partner calls Jackpot. Right adds a letter. Wrong loses a letter.",
  "Each pair shares 3 Suspect calls. A wrong Suspect cannot be replaced. First pair to spell JACKPOT wins.",
];

/** Clockwise from the viewer's side: bottom-centre, right-centre, top-centre partner, left-centre. */
const SIDES = [
  "bottom-0 left-1/2 w-[62%] -translate-x-1/2 items-center text-center",
  "right-0 top-1/2 w-[30%] -translate-y-1/2 items-center text-center",
  "top-0 left-1/2 w-[62%] -translate-x-1/2 items-center text-center",
  "left-0 top-1/2 w-[30%] -translate-y-1/2 items-center text-center",
];

export function JackpotBoard() {
  const [state, setState] = useState<JackpotState | null>(null);
  const [seat, setSeat] = useState(0);

  useEffect(() => {
    setState(createJackpot());
  }, []);

  if (!state) return <div className="text-sm font-bold text-white" data-testid="jackpot-board">Dealing…</div>;

  const partner = partnerOf(seat);

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="jackpot-board">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-black text-white">Your side</p>
        <GameSettings storageKey="jackpot" rules={RULES} onRestart={() => setState(createJackpot())} />
      </div>
      <p className="mt-1 line-clamp-1 text-[11px] text-white">{state.message}</p>
      <div className="relative mx-auto mt-1 aspect-square w-full max-w-[20rem] shrink-0" data-testid="jackpot-table">
        {SIDES.map((place, slot) => {
          const player = (seat + slot) % 4;
          const mine = player === seat;
          const isPartner = player === partner;
          const role = mine ? "You" : isPartner ? "Partner" : "Opponent";
          return (
            <div
              key={player}
              data-testid={mine ? "side-you" : isPartner ? "side-partner" : `side-opponent-${player}`}
              className={`absolute flex flex-col gap-1 rounded-2xl p-1.5 ${place} ${mine ? "bg-white text-black" : "bg-black text-white ring-1 ring-white"}`}
            >
              <p className="text-[10px] font-black leading-tight">
                {role} · {spelled(state.letters[player % 2])}
              </p>
              <div className="flex gap-1" data-testid={`lights-${player}`}>
                {state.lights[player].map((on, colour) => {
                  const blink = on && state.lastSignal?.colour === colour && state.lastSignal.from === partnerOf(player);
                  return (
                    <span
                      key={colour}
                      data-testid={on ? `light-on-${player}-${colour}` : `light-off-${player}-${colour}`}
                      className={`h-3.5 w-3.5 rounded-full border border-black/40 ${blink ? "ring-2 ring-white" : ""}`}
                      style={{ background: on ? SIGNAL_COLOURS[colour] : "#1f2937" }}
                    />
                  );
                })}
              </div>
              {mine && (
                <div className="flex w-full gap-1" data-testid="signal-colours">
                  {SIGNAL_COLOURS.map((colour, index) => (
                    <button
                      key={colour}
                      type="button"
                      aria-label={`Signal colour ${index + 1}`}
                      className="h-5 min-w-5 flex-1 rounded-full"
                      style={{ background: colour }}
                      onClick={() => setState((current) => (current ? pressSignal(current, seat, index) : current))}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
        <div className="absolute left-1/2 top-1/2 grid w-[34%] -translate-x-1/2 -translate-y-1/2 gap-1">
          <button type="button" className="rounded-full bg-[#3DDC97] py-1.5 text-[10px] font-black text-black" onClick={() => setState((current) => (current ? callJackpot(current, seat) : current))}>
            Jackpot
          </button>
          <button type="button" className="rounded-full bg-white py-1.5 text-[10px] font-black text-black" onClick={() => setState((current) => (current ? callSuspect(current, seat) : current))}>
            Suspect {state.suspects[seat % 2]}
          </button>
        </div>
      </div>
      <div className="mt-1 grid grid-cols-5 gap-1">
        {state.hands[seat].slice(0, 5).map((card) => (
          <button key={card.id} type="button" disabled={state.turn !== seat} onClick={() => setState((current) => (current ? passCard(current, seat, card.id) : current))}>
            <CardFace card={card} />
          </button>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-4 gap-1">
        {[0, 1, 2, 3].map((player) => (
          <button key={player} type="button" className={`rounded-full px-1 py-1 text-[10px] font-black ${seat === player ? "bg-[#3DDC97] text-black" : "bg-white text-black"}`} onClick={() => setSeat(player)}>
            {player + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
