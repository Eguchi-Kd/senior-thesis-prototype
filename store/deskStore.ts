import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import { buildDayPlans, DEFAULT_CASE_ORDER, type DayPlan } from "@/lib/desk/days";
import { INITIAL_TRUST } from "@/lib/desk/scoring";
import type { CaseLog, DeskSession } from "@/lib/desk/types";
import { DESK_SCHEMA_VERSION, DESK_VERSION } from "@/lib/desk/version";

// 照合型ゲーム（/desk）のセッション状態。研究1の gameStore とは完全に別にする。
// sessionStorage に保存して再読み込みからの再開に対応する。Firestore には書き込まない。

export type DeskPhase = "title" | "intro" | "morning" | "case" | "feedback" | "dayReport" | "ending" | "final";

export interface DeskState {
  sessionId: string;
  deskVersion: string;
  schemaVersion: number;
  startedAt: number;
  endedAt: number | null;
  device: string;
  phase: DeskPhase;
  /** 案件の並び（研究2の条件割り当てで差し替える） */
  caseOrder: number[];
  /** 0 始まりの日の添字 */
  dayIndex: number;
  /** その日の何件目か（0 始まり、練習を含まない） */
  caseIndex: number;
  practiceDone: boolean;
  trust: number;
  logs: CaseLog[];
  /** 判定後の画面で表示するログ */
  lastLog: CaseLog | null;
  /** 獲得した手口カード（scenarioId） */
  cards: number[];
  dayStartedAt: number | null;
  dayDurationsMs: number[];
  /** 導入をスキップしたか */
  introSkipped: boolean;
  /** 研究2の研究モード（/study から開始）。ルールを3つとも最初から出し、結末の代わりに研究の流れへ戻る */
  studyMode: boolean;

  start: () => void;
  /** 研究モードで始める（導入から。案件の並びは研究の組で決まる） */
  startStudy: (caseOrder: number[]) => void;
  finishIntro: (skipped: boolean) => void;
  openDesk: () => void;
  recordCase: (log: CaseLog) => void;
  /** 直前の案件ログに後から分かる値（解説メモを読んだ時間など）を書き足す */
  annotateLastLog: (patch: Partial<CaseLog>) => void;
  nextAfterFeedback: () => void;
  nextDay: () => void;
  finishEnding: () => void;
  /** ?debug=1 の信頼度上書き（結末の確認用） */
  setTrust: (trust: number) => void;
  reset: () => void;
}

