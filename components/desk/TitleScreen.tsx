"use client";

import { OrientationButton } from "@/components/ui/OrientationButton";
import { TAGLINE, TITLE } from "@/lib/desk/story";
import { asset } from "@/lib/basePath";

interface Props {
  onStart: () => void;
}

// タイトル。スマホは横向きを案内する（既存の OrientationButton を流用）
export function TitleScreen({ onStart }: Props) {
  return (
    <main
      className="pixelated flex h-dvh flex-col items-center justify-center gap-4 p-4 text-center"
      style={{
        backgroundImage: `linear-gradient(rgba(27,26,33,0.55), rgba(27,26,33,0.75)), url(${asset("/desk/bg/counter.png")})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <p className="font-pixel text-sm tracking-[0.3em] text-[var(--desk-ash)]">PAPER & PHONE</p>
      <h1 className="font-pixel text-4xl font-bold">{TITLE}</h1>
      <p className="max-w-md text-base leading-relaxed">{TAGLINE}</p>
      <button
        type="button"
        onClick={onStart}
        className="font-pixel min-h-12 rounded-md border-2 border-[var(--desk-paper)] bg-[var(--desk-navy)] px-8 text-xl font-bold text-white"
      >
        はじめる
      </button>
      <OrientationButton dir="landscape" />
    </main>
  );
}
