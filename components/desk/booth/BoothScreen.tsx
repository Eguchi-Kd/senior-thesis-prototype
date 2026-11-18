"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Case, CaseLog, Confidence, Decision, FieldRef, Mark } from "@/lib/desk/types";
import type { DayPlan } from "@/lib/desk/days";
import { caseReducer, finishCase, initialCaseState, visibleComparisons, type CaseState } from "@/lib/desk/caseState";
import { refKey, refLabel } from "@/lib/desk/fieldRef";
import { getPersona, reactionFor } from "@/lib/desk/personas";
import { SCORE_HINT } from "@/lib/desk/scoring";
import { playSound } from "@/lib/desk/sfx";
import { asset } from "@/lib/basePath";
import { Portrait } from "../Portrait";
import { Paper, type PaperVariant } from "./Paper";
import { EvidenceBody, HintBody, Ink, PhoneBody, ReviewBody, RulebookBody, SlipBody } from "./docs";
import { InspectOverlay } from "./InspectOverlay";
import { impulseFrom, isResting, materialOf, releaseVelocity, step, tiltFor, type Sample } from "@/lib/desk/physics";
import {
  COUNTER_ORDER,
  MINI_LABEL,
  MINI_SCALE,
  STAMP_BAR_H,
  STAMP_TAB_W,
  clampToDesk,
  defaultSlot,
  deskLeft,
  deskWidth,
  docWidth,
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
  rules: DayPlan["rules"];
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

interface DocPos {
  place: "none" | "counter" | "desk";
  x: number;
  y: number;
  z: number;
  /** 傾き（度）。動いている間だけ速さに応じて傾く */
  rot: number;
}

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
  /** 直近のポインタの位置（離した瞬間の速さを測る） */
  samples: Sample[];
}

const ALL_KEYS: DocKey[] = ["calendar", "receipt", "poster", "phone", "slip", "rulebook", "hint", "review"];
const emptyDocs = (): Docs => Object.fromEntries(ALL_KEYS.map((k) => [k, { place: "none", x: 0, y: 0, z: 0, rot: 0 }])) as Docs;
const MOVE_THRESHOLD = 6;

const VARIANT: Record<DocKey, PaperVariant> = {
  calendar: "paper",
  receipt: "paper",
  poster: "paper",
  phone: "phone",
  slip: "slip",
  rulebook: "rulebook",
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
  rulebook: "rulebook",
  hint: "sticky",
  review: "paper",
};

/** 練習の3手順（状態から「いま何をすればよいか」を決める） */
function practiceStep(s: CaseState, anyOnDesk: boolean): string {
  if (!anyOnDesk) return "① カウンターの書類を、右の机へ引っぱって出そう（タップでも出せる）";
  if (s.comparisons.length === 0) return "② 赤い「照合」を押し、2つの項目をタップして「一致」か「不一致」を記録しよう";
  return "③ 右端の「スタンプ」を出し、スタンプをつかんで相談票の上で離す。確信度に丸を付けて窓口へ返そう";
}

