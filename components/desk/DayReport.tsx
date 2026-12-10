"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import type { CaseLog } from "@/lib/desk/types";
import { dayReportLine, SPEAKER_NAME } from "@/lib/desk/story";
import { scenarioForCase } from "@/lib/desk/days";
import { playSound } from "@/lib/desk/sfx";
import { Portrait } from "./Portrait";
import { TacticCard } from "./TacticCard";

interface Props {
  day: number;
  /** その日の本番のログ（練習は含めない） */
  logs: CaseLog[];
  trust: number;
  /** その日に新しく獲得したカードの scenarioId */
  newCards: number[];
  isLastDay: boolean;
  onNext: () => void;
  /** 最終日のボタンの文言（研究モードでは研究の流れへ戻る） */
  lastLabel?: string;
  /** 研究2：1日で終わるので「1日目」と書かず、手口カードも出さない（判定の直後の解説メモで同じ「覚えておくこと」を見ているため） */
  study?: boolean;
}

const LINE_MS = 420;

// 終業：黒地に1行ずつ打たれる日次レポート（判定数・見逃し・止めすぎ・信頼度）→ 主任の講評 → 今日の手口カード
export function DayReport({ day, logs, trust, newCards, isLastDay, onNext, lastLabel = "研修の結果へ →", study = false }: Props) {
  const correct = logs.filter((l) => l.correct).length;
  const misses = logs.filter((l) => l.outcome === "miss").length;
  const falseAlarms = logs.filter((l) => l.outcome === "fa").length;
  const delta = logs.reduce((a, l) => a + l.scoreDelta, 0);
  const line = dayReportLine(misses, falseAlarms);
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  const rows: [string, string, boolean?][] = [
    ["判定した件数", `${logs.length}`],
    ["正しかった判定", `${correct}`],
    ["見逃し（詐欺を通した）", `${misses}`, misses > 0],
    ["止めすぎ（本物を止めた）", `${falseAlarms}`, falseAlarms > 0],
    ["信頼度の増減", sign(delta), delta < 0],
    ["現在の信頼度", `${trust}`],
  ];
  const [shown, setShown] = useState(0);
  const total = rows.length + 1; // 最後の1つは講評

  useEffect(() => playSound("dayEnd"), []);
  useEffect(() => {
    if (shown >= total) return;
    const t = setTimeout(() => {
      playSound("dialogue");
      setShown((n) => n + 1);
    }, LINE_MS);
    return () => clearTimeout(t);
  }, [shown, total]);

  const done = shown >= total;
  return (
    <main className="night-screen grid h-dvh grid-cols-[3fr_2fr] gap-3 overflow-hidden p-3" onClick={() => setShown(total)}>
      <section className="flex min-h-0 flex-col">
        <p className="font-pixel text-sm tracking-[0.3em] text-[var(--desk-ash)]">業務終了</p>
        <h2 className="font-pixel text-2xl font-bold">{study ? "今日の記録" : `${day}日目の記録`}</h2>
        <table className="font-pixel mt-2 w-full text-base">
          <tbody>
            {rows.slice(0, shown).map(([k, v, bad]) => (
              <tr key={k} className="border-b border-dotted border-[var(--desk-shadow)]">
                <td className="py-0.5">{k}</td>
                <td className={`py-0.5 text-right ${bad ? "text-[#f0a09a]" : ""}`}>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown >= total && !study && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 flex gap-2">
            <Portrait id={line.speaker} fallback={SPEAKER_NAME[line.speaker][0]} size={48} />
            <p className="font-pixel text-base leading-relaxed">
              <span className="text-[13px] text-[var(--desk-ash)]">{SPEAKER_NAME[line.speaker]}　</span>
              {line.text}
            </p>
          </motion.div>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (done) onNext();
            else setShown(total);
          }}
          className="font-pixel mt-auto min-h-12 w-full rounded-sm border-2 border-[var(--desk-paper)] text-lg font-bold"
        >
          {!done ? "▼ 続き" : isLastDay ? lastLabel : `${day + 1}日目へ →`}
        </button>
      </section>
      {/* 研究2：手口カードの代わりに、右側（画面の残り）へ主任の講評を大きく出す。画面全体を横に使う配置は /desk と同じ */}
      {study && (
        <section className="flex min-h-0 flex-col justify-center">
          {shown >= total && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-start gap-2 rounded-sm border-2 border-[var(--desk-shadow)] p-3">
              <Portrait id={line.speaker} fallback={SPEAKER_NAME[line.speaker][0]} size={72} />
              <p className="font-pixel text-lg leading-relaxed">
                <span className="text-[14px] text-[var(--desk-ash)]">{SPEAKER_NAME[line.speaker]}　</span>
                {line.text}
              </p>
            </motion.div>
          )}
        </section>
      )}
      {!study && (
      <section className="scroll-contain min-h-0 overflow-y-auto">
        <p className="font-pixel mb-1.5 text-sm font-bold text-[var(--desk-ash)]">今日獲得した手口カード（{newCards.length}枚）</p>
        {newCards.length === 0 ? (
          <p className="font-pixel text-base text-[var(--desk-paper-shade)]">今日は新しいカードはなし。正解すると手に入る。</p>
        ) : (
          done && (
            <div className="flex flex-col gap-2">
              {newCards.map((id, i) => {
                const sc = scenarioForCase(id);
                return <TacticCard key={id} title={sc.title} learningPoint={sc.learningPoint} emoji={sc.cardEmoji} delay={0.15 * i} />;
              })}
            </div>
          )
        )}
      </section>
      )}
    </main>
  );
}
