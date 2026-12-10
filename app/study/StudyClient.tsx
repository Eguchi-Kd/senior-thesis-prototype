"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RatingQuizRunner, type RatingQuizResult } from "@/components/ui/RatingQuizRunner";
import { StudyGameBlock } from "@/components/research2/StudyGameBlock";
import { StudyMaterial } from "@/components/research2/StudyMaterial";
import { BlockIntro, ConsentStep, DoneScreen, SurveyForm, TestIntro, TlxForm } from "@/components/research2/StudySteps";
import { buildTestItems } from "@/lib/research2/assignment";
import { isGroup, type Group } from "@/lib/research2/design";
import { assignGroup } from "@/lib/research2/groupAssign";
import { saveStudy2 } from "@/lib/research2/logger";
import { TEST_FRAME } from "@/lib/research2/story";
import { useDeskStore } from "@/store/deskStore";
import type { CaseLog } from "@/lib/desk/types";
import { currentBlock, toStudy2Payload, useStudy2Store, type GameBlockRecord } from "@/store/study2Store";

interface Query {
  /** `?g=1〜4&fixed=1`：グループを URL で指定する（試験用）。fixed がなければ g は無視して自動で割り付ける */
  manualGroup: Group | null;
  /** `?debug=1`：段階を飛ばすボタンと保存内容の表示 */
  debug: boolean;
  /** `?test=1`：テスト実行（同意前でも保存し、testRun: true を付ける） */
  testRun: boolean;
}

/**
 * 研究2の本実験の流れ（docs/研究2_テスト組み込み計画_試行版.md §1）。
 * グループは同意したときに来た順で自動に割り付ける（lib/research2/groupAssign.ts）。本番の URL は /study/?g=1 だが、g は fixed=1 がなければ使わない。
 * 同意 → 事前テスト → 学習ブロック1 → 負荷 → 学習ブロック2 → 負荷 → 事後テスト → アンケート → 終了。
 * 状態は store/study2Store.ts（sessionStorage）。再読み込みで続きから再開する。
 */
export default function StudyClient() {
  const [query, setQuery] = useState<Query | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const g = Number(p.get("g"));
    const fixed = p.get("fixed") === "1";
    setQuery({ manualGroup: fixed && isGroup(g) ? g : null, debug: p.get("debug") === "1", testRun: p.get("test") === "1" });
  }, []);

  if (!query) return null;
  return <Flow manualGroup={query.manualGroup} debug={query.debug} testRun={query.testRun} />;
}

function Flow({ manualGroup, debug, testRun }: { manualGroup: Group | null; debug: boolean; testRun: boolean }) {
  const s = useStudy2Store();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    useStudy2Store.getState().init(manualGroup, testRun);
    setReady(true);
  }, [manualGroup, testRun]);

  // 段階が変わるたびに保存する（途中離脱でも部分データが残る）
  useEffect(() => {
    void saveStudy2();
  }, [s.phase, s.blockIndex]);

  // 画面を離れていた回数と時間（別のタブ・アプリに切り替えた）
  useEffect(() => {
    let hiddenAt: number | null = null;
    const onChange = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt !== null) {
        useStudy2Store.getState().addHidden(Date.now() - hiddenAt);
        hiddenAt = null;
      }
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);

  if (!ready) return null;
  // 同意の前はまだグループがない（自動割付）。同意を押したときにカウンタから割り付ける
  if (!s.participantCode) {
    return (
      <>
        {debug && <DebugPanel />}
        <ConsentStep
          group={null}
          onAgree={async () => {
            // テスト実行・確認用の実行は別のカウンタを使い、本番の割付に影響させない
            const a = await assignGroup(testRun || debug);
            const st = useStudy2Store.getState();
            st.applyAssignment(a);
            st.agree();
          }}
        />
      </>
    );
  }
  return (
    <>
      {debug && <DebugPanel />}
      <PhaseScreen />
    </>
  );
}

