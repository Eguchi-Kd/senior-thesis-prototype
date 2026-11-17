"use client";

import { useEffect, useState } from "react";
import { SPEAKER_NAME, type Line } from "@/lib/desk/story";
import { Portrait } from "./Portrait";
import { playSound } from "@/lib/desk/sfx";

interface Props {
  lines: Line[];
  /** 全部読み終えた／スキップしたときに呼ぶ */
  onDone: (skipped: boolean) => void;
  /** 進むボタンの文言（最後の行） */
  doneLabel?: string;
}

const CHARS_PER_TICK = 2;
const TICK_MS = 28;

// 会話（タイプライタ表示）。タップで全文表示→次の行。「スキップ」でいつでも終えられる
export function Dialogue({ lines, onDone, doneLabel = "はじめる" }: Props) {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(0);
  const line = lines[index];
  const full = line ? line.text.length : 0;
  const finished = shown >= full;

  useEffect(() => {
    setShown(0);
  }, [index]);

  useEffect(() => {
    if (finished) return;
    const t = setTimeout(() => setShown((n) => Math.min(full, n + CHARS_PER_TICK)), TICK_MS);
    return () => clearTimeout(t);
  }, [shown, finished, full]);

  if (!line) return null;
  const last = index === lines.length - 1;
  const advance = () => {
    if (!finished) return setShown(full);
    if (last) onDone(false);
    else {
      playSound("dialogue");
      setIndex(index + 1);
    }
  };

  return (
    <div className="flex h-full flex-col justify-end">
      <div className="rounded-lg border-4 border-[var(--desk-paper-shade)] bg-[var(--desk-paper)] p-3 text-[var(--desk-ink)]">
        <div className="flex gap-3">
          <Portrait id={line.speaker} fallback={SPEAKER_NAME[line.speaker][0]} />
          <div className="min-w-0 flex-1">
            <p className="font-pixel text-sm font-bold text-[var(--desk-navy)]">{SPEAKER_NAME[line.speaker]}</p>
            <p className="font-pixel min-h-[3.2em] text-lg leading-relaxed" aria-live="polite">
              {line.text.slice(0, shown)}
              {!finished && <span className="animate-pulse">▌</span>}
            </p>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <button type="button" onClick={() => onDone(true)} className="font-pixel min-h-11 px-3 text-base text-[var(--desk-slate)]">
            スキップ ≫
          </button>
          <span className="font-pixel text-sm text-[var(--desk-slate)]">
            {index + 1} / {lines.length}
          </span>
          <button
            type="button"
            onClick={advance}
            className="font-pixel min-h-11 rounded-md bg-[var(--desk-navy)] px-4 text-base font-bold text-white"
          >
            {!finished ? "▼" : last ? `${doneLabel} →` : "次へ ▶"}
          </button>
        </div>
      </div>
    </div>
  );
}
