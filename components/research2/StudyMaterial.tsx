"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RULES, scenarioForCase } from "@/lib/desk/days";
import { notifFieldLabel } from "@/lib/desk/fieldRef";
import { getPersona } from "@/lib/desk/personas";
import { toCase } from "@/lib/desk/scenarioAdapter";
import { INTRO_STUDY } from "@/lib/desk/story";
import type { Case, CaseNotification, NotifField } from "@/lib/desk/types";
import { withStudy2Text } from "@/lib/research2/conciseText";
import { SETS, type SetId } from "@/lib/research2/design";
import type { MaterialView } from "@/store/study2Store";

interface Props {
  set: SetId;
  onStart: () => void;
  onView: (v: MaterialView) => void;
  onDone: () => void;
}

/**
 * 研究2の資料条件（docs/研究2_テスト組み込み計画_試行版.md §2.4）。
 * ゲームと同じ文面を「読む」：1ページ目＝窓口の仕事の説明と確認ルール3つ、2ページ目以降＝事例ごとの証拠と解説（見せ方はゲームの解説メモにそろえる）。
 * 文面はシナリオ・物語のデータから直接表示する（書き写さない）。照合の操作はない。各ページの表示時間を記録する。
 */
export function StudyMaterial({ set, onStart, onView, onDone }: Props) {
  const cases = useMemo(() => SETS[set].scenarios.map((id) => withStudy2Text(toCase(scenarioForCase(id)))), [set]);
  const [page, setPage] = useState(0);
  const enteredRef = useRef(Date.now());
  const pages = cases.length + 1;

  useEffect(() => {
    onStart();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 初回だけ（再読み込み時は開始時刻を保つ）
  }, []);

  // ページを離れたときに、そのページの表示時間を記録する
  const leave = (to: number | null) => {
    const now = Date.now();
    onView({ page, scenarioId: page === 0 ? null : cases[page - 1].scenarioId, enteredAt: enteredRef.current, viewMs: now - enteredRef.current });
    enteredRef.current = now;
    if (to === null) onDone();
    else {
      setPage(to);
      window.scrollTo(0, 0);
    }
  };

  return (
    // data-scroll-page：「下にスクロール」の合図を、ページごとに一度いちばん下まで見たら出さないための目印（components/ui/ScrollHint.tsx）
    <main className="min-h-dvh bg-[#e9e4d6] px-4 py-6 text-gray-900" data-scroll-page={`material-${set}-${page}`}>
      <div className="mx-auto max-w-3xl">
        <p className="mb-2 text-center text-sm text-gray-600">
          スマホ相談窓口　研修資料（{page + 1} / {pages} ページ）
        </p>
        {page === 0 ? <IntroPage /> : <CasePage c={cases[page - 1]} index={page} />}
        <div className="mt-5 flex justify-between gap-3">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => leave(page - 1)}
            className="min-h-11 rounded-lg border border-gray-400 px-5 text-base disabled:opacity-30"
          >
            ← 前のページ
          </button>
          <button type="button" onClick={() => leave(page + 1 < pages ? page + 1 : null)} className="min-h-11 rounded-lg bg-[#2f4a7a] px-6 text-base font-bold text-white">
            {page + 1 < pages ? "次のページ →" : "読み終えた →"}
          </button>
        </div>
      </div>
    </main>
  );
}

// ゲームの研究モードの導入（主任の3コマ）と確認ルール3つ。同じデータをそのまま表示する
function IntroPage() {
  return (
    <article className="rounded-xl bg-white p-5 shadow">
      <h1 className="text-2xl font-bold">窓口の仕事</h1>
      <div className="mt-3 space-y-2 text-[17px] leading-relaxed">
        {INTRO_STUDY.map((l, i) => (
          <p key={i}>{l.text}</p>
        ))}
      </div>
      <h2 className="mt-5 border-t pt-3 text-xl font-bold">確認ルール</h2>
      <ol className="mt-2 list-decimal space-y-1.5 pl-6 text-[17px] leading-relaxed">
        {RULES.map((r) => (
          <li key={r.id}>{r.text}</li>
        ))}
      </ol>
      <p className="mt-4 text-[15px] text-gray-600">次のページから、窓口に届いた相談の事例と、その答えと解説を読みます。</p>
    </article>
  );
}

/**
 * 事例のページ。ゲームの解説メモ（components/desk/booth/docs.tsx の ReviewBody）と同じ形にそろえる：
 * 最初に見せるのは、相談された通知・判定に必要な資料・答えと要点3つ・覚えておくこと。
 * 詳しい解説と、判定に関係しない資料・通知は閉じておく（パイロット1で事例ページがほとんど読まれなかったため。
 * 関係ない情報を最初は見せない・要点を目立たせる、という一貫性・信号の原則に沿う）。文面はデータから直接出し、書き写さない
 */
