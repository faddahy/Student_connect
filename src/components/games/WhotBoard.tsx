"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  createWhot,
  labelSuit,
  legalCards,
  playCard,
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
export const WHOT_INK = "#6B1A1F";
const PAPER = "#F4F0E6";
const RULES = [
  "The deck is shuffled, six cards are dealt, then a random card opens on the table.",
  "The 20 card is Whot. It calls the next shape.",
  "1 Hold On, 8 Suspension, 2 Pick Two, 5 Pick Three, 14 General Market.",
  "Highest number out: when the market is empty and a player must draw, the highest hand total is eliminated.",
];

const WOOD = {
  backgroundColor: "#8a5a32",
  backgroundImage: "repeating-linear-gradient(90deg, rgba(62,32,12,0.18) 0 2px, transparent 2px 11px), repeating-linear-gradient(0deg, rgba(255,214,160,0.06) 0 1px, transparent 1px 14px)",
};

export function WhotBoard({ initialStyle = "nigerian" }: { initialStyle?: WhotStyle }) {
  const [mode, setMode] = useState<"ai" | "pass">("ai");
  const [style, setStyle] = useState<WhotStyle>(initialStyle);
  const [state, setState] = useState<WhotState | null>(null);
  const [pendingWhot, setPendingWhot] = useState<string | null>(null);
  const [callLast, setCallLast] = useState(true);
  const [sound, setSound] = useState(true);
  const [rounds, setRounds] = useState(0);
  const [won, setWon] = useState(0);
  const scored = useRef(false);

  useEffect(() => {
    setState(createWhot("ai", Math.random, initialStyle));
  }, [initialStyle]);

  useEffect(() => {
    if (!state || state.mode !== "ai" || state.current !== 1 || state.winner !== null) return;
    const timer = window.setTimeout(() => setState((current) => (current ? stepAi(current) : current)), 450);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    if (!state || state.winner === null) {
      scored.current = false;
      return;
    }
    if (scored.current) return;
    scored.current = true;
    setRounds((count) => count + 1);
    if (state.winner === 0) {
      rememberWin("whot");
      setWon((count) => count + 1);
    }
  }, [state]);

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
  const opponentShown = Math.min(state.hands[1].length, 7);

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden" data-testid="whot-board" style={WOOD}>
      <div className="absolute left-1 top-1 z-10 flex gap-1">
        <GameSettings
          gear
          storageKey="whot"
          rules={RULES}
          onRestart={() => restart()}
          extra={(
            <div className="mt-4 space-y-2">
              <div className="flex gap-2">
                <button type="button" className="btn-primary flex-1 py-2 text-sm" onClick={() => restart("ai")}>Vs AI</button>
                <button type="button" className="rounded-full bg-white px-3 py-2 text-sm font-black text-black" onClick={() => restart("pass")}>Pass</button>
              </div>
              <label className="block text-sm font-bold" htmlFor="whot-style">Style</label>
              <select id="whot-style" className="input text-black" aria-label="Whot style" value={style} onChange={(event) => restart(mode, event.target.value as WhotStyle)}>
                {WHOT_STYLES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
              <StakeBar players={2} />
            </div>
          )}
        />
        <Link href="/games" aria-label="Exit" className="grid h-8 w-8 place-items-center rounded-full bg-red-600 text-lg font-black text-white">×</Link>
      </div>
      <button type="button" aria-label={sound ? "Sound on" : "Sound off"} aria-pressed={sound} className="absolute right-1 top-1 z-10 grid h-8 w-8 place-items-center rounded-full bg-purple-700 text-white" onClick={() => setSound((on) => !on)}>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M4 10v4h3l4 3V7L7 10H4z" fill="currentColor" stroke="none" />
          {sound ? <path d="M16 9a4 4 0 0 1 0 6M18.5 7a7 7 0 0 1 0 10" strokeLinecap="round" /> : <path d="M16 10l5 5M21 10l-5 5" strokeLinecap="round" />}
        </svg>
      </button>

      <div className="flex justify-center gap-1 px-10 pt-10">
        {Array.from({ length: opponentShown }, (_, index) => (
          <div key={index} className="relative w-8">
            <WhotBack className="h-12 w-8" />
            {index === Math.floor((opponentShown - 1) / 2) && (
              <span className="absolute -bottom-1 left-1/2 grid -translate-x-1/2 place-items-center">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-amber-200 text-[10px] font-black text-black ring-2 ring-white">{state.names[1].slice(0, 1)}</span>
              </span>
            )}
          </div>
        ))}
      </div>
      <p className="mt-2 text-center text-[10px] font-bold text-white">{state.names[1]}</p>

      <div className="mt-2 flex items-center justify-between px-2">
        <div className="flex items-center gap-1">
          <span className="rounded bg-[#1e3a8a] px-1.5 py-1 text-xs font-black text-white" data-testid="market-count">{state.draw.length}</span>
          <WhotBack className="h-16 w-11" />
        </div>
        <CardFace card={top} called={state.calledSuit} className="h-24 w-16" />
      </div>

      {state.current === 0 && state.winner === null && (
        <p className="mx-auto rounded bg-black px-2 py-0.5 text-xs font-black text-white">Your Turn</p>
      )}
      {pendingWhot && (
        <div className="mt-1 flex justify-center gap-1">
          {SUITS.map((suit) => (
            <button
              key={suit}
              type="button"
              className="rounded-full bg-[#F4F0E6] px-2 py-1 text-[10px] font-black"
              style={{ color: WHOT_INK }}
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

      <div className="mt-auto flex items-end gap-1 px-1 pb-1" data-testid="whot-hand">
        <span className="mb-6 rounded bg-[#1e3a8a] px-1.5 py-1 text-xs font-black text-white">{state.hands[0].length}</span>
        <div className="flex min-w-0 flex-1 items-end justify-center gap-0.5">
          {state.hands[0].map((card) => {
            const legal = mine.includes(card.id);
            return (
              <button key={card.id} type="button" disabled={!legal || state.current !== 0} onClick={() => onCard(card)} className={`min-w-0 flex-1 ${legal && state.current === 0 ? "" : "opacity-50"}`}>
                <CardFace card={card} className="aspect-[5/7] w-full" />
              </button>
            );
          })}
        </div>
        <button
          type="button"
          aria-label="Market"
          className="mb-2 grid h-14 w-14 shrink-0 place-items-center rounded-full bg-blue-600 text-white shadow-lg disabled:opacity-40"
          disabled={state.current !== 0 || state.winner !== null}
          onClick={() => setState((current) => (current ? drawForCurrent(current) : current))}
        >
          <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden>
            <path d="M18 5 L7 12 L18 19" fill="none" stroke="#fb923c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      <p className="px-2 pb-1 text-[10px] font-bold text-white">Rounds played: {rounds} · Won: {won}</p>
      {state.hands[0].length === 2 && state.current === 0 && (
        <label className="absolute bottom-6 left-12 flex items-center gap-1 text-[10px] font-bold text-white">
          <input type="checkbox" checked={callLast} onChange={(event) => setCallLast(event.target.checked)} />
          Last card
        </label>
      )}
    </div>
  );
}

export function CardFace({ card, called, className }: { card: WhotCard; called?: WhotSuit | null; className?: string; large?: boolean; style?: WhotStyle }) {
  const wild = card.rank === "whot";
  const rank = wild ? "20" : String(card.rank);
  const doubled = card.suit === "star" && typeof card.rank === "number" ? card.rank * 2 : null;
  const suit = card.suit === "whot" ? called ?? "star" : card.suit;
  return (
    <span className={`relative block overflow-hidden rounded-[7px] shadow ${className ?? "aspect-[5/7] w-full"}`} style={{ background: PAPER, color: WHOT_INK }}>
      <RankCorner rank={rank} doubled={doubled} />
      <RankCorner rank={rank} doubled={doubled} flip />
      {wild ? <WhotWord ink={WHOT_INK} /> : <SuitMark suit={suit} />}
    </span>
  );
}

export function WhotBack({ className }: { className?: string }) {
  return (
    <span className={`relative block overflow-hidden rounded-[7px] shadow ${className ?? "aspect-[5/7] w-full"}`} style={{ background: WHOT_INK }}>
      <WhotWord ink="#ffffff" />
    </span>
  );
}

function RankCorner({ rank, doubled, flip = false }: { rank: string; doubled: number | null; flip?: boolean }) {
  return (
    <span className={`absolute z-10 flex flex-col leading-none ${flip ? "bottom-0.5 right-0.5 origin-center" : "left-0.5 top-0.5"}`} style={flip ? { transform: "rotate(180deg)" } : undefined}>
      <span className="text-[13px] font-black">{rank}</span>
      {doubled !== null && <span className="text-[8px] font-bold">{doubled}</span>}
    </span>
  );
}

function WhotWord({ ink }: { ink: string }) {
  return (
    <span className="absolute inset-0 flex flex-col items-center justify-center font-serif leading-none" style={{ color: ink }}>
      <span className="text-[11px] font-bold" style={{ transform: "rotate(180deg)" }}>Whot</span>
      <span className="text-[11px] font-bold">Whot</span>
    </span>
  );
}

function SuitMark({ suit }: { suit: WhotSuit }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" className="absolute inset-x-[8%] inset-y-[20%] h-auto w-auto" aria-hidden>
      {suit === "circle" && <circle cx="50" cy="50" r="34" fill={WHOT_INK} />}
      {suit === "triangle" && <polygon points="50,8 94,92 6,92" fill={WHOT_INK} />}
      {suit === "square" && <rect x="16" y="16" width="68" height="68" fill={WHOT_INK} />}
      {suit === "cross" && <path fill={WHOT_INK} d="M32 8h36v24h24v36H68v24H32V68H8V32h24V8z" />}
      {suit === "star" && <polygon points="50,6 61,36 94,36 67,56 77,90 50,70 23,90 33,56 6,36 39,36" fill={WHOT_INK} />}
    </svg>
  );
}
