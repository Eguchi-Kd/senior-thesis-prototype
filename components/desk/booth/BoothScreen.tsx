"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Case, CaseLog, Confidence, Decision, FieldRef, Mark } from "@/lib/desk/types";
import { caseReducer, finishCase, initialCaseState, visibleComparisons, type CaseState } from "@/lib/desk/caseState";
import { refKey } from "@/lib/desk/fieldRef";
import { getPersona, reactionFor } from "@/lib/desk/personas";
import { SCORE_HINT } from "@/lib/desk/scoring";
import { playSound } from "@/lib/desk/sfx";
import { asset } from "@/lib/basePath";
import { useDeskStore } from "@/store/deskStore";
import type { PaperVariant } from "./Paper";
import { DeskDoc, type DocPos } from "./DeskDoc";
import { BulletinBody, EvidenceBody, HintBody, Ink, PhoneBody, ReviewBody, SlipBody } from "./docs";
import { Entrant, SpeechStack, STEP_MS, TURN_MS, typingMs, WALK_MS, WALK_OUT_MS, type EntrantPhase } from "./Entrant";
import { InspectOverlay } from "./InspectOverlay";
import { MemoPanel } from "./MemoPanel";
import { CounterProps, GlassSticker } from "./BoothDecor";
import { impulseFrom, isResting, materialOf, releaseVelocity, step, tiltFor, type Sample } from "@/lib/desk/physics";
import {
  COUNTER_BUTTONS_H,
  COUNTER_ORDER,
  MINI_LABEL,
  clampMini,
  miniArea,
  miniSize,
  miniSlot,
  STAMP_BAR_H,
  STAMP_TAB_W,
  clampToDesk,
  arrangeSlots,
  ARRANGE_FIXED,
  ARRANGE_STACK,
  defaultSlot,
  deskLeft,
  deskWidth,
  docWidth,
  isCompact,
  paperMaxHeight,
  stampCenters,
  underBarSlot,
  type DocKey,
  type StageSize,
} from "./layout";

interface Props {
  caseData: Case;
  day: number;
  /** その日の何件目か（練習は 0）と件数 */
  indexInDay: number;
  casesInDay: number;
  /** 通し番号（練習は 0） */
  order: number;
  trust: number;
  /** 獲得済みの手口カード（判定前の状態。新規獲得の判定に使う） */
  cards: number[];
  /** 再読み込みで判定後から再開したときの、記録済みのログ */
  resumeLog?: CaseLog | null;
  /** 相談者を呼ぶ前に吹き出しへ出す一言（先輩の声かけなど。判定のヒントは入れない） */
  idleLine?: string;
  /** 判定後に「次」を押したときのボタンの文言 */
  nextLabel: string;
  onDecided: (log: CaseLog) => void;
  /** 次へ（解説メモを読んでいた時間を渡す） */
  onNext: (reviewViewMs: number | null) => void;
}

/** 1件の段階：呼ぶ → 入ってくる → 作業 → 返した（反応・指導票・解説） → 去った */
type Stage = "calling" | "entering" | "working" | "returned" | "done";

type Docs = Record<DocKey, DocPos>;

interface Drag {
  key: DocKey;
  pointerId: number;
  offX: number;
  offY: number;
  startX: number;
  startY: number;
  px: number;
  py: number;
  moved: boolean;
  fromCounter: boolean;
  /** ミニとして持っているときの、つかんだ位置（ミニの左上から） */
  mOffX: number;
  mOffY: number;
  /** 直近のポインタの位置（離した瞬間の速さを測る） */
  samples: Sample[];
}

const ALL_KEYS: DocKey[] = ["calendar", "receipt", "poster", "phone", "slip", "bulletin", "hint", "review"];
const emptyDocs = (): Docs => Object.fromEntries(ALL_KEYS.map((k) => [k, { place: "none", x: 0, y: 0, z: 0, rot: 0, mini: null }])) as Docs;
const MOVE_THRESHOLD = 6;

/** 書類ごとの見た目（Paper.tsx・desk.css の .paper-<種類>） */
const VARIANT: Record<DocKey, PaperVariant> = {
  calendar: "calendar",
  receipt: "memo",
  poster: "poster",
  phone: "phone",
  slip: "slip",
  bulletin: "bulletin",
  hint: "sticky",
  review: "review",
};

/** 書類の重さの種類（lib/desk/physics.ts の MATERIALS） */
const MATERIAL_KIND: Record<DocKey, string> = {
  calendar: "paper",
  receipt: "paper",
  poster: "paper",
  phone: "phone",
  slip: "slip",
  bulletin: "paper",
  hint: "sticky",
  review: "paper",
};

/** 練習の4手順の案内（/desk は画面上部の1行。研究2は先輩のセリフ PRACTICE_LINES で伝える） */
const PRACTICE_STEPS = [
  "① カウンターの書類を、右の机へ引っぱって出そう（タップでも出せる）",
  "② 画面右上の赤い「? 照合」を押し、2つの項目をタップして「一致」か「不一致」を記録しよう",
  "③ 照合の記録は「照合メモ」にたまる。机の右端の「照合メモ」を開いて見てみよう",
  "④ 右端の「スタンプ」を出し、スタンプをつかんで相談票の上で離す。確信度に丸を付けて窓口へ返そう",
] as const;

/** 研究2：練習の手順を先輩のセリフにする（画面上部の1行は切れて読みにくかったため。手順の中身は PRACTICE_STEPS と同じ） */
const PRACTICE_LINES = [
  "まずはカウンターの書類を、右の机へ引っぱって出してみて。タップでも出せるよ。",
  "次は右上の赤い「? 照合」を押して、2つの項目をタップ。「一致」か「不一致」を記録してね。",
  "記録は「照合メモ」にたまるよ。机の右端の「照合メモ」を開いてみて。",
  "最後に、右端の「スタンプ」を出して、相談票の上で押してね。確信度に丸を付けたら窓口へ返そう。",
] as const;

/** 練習のいまの手順（0〜3）。状態から「いま何をすればよいか」を決める */
function practiceStepIndex(s: CaseState, anyOnDesk: boolean): 0 | 1 | 2 | 3 {
  if (!anyOnDesk) return 0;
  if (s.comparisons.length === 0) return 1;
  if (s.memoOpens === 0) return 2;
  return 3;
}

