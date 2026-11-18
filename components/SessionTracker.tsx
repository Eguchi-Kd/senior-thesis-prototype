"use client";

import { useEffect } from "react";
import { useGameStore } from "@/store/gameStore";
import { saveSnapshot } from "@/lib/logger";

// 全ページ共通：画面の非表示/再表示を記録し、非表示になった時点の状態を保存する（途中離脱の備え）
export function SessionTracker() {
  useEffect(() => {
    // 照合型ゲーム（/desk）は研究1とは別の記録を使う。研究1の非表示記録・保存は動かさない
    // （テストモードの端末が /desk を開いたときに、研究1へ空の記録が送られるのを防ぐ）
    if (window.location.pathname.includes("/desk")) return;
    const onVisibility = () => {
      const { markHidden, markVisible } = useGameStore.getState();
      if (document.visibilityState === "hidden") {
        markHidden();
        void saveSnapshot();
      } else {
        markVisible();
      }
    };
    const onPageHide = () => {
      useGameStore.getState().markHidden();
      void saveSnapshot();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, []);
  return null;
}
