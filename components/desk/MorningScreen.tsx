"use client";

import { ScrollPanel } from "@/components/ui/ScrollHint";
import type { DayPlan } from "@/lib/desk/days";
import { MORNING, SPEAKER_NAME } from "@/lib/desk/story";
import { Portrait } from "./Portrait";
import { SoundToggle } from "./SoundToggle";

interface Props {
  plan: DayPlan;
  trust: number;
  onOpen: () => void;
}

// 朝の掲示：その日のルール一覧（新しいものに NEW）と主任の一言
export function MorningScreen({ plan, trust, onOpen }: Props) {
  const lines = MORNING[plan.day] ?? [];
  return (
    <main className="grid h-dvh grid-cols-[3fr_2fr] gap-2 p-2">
      <ScrollPanel hint={false} className="rounded-lg border-4 border-[var(--desk-paper-shade)] bg-[var(--desk-paper)] p-3 text-[var(--desk-ink)]">
        <p className="font-pixel text-sm font-bold text-[var(--desk-slate)]">朝の掲示</p>
        <h2 className="font-pixel text-2xl font-bold">{plan.day}日目の確認ルール</h2>
        <ol className="mt-2 flex flex-col gap-1.5">
          {plan.rules.map((r, i) => (
            <li key={r.id} className={`flex gap-2 rounded-md p-2 ${r.isNew ? "bg-[#fff6cc]" : "bg-white/70"}`}>
              <span className="font-pixel text-lg font-bold text-[var(--desk-navy)]">{i + 1}</span>
              <p className="text-base leading-relaxed">
                {r.isNew && <span className="font-pixel mr-1 rounded bg-[var(--desk-red)] px-1 text-[13px] font-bold text-white">NEW</span>}
                {r.text}
              </p>
            </li>
          ))}
        </ol>
        <p className="font-pixel mt-2 text-sm text-[var(--desk-slate)]">
          今日の案件：{plan.practiceFirst ? "練習1件＋" : ""}
          {plan.caseIds.length}件　／　信頼度 {trust}
        </p>
      </ScrollPanel>
      <section className="flex min-h-0 flex-col justify-between gap-2">
        <div className="rounded-lg bg-[var(--desk-wall)] p-2.5 text-[var(--desk-ink)]">
          {lines.map((l, i) => (
            <div key={i} className="flex gap-2">
              <Portrait id={l.speaker} fallback={SPEAKER_NAME[l.speaker][0]} size={48} />
              <div>
                <p className="font-pixel text-[13px] font-bold text-[var(--desk-navy)]">{SPEAKER_NAME[l.speaker]}</p>
                <p className="font-pixel text-base leading-relaxed">{l.text}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="flex justify-end">
          <SoundToggle />
        </div>
        <button
          type="button"
          onClick={onOpen}
          className="font-pixel min-h-12 w-full rounded-md bg-[var(--desk-navy)] text-lg font-bold text-white"
        >
          窓口を開ける →
        </button>
      </section>
    </main>
  );
}