// 窓口＋机の画面（1件分）。案件の作業と判定後（反応・指導票・解説メモ）を同じ画面で行う
export function BoothScreen({ caseData, day, indexInDay, casesInDay, order, trust, cards, resumeLog = null, idleLine, nextLabel, onDecided, onNext }: Props) {
  const persona = getPersona(caseData.scenarioId);
  const [s, dispatch] = useReducer(caseReducer, undefined, () => initialCaseState(Date.now(), caseData.documents[0]?.docId ?? "calendar"));
  const [stage, setStage] = useState<Stage>(resumeLog ? "done" : "calling");
  const [docs, setDocs] = useState<Docs>(emptyDocs);
  const [size, setSize] = useState<StageSize>({ w: 0, h: 0 });
  const [drag, setDrag] = useState<Drag | null>(null);
  const [barOpen, setBarOpen] = useState(false);
  const [pressing, setPressing] = useState<Decision | null>(null);
  const [inkTilt, setInkTilt] = useState(0);
  // インクの位置（相談票の左上からの px）
  const [inkPos, setInkPos] = useState<{ x: number; y: number } | null>(null);
  // つかんでいるスタンプ。React の状態は「つかむ・動き始め・着地」の時だけ変え、指に付いて動く位置は
  // stampPos と DOM の transform を直接書き換える（動くたびにこの画面全体を描き直すと約1秒遅れていたため）
  const [stampDrag, setStampDrag] = useState<{ decision: Decision; moved: boolean; landing: boolean } | null>(null);
  const stampPos = useRef({ x: 0, y: 0 });
  const stampGhostRef = useRef<HTMLDivElement | null>(null);
  const placeStampGhost = () => {
    const el = stampGhostRef.current;
    if (el) el.style.transform = `translate3d(${stampPos.current.x}px, ${stampPos.current.y}px, 0)`;
  };
  // 描き直しの後も、つかんでいる位置に置き直す
  useLayoutEffect(() => {
    if (stampDrag?.moved) placeStampGhost();
  });
  // 押印の直後だけ true。書類を動かして描き直しても、押印のアニメーションを繰り返さない
  const [inkFresh, setInkFresh] = useState(false);
  // 相談票を窓口へ渡している最中の演出（1＝カウンターへ縮む、2＝相談者へ渡って消える）
  const [handing, setHanding] = useState<0 | 1 | 2>(0);
  const [toast, setToast] = useState<string | null>(null);
  const [log, setLog] = useState<CaseLog | null>(resumeLog);
  const [newCard, setNewCard] = useState(false);
  const [citation, setCitation] = useState(false);
  const [entrant, setEntrant] = useState<EntrantPhase>("hidden");
  const [portraitShown, setPortraitShown] = useState(false);
  // 吹き出し（積み重なる。最大3つ表示）
  const [lines, setLines] = useState<string[]>(resumeLog || !idleLine ? [] : [idleLine]);
  const say2 = useCallback((text: string) => setLines((l) => [...l, text]), []);
  const reviewShownAt = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const zTop = useRef(10);
  const dragRef = useRef<Drag | null>(null);
  // 切り替えボタンの二重押し（タッチ端末のゴーストクリック等）を無視する
  const lastToggle = useRef<Record<string, number>>({});
  const debounced = (name: string) => {
    const t = Date.now();
    if (t - (lastToggle.current[name] ?? 0) < 350) return true;
    lastToggle.current[name] = t;
    return false;
  };

  const now = () => Date.now();
  const say = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2200);
  }, []);

  // 舞台の大きさを測る（書類の位置・幅の基準）
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 判定後から再開した場合：解説メモだけを机に出しておく
  useEffect(() => {
    if (!resumeLog || size.w === 0) return;
    setDocs((d) => (d.review.place === "desk" ? d : { ...d, review: { ...d.review, place: "desk", ...defaultSlot("review", size), z: ++zTop.current, rot: 0 } }));
    reviewShownAt.current ??= Date.now();
  }, [resumeLog, size]);

  const sizeRef = useRef(size);
  useEffect(() => {
    sizeRef.current = size;
  }, [size]);

  const moveDoc = useCallback((key: DocKey, pos: Partial<DocPos>) => {
    setDocs((d) => ({ ...d, [key]: { ...d[key], ...pos } }));
  }, []);

  const bringToDesk = useCallback(
    (key: DocKey, at?: { x: number; y: number }) => {
      const p = at ?? defaultSlot(key, size);
      moveDoc(key, { place: "desk", ...clampToDesk(key, p.x, p.y, size), z: ++zTop.current });
      dispatch({ type: "docEvent", doc: key, action: "toDesk", now: now() });
      if (key === "bulletin") dispatch({ type: "openBulletin" });
      playSound("slide");
    },
    [moveDoc, size],
  );

  // 「整理」：机に出ている書類を、見出しが見えるよう並べ直す（パイロット1：一度に開き過ぎて整理が大変）。
  // 資料・窓口だより・ヒントは左上から段差を付けて重ね、スマホ・相談票・解説メモは決まった位置へ戻して上に置く
  const arrange = () => {
    if (stage !== "working" || debounced("arrange")) return;
    const onDesk = ALL_KEYS.filter((k) => docs[k].place === "desk");
    if (onDesk.length === 0) return;
    const slots = arrangeSlots(onDesk, size);
    setDocs((d) => {
      const next = { ...d };
      for (const k of [...ARRANGE_STACK, ...ARRANGE_FIXED]) {
        const p = slots[k];
        if (p) next[k] = { ...d[k], ...p, rot: 0, z: ++zTop.current };
      }
      return next;
    });
    dispatch({ type: "docEvent", doc: "all", action: "arrange", now: now() });
    playSound("slide");
  };

  // ---- 1件の流れ ----
  const [arrived, setArrived] = useState(false);
  const call = () => {
    if (stage !== "calling") return;
    playSound("speaker");
    setStage("entering");
    setArrived(true);
  };

  // 呼ぶ → 黒いシルエットが歩いてくる（約0.8秒）→ 色が付く（約0.2秒）→ 一言（吹き出しに打たれる）→
  // 書類がカウンターに置かれる。1枚目が置かれた時点で作業開始（案件の開始時刻）。
  // stage の変化でタイマーが消えないよう、呼んだかどうか（arrived）だけを見る
  useEffect(() => {
    if (!arrived) return;
    const timers: number[] = [];
    const at = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms));
    playSound("shutter");
    setEntrant("walkIn");
    // 止まったら正面を向き（黒のまま）、それから色が付く
    at(WALK_MS, () => setEntrant("turn"));
    // 正面を向いたら、3歩で窓口へ近づきながら色が付く。着いてから一言
    at(WALK_MS + TURN_MS, () => setEntrant("approach"));
    at(WALK_MS + TURN_MS + STEP_MS, () => {
      setEntrant("idle");
      say2(persona.intro);
    });
    const docsAt = WALK_MS + TURN_MS + STEP_MS + typingMs(persona.intro) + 250;
    const placed: DocKey[] = [
      ...COUNTER_ORDER.filter((k) => k === "phone" || k === "slip" || caseData.documents.some((d) => d.docId === k)),
      "bulletin",
    ];
    placed.forEach((k, i) =>
      at(docsAt + i * 140, () => {
        moveDoc(k, { place: "counter", mini: miniSlot(COUNTER_ORDER.indexOf(k), sizeRef.current) });
        if (i === 0) {
          playSound("slide");
          dispatch({ type: "begin", now: Date.now() });
          setStage("working");
        }
      }),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [arrived, persona.intro, caseData.documents, moveDoc, say2]);

  // 相談票を窓口へ返す：判定はこの時点で確定（rtMs の終点）。相談票が縮んでカウンターへ移り、
  // 相談者の手元へ上がって消える演出（約0.7秒）の後に、反応・解説へ進む
  const finalize = useCallback(() => {
    if (handing !== 0 || stage !== "working") return;
    const result = finishCase(caseData, s, { day, order, now: now(), portraitShown });
    setBarOpen(false);
    if (s.inspecting) dispatch({ type: "toggleInspect", now: now() });
    setDocs((d) => ({ ...d, slip: { ...d.slip, place: "desk", z: 400 } }));
    setHanding(1);
    playSound("slide");
    window.setTimeout(() => setHanding(2), 360);
    window.setTimeout(() => {
      setHanding(0);
      setNewCard(result.correct && !cards.includes(caseData.scenarioId));
      setLog(result);
      moveDoc("slip", { place: "none" });
      setStage("returned");
      onDecided(result);
    }, 700);
  }, [handing, stage, caseData, s, day, order, portraitShown, cards, moveDoc, onDecided]);

  // 返した後：反応 → （不正解なら）指導票の印字 → 解説メモ → 相談者が去る
  useEffect(() => {
    if (stage !== "returned" || !log) return;
    say2(reactionFor(caseData.scenarioId, log.outcome));
    if (!caseData.isPractice) playSound(log.correct ? "correct" : "wrong");
    const leaveAt = 1000 + typingMs(reactionFor(caseData.scenarioId, log.outcome)) + 1200;
    const timers = [
      window.setTimeout(() => {
        if (!caseData.isPractice && !log.correct) {
          setCitation(true);
          playSound("printer");
        }
      }, 700),
      window.setTimeout(() => {
        setDocs((d) => ({ ...d, review: { ...d.review, place: "desk", ...defaultSlot("review", size), z: ++zTop.current, rot: 0 } }));
        reviewShownAt.current = Date.now();
        playSound("slide");
        if (log.correct && newCard) window.setTimeout(() => playSound("card"), 500);
      }, 1000),
      // 反応を読み終えるころに、3歩下がりながら黒くなり、横向きの歩き姿で右へ去る
      window.setTimeout(() => setEntrant("retreat"), leaveAt),
      window.setTimeout(() => {
        playSound("shutter");
        setEntrant("walkOut");
      }, leaveAt + STEP_MS),
      window.setTimeout(() => {
        setEntrant("hidden");
        setLines([]);
        setStage("done");
      }, leaveAt + STEP_MS + WALK_OUT_MS + 50),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
    // size は位置計算にだけ使う（変化で演出をやり直さない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, log]);

  const next = () => {
    if (stage !== "done" || debounced("next")) return;
    playSound("speaker");
    onNext(reviewShownAt.current === null ? null : Date.now() - reviewShownAt.current);
  };

  // ---- 書類のドラッグと、重さ・慣性（lib/desk/physics.ts） ----
  const toStage = (clientX: number, clientY: number) => {
    const r = stageRef.current?.getBoundingClientRect();
    return { x: clientX - (r?.left ?? 0), y: clientY - (r?.top ?? 0) };
  };

  // 滑っている書類の速さ。requestAnimationFrame の1つのループで、動いている書類だけを進める
  const sliding = useRef(new Map<DocKey, { vx: number; vy: number }>());
  const rafId = useRef(0);
  const runPhysics = useCallback(() => {
    if (rafId.current) return;
    let last = performance.now();
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const sz = sizeRef.current;
      setDocs((d) => {
        const nd = { ...d };
        for (const [k, v] of sliding.current) {
          const m = materialOf(MATERIAL_KIND[k]);
          if (d[k].place === "counter") {
            // カウンターの上のミニ：ミニを置ける範囲の中で滑る（傾けない）
            const a = miniArea(sz);
            const ms = miniSize(sz);
            const at = d[k].mini ?? { x: 0, y: 0 };
            const mb = step({ x: at.x, y: at.y, vx: v.vx, vy: v.vy }, dt, m, { minX: 0, maxX: a.w - ms.w, minY: 0, maxY: a.h - ms.h });
            if (isResting(mb)) sliding.current.delete(k);
            else sliding.current.set(k, { vx: mb.vx, vy: mb.vy });
            nd[k] = { ...d[k], mini: { x: mb.x, y: mb.y } };
            continue;
          }
          const w = Math.min(docWidth(k, sz), deskWidth(sz));
          const bounds = { minX: deskLeft(sz), maxX: deskLeft(sz) + deskWidth(sz) - w, minY: 0, maxY: sz.h - 52 };
          const b = step({ x: d[k].x, y: d[k].y, vx: v.vx, vy: v.vy }, dt, m, bounds);
          if (isResting(b)) {
            sliding.current.delete(k);
            nd[k] = { ...d[k], x: b.x, y: b.y, rot: 0 };
          } else {
            sliding.current.set(k, { vx: b.vx, vy: b.vy });
            nd[k] = { ...d[k], x: b.x, y: b.y, rot: tiltFor(b.vx, m) };
          }
        }
        return nd;
      });
      rafId.current = sliding.current.size > 0 ? requestAnimationFrame(tick) : 0;
    };
    rafId.current = requestAnimationFrame(tick);
  }, []);
  const kick = useCallback(
    (key: DocKey, vx: number, vy: number) => {
      if (Math.hypot(vx, vy) < 1) return;
      sliding.current.set(key, { vx, vy });
      runPhysics();
    },
    [runPhysics],
  );
  useEffect(() => () => cancelAnimationFrame(rafId.current), []);
  // 照合中は書類を動かさない（原作どおり固定）
  useEffect(() => {
    if (!s.inspecting) return;
    sliding.current.clear();
    setDocs((d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, { ...v, rot: 0 }])) as Docs);
  }, [s.inspecting]);

  const startDrag = (key: DocKey, e: ReactPointerEvent, fromCounter: boolean) => {
    if (stage !== "working" && !(stage === "done" || stage === "returned")) return;
    if (handing !== 0) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const p = toStage(e.clientX, e.clientY);
    const d = docs[key];
    sliding.current.delete(key);
    const offX = fromCounter ? 28 : p.x - d.x;
    const offY = fromCounter ? 16 : p.y - d.y;
    // ミニの位置（つかんだ時点）。机の書類をつかんだ場合は、ミニになったときに中央上寄りを持つ
    const gh = Math.round(sizeRef.current.h * 0.5);
    const mp = d.mini ?? miniSlot(COUNTER_ORDER.indexOf(key), sizeRef.current);
    const ms = miniSize(sizeRef.current);
    const mOffX = fromCounter ? p.x - mp.x : ms.w / 2;
    const mOffY = fromCounter ? p.y - gh - mp.y : ms.h / 3;
    const t0 = performance.now();
    const dr: Drag = { key, pointerId: e.pointerId, offX, offY, mOffX, mOffY, startX: p.x, startY: p.y, px: p.x, py: p.y, moved: false, fromCounter, samples: [{ x: p.x, y: p.y, t: t0 }] };
    dragRef.current = dr;
    setDrag(dr);
    // 指を離す操作を取りこぼさないよう、つかんだ瞬間にリスナーを付ける（描画を待たない）
    const onMove = (ev: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      const q = toStage(ev.clientX, ev.clientY);
      const moved = cur.moved || Math.hypot(q.x - cur.startX, q.y - cur.startY) > MOVE_THRESHOLD;
      const t = performance.now();
      const samples = [...cur.samples, { x: q.x, y: q.y, t }].filter((sm) => t - sm.t < 200);
      const upd = { ...cur, px: q.x, py: q.y, moved, samples };
      dragRef.current = upd;
      setDrag(upd);
      if (moved) {
        const sz = sizeRef.current;
        if (q.x < deskLeft(sz)) {
          // 窓口・カウンターの上ではミニの姿で指に付いてくる（離した位置にそのまま置ける）
          const gh = Math.round(sz.h * 0.5);
          setDocs((dd) => ({ ...dd, [cur.key]: { ...dd[cur.key], place: "counter", z: 300, mini: { x: q.x - cur.mOffX, y: q.y - gh - cur.mOffY } } }));
        } else {
          // 机の上では書類そのものを動かす（複製は作らない）。横に速く動かすほど少し傾く
          const v = releaseVelocity(samples, materialOf(MATERIAL_KIND[cur.key]));
          setDocs((dd) => ({
            ...dd,
            [cur.key]: { ...dd[cur.key], place: "desk", x: q.x - cur.offX, y: q.y - cur.offY, z: 300, rot: tiltFor(v.vx, materialOf(MATERIAL_KIND[cur.key])) },
          }));
        }
      }
    };
    const onUp = (ev: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      dragRef.current = null;
      setDrag(null);
      endDragRef.current(cur);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const endDrag = useCallback(
    (dr: Drag) => {
      const dl = deskLeft(size);
      const glassH = Math.round(size.h * 0.5);
      const key = dr.key;
      const overWindow = dr.px < dl;
      if (!dr.moved) {
        // タップ：カウンター→机へ／机の上→前面へ（スタンプバーが出ていれば相談票はバーの下へ）
        if (dr.fromCounter) {
          if (stage === "working") bringToDesk(key);
          return;
        }
        if (key === "slip" && barOpen && s.decision === null) {
          moveDoc("slip", { ...underBarSlot(size), z: ++zTop.current, rot: 0 });
          dispatch({ type: "docEvent", doc: key, action: "move", now: now() });
          return;
        }
        moveDoc(key, { z: ++zTop.current });
        dispatch({ type: "docEvent", doc: key, action: "front", now: now() });
        return;
      }
      const x = dr.px - dr.offX;
      const y = dr.py - dr.offY;
      if (overWindow) {
        // ガラスの部分（相談者）へ相談票を落としたら「返す」。それ以外の書類・カウンター部分はミニに戻すだけ
        const onGlass = dr.py < Math.round(size.h * 0.5);
        if (key === "slip" && onGlass) {
          if (s.decision !== null && s.confidence !== null && stage === "working") {
            finalize();
            return;
          }
          say(s.decision === null ? "まだ判定のスタンプを押していません" : "確信度に丸を付けてから返してください");
        }
        // 離した位置にミニとして置く（カウンターの中に収める）。勢いがあれば少し滑る
        const at = clampMini(dr.px - dr.mOffX, dr.py - glassH - dr.mOffY, size);
        moveDoc(key, { place: "counter", rot: 0, z: ++zTop.current, mini: at });
        if (!dr.fromCounter) dispatch({ type: "docEvent", doc: key, action: "toCounter", now: now() });
        playSound("slide");
        const v = releaseVelocity(dr.samples, materialOf(MATERIAL_KIND[key]));
        kick(key, v.vx * 0.5, v.vy * 0.5);
        return;
      }
      const pos = clampToDesk(key, x, y, size);
      moveDoc(key, { place: "desk", ...pos, z: ++zTop.current, rot: 0 });
      if (dr.fromCounter) {
        dispatch({ type: "docEvent", doc: key, action: "toDesk", now: now() });
        if (key === "bulletin") dispatch({ type: "openBulletin" });
        playSound("slide");
      } else {
        dispatch({ type: "docEvent", doc: key, action: "move", now: now() });
      }
      // 離した勢いで滑る（照合中は滑らせない）
      if (!s.inspecting) {
        const v = releaseVelocity(dr.samples, materialOf(MATERIAL_KIND[key]));
        kick(key, v.vx, v.vy);
      }
    },
    [size, stage, barOpen, s.decision, s.confidence, s.inspecting, bringToDesk, moveDoc, finalize, say, kick],
  );

  // 机の書類をつかむ（DeskDoc に渡すので、いつも同じ関数にする。中身は最新の startDrag を呼ぶ）
  const startDragRef = useRef(startDrag);
  useEffect(() => {
    startDragRef.current = startDrag;
  });
  const grabDoc = useCallback((key: DocKey, e: ReactPointerEvent) => startDragRef.current(key, e, false), []);

  // 指を離したときの処理は、最新の状態を見る関数を ref 経由で呼ぶ
  const endDragRef = useRef(endDrag);
  useEffect(() => {
    endDragRef.current = endDrag;
  }, [endDrag]);

  /** スタンプを押した衝撃：机の上の書類が少し跳ねる */
  const shake = useCallback(
    (cx: number, cy: number) => {
      for (const k of ALL_KEYS) {
        const d = docs[k];
        if (d.place !== "desk" || k === "slip") continue;
        const v = impulseFrom(cx, cy, { x: d.x + docWidth(k, size) / 2, y: d.y + 40 }, materialOf(MATERIAL_KIND[k]));
        kick(k, v.vx, v.vy);
      }
    },
    [docs, size, kick],
  );

  // ---- 照合・スタンプ・ヒント ----
  const onTapField = useCallback(
    (ref: FieldRef) => {
      if (!s.inspecting) return;
      playSound(s.selected.length >= 1 && !s.selected.some((r) => refKey(r) === refKey(ref)) ? "link" : "tap");
      dispatch({ type: "toggleField", ref, now: Date.now() });
    },
    [s.inspecting, s.selected],
  );
  const onMark = (m: Mark) => {
    playSound("mark");
    dispatch({ type: "mark", mark: m, now: now() });
  };
  const toggleInspect = () => {
    if (stage !== "working" || debounced("inspect")) return;
    playSound("inspect");
    dispatch({ type: "toggleInspect", now: now() });
  };
  const toggleBar = () => {
    if (stage !== "working" || debounced("bar")) return;
    playSound("stampBar");
    setBarOpen((o) => !o);
  };
  const pressStamp = (decision: Decision) => {
    if (stage !== "working" || pressing) return;
    setPressing(decision);
    window.setTimeout(() => setPressing(null), 260);
    if (s.decision !== null) {
      say("判定のスタンプはもう押してあります");
      return;
    }
    const slip = docs.slip;
    const w = docWidth("slip", size);
    const cx = stampCenters(size)[decision];
    const under = slip.place === "desk" && slip.y <= STAMP_BAR_H + 40 && slip.x <= cx && cx <= slip.x + w;
    if (!under) {
      say("相談票をスタンプの下に置いてください（相談票をタップすると下へ動きます）");
      return;
    }
    window.setTimeout(() => applyStamp(decision, null, cx, STAMP_BAR_H), 120);
  };

  // 相談票にインクを付ける（at は相談票の左上からの位置。null なら押印欄の中央）
  const applyStamp = (decision: Decision, at: { x: number; y: number } | null, cx: number, cy: number) => {
    playSound("stamp");
    setInkTilt(Math.round(Math.random() * 14 - 7));
    setInkFresh(true);
    window.setTimeout(() => setInkFresh(false), 450);
    setInkPos(at ?? inkTargetCenter());
    dispatch({ type: "pickDecision", decision });
    shake(cx, cy);
  };

  /** 押印欄の中央（相談票の左上からの位置） */
  const inkTargetCenter = () => {
    const paper = stageRef.current?.querySelector('[data-doc="slip"] .desk-paper');
    const box = paper?.querySelector("[data-ink-target]");
    if (!paper || !box) return { x: docWidth("slip", size) / 2, y: 140 };
    const pr = paper.getBoundingClientRect();
    const br = box.getBoundingClientRect();
    return { x: br.left - pr.left + br.width / 2, y: br.top - pr.top + br.height / 2 };
  };

  // スタンプをつかむ：バーのヘッドから持ち上げ、相談票の上で離すと押される。外で離すとバーへ戻る
  const startStampDrag = (decision: Decision, e: ReactPointerEvent) => {
    if (stage !== "working" || !barOpen) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    const p0 = toStage(e.clientX, e.clientY);
    let cur = { decision, px: p0.x, py: p0.y, moved: false };
    stampPos.current = { x: p0.x, y: p0.y };
    setStampDrag({ decision, moved: false, landing: false });
    const pid = e.pointerId;
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      const q = toStage(ev.clientX, ev.clientY);
      const moved = cur.moved || Math.hypot(q.x - p0.x, q.y - p0.y) > MOVE_THRESHOLD;
      // 動き始めた時だけ描き直す（持ち上げたスタンプを出す）。あとは位置を直接動かす
      if (moved && !cur.moved) setStampDrag({ decision, moved: true, landing: false });
      cur = { ...cur, px: q.x, py: q.y, moved };
      stampPos.current = { x: q.x, y: q.y };
      placeStampGhost();
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      stampDropRef.current(cur);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const stampDrop = (cur: { decision: Decision; px: number; py: number; moved: boolean }) => {
    // 動かさずに離した＝従来の「押す」（相談票をバーの下に置いてヘッドをタップ）
    if (!cur.moved) {
      setStampDrag(null);
      pressStamp(cur.decision);
      return;
    }
    const paper = stageRef.current?.querySelector('[data-doc="slip"] .desk-paper');
    const stageBox = stageRef.current?.getBoundingClientRect();
    const pr = paper?.getBoundingClientRect();
    const inside =
      docs.slip.place === "desk" && pr && stageBox
        ? cur.px >= pr.left - stageBox.left && cur.px <= pr.right - stageBox.left && cur.py >= pr.top - stageBox.top && cur.py <= pr.bottom - stageBox.top
        : false;
    if (!inside || !pr || !stageBox) {
      dispatch({ type: "stampDrop" });
      if (docs.slip.place !== "desk") say("相談票を机に出してから、スタンプを相談票の上で離してください");
      setStampDrag(null);
      return;
    }
    if (s.decision !== null) {
      say("判定のスタンプはもう押してあります");
      setStampDrag(null);
      return;
    }
    // 着地：ヘッドが下りて「ドン」。インクは離した位置（相談票の左上から）
    setStampDrag({ decision: cur.decision, moved: true, landing: true });
    window.setTimeout(() => {
      applyStamp(cur.decision, { x: cur.px - (pr.left - stageBox.left), y: cur.py - (pr.top - stageBox.top) }, cur.px, cur.py);
    }, 90);
    window.setTimeout(() => setStampDrag(null), 320);
  };
  const stampDropRef = useRef(stampDrop);
  useEffect(() => {
    stampDropRef.current = stampDrop;
  });
  const useHint = () => {
    if (stage !== "working") return;
    // 2回目以降は、出しておいた先輩のメモを机に出し直すだけ（減点・記録は1回目だけ）
    if (s.hintUsed) {
      if (docs.hint.place !== "desk") bringToDesk("hint");
      else moveDoc("hint", { z: ++zTop.current });
      return;
    }
    playSound("hint");
    dispatch({ type: "openHint", now: now() });
    dispatch({ type: "closeHint" });
    moveDoc("hint", { place: "desk", ...defaultSlot("hint", size), z: ++zTop.current });
  };
  const onConfidence = useCallback(
    (c: Confidence) => {
      if (s.decision === null) {
        say("先に判定のスタンプを押してください");
        return;
      }
      dispatch({ type: "pickConfidence", confidence: c });
    },
    [s.decision, say],
  );

  // ---- 描画 ----
  const selectedKeys = useMemo(() => s.selected.map(refKey), [s.selected]);
  const history = visibleComparisons(s);
  const dl = deskLeft(size);
  const dw = deskWidth(size);
  const glassH = Math.round(size.h * 0.5);
  const mini = miniSize(size);
  const anyOnDesk = ALL_KEYS.some((k) => docs[k].place === "desk" && k !== "bulletin");
  // 研究モード（研究2）は1日で終わるので「1日目」を出さない
  const studyMode = useDeskStore((st) => st.studyMode);
  const practiceIndex = caseData.isPractice && stage === "working" ? practiceStepIndex(s, anyOnDesk) : null;
  // 研究2の練習：手順が進むたびに、先輩（練習の相談者）のセリフで次の手順を伝える
  const saidStep = useRef<number | null>(null);
  useEffect(() => {
    if (!studyMode || practiceIndex === null || saidStep.current === practiceIndex) return;
    saidStep.current = practiceIndex;
    say2(PRACTICE_LINES[practiceIndex]);
  }, [studyMode, practiceIndex, say2]);
  const heading = caseData.isPractice ? "練習" : studyMode ? `案件 ${indexInDay}/${casesInDay}` : `${day}日目　案件 ${indexInDay}/${casesInDay}`;
  const expression = stage === "returned" && log && !caseData.isPractice ? (log.correct ? "happy" : "upset") : "neutral";

  // 書類の中身。関係する状態が変わった時だけ作り直す（DeskDoc の memo を効かせるため）
  const bodies = useMemo(() => {
    const renderBody = (key: DocKey) => {
      const sel = { selected: s.selected, inspecting: s.inspecting, onTap: onTapField };
      switch (key) {
        case "calendar":
        case "receipt":
        case "poster": {
          const doc = caseData.documents.find((d) => d.docId === key);
          return doc ? <EvidenceBody doc={doc} {...sel} /> : null;
        }
        case "phone":
          return <PhoneBody caseData={caseData} {...sel} />;
        case "slip":
          return (
            <SlipBody
              persona={persona}
              isPractice={caseData.isPractice}
              decision={s.decision}
              confidence={s.confidence}
              onConfidence={onConfidence}
              locked={stage !== "working"}
            />
          );
        case "bulletin":
          return <BulletinBody day={day} onFlip={(d) => dispatch({ type: "flipBulletin", day: d })} />;
        case "hint":
          return <HintBody hint={caseData.hint} penalty={SCORE_HINT} />;
        case "review":
          return log ? <ReviewBody caseData={caseData} log={log} trust={trust} newCard={newCard} /> : null;
      }
    };
    return Object.fromEntries(ALL_KEYS.map((k) => [k, renderBody(k)])) as Record<DocKey, ReactNode>;
  }, [s.selected, s.inspecting, s.decision, s.confidence, onTapField, onConfidence, caseData, persona, stage, day, log, trust, newCard]);

  const docTitle = (key: DocKey) => {
    if (key === "phone") return "相談者のスマホ";
    if (key === "slip") return "相談票";
    if (key === "bulletin") return studyMode ? "窓口だより" : `窓口だより（${day}日目）`;
    return caseData.documents.find((d) => d.docId === key)?.label ?? MINI_LABEL[key];
  };

  const slipReady = s.decision !== null && s.confidence !== null && stage === "working" && handing === 0;

  const slipInk = useMemo(
    () => (s.decision !== null && inkPos ? <Ink decision={s.decision} x={inkPos.x} y={inkPos.y} tilt={inkTilt} fresh={inkFresh} /> : undefined),
    [s.decision, inkPos, inkTilt, inkFresh],
  );
  const slipFooter = useMemo(
    () =>
      slipReady ? (
        <button type="button" onClick={finalize} className="font-pixel h-11 shrink-0 bg-[var(--desk-navy)] text-[15px] font-bold text-white">
          窓口へ返す
        </button>
      ) : undefined,
    [slipReady, finalize],
  );

  return (
    <div className="booth-root relative grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-clip bg-[var(--desk-ink)]">
      {/* 上：ロビーの帯（待合の列）と状態 */}
      <header
        className="pixelated relative flex min-h-11 items-center gap-3 px-3 py-1 text-[var(--desk-paper)]"
        style={{
          backgroundImage: `linear-gradient(rgba(27,26,33,0.55), rgba(27,26,33,0.7)), url(${asset("/desk/bg/lobby.png")}), url(${asset("/desk/bg/counter.png")})`,
          backgroundSize: "cover",
          backgroundPosition: "center 40%",
        }}
      >
        <p className="font-pixel shrink-0 text-base font-bold">{heading}</p>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {practiceIndex !== null || s.inspecting ? (
            <p className={`font-pixel min-w-0 shrink truncate text-[15px] ${caseData.isPractice ? "font-bold text-[var(--desk-yellow)]" : "text-[var(--desk-paper-shade)]"}`}>
              {practiceIndex !== null ? (studyMode ? `手順 ${practiceIndex + 1} / 4（先輩の話を見てね）` : PRACTICE_STEPS[practiceIndex]) : "照合中：2つの項目をタップして結ぶ"}
            </p>
          ) : null}
        </div>
        {/* 整理：机の書類を見出しが見えるよう並べ直す */}
        <button
          type="button"
          onClick={arrange}
          disabled={stage !== "working"}
          title="机の書類を、見出しが見えるように並べ直す"
          className="font-pixel flex h-11 shrink-0 items-center justify-center rounded-full border-4 border-[var(--desk-ink)] bg-[var(--desk-paper-shade)] px-4 text-base font-bold text-[var(--desk-ink)] disabled:opacity-40"
        >
          ▤ 整理
        </button>
        {/* 照合（検査モード）のボタン：書類に重ならないよう上の帯に置く */}
        <button
          type="button"
          onClick={toggleInspect}
          disabled={stage !== "working"}
          aria-pressed={s.inspecting}
          className={`font-pixel flex h-11 shrink-0 items-center justify-center gap-1 rounded-full border-4 border-[var(--desk-ink)] px-4 text-base font-bold text-white disabled:opacity-40 ${
            s.inspecting ? "bg-[var(--desk-red-dark)] ring-2 ring-[var(--desk-red)]" : "bg-[var(--desk-red)]"
          }`}
        >
          {s.inspecting ? "照合をやめる" : "? 照合"}
        </button>
        <p className="font-pixel shrink-0 text-base">
          信頼度 <span className="text-xl font-bold">{trust}</span>
        </p>
      </header>

      {/* 下：窓口（左）と机（右）。書類はこの舞台の座標で動く */}
      <div ref={stageRef} className="relative min-h-0 select-none">
        {/* 窓口：ガラス越しの相談者 */}
        <section className="absolute left-0 top-0 overflow-hidden border-r-4 border-[var(--desk-ink)]" style={{ width: dl, height: glassH }} aria-label="窓口">
          <div
            className="pixelated absolute inset-0"
            style={{
              backgroundImage: `url(${asset("/desk/bg/booth.png")}), url(${asset("/desk/bg/counter.png")})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          />
          <Entrant
            portraitId={persona.portrait}
            expression={expression}
            fallback={persona.name[0]}
            phase={entrant}
            glassH={glassH}
            onShown={() => setPortraitShown(true)}
          />
          {/* ガラスに外向きに貼ったステッカー（内側からは文字が反転して見える）：自分が窓口の中にいる手がかり */}
          <GlassSticker width={dl} />
          {/* ガラスの反射 */}
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/15 via-transparent to-transparent" />
          {/* 手前の層：背景の絵にあるガラスの下枠（受け渡し口）・カウンター・左右の縦枠だけを切り出したもの。
              背景と同じ大きさ・位置で重ね、相談者をガラスとカウンターの奥に立たせる（改善計画5 段階1） */}
          <div
            aria-hidden
            className="pixelated pointer-events-none absolute inset-0"
            style={{ backgroundImage: `url(${asset("/desk/bg/booth_front.png")})`, backgroundSize: "cover", backgroundPosition: "center" }}
          />
          {/* 職員側のカウンターの小物（いちばん手前）：自分が窓口の中、相談者がガラスの外にいる手がかり */}
          <CounterProps width={dl} height={glassH} />
          <SpeechStack lines={lines} max={isCompact(size) ? 1 : 3} />
        </section>

        {/* カウンター：受け取った書類のミニ版・スピーカー・ヒント */}
        <section
          className="counter-surface absolute left-0 flex flex-col border-r-4 border-t-4 border-[var(--desk-ink)]"
          style={{ top: glassH, width: dl, height: size.h - glassH }}
          aria-label="カウンター"
        >
          {/* ミニは下の「カウンターのミニ」の層に自由配置で描く。ここはその場所の確保だけ */}
          <div className="min-h-0 flex-1" />
          <div className="flex shrink-0 gap-1 p-1" style={{ height: COUNTER_BUTTONS_H }}>
            <button
              type="button"
              onClick={stage === "done" ? next : call}
              disabled={!(stage === "calling" || stage === "done")}
              className={`font-pixel flex h-11 min-w-0 flex-1 items-center justify-center gap-1 rounded-sm px-1 text-[14px] font-bold ${
                stage === "calling" || stage === "done" ? "speaker-ready bg-[var(--desk-yellow)] text-[var(--desk-ink)]" : "bg-[var(--desk-slate)] text-[var(--desk-paper-shade)]"
              }`}
            >
              🔊 {stage === "done" ? nextLabel : "次の方どうぞ"}
            </button>
            <button
              type="button"
              onClick={useHint}
              disabled={stage !== "working"}
              aria-label="ヒント（先輩のメモ）"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-[var(--desk-paper-shade)] disabled:opacity-40"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- ピクセル絵のアイコン */}
              <img src={asset("/desk/props/bulb.png")} alt="" width={28} height={28} className="pixelated" />
            </button>
          </div>
          {/* 指導票：不正解のとき下から印字されて出てくる */}
          <AnimatePresence>
            {citation && log && (
              <motion.div
                key="citation"
                initial={{ y: "100%" }}
                animate={{ y: "0%" }}
                transition={{ type: "tween", duration: 1.1, ease: "linear" }}
                className="citation-slip absolute inset-x-1.5 bottom-12 z-[30] p-1.5 text-[var(--desk-ink)]"
              >
                <p className="font-pixel text-[13px] font-bold tracking-widest">指導票</p>
                <p className="text-[13px] leading-snug">
                  {log.outcome === "miss" ? "見逃し：詐欺の通知を「問題なし」で通した。" : "止めすぎ：本物の通知を「詐欺の疑い」で止めた。"}
                </p>
                <p className="font-pixel text-[12px]">信頼度 {log.scoreDelta}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* カウンターのミニ：PixelLab のイラスト＋小さな名前。机と同じく自由な位置に置ける（最後に触ったものが手前）。
            置かれるとき少し回転して落ちる。つかんで窓口・カウンターの上を動かしている間もこの姿 */}
        {size.w > 0 && (
          <div className="pointer-events-none absolute left-0 z-20" style={{ top: glassH, width: dl, height: miniArea(size).h }}>
            {COUNTER_ORDER.filter((k) => docs[k].place === "counter").map((k) => {
              const i = COUNTER_ORDER.indexOf(k);
              const at = docs[k].mini ?? miniSlot(i, size);
              const held = drag?.moved && drag.key === k;
              return (
                <motion.button
                  key={k}
                  type="button"
                  initial={{ y: -22, opacity: 0, rotate: -8 }}
                  animate={{ y: 0, opacity: 1, rotate: held ? 0 : [-3, 2, -2, 3, -1, 2, -3, 1][i % 8] }}
                  transition={{ type: "spring", stiffness: 420, damping: 18 }}
                  onPointerDown={(e) => startDrag(k, e, true)}
                  className="pointer-events-auto absolute flex touch-none flex-col items-center justify-start overflow-visible"
                  style={{
                    left: at.x,
                    top: at.y,
                    width: mini.w,
                    height: mini.h,
                    zIndex: docs[k].z,
                    filter: held ? "drop-shadow(6px 9px 0 rgba(0,0,0,0.35))" : undefined,
                  }}
                  aria-label={`${MINI_LABEL[k]}を机へ出す`}
                  title={MINI_LABEL[k]}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- ピクセル絵のミニ（PixelLab） */}
                  <img src={asset(`/desk/minis/${k}.png`)} alt="" width={mini.img} height={mini.img} className="pixelated pointer-events-none -my-2 max-w-none drop-shadow-[2px_2px_0_rgba(0,0,0,0.45)]" draggable={false} />
                  <span className="font-pixel pointer-events-none whitespace-nowrap text-center text-[10px] font-bold leading-tight tracking-tighter text-[var(--desk-paper)] [text-shadow:1px_1px_0_var(--desk-ink)]">
                    {MINI_LABEL[k]}
                  </span>
                </motion.button>
              );
            })}
          </div>
        )}

        {/* 机 */}
        <section className={`desk-surface absolute top-0 ${s.inspecting ? "is-inspecting" : ""}`} style={{ left: dl, width: dw, height: size.h }} aria-label="机" />

        {/* 机の上の書類 */}
        {size.w > 0 &&
          ALL_KEYS.filter((k) => docs[k].place === "desk").map((k) => (
            <DeskDoc
              key={k}
              k={k}
              pos={docs[k]}
              drag={drag?.moved && drag.key === k ? drag : null}
              handing={k === "slip" ? handing : 0}
              dl={dl}
              glassH={glassH}
              width={docWidth(k, size)}
              maxHeight={paperMaxHeight(docs[k].y, size)}
              title={docTitle(k)}
              variant={VARIANT[k]}
              inspecting={s.inspecting}
              onGrab={grabDoc}
              body={bodies[k]}
              overlay={k === "slip" ? slipInk : undefined}
              footer={k === "slip" ? slipFooter : undefined}
            />
          ))}

        {/* スタンプバー：右端のタブで出し入れ */}
        {size.w > 0 && (
          // 動きは CSS の transition（JS のアニメーションが止まっても最終位置は必ず正しくなる）
          <div
            className="stamp-bar absolute top-0 z-[150] flex"
            style={{
              left: dl,
              width: dw,
              height: STAMP_BAR_H,
              transform: `translateX(${barOpen ? 0 : dw - STAMP_TAB_W}px)`,
              transition: "transform 260ms cubic-bezier(0.25, 1.3, 0.5, 1)",
            }}
          >
            <button
              type="button"
              onClick={toggleBar}
              disabled={stage !== "working"}
              aria-expanded={barOpen}
              className="font-pixel flex h-full shrink-0 flex-col items-center justify-center bg-[var(--desk-slate)] text-[13px] font-bold leading-tight text-white disabled:opacity-60"
              style={{ width: STAMP_TAB_W, writingMode: "vertical-rl" }}
            >
              {barOpen ? "▶ しまう" : "◀ スタンプ"}
            </button>
            <div className="relative flex-1">
              {(["report", "ignore"] as Decision[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onPointerDown={(e) => startStampDrag(d, e)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") pressStamp(d);
                  }}
                  className={`absolute top-0.5 flex h-[88px] w-32 touch-none flex-col items-center justify-end ${stampDrag?.decision === d && stampDrag.moved ? "opacity-30" : ""}`}
                  style={{
                    left: `${d === "report" ? 30 : 70}%`,
                    // 押すとヘッドが下りて、すぐ戻る
                    transform: `translateX(-50%) translateY(${pressing === d ? 18 : 0}px)`,
                    transition: "transform 110ms cubic-bezier(0.3, 1.6, 0.5, 1)",
                  }}
                  aria-label={d === "report" ? "詐欺の疑いのスタンプを押す" : "問題なしのスタンプを押す"}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- ピクセル絵のスタンプヘッド（PixelLab） */}
                  <img src={asset(`/desk/props/stamphead_${d === "report" ? "red" : "blue"}.png`)} alt="" width={112} height={112} className="pixelated -mb-9 -mt-6 max-w-none" />
                  <span
                    className="font-pixel rounded-sm border-2 border-[var(--desk-ink)] px-2 text-[14px] font-bold text-white"
                    style={{ background: d === "report" ? "var(--desk-red)" : "var(--desk-blue)" }}
                  >
                    {d === "report" ? "詐欺の疑い" : "問題なし"}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 照合メモ：机の右端（スタンプのタブの下）。最小化＝タブ、最大化＝縦長の紙 */}
        {size.w > 0 && stage === "working" && (
          <MemoPanel
            caseData={caseData}
            history={history}
            open={s.memoOpen}
            top={STAMP_BAR_H + 8}
            width={Math.round(dw * 0.45)}
            onToggle={() => {
              if (debounced("memo")) return;
              playSound("paper");
              dispatch({ type: "toggleMemo", now: now() });
            }}
            onRemove={(index) => dispatch({ type: "removeComparison", index })}
          />
        )}

        {/* つかんでいるスタンプ：指にそのまま付いてくる（位置は stampGhostRef を直接動かす）。離すと下りて「ドン」 */}
        {stampDrag?.moved && (
          <div ref={stampGhostRef} aria-hidden className="pointer-events-none absolute left-0 top-0 z-[260] will-change-transform">
            <div
              style={{
                transform: `translate(-50%, ${stampDrag.landing ? "-62%" : "-100%"}) scale(${stampDrag.landing ? 0.94 : 1.06})`,
                transition: "transform 90ms ease-in",
                filter: stampDrag.landing ? "drop-shadow(2px 3px 0 rgba(0,0,0,0.4))" : "drop-shadow(10px 18px 0 rgba(0,0,0,0.35))",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- ピクセル絵のスタンプヘッド */}
              <img src={asset(`/desk/props/stamphead_${stampDrag.decision === "report" ? "red" : "blue"}.png`)} alt="" width={112} height={112} className="pixelated max-w-none" />
            </div>
          </div>
        )}

        {s.inspecting && <InspectOverlay stageRef={stageRef} keys={selectedKeys} onMark={onMark} onClear={() => dispatch({ type: "clearSelection" })} />}

        {/* 呼ぶ前：机の中央に案内 */}
        {stage === "calling" && (
          <p className="font-pixel pointer-events-none absolute z-[130] text-center text-lg text-[var(--desk-paper-shade)]" style={{ left: dl, width: dw, top: "42%" }}>
            窓口が空いています。左下の「🔊 次の方どうぞ」で呼ぶ
          </p>
        )}

        <AnimatePresence>
          {toast && (
            <motion.p
              key={toast}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="font-pixel absolute z-[210] rounded-sm border-2 border-[var(--desk-yellow)] bg-[var(--desk-ink)] px-3 py-1.5 text-[14px] text-[var(--desk-yellow)]"
              style={{ left: dl + 8, right: 8, top: STAMP_BAR_H + 8 }}
            >
              {toast}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
