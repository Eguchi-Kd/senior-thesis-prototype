"use client";

import { Modal } from "./Modal";

interface Props {
  hint: string;
  /** 信頼度の減点（表示用。値は scoring.ts から渡す） */
  penalty: number;
  onClose: () => void;
}

// ヒント：シナリオの hint をそのまま表示する（見る場所だけを示す。答えは言わない）
export function HintModal({ hint, penalty, onClose }: Props) {
  return (
    <Modal title="💡 ヒント" onClose={onClose}>
      <p className="text-base leading-relaxed">{hint}</p>
      <p className="font-pixel mt-2 text-sm text-[var(--desk-slate)]">ヒントを使ったので信頼度 {penalty}</p>
    </Modal>
  );
}
