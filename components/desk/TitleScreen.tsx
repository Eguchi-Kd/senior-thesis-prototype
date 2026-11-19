"use client";

import { TAGLINE, TITLE } from "@/lib/desk/story";
import { asset } from "@/lib/basePath";
import { useEffect } from "react";
import { preloadSounds } from "@/lib/desk/sfx";
import { SoundToggle } from "./SoundToggle";
import { DeskOrientationButton } from "./DeskOrientationButton";

interface Props {
  onStart: () => void;
}

// タイトル。スマホは横向きを案内する（/desk 用の DeskOrientationButton。全画面・固定の後に拡大率を 1 に戻す）
export function TitleScreen({ onStart }: Props) {
  // 音を先に読み込む（無いファイルは無音で続行）
  useEffect(() => preloadSounds(), []);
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
      <div className="flex flex-wrap items-center justify-center gap-2">
        <DeskOrientationButton />
        <SoundToggle />
      </div>
    </main>
  );
}