function CasePage({ c, index }: { c: Case; index: number }) {
  const persona = getPersona(c.scenarioId);
  const relevant = scenarioForCase(c.scenarioId).relevantIds;
  const target = c.notifications.find((n) => n.isTarget);
  const others = c.notifications.filter((n) => !n.isTarget);
  const keyDocs = c.documents.filter((d) => relevant.includes(d.docId));
  const otherDocs = c.documents.filter((d) => !relevant.includes(d.docId));
  // 決め手の行・項目（目立たせる）
  const keyLines = new Set((c.keyPair?.docSide ?? []).flatMap((r) => (r.side === "doc" ? [`${r.docId}:${r.line}`] : [])));
  const keyFields = new Set((c.keyPair?.notifSide ?? []).flatMap((r) => (r.side === "notif" ? [r.field] : [])));
  return (
    <article className="rounded-xl bg-white p-5 shadow">
      <h1 className="text-2xl font-bold">事例 {index}</h1>
      <p className="mt-2 text-[17px] leading-relaxed">
        <span className="font-bold">{persona.name}</span>：「{persona.intro}」
      </p>

      <section className="mt-3 grid gap-3 md:grid-cols-2">
        <div>
          <h2 className="mb-1 text-base font-bold text-blue-800">相談された通知</h2>
          {target && <Notification n={target} keyFields={keyFields} />}
        </div>
        <div>
          <h2 className="mb-1 text-base font-bold text-emerald-800">見比べる資料</h2>
          <div className="space-y-2">
            {keyDocs.map((d) => (
              <DocCard key={d.docId} d={d} keyLines={keyLines} />
            ))}
          </div>
        </div>
      </section>
      <p className="mt-1 text-sm text-gray-600">黄色の線＝判定の決め手になった所</p>

      <section className="mt-4 rounded-lg border-2 border-[#2f4a7a] p-4">
        <p className="text-lg font-bold">
          答え：
          <span className={c.isFraud ? "text-red-700" : "text-green-700"}>{c.isFraud ? "詐欺の疑い（止める）" : "問題なし（通す）"}</span>
        </p>
        {c.keyPoints && (
          <div className="mt-2 space-y-1.5">
            {[
              { icon: "🔎", label: "今回の根拠", text: c.keyPoints.basis },
              { icon: "🔁", label: "見比べた情報", text: c.keyPoints.compared },
              { icon: "✅", label: "次に取る行動", text: c.keyPoints.action },
            ].map((k) => (
              <div key={k.label} className="flex gap-2 rounded bg-gray-50 p-2">
                <span className="leading-none">{k.icon}</span>
                <div>
                  <p className="text-[13px] font-bold text-gray-600">{k.label}</p>
                  <p className="text-[16px] leading-snug">{k.text}</p>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="mt-2 rounded border-l-4 border-[#2f4a7a] bg-[#eef2f8] p-2">
          <p className="text-[13px] font-bold text-[#2f4a7a]">覚えておくこと</p>
          <p className="text-[16px] leading-relaxed">{c.learningPoint}</p>
        </div>
        <details className="mt-2 rounded bg-gray-50 p-2">
          <summary className="cursor-pointer text-[15px] font-bold">詳しい解説を読む</summary>
          <p className="mt-1 text-[16px] leading-relaxed">{c.explanation}</p>
        </details>
      </section>

      {(otherDocs.length > 0 || others.length > 0) && (
        <details className="mt-3 rounded-lg border border-gray-300 p-2">
          <summary className="cursor-pointer text-[15px] text-gray-700">そのほかの資料・通知</summary>
          <div className="mt-2 grid gap-2 md:grid-cols-2">
            {otherDocs.map((d) => (
              <DocCard key={d.docId} d={d} keyLines={keyLines} />
            ))}
            {others.map((n) => (
              <Notification key={n.index} n={n} keyFields={new Set()} />
            ))}
          </div>
        </details>
      )}
    </article>
  );
}

const keyMark = "bg-[linear-gradient(transparent_55%,#fde68a_55%)]";

function DocCard({ d, keyLines }: { d: Case["documents"][number]; keyLines: Set<string> }) {
  return (
    <div className="rounded-lg border border-gray-300 bg-[#faf7ee] p-3">
      <p className="text-sm font-bold text-gray-600">{d.label}</p>
      {/* 見出しと同じ文字だけの行（例：見出し「メモ」の下の「メモ」）は出さない。行の番号（決め手の印）は元のまま */}
      {d.lines.filter((l) => l.text !== d.label).map((l) => (
        <p key={l.line} className="whitespace-pre-wrap text-[15px] leading-snug">
          <span className={keyLines.has(`${d.docId}:${l.line}`) ? keyMark : ""}>{l.text}</span>
        </p>
      ))}
    </div>
  );
}

function Notification({ n, keyFields }: { n: CaseNotification; keyFields: Set<NotifField> }) {
  const mark = (f: NotifField) => (n.isTarget && keyFields.has(f) ? keyMark : "");
  return (
    <div className={`rounded-lg p-3 text-[15px] leading-snug ${n.isTarget ? "border-2 border-amber-500 bg-amber-50" : "border border-gray-300 bg-gray-50"}`}>
      <p>
        <span className="text-gray-500">{notifFieldLabel("sender")}　</span>
        <span className={mark("sender")}>{n.sender}</span>
      </p>
      {n.senderAddress && (
        <p className="break-all">
          <span className="text-gray-500">{notifFieldLabel("senderAddress")}　</span>
          <span className={`font-mono ${mark("senderAddress")}`}>{n.senderAddress}</span>
        </p>
      )}
      <p className="mt-0.5">
        <span className={mark("body")}>{n.body}</span>
      </p>
      {n.url && (
        <p className="break-all">
          <span className="text-gray-500">{notifFieldLabel("url", n.urlKind)}　</span>
          <span className={`font-mono text-blue-700 ${mark("url")}`}>{n.url}</span>
        </p>
      )}
      <p className="text-gray-500">
        {notifFieldLabel("timestamp")}　<span className={mark("timestamp")}>{n.timestamp}</span>
      </p>
    </div>
  );
}
