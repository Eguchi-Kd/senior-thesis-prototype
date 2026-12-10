import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import type { RatingQuizResult } from "@/components/ui/RatingQuizRunner";
import { blocksFor, conditionForTactic, type Group, type LearnKind, type SetId, type TestPhase } from "@/lib/research2/design";
import { generateParticipantCode, twinAssignment, twinSideFor } from "@/lib/research2/assignment";
import type { AssignMethod, GroupAssignment } from "@/lib/research2/groupAssign";
import { STUDY2_CONTENT_VERSION, STUDY2_SCHEMA_VERSION } from "@/lib/research2/version";
import type { Tactic } from "@/lib/research2/types";
import type { CaseLog } from "@/lib/desk/types";
import { diagnosePlayStyle, type PlayStyleResult } from "@/lib/research2/playStyle";

// 研究2（/study）の状態。研究1の gameStore・/desk の deskStore とは混ぜない（ゲームの中身は deskStore の研究モードで動かし、案件ログをここへ写す）。
// sessionStorage に保存して、再読み込みから続きを再開する。流れは docs/研究2_テスト組み込み計画_試行版.md §1。

export type Study2Phase = "consent" | "preIntro" | "pre" | "block" | "tlx" | "postIntro" | "post" | "survey" | "done";

/** テスト1問の記録（RatingQuizRunner の結果に、段階・学習条件・双子の側を足したもの） */
export interface Study2Answer extends RatingQuizResult {
  phase: TestPhase;
  condition: LearnKind;
  twinSide: "a" | "b";
  answeredAt: number;
}

/** NASA-TLX 素点（0〜20 の21段階） */
export interface TlxRecord {
  block: number;
  kind: LearnKind;
  set: SetId;
  mental: number;
  physical: number;
  temporal: number;
  performance: number;
  effort: number;
  frustration: number;
  at: number;
}

/** 資料のページを見ていた記録（同じページを何度見てもよい。1回ごとに1行） */
export interface MaterialView {
  /** 0＝説明と確認ルール、1〜＝事例（scenarioId を併記） */
  page: number;
  scenarioId: number | null;
  enteredAt: number;
  viewMs: number;
}

/** ゲームのブロックの記録（案件ログは deskStore から写す） */
export interface GameBlockRecord {
  set: SetId;
  deskSessionId: string;
  startedAt: number;
  endedAt: number;
  introSkipped: boolean;
  dayDurationsMs: number[];
  trust: number;
  cases: CaseLog[];
}

export interface MaterialBlockRecord {
  set: SetId;
  startedAt: number;
  endedAt: number;
  views: MaterialView[];
}

export interface Study2Survey {
  gameEnjoy: number;
  gameUnderstand: number;
  materialEnjoy: number;
  materialUnderstand: number;
  preference: "game" | "material" | "either";
  comment: string;
  at: number;
}

export interface Study2State {
  sessionId: string;
  participantCode: string;
  group: Group | null;
  /** カウンタから受け取った番号（0 始まり。lib/research2/groupAssign.ts）。カウンタを使わなかったときは null */
  assignSlot: number | null;
  /** グループの決め方：counter＝来た順、fallback＝通信できずランダム、manual＝URL で指定（試験用） */
  assignMethod: AssignMethod | null;
  assignedAt: number | null;
  testRun: boolean;
  contentVersion: string;
  schemaVersion: number;
  startedAt: number;
  device: { userAgent: string; screenW: number; screenH: number; viewportW: number; viewportH: number; dpr: number } | null;
  phase: Study2Phase;
  /** 学習ブロックの添字（0 / 1）。block と tlx のときに使う */
  blockIndex: number;
  /** ゲームのブロックを始めたか（再読み込みで deskStore を作り直さないため） */
  gameStarted: boolean;
  consent: { agreed: boolean; at: number | null };
  /** 各段階に入った時刻（キー：段階名。block・tlx は添字つき） */
  phaseTimes: Record<string, number>;
  twinAssignment: Record<string, "a" | "b">;
  preTest: Study2Answer[];
  postTest: Study2Answer[];
  gameBlock: GameBlockRecord | null;
  /** ゲームのブロックの途中の案件ログ（1件判定するごとに写して保存する。ゲームの途中でやめた人の記録を残すため。保存形式 4〜） */
  gameCasesSoFar: CaseLog[];
  materialBlock: MaterialBlockRecord | null;
  /** 資料のブロックの途中の記録（再読み込みに備えて逐次保存） */
  materialViews: MaterialView[];
  materialStartedAt: number | null;
  tlx: TlxRecord[];
  survey: Study2Survey | null;
  hiddenCount: number;
  hiddenTotalMs: number;
  completed: boolean;
  /** 最初の送信がサーバーに届いたか（firstSavedAt を付けるのは届くまで） */
  firstSaved: boolean;
  /** 研修修了で見せたタイプ診断（ゲームでの調べ方だけから判定。正誤は使わない）。ゲームを飛ばしたときは null */
  playStyle: PlayStyleResult | null;

