"use client";

import { motion } from "framer-motion";

interface Props {
  title: string;
  learningPoint: string;
  emoji?: string;
  delay?: number;
  /** 図鑑で未入手を示す */
  locked?: boolean;
}

// 手口カード：learningPoint を「手口図鑑」の1枚として見せる。研究1の LearningCard と同じ役割で、見た目は窓口風に新規
export function TacticCard({ title, learningPoint, emoji = "📇", delay = 0, locked = false }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, rotate: -3 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={{ delay, type: "spring", stiffness: 220, damping: 18 }}
      className={`rounded-lg border-4 p-2.5 ${
        locked
          ? "border-dashed border-[var(--desk-ash)] bg-[var(--desk-paper-shade)]/40 text-[var(--desk-slate)]"
          : "border-[var(--desk-navy)] bg-[var(--desk-paper)] text-[var(--desk-ink)] shadow-[4px_4px_0_var(--desk-ink)]"
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="font-pixel text-[13px] font-bold tracking-widest text-[var(--desk-navy)]">手口カード</span>
        <span className="text-2xl">{locked ? "❔" : emoji}</span>
      </div>
      <p className="font-pixel mt-0.5 text-base font-bold">{locked ? "？？？" : title}</p>
      <p className="mt-1 text-[15px] leading-relaxed">{locked ? "この手口に正解すると手に入る" : learningPoint}</p>
    </motion.div>
  );
}
