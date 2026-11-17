"use client";

import type { ReactNode } from "react";
import { ScrollPanel } from "@/components/ui/ScrollHint";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

// 案件画面の上に出す小さなダイアログ（ルールブック・ヒント）。背景をタップしても閉じる
export function Modal({ title, onClose, children }: Props) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/50 p-3" onClick={onClose}>
      <div
        role="dialog"
        aria-label={title}
        className="w-full max-w-lg rounded-xl border-4 border-[var(--desk-paper-shade)] bg-[var(--desk-paper)] text-[var(--desk-ink)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-2 border-[var(--desk-paper-shade)] px-3 py-1.5">
          <p className="font-pixel text-lg font-bold">{title}</p>
          <button type="button" onClick={onClose} className="font-pixel min-h-11 px-3 text-base">
            閉じる
          </button>
        </div>
        <ScrollPanel hint={false} className="max-h-[60dvh] p-3">
          {children}
        </ScrollPanel>
      </div>
    </div>
  );
}