// 窓口＋机の画面（1件分）。案件の作業と判定後（反応・指導票・解説メモ）を同じ画面で行う
export function BoothScreen({ caseData, day, indexInDay, casesInDay, order, trust, rules, cards, resumeLog = null, idleLine, nextLabel, onDecided, onNext }: Props) {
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
  // つかんでいるスタンプ（離すまで指に付いて動く。重いので少し遅れて追従する）
  const [stampDrag, setStampDrag] = useState<{ decision: Decision; px: number; py: number; moved: boolean; landing: boolean } | null>(null);
  // 押印の直後だけ true。書類を動かして描き直しても、押印のアニメーションを繰り返さない
  const [inkFresh, setInkFresh] = useState(false);
  // 相談票を窓口へ渡している最中の演出（1＝カウンターへ縮む、2＝相談者へ渡って消える）
  const [handing, setHanding] = useState<0 | 1 | 2>(0);
  const [toast, setToast] = useState<string | null>(null);
  const [log, setLog] = useState<CaseLog | null>(resumeLog);
  const [newCard, setNewCard] = useState(false);
  const [citation, setCitation] = useState(false);
  const [present, setPresent] = useState(false);
  const [portraitShown, setPortraitShown] = useState(false);
  const [bubble, setBubble] = useState<string>(resumeLog ? "" : (idleLine ?? ""));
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
    setDocs((d) => (d.review.place === "desk" ? d : { ...d, review: { place: "desk", ...defaultSlot("review", size), z: ++zTop.current, rot: 0 } }));
    reviewShownAt.current ??= Date.now();
  }, [resumeLog, size]);

  const moveDoc = useCallback((key: DocKey, pos: Partial<DocPos>) => {
    setDocs((d) => ({ ...d, [key]: { ...d[key], ...pos } }));
  }, []);

  const bringToDesk = useCallback(
    (key: DocKey, at?: { x: number; y: number }) => {
      const p = at ?? defaultSlot(key, size);
      moveDoc(key, { place: "desk", ...clampToDesk(key, p.x, p.y, size), z: ++zTop.current });
      dispatch({ type: "docEvent", doc: key, action: "toDesk", now: now() });
      if (key === "rulebook") {
        dispatch({ type: "openRulebook", now: now() });
        dispatch({ type: "closeRulebook" });
      }
      playSound("slide");
    },
    [moveDoc, size],
  );

  // ---- 1件の流れ ----
  const [arrived, setArrived] = useState(false);
  const call = () => {
    if (stage !== "calling") return;
    playSound("speaker");
    setStage("entering");
    setArrived(true);
  };

  // 入ってくる → 一言 → 書類がカウンターに置かれる。1枚目が置かれた時点で作業開始（案件の開始時刻）。
  // stage の変化でタイマーが消えないよう、呼んだかどうか（arrived）だけを見る
  useEffect(() => {
    if (!arrived) return;
    const t1 = window.setTimeout(() => {
      playSound("shutter");
      setPresent(true);
      setBubble(persona.intro);
    }, 350);
    const placed: DocKey[] = [
      ...COUNTER_ORDER.filter((k) => k !== "rulebook" && (k === "phone" || k === "slip" || caseData.documents.some((d) => d.docId === k))),
      "rulebook",
    ];
    const timers = placed.map((k, i) =>
      window.setTimeout(() => {
        moveDoc(k, { place: "counter" });
        if (i === 0) {
          playSound("slide");
          dispatch({ type: "begin", now: Date.now() });
          setStage("working");
        }
      }, 1200 + i * 140),
    );
    return () => [t1, ...timers].forEach((t) => window.clearTimeout(t));
  }, [arrived, persona.intro, caseData.documents, moveDoc]);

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
    setBubble(reactionFor(caseData.scenarioId, log.outcome));
    if (!caseData.isPractice) playSound(log.correct ? "correct" : "wrong");
    const timers = [
      window.setTimeout(() => {
        if (!caseData.isPractice && !log.correct) {
          setCitation(true);
          playSound("printer");
        }
      }, 700),
      window.setTimeout(() => {
        setDocs((d) => ({ ...d, review: { place: "desk", ...defaultSlot("review", size), z: ++zTop.current, rot: 0 } }));
        reviewShownAt.current = Date.now();
        playSound("slide");
        if (log.correct && newCard) window.setTimeout(() => playSound("card"), 500);
      }, 1000),
      window.setTimeout(() => {
        playSound("shutter");
        setPresent(false);
        setBubble("");
        setStage("done");
      }, 3400),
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
  const sizeRef = useRef(size);
  useEffect(() => {
    sizeRef.current = size;
  }, [size]);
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
    const t0 = performance.now();
    const dr: Drag = { key, pointerId: e.pointerId, offX, offY, startX: p.x, startY: p.y, px: p.x, py: p.y, moved: false, fromCounter, samples: [{ x: p.x, y: p.y, t: t0 }] };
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
        // つかんだ書類そのものを動かす（複製は作らない）。横に速く動かすほど少し傾く
        const v = releaseVelocity(samples, materialOf(MATERIAL_KIND[cur.key]));
        setDocs((dd) => ({
          ...dd,
          [cur.key]: { ...dd[cur.key], place: "desk", x: q.x - cur.offX, y: q.y - cur.offY, z: 300, rot: tiltFor(v.vx, materialOf(MATERIAL_KIND[cur.key])) },
        }));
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
        moveDoc(key, { place: "counter", rot: 0 });
        if (!dr.fromCounter) dispatch({ type: "docEvent", doc: key, action: "toCounter", now: now() });
        playSound("slide");
        return;
      }
      const pos = clampToDesk(key, x, y, size);
      moveDoc(key, { place: "desk", ...pos, z: ++zTop.current, rot: 0 });
      if (dr.fromCounter) {
        dispatch({ type: "docEvent", doc: key, action: "toDesk", now: now() });
        if (key === "rulebook") {
          dispatch({ type: "openRulebook", now: now() });
          dispatch({ type: "closeRulebook" });
        }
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
  const onTapField = (ref: FieldRef) => {
    if (!s.inspecting) return;
    playSound(s.selected.length >= 1 && !s.selected.some((r) => refKey(r) === refKey(ref)) ? "link" : "tap");
    dispatch({ type: "toggleField", ref, now: now() });
  };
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
    let cur = { decision, px: p0.x, py: p0.y, moved: false, landing: false };
    setStampDrag(cur);
    const pid = e.pointerId;
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      const q = toStage(ev.clientX, ev.clientY);
      cur = { ...cur, px: q.x, py: q.y, moved: cur.moved || Math.hypot(q.x - p0.x, q.y - p0.y) > MOVE_THRESHOLD };
      setStampDrag(cur);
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
    setStampDrag({ ...cur, landing: true });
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
  const onConfidence = (c: Confidence) => {
    if (s.decision === null) {
      say("先に判定のスタンプを押してください");
      return;
    }
    dispatch({ type: "pickConfidence", confidence: c });
  };

  // ---- 描画 ----
  const selectedKeys = useMemo(() => s.selected.map(refKey), [s.selected]);
  const history = visibleComparisons(s);
  const dl = deskLeft(size);
  const dw = deskWidth(size);
  const glassH = Math.round(size.h * 0.5);
  const anyOnDesk = ALL_KEYS.some((k) => docs[k].place === "desk" && k !== "rulebook");
  const heading = caseData.isPractice ? "練習" : `${day}日目　案件 ${indexInDay}/${casesInDay}`;
  const expression = stage === "returned" && log && !caseData.isPractice ? (log.correct ? "happy" : "upset") : "neutral";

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
      case "rulebook":
        return <RulebookBody rules={rules} />;
      case "hint":
        return <HintBody hint={caseData.hint} penalty={SCORE_HINT} />;
      case "review":
        return log ? <ReviewBody caseData={caseData} log={log} trust={trust} newCard={newCard} /> : null;
    }
  };

  const docTitle = (key: DocKey) => {
    if (key === "phone") return "相談者のスマホ";
    if (key === "slip") return "相談票";
    if (key === "rulebook") return "ルールブック（確認ルール）";
    return caseData.documents.find((d) => d.docId === key)?.label ?? MINI_LABEL[key];
  };

  const slipReady = s.decision !== null && s.confidence !== null && stage === "working" && handing === 0;

  // 書類の位置。相談票を返す演出の間は、カウンター→相談者の手元へ CSS の transition で動かす
  const docStyle = (k: DocKey): CSSProperties => {
    const dragging = drag?.moved && drag.key === k;
    // つかんでいる書類：窓口の上では小さく（カウンターへ戻す目安）、机に入ると大きくなる。少し浮いて影が伸びる
    const scale = dragging && drag.px < dl ? MINI_SCALE : 1;
    const base: CSSProperties = {
      left: docs[k].x,
      top: docs[k].y,
      zIndex: docs[k].z,
      transform: `rotate(${docs[k].rot}deg) scale(${scale})`,
      transformOrigin: dragging ? `${drag.offX}px ${drag.offY}px` : "50% 30%",
      transition: dragging ? "transform 120ms ease-out, filter 120ms" : "transform 180ms ease-out, filter 160ms",
      filter: dragging ? "drop-shadow(8px 12px 0 rgba(0,0,0,0.35))" : undefined,
    };
    if (k !== "slip" || handing === 0) return base;
    const w = docWidth("slip", size);
    const toCounter = { left: Math.round(dl / 2 - (w * MINI_SCALE) / 2), top: glassH + 8 };
    const toPerson = { left: Math.round(dl / 2 - (w * 0.25) / 2), top: Math.round(glassH * 0.55) };
    return handing === 1
      ? { ...base, ...toCounter, zIndex: 400, transform: `scale(${MINI_SCALE}) rotate(-4deg)`, transformOrigin: "0 0", transition: "left 340ms ease-in, top 340ms ease-in, transform 340ms ease-in", pointerEvents: "none" }
      : { ...base, ...toPerson, zIndex: 400, transform: "scale(0.25) rotate(-12deg)", transformOrigin: "0 0", opacity: 0, transition: "left 320ms ease-out, top 320ms ease-out, transform 320ms ease-out, opacity 320ms ease-in", pointerEvents: "none" };
  };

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
          {(caseData.isPractice && stage === "working") || s.inspecting ? (
            <p className={`font-pixel min-w-0 shrink truncate text-[15px] ${caseData.isPractice ? "font-bold text-[var(--desk-yellow)]" : "text-[var(--desk-paper-shade)]"}`}>
              {caseData.isPractice && stage === "working" ? practiceStep(s, anyOnDesk) : "照合中：2つの項目をタップして結ぶ"}
            </p>
          ) : null}
          {/* 照合メモ（記録した照合の履歴）。書類に重ならないよう上の帯に並べる */}
          {stage === "working" && history.length > 0 && (
            <ul className="flex min-w-0 shrink-[2] gap-1 overflow-x-auto" aria-label="照合メモ">
              {history.map(({ index, comparison }) => (
                <li
                  key={index}
                  className={`font-pixel flex shrink-0 items-center gap-1 rounded-sm px-1.5 text-[12px] text-white ${comparison.mark === "match" ? "bg-[var(--desk-green)]" : "bg-[var(--desk-red)]"}`}
                >
                  {comparison.mark === "match" ? "一致" : "不一致"}
                  <span className="max-w-28 truncate">
                    {refLabel(caseData, comparison.a)}⇄{refLabel(caseData, comparison.b)}
                  </span>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: "removeComparison", index })}
                    aria-label="この照合を消す"
                    className="-my-3 min-w-11 px-2 py-3 font-bold"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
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
              filter: "brightness(0.75)",
            }}
          />
          <AnimatePresence>
            {present && (
              <motion.div
                key="person"
                className="absolute bottom-0 left-1/2"
                initial={{ x: "-180%", opacity: 0 }}
                animate={{ x: "-50%", opacity: 1 }}
                exit={{ x: "120%", opacity: 0 }}
                transition={{ type: "tween", duration: 0.55, ease: "easeOut" }}
              >
                <Portrait id={persona.portrait} expression={expression} fallback={persona.name[0]} size={Math.min(140, Math.round(glassH * 0.82))} onShown={() => setPortraitShown(true)} />
              </motion.div>
            )}
          </AnimatePresence>
          {/* ガラスの反射 */}
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/15 via-transparent to-transparent" />
          <AnimatePresence mode="wait">
            {bubble && (
              <motion.p
                key={bubble}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="font-pixel absolute left-1.5 right-1.5 top-1.5 z-10 rounded-sm border-2 border-[var(--desk-ink)] bg-[var(--desk-paper)] px-2 py-1 text-[14px] leading-snug text-[var(--desk-ink)]"
              >
                {bubble}
              </motion.p>
            )}
          </AnimatePresence>
        </section>

        {/* カウンター：受け取った書類のミニ版・スピーカー・ヒント */}
        <section
          className="counter-surface absolute left-0 flex flex-col border-r-4 border-t-4 border-[var(--desk-ink)]"
          style={{ top: glassH, width: dl, height: size.h - glassH }}
          aria-label="カウンター"
        >
          <div className="flex min-h-0 flex-1 flex-wrap content-start gap-1.5 overflow-hidden p-1.5">
            {COUNTER_ORDER.filter((k) => docs[k].place === "counter").map((k) => (
              <motion.button
                key={k}
                type="button"
                initial={{ y: -24, opacity: 0, rotate: -6 }}
                animate={{ y: 0, opacity: 1, rotate: k === "slip" ? -3 : 2 }}
                onPointerDown={(e) => startDrag(k, e, true)}
                className={`font-pixel flex h-11 min-w-11 touch-none items-center rounded-[2px] px-1.5 text-[12px] font-bold shadow-[2px_2px_0_var(--desk-ink)] ${
                  k === "phone" ? "bg-[#2b2a33] text-[var(--desk-paper)]" : k === "slip" ? "bg-[#e9e3cf] text-[var(--desk-ink)]" : k === "rulebook" ? "bg-[var(--desk-navy)] text-white" : "bg-[var(--desk-paper)] text-[var(--desk-ink)]"
                }`}
                aria-label={`${MINI_LABEL[k]}を机へ出す`}
              >
                {MINI_LABEL[k]}
              </motion.button>
            ))}
          </div>
          <div className="flex shrink-0 gap-1 p-1">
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
                className="citation-slip absolute inset-x-1.5 bottom-12 z-20 p-1.5 text-[var(--desk-ink)]"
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

        {/* 机 */}
        <section className={`desk-surface absolute top-0 ${s.inspecting ? "is-inspecting" : ""}`} style={{ left: dl, width: dw, height: size.h }} aria-label="机" />

        {/* 机の上の書類 */}
        {size.w > 0 &&
          ALL_KEYS.filter((k) => docs[k].place === "desk").map((k) => (
            <div key={k} data-doc={k} className="absolute" style={docStyle(k)}>
              <Paper
                title={docTitle(k)}
                variant={VARIANT[k]}
                width={docWidth(k, size)}
                maxHeight={paperMaxHeight(docs[k].y, size)}
                inspecting={s.inspecting}
                onGrab={(e) => startDrag(k, e, false)}
                overlay={k === "slip" && s.decision !== null && inkPos ? <Ink decision={s.decision} x={inkPos.x} y={inkPos.y} tilt={inkTilt} fresh={inkFresh} /> : undefined}
                footer={
                  k === "slip" && slipReady ? (
                    <button type="button" onClick={finalize} className="font-pixel h-11 shrink-0 bg-[var(--desk-navy)] text-[15px] font-bold text-white">
                      窓口へ返す
                    </button>
                  ) : undefined
                }
              >
                {renderBody(k)}
              </Paper>
            </div>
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

        {/* つかんでいるスタンプ：指に少し遅れて付いてくる（重い）。離すと下りて「ドン」 */}
        {stampDrag?.moved && (
          <div
            aria-hidden
            className="pointer-events-none absolute z-[260]"
            style={{
              left: stampDrag.px,
              top: stampDrag.py,
              transform: `translate(-50%, ${stampDrag.landing ? "-62%" : "-100%"}) scale(${stampDrag.landing ? 0.94 : 1.06})`,
              transition: stampDrag.landing ? "transform 90ms ease-in" : "left 90ms ease-out, top 90ms ease-out, transform 120ms",
              filter: stampDrag.landing ? "drop-shadow(2px 3px 0 rgba(0,0,0,0.4))" : "drop-shadow(10px 18px 0 rgba(0,0,0,0.35))",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- ピクセル絵のスタンプヘッド */}
            <img src={asset(`/desk/props/stamphead_${stampDrag.decision === "report" ? "red" : "blue"}.png`)} alt="" width={112} height={112} className="pixelated max-w-none" />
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