  markFirstSaved: () => void;
  /**
   * 始める。manualGroup が null なら自動割付（同意のときに applyAssignment で決める）。
   * 番号があれば URL で指定したグループで始める（試験用）。どちらも既に始めていれば何もしない＝再開
   */
  init: (manualGroup: Group | null, testRun: boolean) => void;
  /** 自動割付の結果を反映し、参加者コードと双子の割付を作る（既に割り付けていれば何もしない） */
  applyAssignment: (a: GroupAssignment) => void;
  agree: () => void;
  /** 次の段階へ進む（block→tlx→次の block…の順番はここで決める） */
  advance: () => void;
  /**
   * いまの段階が from（block・tlx では添字も一致）のときだけ1回進む。
   * 完了の通知が2回届いた・ボタンを連打した、などで段階を飛ばさないため、画面からはこちらを使う
   */
  advanceFrom: (from: Study2Phase, blockIndex?: number) => void;
  recordAnswer: (phase: "pre" | "post", r: RatingQuizResult) => void;
  markGameStarted: () => void;
  finishGame: (rec: GameBlockRecord) => void;
  recordGameProgress: (cases: CaseLog[]) => void;
  addMaterialView: (v: MaterialView) => void;
  startMaterial: () => void;
  finishMaterial: (set: SetId) => void;
  recordTlx: (rec: Omit<TlxRecord, "at" | "block" | "kind" | "set">) => void;
  recordSurvey: (s: Omit<Study2Survey, "at">) => void;
  addHidden: (ms: number) => void;
  reset: () => void;
}

