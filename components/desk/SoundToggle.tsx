"use client";

import { useEffect, useState } from "react";
import { isMuted, setMuted } from "@/lib/desk/sfx";

// 音のオン/オフ（端末に保存）。タイトルと朝の掲示に出す
export function SoundToggle({ dark = true }: { dark?: boolean }) {
  const [muted, setState] = useState(false);
  useEffect(() => setState(isMuted()), []);
  const toggle = () => {
    setMuted(!muted);
    setState(!muted);
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={!muted}
      className={`font-pixel min-h-11 rounded-md border-2 px-3 text-base ${
        dark ? "border-[var(--desk-ash)] text-[var(--desk-paper)]" : "border-[var(--desk-slate)] text-[var(--desk-ink)]"
      }`}
    >
      {muted ? "🔇 音：オフ" : "🔊 音：オン"}
    </button>
  );
}
