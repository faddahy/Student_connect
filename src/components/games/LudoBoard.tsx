"use client";

import { useState } from "react";
import {
  applyAutoSpend,
  applyMove,
  chooseHouse,
  createLudo,
  DICE_COLORS,
  diceForToken,
  housesOf,
  legalTokenIndexes,
  LUDO_COLORS,
  LUDO_HOME,
  LUDO_NAMES,
  LUDO_TRACK,
  LUDO_YARD,
  humanToMove,
  playRoll,
  rollTwoDice,
  stepAi,
  tokenCell,
  turnLabel,
  winnerLabel,
  type LudoState,
} from "@/lib/games/ludo";
import { StakeBar } from "@/components/games/StakeBar";
import { GameSettings, rememberWin } from "@/components/games/GameSettings";

export function LudoBoard() {
  const [mode, setMode] = useState<"ai" | "pass">("ai");
  const [players, setPlayers] = useState<2 | 4>(2);
  const [state, setState] = useState<LudoState>(() => createLudo("ai", 2));
  const [choice, setChoice] = useState<{ token: number; dice: number[] } | null>(null);

  function restart(nextMode: "ai" | "pass", count: 2 | 4) {
    setMode(nextMode);
    setPlayers(count);
    setChoice(null);
    setState(createLudo(nextMode, count));
  }

  function after(next: LudoState): LudoState {
    const spent = applyAutoSpend(next);
    if (spent.winner === 0) rememberWin("ludo");
    if (spent.mode === "ai" && spent.turn !== 0 && spent.winner === null) return stepAi(spent);
    return spent;
  }

  function roll() {
    setChoice(null);
    setState((current) => after(playRoll(current, rollTwoDice())));
  }

  function move(tokenIndex: number, dieIndex: number) {
    setChoice(null);
    setState((current) => after(applyMove(current, tokenIndex, dieIndex)));
  }

  function spend(seat: number) {
    setChoice(null);
    setState((current) => after(chooseHouse(current, seat)));
  }

  function onToken(index: number) {
    if (!legal.has(index) || state.dice.length === 0) return;
    if (state.dice.length > 1) {
      setChoice({ token: index, dice: state.dice.map((_, dieIndex) => dieIndex) });
      return;
    }
    const options = diceForToken(state, index);
    if (options.length === 1) move(index, options[0]);
  }

  const legal = new Set(legalTokenIndexes(state));
  const cells = boardCells(state, legal);
  const shown = state.shownDice;

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="ludo-board">
      <div className="flex items-center gap-1">
        <button type="button" className={`chip ${mode === "ai" ? "chip-on" : ""}`} onClick={() => restart("ai", players)}>Vs AI</button>
        <button type="button" className={`chip ${mode === "pass" ? "chip-on" : ""}`} onClick={() => restart("pass", players)}>Pass</button>
        <button type="button" className="chip" onClick={() => restart(mode, players === 4 ? 2 : 4)}>{players === 4 ? "4" : "2"}</button>
        <GameSettings
          storageKey="ludo"
          onRestart={() => restart(mode, players)}
          rules={[
            "Tap an eligible piece, then tap the die number you want to spend.",
            "If only one piece can move and a 6 would not bring another out, both dice are spent on it.",
            "A home-lane piece that needs one exact die, and is the only piece that can move, spends that die automatically.",
            "Only a single 6 leaves the yard. The home lane needs an exact number.",
          ]}
        />
        <details className="relative">
          <summary className="cursor-pointer text-xs font-black text-white">Table</summary>
          <div className="absolute right-0 z-20 w-72">
            <StakeBar players={players} />
          </div>
        </details>
      </div>
      <div className="mt-1 flex justify-center gap-1">
        {(state.players === 2 ? [1] : [1, 2, 3]).map((player) => (
          <span key={player} className="rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-bold text-white">{turnLabel(state, player)}</span>
        ))}
      </div>
      <div className="relative mx-auto mt-1 aspect-square w-full max-w-[13.5rem] shrink">
        <div className="grid h-full w-full grid-cols-[repeat(15,minmax(0,1fr))] gap-px rounded-2xl bg-[#10203a] p-1">
          {cells.map((cell) => (
            <div key={cell.key} className="relative" style={{ background: cell.bg }}>
              {cell.tokens.map((token) => (
                <button
                  key={token.key}
                  type="button"
                  disabled={!token.legal}
                  onClick={() => onToken(token.index)}
                  className="absolute inset-0.5 rounded-full ring-2 ring-black/40"
                  style={{ background: token.color, outline: token.legal ? "2px solid white" : undefined }}
                  aria-label={`${token.name} token`}
                />
              ))}
            </div>
          ))}
        </div>
        <div
          className="pointer-events-none absolute flex items-center justify-center gap-1"
          style={{ left: "40%", top: "40%", width: "20%", height: "20%" }}
          data-testid="ludo-dice"
        >
          {[0, 1].map((index) => (
            <span
              key={index}
              className="text-2xl font-black leading-none"
              style={{ color: DICE_COLORS[index] }}
            >
              {shown ? shown[index] : "·"}
            </span>
          ))}
        </div>
      </div>
      {state.players === 2 && state.dice.length > 0 && state.activeSeat === null && humanToMove(state) && state.winner === null && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {housesOf(state).map((seat) => (
            <button key={seat} type="button" className="btn-primary py-2 text-sm" onClick={() => spend(seat)}>
              Spend on {LUDO_NAMES[state.seats[seat]]}
            </button>
          ))}
        </div>
      )}
      <div className="mt-auto flex flex-1 flex-col items-center justify-end gap-2 pb-1" data-testid="ludo-user">
      {choice && (
        <div className="flex justify-center gap-4" data-testid="die-choice">
          {choice.dice.map((dieIndex) => {
            const legalDie = diceForToken(state, choice.token).includes(dieIndex);
            const value = state.dice[dieIndex];
            return (
              <button
                key={dieIndex}
                type="button"
                aria-label={String(value)}
                className="grid h-16 w-16 place-items-center rounded-2xl bg-white text-4xl font-black text-black disabled:opacity-40"
                disabled={!legalDie}
                onClick={() => move(choice.token, dieIndex)}
              >
                {value}
              </button>
            );
          })}
        </div>
      )}
      {!choice && shown && (
        <div className="flex gap-4 text-5xl font-black text-white">
          <span>{shown[0]}</span>
          <span>{shown[1]}</span>
        </div>
      )}
      <button type="button" className="btn-primary w-full py-3 text-lg" disabled={state.dice.length > 0 || state.winner !== null || !humanToMove(state)} onClick={roll}>
        {state.winner !== null ? `${winnerLabel(state)} wins` : `Roll for ${turnLabel(state)}`}
      </button>
      </div>
    </div>
  );
}