const generateSessionId = () => `study2_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

const initialState = () => ({
  sessionId: generateSessionId(),
  participantCode: "",
  group: null as Group | null,
  assignSlot: null as number | null,
  assignMethod: null as AssignMethod | null,
  assignedAt: null as number | null,
  testRun: false,
  contentVersion: STUDY2_CONTENT_VERSION,
  schemaVersion: STUDY2_SCHEMA_VERSION,
  startedAt: Date.now(),
  device: null as Study2State["device"],
  phase: "consent" as Study2Phase,
  blockIndex: 0,
  gameStarted: false,
  consent: { agreed: false, at: null as number | null },
  phaseTimes: {} as Record<string, number>,
  twinAssignment: {} as Record<string, "a" | "b">,
  preTest: [] as Study2Answer[],
  postTest: [] as Study2Answer[],
  gameBlock: null as GameBlockRecord | null,
  gameCasesSoFar: [] as CaseLog[],
  materialBlock: null as MaterialBlockRecord | null,
  materialViews: [] as MaterialView[],
  materialStartedAt: null as number | null,
  tlx: [] as TlxRecord[],
  survey: null as Study2Survey | null,
  hiddenCount: 0,
  hiddenTotalMs: 0,
  completed: false,
  firstSaved: false,
  playStyle: null as PlayStyleResult | null,
});

/** 段階の記録に使うキー（block・tlx は添字つき） */
export function phaseKey(phase: Study2Phase, blockIndex: number): string {
  return phase === "block" || phase === "tlx" ? `${phase}${blockIndex + 1}` : phase;
}

/** advance の行き先 */
function nextPhase(phase: Study2Phase, blockIndex: number): { phase: Study2Phase; blockIndex: number } {
  switch (phase) {
    case "consent":
      return { phase: "preIntro", blockIndex };
    case "preIntro":
      return { phase: "pre", blockIndex };
    case "pre":
      return { phase: "block", blockIndex: 0 };
    case "block":
      return { phase: "tlx", blockIndex };
    case "tlx":
      return blockIndex === 0 ? { phase: "block", blockIndex: 1 } : { phase: "postIntro", blockIndex };
    case "postIntro":
      return { phase: "post", blockIndex };
    case "post":
      return { phase: "survey", blockIndex };
    case "survey":
    case "done":
      return { phase: "done", blockIndex };
  }
}

function readDevice(): Study2State["device"] {
  if (typeof window === "undefined") return null;
  return {
    userAgent: navigator.userAgent,
    screenW: window.screen.width,
    screenH: window.screen.height,
    viewportW: window.innerWidth,
    viewportH: window.innerHeight,
    dpr: window.devicePixelRatio,
  };
}

const noopStorage: StateStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

// 保存領域が使えない・満杯でも実験を止めず、メモリ上だけで続行する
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

export const useStudy2Store = create<Study2State>()(
  persist(
    (set, get) => ({
      ...initialState(),

      init: (manualGroup, testRun) => {
        const s = get();
        const now = Date.now();
        if (manualGroup === null) {
          // 自動割付で割り付け済みなら再開。同意前（未割付）で待っている状態もそのまま使う
          // ただし、テスト実行（?test=1）で始めたタブを本番の URL で開き直したときは再開しない（本番の参加者に testRun: true が付くのを防ぐ）
          if (s.participantCode && (s.assignMethod === "counter" || s.assignMethod === "fallback") && s.testRun === testRun) return;
          if (!s.participantCode && s.group === null && s.device !== null && s.testRun === testRun) return;
          set({ ...initialState(), testRun, startedAt: now, device: readDevice(), phaseTimes: { consent: now } });
          return;
        }
        // URL で指定（試験用）。assignMethod が null なのは、この仕組みを入れる前に始めた記録
        if (s.group === manualGroup && s.participantCode && (s.assignMethod === "manual" || s.assignMethod === null)) return;
        const code = generateParticipantCode(manualGroup);
        set({
          ...initialState(),
          group: manualGroup,
          assignMethod: "manual",
          assignedAt: now,
          testRun,
          participantCode: code,
          twinAssignment: twinAssignment(code),
          startedAt: now,
          device: readDevice(),
          phaseTimes: { consent: now },
        });
      },

      applyAssignment: (a) => {
        const s = get();
        if (s.participantCode) return;
        const code = generateParticipantCode(a.group);
        set({
          group: a.group,
          assignSlot: a.slot,
          assignMethod: a.method,
          assignedAt: a.at,
          participantCode: code,
          twinAssignment: twinAssignment(code),
        });
      },

      agree: () => {
        if (get().phase !== "consent") return;
        set({ consent: { agreed: true, at: Date.now() } });
        get().advance();
      },

      advance: () => {
        const s = get();
        const next = nextPhase(s.phase, s.blockIndex);
        const now = Date.now();
        set({
          ...next,
          phaseTimes: { ...s.phaseTimes, [phaseKey(next.phase, next.blockIndex)]: now },
          completed: s.completed || next.phase === "done",
        });
      },

      advanceFrom: (from, blockIndex) => {
        const s = get();
        if (s.phase !== from) return;
        if (blockIndex !== undefined && s.blockIndex !== blockIndex) return;
        s.advance();
      },

      recordAnswer: (phase, r) => {
        const s = get();
        if (s.group === null) return;
        const answer: Study2Answer = {
          ...r,
          phase,
          condition: conditionForTactic(s.group, r.tactic as Tactic),
          twinSide: twinSideFor(s.participantCode, r.twinId, phase),
          answeredAt: Date.now(),
        };
        if (phase === "pre") set({ preTest: [...s.preTest, answer] });
        else set({ postTest: [...s.postTest, answer] });
      },

      markGameStarted: () => set({ gameStarted: true }),

      markFirstSaved: () => set({ firstSaved: true }),

      finishGame: (rec) => set({ gameBlock: rec, gameCasesSoFar: rec.cases, playStyle: diagnosePlayStyle(rec.cases) }),

      recordGameProgress: (cases) => set({ gameCasesSoFar: cases }),

      startMaterial: () => {
        if (get().materialStartedAt === null) set({ materialStartedAt: Date.now(), materialViews: [] });
      },

      addMaterialView: (v) => set({ materialViews: [...get().materialViews, v] }),

      finishMaterial: (setId) => {
        const s = get();
        set({
          materialBlock: { set: setId, startedAt: s.materialStartedAt ?? Date.now(), endedAt: Date.now(), views: s.materialViews },
        });
      },

      recordTlx: (rec) => {
        const s = get();
        if (s.group === null) return;
        const block = blocksFor(s.group)[s.blockIndex];
        set({ tlx: [...s.tlx, { ...rec, block: s.blockIndex + 1, kind: block.kind, set: block.set, at: Date.now() }] });
      },

      recordSurvey: (survey) => set({ survey: { ...survey, at: Date.now() } }),

      addHidden: (ms) => set({ hiddenCount: get().hiddenCount + 1, hiddenTotalMs: get().hiddenTotalMs + ms }),

      reset: () => set({ ...initialState() }),
    }),
    {
      name: "scamDetective.study2",
      storage: createJSONStorage(() => (typeof window !== "undefined" ? safeSessionStorage : noopStorage)),
    },
  ),
);

/** いまの学習ブロック（block・tlx のとき） */
export function currentBlock(s: Pick<Study2State, "group" | "blockIndex">): { kind: LearnKind; set: SetId } | null {
  if (s.group === null) return null;
  return blocksFor(s.group)[s.blockIndex] ?? null;
}

/** Firestore に保存する形（関数は除く） */
export function toStudy2Payload(s: Study2State) {
  return {
    sessionId: s.sessionId,
    participantCode: s.participantCode,
    group: s.group,
    assignSlot: s.assignSlot,
    assignMethod: s.assignMethod,
    assignedAt: s.assignedAt,
    testRun: s.testRun,
    contentVersion: s.contentVersion,
    schemaVersion: s.schemaVersion,
    startedAt: s.startedAt,
    device: s.device,
    phase: s.phase,
    blockIndex: s.blockIndex,
    consent: s.consent,
    phaseTimes: s.phaseTimes,
    twinAssignment: s.twinAssignment,
    preTest: s.preTest,
    postTest: s.postTest,
    gameBlock: s.gameBlock,
    gameCasesSoFar: s.gameCasesSoFar,
    materialBlock: s.materialBlock,
    materialViews: s.materialViews,
    tlx: s.tlx,
    survey: s.survey,
    hiddenCount: s.hiddenCount,
    hiddenTotalMs: s.hiddenTotalMs,
    completed: s.completed,
    playStyle: s.playStyle,
  };
}
