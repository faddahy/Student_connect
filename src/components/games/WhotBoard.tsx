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

const SUITS: WhotSuit[] = ["circle", "triangle", "cross", "square", "star"];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function WhotBoard() {
  const [mode, setMode] = useState<"ai" | "pass">("ai");
  const [style, setStyle] = useState<WhotStyle>("nigerian");
  const [state, setState] = useState<WhotState>(() => createWhot("ai", mulberry32(20261126), "nigerian"));
  const [pendingWhot, setPendingWhot] = useState<string | null>(null);
  const [callLast, setCallLast] = useState(true);

  useEffect(() => {
    if (state.mode !== "ai" || state.current !== 1 || state.winner !== null) return;
    const timer = window.setTimeout(() => setState((current) => stepAi(current)), 450);
    return () => window.clearTimeout(timer);
  }, [state]);

  function restart(nextMode: "ai" | "pass", nextStyle: WhotStyle = style) {
    setMode(nextMode);
    setStyle(nextStyle);
    setPendingWhot(null);
    setCallLast(true);
    setState(createWhot(nextMode, mulberry32(nextMode === "ai" ? 20261126 : 7), nextStyle));
  }

  function onCard(card: WhotCard) {
    if (state.current !== 0 || state.winner !== null) return;
    if (card.rank === "whot") {
      setPendingWhot(card.id);
      return;
    }
    setState((current) => playCard(current, 0, card.id, undefined, callLast));
  }

  const top = topCard(state);
  const mine = legalCards(state, 0).map((card) => card.id);

  return (
    <div data-testid="whot-board">
      <StakeBar players={2} />
      <div className="mb-3 flex gap-2">
        <button type="button" className={`chip ${mode === "ai" ? "chip-on" : ""}`} onClick={() => restart("ai")}>Vs AI</button>
        <button type="button" className={`chip ${mode === "pass" ? "chip-on" : ""}`} onClick={() => restart("pass")}>Pass and play</button>
        <button type="button" className="chip" onClick={() => restart(mode, style)}>New deal</button>
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {WHOT_STYLES.map((item) => (
          <button key={item.id} type="button" className={`chip ${style === item.id ? "chip-on" : ""}`} onClick={() => restart(mode, item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <p className="mb-3 text-xs text-ink/50">{WHOT_STYLES.find((item) => item.id === style)?.detail}</p>
      <p className="mb-3 text-sm text-ink/70">{state.message}</p>
      <div className="card mb-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink/45">{state.names[1]} · {state.hands[1].length} cards</p>
        <div className="mt-2 flex gap-1">
          {state.hands[1].slice(0, 8).map((card) => (
            <span key={card.id} className="h-12 w-8 rounded-md bg-brand-700 ring-1 ring-white/20" />
          ))}
        </div>
        <div className="mt-4 flex items-center justify-center">
          <CardFace card={top} called={state.calledSuit} large style={state.style} />
        </div>
        {(state.pendingTwos > 0 || state.pendingFives > 0) && (
          <p className="mt-2 text-center text-sm font-semibold text-amber-200">
            {state.pendingTwos > 0
              ? `Pick ${state.pendingTwos * 2}${state.style === "nigerian" ? ", or defend with a 2" : ""}`
              : `Pick ${state.pendingFives * 3}${state.style === "nigerian" ? ", or defend with a 5" : ""}`}
          </p>
        )}
      </div>
      {pendingWhot && (
        <div className="card mb-3">
          <p className="text-sm font-semibold">Call a shape for Whot</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {SUITS.map((suit) => (
              <button
                key={suit}
                type="button"
                className="chip"
                onClick={() => {
                  setState((current) => playCard(current, 0, pendingWhot, suit, callLast));
                  setPendingWhot(null);
                }}
              >
                {labelSuit(suit)}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {state.hands[0].map((card) => {
          const legal = mine.includes(card.id);
          return (
            <button
              key={card.id}
              type="button"
              disabled={!legal || state.current !== 0}
              onClick={() => onCard(card)}
              className={`shrink-0 ${legal && state.current === 0 ? "" : "opacity-50"}`}
            >
              <CardFace card={card} style={state.style} />
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className="btn-ghost mt-3 w-full"
        disabled={state.current !== 0 || state.winner !== null}
        onClick={() => setState((current) => drawForCurrent(current))}
      >
        {state.pendingTwos > 0 ? `Draw ${state.pendingTwos * 2}` : state.pendingFives > 0 ? `Draw ${state.pendingFives * 3}` : "Draw one"}
      </button>
      {state.hands[0].length === 2 && state.current === 0 && (
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={callLast} onChange={(event) => setCallLast(event.target.checked)} />
          Last card
        </label>
      )}
      {state.winner !== null && <p className="mt-3 text-center font-bold">{state.names[state.winner]} won this hand.</p>}
    </div>
  );
}

function CardFace({ card, called, large = false, style = "nigerian" }: { card: WhotCard; called?: WhotSuit | null; large?: boolean; style?: WhotStyle }) {
  const special = specialName(card, style);
  return (
    <span className={`grid place-items-center rounded-xl bg-[#f8fafc] text-[#0b1220] shadow-md ${large ? "h-28 w-20" : "h-24 w-16"}`}>
      <SuitMark suit={card.suit === "whot" ? called ?? "star" : card.suit} whot={card.rank === "whot"} />
      <span className="text-xs font-black">{card.rank === "whot" ? "WHOT" : card.rank}</span>
      {special && card.rank !== "whot" && <span className="px-1 text-[8px] font-bold uppercase leading-tight">{special}</span>}
    </span>
  );
}

function SuitMark({ suit, whot }: { suit: WhotSuit; whot?: boolean }) {
  const common = "h-5 w-5";
  if (whot) return <span className="text-sm font-black text-brand-700">W</span>;
  if (suit === "circle") return <span className={`${common} rounded-full border-[3px] border-red-600`} />;
  if (suit === "triangle") return <span className={common} style={{ clipPath: "polygon(50% 0, 100% 100%, 0 100%)", background: "#16a34a" }} />;
  if (suit === "cross") {
    return (
      <svg viewBox="0 0 16 28" className="h-6 w-3" aria-hidden>
        <path fill="#b45309" d="M6 0h4v6h6v3.2H10V28H6V9.2H0V6h6V0z" />
      </svg>
    );
  }
  if (suit === "square") return <span className={`${common} border-[3px] border-blue-700`} />;
  return <span className={`${common} text-purple-700`}>★</span>;
}