const generateSessionId = () => `desk_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

const initialState = () => ({
  sessionId: generateSessionId(),
  deskVersion: DESK_VERSION,
  schemaVersion: DESK_SCHEMA_VERSION,
  startedAt: Date.now(),
  endedAt: null as number | null,
  device: typeof navigator === "undefined" ? "" : navigator.userAgent,
  phase: "title" as DeskPhase,
  caseOrder: DEFAULT_CASE_ORDER,
  dayIndex: 0,
  caseIndex: 0,
  practiceDone: false,
  trust: INITIAL_TRUST,
  logs: [] as CaseLog[],
  lastLog: null as CaseLog | null,
  cards: [] as number[],
  dayStartedAt: null as number | null,
  dayDurationsMs: [] as number[],
  introSkipped: false,
  studyMode: false,
});

// サーバー（静的書き出し時）では何も保存しないダミーストレージ
const noopStorage: StateStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

// 保存領域が使えない・満杯でもゲームを止めず、メモリ上だけで続行する
const safeSessionStorage: StateStorage = {
  getItem: (k) => {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k, v) => {
    try {
      sessionStorage.setItem(k, v);
    } catch {
      /* 保存できなくても続行 */
    }
  },
  removeItem: (k) => {
    try {
      sessionStorage.removeItem(k);
    } catch {
      /* 同上 */
    }
  },
};

export const useDeskStore = create<DeskState>()(
  persist(
    (set, get) => ({
      ...initialState(),

      start: () => set({ ...initialState(), phase: "intro", startedAt: Date.now() }),

      startStudy: (caseOrder) => set({ ...initialState(), phase: "intro", startedAt: Date.now(), caseOrder, studyMode: true }),

      finishIntro: (skipped) => set({ phase: "morning", introSkipped: skipped, dayStartedAt: Date.now() }),

      openDesk: () => set({ phase: "case" }),

      recordCase: (log) => {
        const s = get();
        const cards = log.correct && !s.cards.includes(log.scenarioId) ? [...s.cards, log.scenarioId] : s.cards;
        set({ logs: [...s.logs, log], lastLog: log, trust: s.trust + log.scoreDelta, cards, phase: "feedback" });
      },

      annotateLastLog: (patch) => {
        const s = get();
        if (s.logs.length === 0) return;
        const logs = [...s.logs];
        logs[logs.length - 1] = { ...logs[logs.length - 1], ...patch };
        set({ logs, lastLog: s.lastLog ? { ...s.lastLog, ...patch } : null });
      },

      nextAfterFeedback: () => {
        const s = get();
        const plans = buildDayPlans(s.caseOrder, s.studyMode);
        const plan = plans[s.dayIndex];
        if (!s.practiceDone && plan?.practiceFirst) {
          set({ practiceDone: true, phase: "case", lastLog: null });
          return;
        }
        const next = s.caseIndex + 1;
        if (plan && next < plan.caseIds.length) {
          set({ caseIndex: next, phase: "case", lastLog: null });
        } else {
          set({ phase: "dayReport", lastLog: null });
        }
      },

      nextDay: () => {
        const s = get();
        const plans = buildDayPlans(s.caseOrder, s.studyMode);
        const duration = s.dayStartedAt === null ? 0 : Date.now() - s.dayStartedAt;
        const dayDurationsMs = [...s.dayDurationsMs, duration];
        const nextIndex = s.dayIndex + 1;
        if (nextIndex < plans.length) {
          set({ dayIndex: nextIndex, caseIndex: 0, dayStartedAt: Date.now(), dayDurationsMs, phase: "morning" });
        } else {
          set({ dayDurationsMs, phase: "ending", endedAt: Date.now() });
        }
      },

      finishEnding: () => set({ phase: "final" }),

      setTrust: (trust) => set({ trust }),

      reset: () => set({ ...initialState() }),
    }),
    {
      name: "scamDetective.desk",
      storage: createJSONStorage(() => (typeof window !== "undefined" ? safeSessionStorage : noopStorage)),
    },
  ),
);

/** 現在の日の構成 */
export function currentDayPlan(s: Pick<DeskState, "caseOrder" | "dayIndex" | "studyMode">): DayPlan | undefined {
  return buildDayPlans(s.caseOrder, s.studyMode)[s.dayIndex];
}

/** いま開くべき案件の scenarioId（練習は 0）。案件フェーズ以外では null */
export function currentScenarioId(s: Pick<DeskState, "caseOrder" | "dayIndex" | "caseIndex" | "practiceDone" | "phase" | "studyMode">): number | null {
  if (s.phase !== "case") return null;
  const plan = currentDayPlan(s);
  if (!plan) return null;
  if (plan.practiceFirst && !s.practiceDone) return 0;
  return plan.caseIds[s.caseIndex] ?? null;
}

/** 通し番号（練習を含まない、1始まり）。練習は 0 */
export function currentOrder(s: Pick<DeskState, "caseOrder" | "dayIndex" | "caseIndex" | "practiceDone" | "phase" | "studyMode">): number {
  if (currentScenarioId(s) === 0) return 0;
  const plans = buildDayPlans(s.caseOrder);
  let n = 0;
  for (let d = 0; d < s.dayIndex; d++) n += plans[d]?.caseIds.length ?? 0;
  return n + s.caseIndex + 1;
}

/** ログ出力用のセッション */
export function toDeskSession(s: DeskState): DeskSession {
  return {
    sessionId: s.sessionId,
    variant: "desk",
    deskVersion: s.deskVersion,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    dayDurationsMs: s.dayDurationsMs,
    device: s.device,
    trust: s.trust,
    cases: s.logs,
  };
}
