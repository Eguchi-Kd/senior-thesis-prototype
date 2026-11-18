"use client";

import { INTRO } from "@/lib/desk/story";
import { Dialogue } from "./Dialogue";

interface Props {
  onDone: (skipped: boolean) => void;
}

// 導入：主任の挨拶3コマ（スキップ可）
export function IntroScreen({ onDone }: Props) {
  return (
    <main className="night-screen h-dvh p-3">
      <Dialogue lines={INTRO} onDone={onDone} doneLabel="1日目へ" />
    </main>
  );
}
