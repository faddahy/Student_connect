"use client";

import { useEffect, useState } from "react";
import { CardFace } from "@/components/games/WhotBoard";
import { GameSettings } from "@/components/games/GameSettings";
import {
  callJackpot,
  callSuspect,
  createJackpot,
  passCard,
  pressSignal,
  SIGNAL_COLOURS,
  spelled,
  type JackpotState,
} from "@/lib/games/jackpot";

const RULES = [
  "Four players, two pairs. Partners sit opposite.",
  "Pass one card each turn and collect four of one shape.",
  "Five coloured lights sit in a line. Pressing a colour on your board lights it on your partner's board. Everyone sees it.",
  "Partner calls Jackpot. Right adds a letter. Wrong loses a letter.",
  "Each pair shares 3 Suspect calls. A wrong Suspect cannot be replaced. First pair to spell JACKPOT wins.",
];

export function JackpotBoard() {
  const [state, setState] = useState<JackpotState | null>(null);
  const [seat, setSeat] = useState(0);

  useEffect(() => {
    setState(createJackpot());
  }, []);

  if (!state) return <div className="text-sm font-bold text-white" data-testid="jackpot-board">Dealing…</div>;

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="jackpot-board">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-black text-white">Jackpot · seat {seat + 1}</p>
        <GameSettings storageKey="jackpot" rules={RULES} onRestart={() => setState(createJackpot())} />
      </div>
      <p className="mt-1 line-clamp-2 text-xs text-white">{state.message}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {state.lights.map((row, player) => (
          <div key={player} className={`rounded-2xl p-2 ${player === seat ? "bg-white text-black" : "bg-black text-white ring-1 ring-white"}`}>
            <p className="text-[10px] font-black">Seat {player + 1} · {player % 2 === 0 ? "Pair A" : "Pair B"} · {spelled(state.letters[player % 2])}</p>
            <div className="mt-1 flex gap-1" data-testid={`lights-${player}`}>
              {row.map((on, colour) => (
                <span
                  key={colour}
                  data-testid={on ? `light-on-${player}-${colour}` : `light-off-${player}-${colour}`}
                  className="h-4 w-4 rounded-full border border-black/40"
                  style={{ background: on ? SIGNAL_COLOURS[colour] : "#111827" }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1" data-testid="signal-colours">
        {SIGNAL_COLOURS.map((colour, index) => (
          <button
            key={colour}
            type="button"
            aria-label={`Signal colour ${index + 1}`}
            className="h-8 flex-1 rounded-full"
            style={{ background: colour }}
            onClick={() => setState((current) => (current ? pressSignal(current, seat, index) : current))}
          />
        ))}
      </div>
      <div className="mt-2 grid grid-cols-5 gap-1">
        {state.hands[seat].slice(0, 5).map((card) => (
          <button key={card.id} type="button" disabled={state.turn !== seat} onClick={() => setState((current) => (current ? passCard(current, seat, card.id) : current))}>
            <CardFace card={card} />
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1">
        {[0, 1, 2, 3].map((player) => (
          <button key={player} type="button" className={`rounded-full px-1 py-1 text-[10px] font-black ${seat === player ? "bg-[#3DDC97] text-black" : "bg-white text-black"}`} onClick={() => setSeat(player)}>
            Seat {player + 1}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" className="rounded-full bg-[#3DDC97] py-2 text-xs font-black text-black" onClick={() => setState((current) => (current ? callJackpot(current, seat) : current))}>
          Jackpot
        </button>
        <button type="button" className="rounded-full bg-white py-2 text-xs font-black text-black" onClick={() => setState((current) => (current ? callSuspect(current, seat) : current))}>
          Suspect · {state.suspects[seat % 2]}
        </button>
      </div>
    </div>
  );
}
