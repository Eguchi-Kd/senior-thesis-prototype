"use client";

import { useEffect, useState } from "react";
import type { DeskSession } from "@/lib/desk/types";
import { downloadSessionJson } from "@/lib/desk/logExport";
import { soundStatus } from "@/lib/desk/sfx";

interface Props {
  session: DeskSession;
  phase: string;
}

// ?debug=1 のときだけ出す小さなパネル。現在のフェーズ・信頼度・記録済み件数と、ログの JSON ダウンロード。
// 研究者の動作確認用で、参加者には出さない
/** 画面の拡大率・大きさ・全画面かどうか（横向きボタンの後に拡大率が 1 に戻ったかを実機で確かめる用） */
function useViewportInfo(): string {
  const [info, setInfo] = useState("");
  useEffect(() => {
    const update = () => {
      const s = window.visualViewport?.scale;
      setInfo(`scale ${s === undefined ? "?" : s.toFixed(2)} / ${window.innerWidth}×${window.innerHeight} / ${document.fullscreenElement ? "全画面" : "通常"}`);
    };
    update();
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    document.addEventListener("fullscreenchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
      document.removeEventListener("fullscreenchange", update);
    };
  }, []);
  return info;
}

export function DebugLogPanel({ session, phase }: Props) {
  const [open, setOpen] = useState(false);
  const viewport = useViewportInfo();
  const last = session.cases[session.cases.length - 1];
  return (
    <div className="pointer-events-auto fixed left-1/2 top-0 z-[300] -translate-x-1/2 text-[12px] leading-tight text-white">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="rounded-b bg-black/70 px-2 py-0.5 font-mono"
        aria-expanded={open}
      >
        debug {phase} / 信頼度 {session.trust} / {session.cases.length}件 / {viewport}
      </button>
      {open && (
        <div className="mt-1 w-72 rounded bg-black/85 p-2 font-mono">
          <p>session {session.sessionId}</p>
          <p>version {session.deskVersion}</p>
          <p>days(ms) {session.dayDurationsMs.join(", ") || "-"}</p>
          {last && (
            <p>
              last S{last.scenarioId} {last.decision} c{last.confidence} {last.correct ? "OK" : "NG"} kp={String(last.keyPairCompared)} rt={last.rtMs}ms
            </p>
          )}
          {/* 音の読み込み状況（public/desk/sfx/ に置いたファイルが読めたか） */}
          <p className="mt-1">音：</p>
          <ul className="grid grid-cols-2">
            {Object.entries(soundStatus()).map(([name, st]) => (
              <li key={name} className={st === "loaded" ? "text-green-300" : st === "missing" ? "text-red-300" : "text-gray-400"}>
                {name} {st === "loaded" ? "○" : st === "missing" ? "×" : "…"}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => downloadSessionJson(session)}
            className="mt-1 w-full rounded border border-[var(--desk-yellow)] px-2 py-1 text-[var(--desk-yellow)]"
          >
            ログをダウンロード（JSON）
          </button>
        </div>
      )}
    </div>
  );
}
