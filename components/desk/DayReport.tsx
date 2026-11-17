"use client";

import { ScrollPanel } from "@/components/ui/ScrollHint";
import type { CaseLog } from "@/lib/desk/types";
import { dayReportLine, SPEAKER_NAME } from "@/lib/desk/story";
import { scenarioForCase } from "@/lib/desk/days";
import { Portrait } from "./Portrait";
import { TacticCard } from "./TacticCard";
import { useEffect } from "react";
import { playSound } from "@/lib/desk/sfx";

interface Props {
  day: number;
  /** その日の本番のログ（練習は含めない） */
  logs: CaseLog[];
  trust: number;
  /** その日に新しく獲得したカードの scenarioId */
  newCards: number[];
  isLastDay: boolean;
  onNext: () => void;
}

// 日次レポート：件数・正解数・信頼度の増減・見逃し/止めすぎ・獲得カード・主任の講評
export function DayReport({ day, logs, trust, newCards, isLastDay, onNext }: Props) {
  const correct = logs.filter((l) => l.correct).length;
  const misses = logs.filter((l) => l.outcome === "miss").length;
  const falseAlarms = logs.filter((l) => l.outcome === "fa").length;
  const delta = logs.reduce((a, l) => a + l.scoreDelta, 0);
  const line = dayReportLine(misses, falseAlarms);
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  useEffect(() => playSound("dayEnd"), []);

  return (
    <main className="grid h-dvh grid-cols-[2fr_3fr] gap-2 p-2">
      <section className="flex min-h-0 flex-col gap-2">
        <div className="rounded-lg border-4 border-[var(--desk-paper-shade)] bg-[var(--desk-paper)] p-3 text-[var(--desk-ink)]">
          <p className="font-pixel text-sm font-bold text-[var(--desk-slate)]">日次レポート</p>
          <h2 className="font-pixel text-2xl font-bold">{day}日目 おわり</h2>
          <table className="font-pixel mt-1 w-full text-base">
            <tbody>
              <tr>
                <td>判定</td>
                <td className="text-right">
                  {correct} / {logs.length} 正解
                </td>
              </tr>
              <tr>
                <td>見逃し</td>
                <td className="text-right">{misses}</td>
              </tr>
              <tr>
                <td>止めすぎ</td>
                <td className="text-right">{falseAlarms}</td>
              </tr>
              <tr className="border-t border-[var(--desk-paper-shade)]">
                <td>信頼度</td>
                <td className="text-right font-bold">
                  {sign(delta)} → {trust}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="flex gap-2 rounded-lg bg-[var(--desk-wall)] p-2.5 text-[var(--desk-ink)]">
          <Portrait id={line.speaker} fallback={SPEAKER_NAME[line.speaker][0]} size={48} />
          <div>
            <p className="font-pixel text-[13px] font-bold text-[var(--desk-navy)]">{SPEAKER_NAME[line.speaker]}</p>
            <p className="font-pixel text-base leading-relaxed">{line.text}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onNext}
          className="font-pixel mt-auto min-h-12 w-full rounded-md bg-[var(--desk-navy)] text-lg font-bold text-white"
        >
          {isLastDay ? "研修の結果へ →" : `${day + 1}日目へ →`}
        </button>
      </section>
      <ScrollPanel hint={false} className="min-h-0 rounded-lg bg-[var(--desk-wood-dark)] p-2.5">
        <p className="font-pixel mb-1.5 text-sm font-bold text-[var(--desk-paper-shade)]">今日獲得した手口カード（{newCards.length}枚）</p>
        {newCards.length === 0 ? (
          <p className="font-pixel text-base">今日は新しいカードはなし。正解すると手に入る。</p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {newCards.map((id, i) => {
              const sc = scenarioForCase(id);
              return <TacticCard key={id} title={sc.title} learningPoint={sc.learningPoint} emoji={sc.cardEmoji} delay={0.15 * i} />;
            })}
          </div>
        )}
      </ScrollPanel>
    </main>
  );
}
