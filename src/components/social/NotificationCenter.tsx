"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { markNotificationOpened, markNotificationsSeen, saveNotificationTabs } from "@/app/actions/phase";
import { TAB_KIND, TAB_LABEL, type LiveNotification, type NotificationTab } from "@/lib/social/types";

const TONE = {
  unread: "bg-amber-400/20 ring-1 ring-amber-300/60",
  seen: "bg-sky-400/15 ring-1 ring-sky-300/40",
  opened: "bg-white/[0.04] ring-1 ring-white/10 text-ink/65",
};

export function NotificationCenter({
  items,
  initialTabs,
}: {
  items: LiveNotification[];
  initialTabs: NotificationTab[];
}) {
  const router = useRouter();
  const [tabs, setTabs] = useState(initialTabs);
  const [active, setActive] = useState(initialTabs[0]);
  const [drag, setDrag] = useState<number | null>(null);

  useEffect(() => {
    void markNotificationsSeen();
  }, []);

  function persist(next: NotificationTab[]) {
    setTabs(next);
    setActive((current) => (next.includes(current) ? current : next[0]));
    window.localStorage.setItem("luckey-notification-tabs", JSON.stringify(next));
    void saveNotificationTabs(next);
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= tabs.length) return;
    const next = [...tabs];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    persist(next);
  }

  const visible = items.filter((item) => item.kind === TAB_KIND[active]);

  return (
    <main className="px-4">
      <h1 className="text-2xl font-extrabold">Notifications</h1>
      <p className="mt-1 text-sm text-ink/55">Reorder the tabs. New, seen, and opened notices use three different colours.</p>
      <ul className="mt-3 space-y-1 text-xs text-ink/70">
        <li className="rounded-xl bg-amber-400/20 px-2 py-1">New — you have not opened this list since it arrived.</li>
        <li className="rounded-xl bg-sky-400/15 px-2 py-1">Seen — the list was opened, and the notice is still waiting.</li>
        <li className="rounded-xl bg-white/5 px-2 py-1">Opened — you tapped through to it.</li>
      </ul>
      <div className="mt-4 flex gap-2 overflow-x-auto" role="tablist">
        {tabs.map((tab, index) => (
          <div
            key={tab}
            draggable
            onDragStart={() => setDrag(index)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => {
              if (drag === null || drag === index) return;
              const next = [...tabs];
              const [item] = next.splice(drag, 1);
              next.splice(index, 0, item);
              setDrag(null);
              persist(next);
            }}
            className="flex items-center gap-1"
          >
            <button type="button" className="text-xs text-ink/40" aria-label={`Move ${TAB_LABEL[tab]} left`} onClick={() => move(index, -1)}>←</button>
            <button type="button" role="tab" aria-selected={active === tab} className={`chip whitespace-nowrap ${active === tab ? "chip-on" : ""}`} onClick={() => setActive(tab)}>
              {TAB_LABEL[tab]}
            </button>
            <button type="button" className="text-xs text-ink/40" aria-label={`Move ${TAB_LABEL[tab]} right`} onClick={() => move(index, 1)}>→</button>
          </div>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        {visible.length === 0 && <p className="card text-sm text-ink/50">Nothing in {TAB_LABEL[active]} yet.</p>}
        {visible.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`block w-full rounded-2xl px-4 py-3 text-left ${TONE[item.status]}`}
            onClick={() => {
              void markNotificationOpened(item.id).then(() => {
                if (item.href) router.push(item.href);
                else router.refresh();
              });
            }}
          >
            <p className="font-bold">{item.title}</p>
            {item.body && <p className="mt-1 text-sm">{item.body}</p>}
            <p className="mt-1 text-[11px] uppercase tracking-wider text-ink/45">{item.status}</p>
          </button>
        ))}
      </div>
    </main>
  );
}
