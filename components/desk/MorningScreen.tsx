"use client";

import { motion } from "framer-motion";
import type { DayPlan } from "@/lib/desk/days";
import { MORNING, MORNING_STUDY, SPEAKER_NAME } from "@/lib/desk/story";
import { Portrait } from "./Portrait";
import { SoundToggle } from "./SoundToggle";

interface Props {
  plan: DayPlan;
  trust: number;
  onOpen: () => void;
}

// 朝：「窓口だより」という新聞風の紙が机に落ちてくる。見出しは日付と今日の確認ルール（NEW を強調）、主任の一言
export function MorningScreen({ plan, trust, onOpen }: Props) {
  const lines = plan.allRules ? MORNING_STUDY : (MORNING[plan.day] ?? []);
  const newRule = plan.rules.find((r) => r.isNew);
  const oldRules = plan.rules.filter((r) => !r.isNew);
  return (
    <main className="desk-surface flex h-dvh items-center justify-center gap-3 overflow-hidden p-2">
      <motion.article
        initial={{ y: -420, rotate: -9, opacity: 0.6 }}
        animate={{ y: 0, rotate: -1.5, opacity: 1 }}
        transition={{ type: "spring", stiffness: 140, damping: 16 }}
        className="desk-paper flex max-h-full w-[min(62%,560px)] flex-col overflow-y-auto bg-[#ece6d2] p-3 text-[var(--desk-ink)]"
      >
        <header className="border-b-4 border-double border-[var(--desk-ink)] pb-1 text-center">
          <p className="font-pixel text-[12px] tracking-[0.4em] text-[var(--desk-slate)]">スマホ相談窓口　職員向け</p>
          <h1 className="font-pixel text-3xl font-bold tracking-widest">窓口だより</h1>
          <p className="font-pixel text-[13px]">{plan.allRules ? "本日" : `研修 ${plan.day} 日目`}　／　今日の案件 {plan.practiceFirst ? "練習1件＋" : ""}{plan.caseIds.length}件</p>
        </header>
        {newRule && (
          <section className="mt-2">
            <p className="font-pixel inline-block bg-[var(--desk-red)] px-1.5 text-[13px] font-bold text-white">本日から追加</p>
            <h2 className="font-pixel mt-1 text-xl font-bold leading-snug">{newRule.text}</h2>
          </section>
        )}
        {oldRules.length > 0 && (
          <section className="mt-2 border-t border-[var(--desk-ash)] pt-1">
            <p className="font-pixel text-[13px] font-bold text-[var(--desk-slate)]">{newRule ? "引き続き守ること" : "今日の確認ルール"}</p>
            <ul className="mt-0.5 list-disc pl-5 text-[15px] leading-snug">
              {oldRules.map((r) => (
                <li key={r.id}>{r.text}</li>
              ))}
            </ul>
          </section>
        )}
        {lines.length > 0 && (
          <section className="mt-2 flex gap-2 border-t border-[var(--desk-ash)] pt-1.5">
            <Portrait id={lines[0].speaker} fallback={SPEAKER_NAME[lines[0].speaker][0]} size={48} />
            <p className="text-[15px] leading-snug">
              <span className="font-pixel text-[13px] font-bold text-[var(--desk-slate)]">{SPEAKER_NAME[lines[0].speaker]}より　</span>
              {lines[0].text}
            </p>
          </section>
        )}
      </motion.article>
      <aside className="flex w-[min(30%,240px)] flex-col items-stretch gap-2">
        <p className="font-pixel text-center text-base text-[var(--desk-paper-shade)]">
          信頼度 <span className="text-2xl font-bold text-[var(--desk-paper)]">{trust}</span>
        </p>
        {/* 研究2（研究モード）では出さない：効果音の素材がまだ無く（public/desk/sfx が空）、押しても何も変わらないため */}
        {!plan.allRules && <SoundToggle />}
        <motion.button
          type="button"
          onClick={onOpen}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="font-pixel speaker-ready min-h-12 rounded-sm border-4 border-[var(--desk-ink)] bg-[var(--desk-yellow)] text-lg font-bold text-[var(--desk-ink)]"
        >
          窓口を開ける →
        </motion.button>
      </aside>
    </main>
  );
}
