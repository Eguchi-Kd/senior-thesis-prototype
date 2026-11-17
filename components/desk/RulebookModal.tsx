"use client";

import type { DayPlan } from "@/lib/desk/days";
import { Modal } from "./Modal";

interface Props {
  rules: DayPlan["rules"];
  onClose: () => void;
}

// ルールブック：その日までに有効な確認ルール。新しいものに NEW を付ける
export function RulebookModal({ rules, onClose }: Props) {
  return (
    <Modal title="確認ルール" onClose={onClose}>
      <ol className="flex flex-col gap-2">
        {rules.map((r, i) => (
          <li key={r.id} className="flex gap-2 rounded-md bg-white/70 p-2">
            <span className="font-pixel text-lg font-bold text-[var(--desk-navy)]">{i + 1}</span>
            <p className="text-base leading-relaxed">
              {r.isNew && <span className="font-pixel mr-1 rounded bg-[var(--desk-red)] px-1 text-[13px] font-bold text-white">NEW</span>}
              {r.text}
            </p>
          </li>
        ))}
      </ol>
    </Modal>
  );
}
