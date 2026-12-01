"use client";

import { useEffect, useState } from "react";
import { suggestMentions } from "@/app/actions/mentions";
import { activeMentionQuery, replaceActiveMention, type MentionPerson } from "@/lib/mentions";

export function MentionBox({
  id,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [suggestions, setSuggestions] = useState<MentionPerson[]>([]);
  const query = activeMentionQuery(value);

  useEffect(() => {
    if (query === null) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void suggestMentions(query).then(setSuggestions);
    }, 160);
    return () => window.clearTimeout(timer);
  }, [query]);

  return (
    <div>
      <textarea id={id} value={value} onChange={(event) => onChange(event.target.value)} maxLength={500} rows={3} className="input min-h-24 resize-none" placeholder={placeholder} />
      {query !== null && (
        <ul className="mt-2 overflow-hidden rounded-2xl bg-navy ring-1 ring-white/10" aria-label="Username suggestions">
          {suggestions.length === 0 && <li className="px-3 py-2 text-sm text-ink/45">No one in your circle matches @{query || "…"}</li>}
          {suggestions.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-white/5"
                onClick={() => {
                  onChange(replaceActiveMention(value, person.username));
                  setSuggestions([]);
                }}
              >
                <span><b>@{person.username}</b> <span className="text-ink/50">{person.displayName}</span></span>
                <span className="text-[10px] font-bold uppercase tracking-wide text-ink/40">{person.followed ? "Following" : "Celeb"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
