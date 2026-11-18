"use client";

import { ENDINGS } from "@/lib/desk/story";
import { decideEnding } from "@/lib/desk/scoring";
import { Dialogue } from "./Dialogue";
import { useEffect } from "react";
import { playSound } from "@/lib/desk/sfx";

interface Props {
  trust: number;
  onDone: () => void;
}

// 結末：終了時の信頼度で3通り（閾値は scoring.ts）
export function EndingScreen({ trust, onDone }: Props) {
  const ending = ENDINGS[decideEnding(trust)];
  useEffect(() => playSound("ending"), []);
  return (
    <main className="night-screen flex h-dvh flex-col p-3">
      <div className="mb-2 text-center">
        <p className="font-pixel text-sm text-[var(--desk-ash)]">3日間の研修を終えて</p>
        <h2 className="font-pixel text-3xl font-bold">{ending.title}</h2>
        <p className="font-pixel text-base text-[var(--desk-paper-shade)]">最終の信頼度 {trust}</p>
      </div>
      <div className="min-h-0 flex-1">
        <Dialogue lines={ending.lines} onDone={() => onDone()} doneLabel="最終結果へ" />
      </div>
    </main>
  );
}