function PhaseScreen() {
  const s = useStudy2Store();
  // いまの段階からだけ進む（2回呼ばれても1段階）
  const advance = () => s.advanceFrom(s.phase, s.blockIndex);
  const preItems = useMemo(() => buildTestItems(s.participantCode, "pre"), [s.participantCode]);
  const postItems = useMemo(() => buildTestItems(s.participantCode, "post"), [s.participantCode]);

  const answer = useCallback((phase: "pre" | "post") => (r: RatingQuizResult) => {
    useStudy2Store.getState().recordAnswer(phase, r);
    void saveStudy2();
  }, []);
  const onPre = useMemo(() => answer("pre"), [answer]);
  const onPost = useMemo(() => answer("post"), [answer]);
  const finishPre = useCallback(() => useStudy2Store.getState().advanceFrom("pre"), []);
  const finishPost = useCallback(() => useStudy2Store.getState().advanceFrom("post"), []);
  const onGameStarted = useCallback(() => useStudy2Store.getState().markGameStarted(), []);
  // ゲームの途中の案件ログを1件ごとに保存する（ゲームの途中でやめた人の記録を残すため）
  const onGameProgress = useCallback((cases: CaseLog[]) => {
    const st = useStudy2Store.getState();
    if (st.phase !== "block") return;
    st.recordGameProgress(cases);
    void saveStudy2();
  }, []);
  const onGameDone = useCallback((rec: GameBlockRecord) => {
    const st = useStudy2Store.getState();
    if (st.phase !== "block") return;
    st.finishGame(rec);
    st.advanceFrom("block", st.blockIndex);
  }, []);

  const block = currentBlock(s);
  // 学習ブロックの前の掲示（研修 1/2・2/2）。再読み込みで再開したときは、もう始めているブロックなら出さない
  const blockStarted = block?.kind === "game" ? s.gameStarted : s.materialStartedAt !== null;
  const [introDone, setIntroDone] = useState<number | null>(null);
  switch (s.phase) {
    case "consent":
      return <ConsentStep group={s.assignMethod === "manual" ? s.group : null} onAgree={s.agree} />;
    case "preIntro":
      return <TestIntro phase="pre" withPractice onStart={advance} />;
    case "pre":
      return <RatingQuizRunner key="pre" items={preItems} startIndex={s.preTest.length} headerLabel={TEST_FRAME.pre.title} theme="desk" onSubmitOne={onPre} onComplete={finishPre} />;
    case "block":
      if (!block) return null;
      if (!blockStarted && introDone !== s.blockIndex) return <BlockIntro kind={block.kind} index={s.blockIndex} onStart={() => setIntroDone(s.blockIndex)} />;
      return block.kind === "game" ? (
        <StudyGameBlock set={block.set} started={s.gameStarted} onStarted={onGameStarted} onDone={onGameDone} onProgress={onGameProgress} />
      ) : (
        <StudyMaterial
          set={block.set}
          onStart={s.startMaterial}
          onView={(v) => {
            // 資料のページを1つ読み終えるたびに保存する（資料の途中でやめた人の記録を残すため）
            s.addMaterialView(v);
            void saveStudy2();
          }}
          onDone={() => {
            s.finishMaterial(block.set);
            advance();
          }}
        />
      );
    case "tlx":
      if (!block) return null;
      return (
        <TlxForm
          key={s.blockIndex}
          kind={block.kind}
          onSubmit={(v) => {
            s.recordTlx(v);
            advance();
          }}
        />
      );
    case "postIntro":
      return <TestIntro phase="post" withPractice={false} onStart={advance} />;
    case "post":
      return <RatingQuizRunner key="post" items={postItems} startIndex={s.postTest.length} headerLabel={TEST_FRAME.post.title} theme="desk" onSubmitOne={onPost} onComplete={finishPost} />;
    case "survey":
      return (
        <SurveyForm
          onSubmit={(v) => {
            s.recordSurvey(v);
            advance();
          }}
        />
      );
    case "done":
      return <DoneScreen code={s.participantCode} playStyle={s.playStyle} />;
  }
}

// ?debug=1：段階・参加者コードの表示、段階を飛ばす、最初からやり直す、保存内容のダウンロード
function DebugPanel() {
  const s = useStudy2Store();
  const download = () => {
    const blob = new Blob([JSON.stringify(toStudy2Payload(s), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${s.sessionId}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="fixed right-2 bottom-2 z-[100] flex flex-wrap items-center gap-1.5 rounded-lg bg-black/80 p-2 text-xs text-gray-100">
      <span>
        {s.participantCode || "未割付"}・g{s.group ?? "-"}
        {s.assignMethod ? `（${s.assignMethod}${s.assignSlot !== null ? ` #${s.assignSlot}` : ""}）` : ""}・{s.phase}
        {s.phase === "block" || s.phase === "tlx" ? s.blockIndex + 1 : ""}
        {s.testRun ? "・test" : ""}
      </span>
      <button type="button" className="rounded bg-gray-700 px-2 py-1" onClick={() => s.advance()}>
        段階を飛ばす
      </button>
      <button type="button" className="rounded bg-gray-700 px-2 py-1" onClick={download}>
        JSON
      </button>
      <button
        type="button"
        className="rounded bg-red-800 px-2 py-1"
        onClick={() => {
          useDeskStore.getState().reset();
          s.reset();
          location.reload();
        }}
      >
        最初から
      </button>
    </div>
  );
}
