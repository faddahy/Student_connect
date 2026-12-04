"use client";

import { useEffect, useState } from "react";
import {
  createWhot,
  labelSuit,
  legalCards,
  playCard,
  specialName,
  stepAi,
  topCard,
  drawForCurrent,
  WHOT_STYLES,
  type WhotCard,
  type WhotState,
  type WhotStyle,
  type WhotSuit,
} from "@/lib/games/whot";
import { StakeBar } from "@/components/games/StakeBar";
import { GameSettings, rememberWin } from "@/components/games/GameSettings";

const SUITS: WhotSuit[] = ["circle", "triangle", "cross", "square", "star"];
const SHAPE = "#c2410c";
const RULES = [
  "The deck is shuffled, six cards are dealt, then a random card opens on the table.",
  "The wild card is 20, the I need card. It calls the next shape.",
  "1 Hold On, 8 Suspension, 2 Pick Two, 5 Pick Three, 14 General Market.",
  "Highest number out: when the market is empty and a player must draw, the highest hand total is eliminated.",
];

export function WhotBoard({ initialStyle = "nigerian" }: { initialStyle?: WhotStyle }) {
  const [mode, setMode] = useState<"ai" | "pass">("ai");
  const [style, setStyle] = useState<WhotStyle>(initialStyle);
  const [state, setState] = useState<WhotState | null>(null);
  const [pendingWhot, setPendingWhot] = useState<string | null>(null);
  const [callLast, setCallLast] = useState(true);

  useEffect(() => {
    setState(createWhot("ai", Math.random, initialStyle));
  }, [initialStyle]);

  useEffect(() => {
    if (!state || state.mode !== "ai" || state.current !== 1 || state.winner !== null) return;
    const timer = window.setTimeout(() => setState((current) => (current ? stepAi(current) : current)), 450);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    if (state?.winner === 0) rememberWin("whot");
  }, [state?.winner]);

  function restart(nextMode: "ai" | "pass" = mode, nextStyle: WhotStyle = style) {
    setMode(nextMode);
    setStyle(nextStyle);
    setPendingWhot(null);
    setCallLast(true);
    setState(createWhot(nextMode, Math.random, nextStyle));
  }

  function onCard(card: WhotCard) {
    if (!state || state.current !== 0 || state.winner !== null) return;
    if (card.rank === "whot") {
      setPendingWhot(card.id);
      return;
    }
    setState((current) => (current ? playCard(current, 0, card.id, undefined, callLast) : current));
  }

  if (!state) return <div className="text-sm font-bold text-white" data-testid="whot-board">Shuffling…</div>;

  const top = topCard(state);
  const mine = legalCards(state, 0).map((card) => card.id);

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="whot-board">
      <details className="relative">
        <summary className="cursor-pointer text-xs font-black text-white">Table</summary>
        <div className="absolute left-0 z-20 w-72">
          <StakeBar players={2} />
        </div>
      </details>
      <div className="mt-2 flex items-center gap-2">
        <button type="button" className={`chip ${mode === "ai" ? "chip-on" : ""}`} onClick={() => restart("ai")}>Vs AI</button>
        <button type="button" className={`chip ${mode === "pass" ? "chip-on" : ""}`} onClick={() => restart("pass")}>Pass</button>
        <select className="input h-9 py-1 text-xs text-black" aria-label="Whot style" value={style} onChange={(event) => restart(mode, event.target.value as WhotStyle)}>
          {WHOT_STYLES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
        <GameSettings storageKey="whot" rules={RULES} onRestart={() => restart()} />
      </div>
      <p className="mt-2 line-clamp-2 text-xs text-white">{state.message}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-white">{state.names[1]} · {state.hands[1].length}</p>
        <CardFace card={top} called={state.calledSuit} large style={state.style} />
        <button
          type="button"
          className="rounded-full bg-white px-3 py-2 text-xs font-black text-black"
          disabled={state.current !== 0 || state.winner !== null}
          onClick={() => setState((current) => (current ? drawForCurrent(current) : current))}
        >
          {state.pendingTwos > 0 ? `Draw ${state.pendingTwos * 2}` : state.pendingFives > 0 ? `Draw ${state.pendingFives * 3}` : "Draw"}
        </button>
      </div>
      {pendingWhot && (
        <div className="mt-2 flex flex-wrap gap-1">
          {SUITS.map((suit) => (
            <button
              key={suit}
              type="button"
              className="rounded-full bg-white px-2 py-1 text-xs font-black text-black"
              onClick={() => {
                setState((current) => (current ? playCard(current, 0, pendingWhot, suit, callLast) : current));
                setPendingWhot(null);
              }}
            >
              {labelSuit(suit)}
            </button>
          ))}
        </div>
      )}
      <div className="mt-2 grid grid-cols-6 gap-1">
        {state.hands[0].map((card) => {
          const legal = mine.includes(card.id);
          return (
            <button key={card.id} type="button" disabled={!legal || state.current !== 0} onClick={() => onCard(card)} className={legal && state.current === 0 ? "" : "opacity-40"}>
              <CardFace card={card} style={state.style} />
            </button>
          );
        })}
      </div>
      {state.hands[0].length === 2 && state.current === 0 && (
        <label className="mt-2 flex items-center gap-2 text-xs text-white">
          <input type="checkbox" checked={callLast} onChange={(event) => setCallLast(event.target.checked)} />
          Last card
        </label>
      )}
    </div>
  );
}

export function CardFace({ card, called, large = false, style = "nigerian" }: { card: WhotCard; called?: WhotSuit | null; large?: boolean; style?: WhotStyle }) {
  const special = specialName(card, style);
  const wild = card.rank === "whot";
  return (
    <span className={`relative block overflow-hidden rounded-lg bg-white shadow ${large ? "h-24 w-24" : "aspect-square w-full"}`}>
      <SuitMark suit={card.suit === "whot" ? called ?? "star" : card.suit} />
      <span className="absolute left-1/2 top-0.5 z-10 -translate-x-1/2 rounded bg-white px-1 text-sm font-black leading-none text-black ring-1 ring-black/30">
        {wild ? "20" : card.rank}
      </span>
      {wild && <span className="absolute bottom-0.5 left-1/2 z-10 -translate-x-1/2 rounded bg-white px-0.5 text-[8px] font-black uppercase leading-none text-black">I need</span>}
      {special && !wild && <span className="absolute bottom-0.5 left-1/2 z-10 max-w-[95%] -translate-x-1/2 truncate rounded bg-white px-0.5 text-[8px] font-black uppercase leading-none text-black">{special}</span>}
    </span>
  );
}

function SuitMark({ suit }: { suit: WhotSuit }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full" aria-hidden>
      {suit === "circle" && <circle cx="50" cy="54" r="34" fill="none" stroke={SHAPE} strokeWidth="16" />}
      {suit === "triangle" && <polygon points="50,6 96,94 4,94" fill={SHAPE} />}
      {suit === "square" && <rect x="12" y="12" width="76" height="76" fill="none" stroke={SHAPE} strokeWidth="16" />}
      {suit === "cross" && <path fill={SHAPE} d="M34 2h32v28h32v28H66v40H34V58H2V30h32V2z" />}
      {suit === "star" && <polygon points="50,4 62,36 96,36 68,58 78,92 50,72 22,92 32,58 4,36 38,36" fill={SHAPE} />}
    </svg>
  );
}
