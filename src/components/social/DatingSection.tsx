"use client";

import { useState } from "react";
import { AgeBlocked } from "@/components/AgeBlocked";

export function DatingSection({
  adult,
  regular,
  transactional,
}: {
  adult: boolean;
  regular: React.ReactNode;
  transactional: React.ReactNode;
}) {
  const [tab, setTab] = useState<"regular" | "transactional">("regular");
  return (
    <div>
      <div className="flex gap-2 px-4 pt-3" role="tablist" aria-label="Dating sections">
        <button type="button" role="tab" aria-selected={tab === "regular"} className={`chip flex-1 ${tab === "regular" ? "chip-on" : ""}`} onClick={() => setTab("regular")}>
          Regular Dating
        </button>
        <button type="button" role="tab" aria-selected={tab === "transactional"} className={`chip flex-1 ${tab === "transactional" ? "chip-on" : ""}`} onClick={() => setTab("transactional")}>
          Transactional Dating
        </button>
      </div>
      {tab === "regular" ? regular : adult ? transactional : <div className="pt-4"><AgeBlocked room="Transactional Dating, including paid companionship and 18+ requests," /></div>}
    </div>
  );
}