function boardCells(state: LudoState, legal: Set<number>) {
  const paint = new Map<string, { bg: string; tokens: Array<{ key: string; color: string; legal: boolean; index: number; name: string }> }>();
  const keyOf = (row: number, col: number) => `${row}-${col}`;
  const ensure = (row: number, col: number, bg = "#1a2a49") => {
    const key = keyOf(row, col);
    if (!paint.has(key)) paint.set(key, { bg, tokens: [] });
    return paint.get(key)!;
  };

  const yards: Array<[number, number, number, number, string]> = [
    [0, 0, 5, 5, "#7f1d1d"],
    [0, 9, 5, 14, "#14532d"],
    [9, 9, 14, 14, "#713f12"],
    [9, 0, 14, 5, "#1e3a8a"],
  ];
  for (const [r0, c0, r1, c1, bg] of yards) {
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) ensure(r, c, bg);
  }
  for (let r = 6; r <= 8; r++) for (let c = 6; c <= 8; c++) ensure(r, c, "#0b1220");

  LUDO_TRACK.forEach((point, index) => {
    const cell = ensure(point[0], point[1], "#e8eefc");
    if ([0, 13, 26, 39].includes(index)) {
      const seat = [0, 13, 26, 39].indexOf(index);
      cell.bg = LUDO_COLORS[seat];
    }
  });
  LUDO_HOME.forEach((path, seat) => {
    path.forEach((point) => ensure(point[0], point[1], LUDO_COLORS[seat]));
  });
  LUDO_YARD.forEach((spots, seat) => {
    spots.forEach((point) => ensure(point[0], point[1], LUDO_COLORS[seat]));
  });

  state.tokens.forEach((tokens, turn) => {
    const seat = state.seats[turn];
    tokens.forEach((pos, index) => {
      const [row, col] = tokenCell(seat, pos, index);
      ensure(row, col).tokens.push({
        key: `${turn}-${index}`,
        color: LUDO_COLORS[seat],
        legal: state.activeSeat === turn && legal.has(index),
        index,
        name: LUDO_NAMES[seat],
      });
    });
  });

  const cells = [];
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 15; col++) {
      const found = paint.get(keyOf(row, col));
      cells.push({ key: keyOf(row, col), bg: found?.bg ?? "transparent", tokens: found?.tokens ?? [] });
    }
  }
  return cells;
}
