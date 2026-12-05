"use client";

import { useEffect, useState, type ReactNode } from "react";

const LEVELS = ["Easy", "Normal", "Hard"] as const;

export function GameSettings({
  storageKey,
  rules,
  onRestart,
  gear = false,
  extra,
}: {
  storageKey: string;
  rules: string[];
  onRestart: () => void;
  gear?: boolean;
  extra?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState<(typeof LEVELS)[number]>("Normal");

  useEffect(() => {
    setScore(Number(localStorage.getItem(`${storageKey}-score`) || 0));
    const saved = localStorage.getItem(`${storageKey}-level`);
    if (saved === "Easy" || saved === "Normal" || saved === "Hard") setLevel(saved);
  }, [storageKey, open]);

  return (
    <>
      <button type="button" aria-label="Settings" className={gear ? "grid h-8 w-8 place-items-center rounded-full bg-white text-black" : "rounded-full bg-white px-3 py-1.5 text-xs font-black text-black"} onClick={() => setOpen(true)}>
        {gear ? <span aria-hidden className="text-lg leading-none">⚙</span> : "Settings"}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/75" onClick={() => setOpen(false)}>
          <div className="max-h-[70dvh] w-full overflow-y-auto rounded-t-3xl bg-black p-4 text-white" onClick={(event) => event.stopPropagation()} role="dialog" aria-label="Game settings">
            <div className="flex items-center justify-between">
              <p className="text-lg font-black">Settings</p>
              <button type="button" className="rounded-full bg-white px-3 py-1 text-sm font-black text-black" onClick={() => setOpen(false)}>Close</button>
            </div>
            <button
              type="button"
              className="btn-primary mt-4 w-full"
              onClick={() => {
                onRestart();
                setOpen(false);
              }}
            >
              Restart
            </button>
            <p className="mt-4 font-bold">High score</p>
            <p className="text-2xl font-black text-white">{score}</p>
            <label className="mt-4 block font-bold" htmlFor={`${storageKey}-level`}>Difficulty level</label>
            <select
              id={`${storageKey}-level`}
              className="input mt-2 text-black"
              value={level}
              onChange={(event) => {
                const next = event.target.value as (typeof LEVELS)[number];
                setLevel(next);
                localStorage.setItem(`${storageKey}-level`, next);
              }}
            >
              {LEVELS.map((item) => <option key={item}>{item}</option>)}
            </select>
            {extra}
            <p className="mt-4 font-bold">Rules</p>
            <ul className="mt-2 space-y-2 text-sm text-white">
              {rules.map((rule) => <li key={rule}>{rule}</li>)}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

export function rememberWin(storageKey: string) {
  const next = Number(localStorage.getItem(`${storageKey}-score`) || 0) + 1;
  localStorage.setItem(`${storageKey}-score`, String(next));
}
