"use client";

import { ScrollPanel } from "@/components/ui/ScrollHint";
import { allScenarios } from "@/lib/scenarios";
import type { CaseLog, DeskSession } from "@/lib/desk/types";
import { downloadSessionJson } from "@/lib/desk/logExport";
import { TacticCard } from "./TacticCard";

interface Props {
  logs: CaseLog[];
  trust: number;
  cards: number[];
  session: DeskSession;
  debug: boolean;
  onRestart: () => void;
}

// 最終結果：3日間の合計、詐欺/安全それぞれの正答数、手口図鑑。?debug=1 のときだけログの JSON ダウンロード
export function FinalResult({ logs, trust, cards, session, debug, onRestart }: Props) {
  const fraud = allScenarios.filter((s) => s.isFraud).map((s) => s.id);
  const safe = allScenarios.filter((s) => !s.isFraud).map((s) => s.id);
  const correctOf = (ids: number[]) => logs.filter((l) => ids.includes(l.scenarioId) && l.correct).length;
  const playedOf = (ids: number[]) => logs.filter((l) => ids.includes(l.scenarioId)).length;
  const totalMinutes = session.endedAt ? Math.round((session.endedAt - session.startedAt) / 6000) / 10 : null;

  return (
    <main className="desk-surface grid h-dvh grid-cols-[2fr_3fr] gap-2 p-2">
      <section className="flex min-h-0 flex-col gap-2">
        <div className="rounded-lg border-4 border-[var(--desk-paper-shade)] bg-[var(--desk-paper)] p-3 text-[var(--desk-ink)]">
          <h2 className="font-pixel text-2xl font-bold">最終結果</h2>
          <table className="font-pixel mt-1 w-full text-base">
            <tbody>
              <tr>
                <td>詐欺を止めた</td>
                <td className="text-right">
                  {correctOf(fraud)} / {playedOf(fraud)}
                </td>
              </tr>
              <tr>
                <td>本物を通した</td>
                <td className="text-right">
                  {correctOf(safe)} / {playedOf(safe)}
                </td>
              </tr>
              <tr className="border-t border-[var(--desk-paper-shade)]">
                <td>最終の信頼度</td>
                <td className="text-right font-bold">{trust}</td>
              </tr>
              {totalMinutes !== null && (
                <tr>
                  <td>所要時間</td>
                  <td className="text-right">{totalMinutes} 分</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {debug && (
          <button
            type="button"
            onClick={() => downloadSessionJson(session)}
            className="font-pixel min-h-11 w-full rounded-md border-2 border-[var(--desk-yellow)] bg-transparent text-base font-bold text-[var(--desk-yellow)]"
          >
            ログをダウンロード（JSON・{logs.length}件）
          </button>
        )}
        <button
          type="button"
          onClick={onRestart}
          className="font-pixel mt-auto min-h-12 w-full rounded-md bg-[var(--desk-navy)] text-lg font-bold text-white"
        >
          タイトルへ
        </button>
      </section>
      <ScrollPanel hint={false} className="min-h-0 rounded-lg bg-[var(--desk-wood-dark)] p-2.5">
        <p className="font-pixel mb-1.5 text-sm font-bold text-[var(--desk-paper-shade)]">
          手口図鑑（{cards.length} / {allScenarios.length}）
        </p>
        <div className="grid grid-cols-2 gap-2">
          {allScenarios.map((s, i) => (
            <TacticCard key={s.id} title={s.title} learningPoint={s.learningPoint} emoji={s.cardEmoji} locked={!cards.includes(s.id)} delay={0.08 * i} />
          ))}
        </div>
      </ScrollPanel>
    </main>
  );
}
