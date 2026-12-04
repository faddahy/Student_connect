"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

const IDLE_MS = 10 * 60 * 1000;
const KEY = "luckey-last-active";

/** After 10 minutes idle or in the background, the next open lands on the Feed. */
export function IdleReturn() {
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    const read = () => Number(sessionStorage.getItem(KEY) || Date.now());
    const mark = () => sessionStorage.setItem(KEY, String(Date.now()));
    if (!sessionStorage.getItem(KEY)) mark();

    const goFeed = () => {
      if (Date.now() - read() < IDLE_MS) return;
      mark();
      if (path !== "/feed") router.replace("/feed");
    };

    const onHide = () => {
      if (document.visibilityState === "hidden") sessionStorage.setItem(KEY, String(read()));
      else goFeed();
    };

    const tick = window.setInterval(() => {
      if (document.visibilityState === "visible") goFeed();
    }, 15000);

    window.addEventListener("pointerdown", mark);
    window.addEventListener("keydown", mark);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.clearInterval(tick);
      window.removeEventListener("pointerdown", mark);
      window.removeEventListener("keydown", mark);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [path, router]);

  return null;
}
