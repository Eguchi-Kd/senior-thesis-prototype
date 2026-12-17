# -*- coding: utf-8 -*-
"""
遅延テストの終了画面で「初回テスト（事前）」と比べるための表を作る。
使い方: python analysis/build_delayed_prestats.py <エクスポートのフォルダ> [--date 2026-12-11]
出力: lib/research2/preStats.generated.ts

Firestore はブラウザから読めない（書き込みのみ許可）ので、事前テストの結果を前もって公開物に入れておく。
公開物に参加者コードそのものは載せず、SHA-256("scam-detective:" + コード) の先頭16桁で引く。
載せるのは事前テスト8問の 正誤・評定・決め手の正誤 と、参加者全体の平均だけ（名前・端末・時刻は載せない）。
"""

import argparse
import hashlib
import json
import os
import sys
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "lib", "research2", "preStats.generated.ts")
JST = timezone(timedelta(hours=9))
DEMO_CODES = {"3K5GVN"}


def key_of(code: str) -> str:
    return hashlib.sha256(f"scam-detective:{code}".encode("utf-8")).hexdigest()[:16]


def jst_date(v) -> str:
    """エクスポートの時刻（ISO 文字列）を JST の日付にする"""
    if not v:
        return ""
    try:
        d = datetime.fromisoformat(str(v).replace("Z", "+00:00"))
        return d.astimezone(JST).strftime("%Y-%m-%d")
    except ValueError:
        return str(v)[:10]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("folder")
    ap.add_argument("--date", default="2026-12-11")
    args = ap.parse_args()
    sessions = json.load(open(os.path.join(args.folder, "sessions.json"), encoding="utf-8"))

    people = {}
    pre_scores = []
    sums = {"total": 0, "fraud": 0, "safe": 0, "clue": 0}
    for s in sessions:
        code = s.get("participantCode")
        pre = s.get("preTest") or []
        if not code or s.get("testRun") or len(pre) != 8 or jst_date(s.get("updatedAt")) != args.date:
            continue
        answers = {a["twinId"]: [1 if a.get("correct") else 0, int(a.get("rating", 0)), 1 if a.get("clueCorrect") else 0] for a in pre}
        k = key_of(code)
        if k in people:
            print("同じコードが2件あります（先のものを使う）:", code, file=sys.stderr)
            continue
        people[k] = answers
        # 全体の平均は、最後まで終えた人（デモを除く）の事前テストで出す（分析対象と同じ）
        if s.get("completed") and len(s.get("postTest") or []) == 8 and code not in DEMO_CODES:
            pre_scores.append(sum(v[0] for v in answers.values()))
            for a in pre:
                ok = 1 if a.get("correct") else 0
                sums["total"] += ok
                sums["fraud" if a.get("isFraud") else "safe"] += ok
                sums["clue"] += 1 if a.get("clueCorrect") else 0

    avg = round(sum(pre_scores) / len(pre_scores), 1) if pre_scores else None
    avgs = {k: round(v / len(pre_scores), 2) for k, v in sums.items()} if pre_scores else None
    body = (
        "// このファイルは analysis/build_delayed_prestats.py が生成する。手で編集しない。\n"
        "// 遅延テストの終了画面で、初回テスト（事前）の結果と比べるための表。\n"
        "// キーは SHA-256(\"scam-detective:\" + 参加者コード) の先頭16桁。値は twinId → [正誤(1/0), 評定(1〜6), 決め手の正誤(1/0)]。\n\n"
        f"export const PRE_AVERAGE_CORRECT: number | null = {json.dumps(avg)};\n"
        f"export const PRE_AVERAGE_N = {len(pre_scores)};\n"
        "/** 参加者全体の初回の平均（正解数・詐欺を見抜けた数・本物と判断できた数・決め手を当てた数） */\n"
        f"export const PRE_AVERAGES: {{ total: number; fraud: number; safe: number; clue: number }} | null = {json.dumps(avgs)};\n\n"
        "export const PRE_STATS: Record<string, Record<string, [number, number, number]>> = "
        + json.dumps(people, ensure_ascii=False, indent=1)
        + ";\n"
    )
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(body)
    print(f"saved {OUT}: {len(people)} 人分、全体平均 {avg}（n={len(pre_scores)}）")


if __name__ == "__main__":
    main()
