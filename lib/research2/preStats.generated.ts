// このファイルは analysis/build_delayed_prestats.py が生成する。手で編集しない。
// 遅延テストの終了画面で、初回テスト（事前）の結果と比べるための表。
// キーは SHA-256("scam-detective:" + 参加者コード) の先頭16桁。値は twinId → [正誤(1/0), 評定(1〜6), 決め手の正誤(1/0)]。

export const PRE_AVERAGE_CORRECT: number | null = 5.9;
export const PRE_AVERAGE_N = 27;
/** 参加者全体の初回の平均（正解数・詐欺を見抜けた数・本物と判断できた数・決め手を当てた数） */
export const PRE_AVERAGES: { total: number; fraud: number; safe: number; clue: number } | null = {"total": 5.89, "fraud": 2.7, "safe": 3.19, "clue": 4.78};

export const PRE_STATS: Record<string, Record<string, [number, number, number]>> = {
 "6162391d509c131c": {
  "T_delivery_S1": [
   1,
   3,
   0
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ],
  "T_warning_S1": [
   1,
   1,
   1
  ],
  "T_family_S1": [
   1,
   1,
   1
  ],
  "T_account_F1": [
   0,
   2,
   1
  ],
  "T_account_S1": [
   1,
   1,
   0
  ],
  "T_delivery_F1": [
   1,
   4,
   1
  ],
  "T_family_F1": [
   1,
   4,
   1
  ]
 },
 "d0401290f42f7e5b": {
  "T_delivery_F1": [
   1,
   5,
   1
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ],
  "T_family_S1": [
   1,
   1,
   0
  ],
  "T_family_F1": [
   1,
   6,
   1
  ],
  "T_delivery_S1": [
   1,
   2,
   1
  ],
  "T_warning_S1": [
   1,
   1,
   1
  ],
  "T_account_F1": [
   0,
   2,
   1
  ],
  "T_account_S1": [
   1,
   2,
   1
  ]
 },
 "208154efc2387d38": {
  "T_warning_S1": [
   1,
   2,
   0
  ],
  "T_family_F1": [
   1,
   5,
   1
  ],
  "T_family_S1": [
   1,
   2,
   0
  ],
  "T_delivery_S1": [
   0,
   5,
   1
  ],
  "T_account_F1": [
   0,
   2,
   0
  ],
  "T_account_S1": [
   1,
   2,
   0
  ],
  "T_delivery_F1": [
   1,
   5,
   1
  ],
  "T_warning_F1": [
   1,
   5,
   1
  ]
 },
 "7e4a48cd5fdb1178": {
  "T_account_S1": [
   1,
   1,
   0
  ],
  "T_family_F1": [
   0,
   2,
   0
  ],
  "T_delivery_F1": [
   0,
   2,
   1
  ],
  "T_warning_S1": [
   1,
   2,
   0
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ],
  "T_delivery_S1": [
   1,
   2,
   1
  ],
  "T_family_S1": [
   1,
   1,
   0
  ],
  "T_account_F1": [
   1,
   5,
   0
  ]
 },
 "bc657aca95951f52": {
  "T_account_F1": [
   0,
   2,
   1
  ],
  "T_account_S1": [
   1,
   3,
   0
  ],
  "T_warning_F1": [
   1,
   6,
   0
  ],
  "T_delivery_S1": [
   1,
   3,
   1
  ],
  "T_delivery_F1": [
   0,
   3,
   0
  ],
  "T_family_S1": [
   1,
   3,
   1
  ],
  "T_family_F1": [
   1,
   4,
   1
  ],
  "T_warning_S1": [
   1,
   3,
   0
  ]
 },
 "f3bdca9ea2df0fcc": {
  "T_warning_S1": [
   1,
   1,
   1
  ],
  "T_delivery_F1": [
   1,
   6,
   1
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ],
  "T_account_S1": [
   1,
   1,
   1
  ],
  "T_family_S1": [
   1,
   1,
   1
  ],
  "T_account_F1": [
   0,
   1,
   1
  ],
  "T_family_F1": [
   1,
   6,
   1
  ],
  "T_delivery_S1": [
   1,
   1,
   1
  ]
 },
 "3229a9b73870b9dc": {
  "T_warning_S1": [
   0,
   5,
   1
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ],
  "T_family_S1": [
   1,
   2,
   1
  ],
  "T_family_F1": [
   1,
   5,
   0
  ],
  "T_account_F1": [
   0,
   1,
   1
  ],
  "T_account_S1": [
   0,
   5,
   0
  ],
  "T_delivery_F1": [
   1,
   5,
   1
  ],
  "T_delivery_S1": [
   1,
   2,
   1
  ]
 },
 "67ccfdb8cbec3b3c": {
  "T_warning_F1": [
   1,
   5,
   1
  ],
  "T_account_S1": [
   1,
   2,
   1
  ],
  "T_family_F1": [
   1,
   5,
   1
  ],
  "T_delivery_S1": [
   1,
   2,
   1
  ],
  "T_family_S1": [
   1,
   2,
   1
  ],
  "T_account_F1": [
   0,
   2,
   1
  ],
  "T_delivery_F1": [
   0,
   2,
   0
  ],
  "T_warning_S1": [
   1,
   2,
   1
  ]
 },
 "4ecb8a300c8dedac": {
  "T_account_S1": [
   0,
   6,
   0
  ],
  "T_warning_F1": [
   1,
   6,
   0
  ],
  "T_warning_S1": [
   1,
   2,
   1
  ],
  "T_account_F1": [
   1,
   5,
   0
  ],
  "T_delivery_S1": [
   1,
   2,
   1
  ],
  "T_family_S1": [
   1,
   1,
   1
  ],
  "T_family_F1": [
   1,
   6,
   1
  ],
  "T_delivery_F1": [
   1,
   5,
   1
  ]
 },
 "afaa722afdf82b60": {
  "T_account_F1": [
   1,
   5,
   0
  ],
  "T_delivery_S1": [
   1,
   3,
   0
  ],
  "T_warning_S1": [
   1,
   1,
   1
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ],
  "T_family_F1": [
   0,
   2,
   0
  ],
  "T_family_S1": [
   0,
   6,
   0
  ],
  "T_delivery_F1": [
   1,
   6,
   0
  ],
  "T_account_S1": [
   1,
   1,
   1
  ]
 },
 "a094cc5e3530689d": {
  "T_account_F1": [
   1,
   6,
   0
  ],
  "T_delivery_S1": [
   0,
   5,
   0
  ],
  "T_warning_F1": [
   1,
   5,
   1
  ],
  "T_warning_S1": [
   1,
   1,
   1
  ],
  "T_delivery_F1": [
   1,
   4,
   0
  ],
  "T_account_S1": [
   1,
   1,
   0
  ],
  "T_family_F1": [
   0,
   1,
   1
  ],
  "T_family_S1": [
   0,
   6,
   1
  ]
 },
 "38c6bf9c8dda5b68": {
  "T_delivery_F1": [
   0,
   2,
   0
  ],
  "T_family_S1": [
   1,
   3,
   0
  ],
  "T_family_F1": [
   1,
   4,
   1
  ],
  "T_account_S1": [
   1,
   3,
   0
  ],
  "T_warning_S1": [
   0,
   5,
   0
  ],
  "T_warning_F1": [
   0,
   3,
   0
  ],
  "T_delivery_S1": [
   0,
   4,
   1
  ],
  "T_account_F1": [
   0,
   3,
   1
  ]
 },
 "c85bb1dabac35662": {
  "T_delivery_F1": [
   1,
   5,
   0
  ],
  "T_warning_S1": [
   0,
   6,
   0
  ],
  "T_account_S1": [
   1,
   1,
   0
  ],
  "T_account_F1": [
   0,
   3,
   0
  ],
  "T_family_S1": [
   1,
   3,
   0
  ],
  "T_family_F1": [
   1,
   6,
   0
  ],
  "T_warning_F1": [
   1,
   4,
   0
  ],
  "T_delivery_S1": [
   0,
   4,
   0
  ]
 },
 "dbb52088879c488e": {
  "T_account_S1": [
   1,
   2,
   0
  ],
  "T_account_F1": [
   0,
   2,
   0
  ],
  "T_delivery_F1": [
   0,
   2,
   0
  ],
  "T_family_S1": [
   0,
   5,
   1
  ],
  "T_family_F1": [
   1,
   5,
   1
  ],
  "T_delivery_S1": [
   1,
   2,
   0
  ],
  "T_warning_S1": [
   1,
   2,
   0
  ],
  "T_warning_F1": [
   1,
   5,
   1
  ]
 },
 "237969034a749457": {
  "T_delivery_S1": [
   1,
   1,
   1
  ],
  "T_family_F1": [
   1,
   5,
   1
  ],
  "T_family_S1": [
   1,
   3,
   0
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ],
  "T_delivery_F1": [
   1,
   6,
   1
  ],
  "T_warning_S1": [
   1,
   1,
   1
  ],
  "T_account_F1": [
   0,
   2,
   1
  ],
  "T_account_S1": [
   1,
   3,
   1
  ]
 },
 "97cfc9fe9162d1bf": {
  "T_delivery_S1": [
   1,
   2,
   1
  ],
  "T_account_S1": [
   1,
   1,
   1
  ],
  "T_family_F1": [
   0,
   2,
   1
  ],
  "T_family_S1": [
   1,
   2,
   0
  ],
  "T_delivery_F1": [
   1,
   5,
   1
  ],
  "T_warning_S1": [
   1,
   2,
   1
  ],
  "T_account_F1": [
   0,
   3,
   1
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ]
 },
 "37df52d8542e761e": {
  "T_delivery_S1": [
   1,
   3,
   0
  ],
  "T_family_F1": [
   1,
   4,
   0
  ],
  "T_delivery_F1": [
   1,
   4,
   0
  ],
  "T_account_S1": [
   1,
   2,
   0
  ],
  "T_family_S1": [
   1,
   3,
   0
  ],
  "T_warning_F1": [
   1,
   6,
   0
  ],
  "T_warning_S1": [
   1,
   2,
   0
  ],
  "T_account_F1": [
   1,
   6,
   1
  ]
 },
 "d37918e7b0399323": {
  "T_account_S1": [
   1,
   1,
   1
  ],
  "T_delivery_F1": [
   1,
   6,
   1
  ],
  "T_account_F1": [
   0,
   3,
   1
  ],
  "T_warning_S1": [
   1,
   2,
   1
  ],
  "T_family_S1": [
   1,
   1,
   0
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ],
  "T_family_F1": [
   1,
   6,
   1
  ],
  "T_delivery_S1": [
   0,
   5,
   1
  ]
 },
 "c165b4fd16dfcf24": {
  "T_delivery_F1": [
   1,
   4,
   1
  ],
  "T_account_S1": [
   1,
   2,
   1
  ],
  "T_warning_S1": [
   1,
   1,
   1
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ],
  "T_family_S1": [
   1,
   2,
   1
  ],
  "T_delivery_S1": [
   1,
   2,
   1
  ],
  "T_family_F1": [
   1,
   4,
   1
  ],
  "T_account_F1": [
   1,
   4,
   0
  ]
 },
 "0d693dd35bcdef62": {
  "T_delivery_S1": [
   1,
   1,
   1
  ],
  "T_family_F1": [
   1,
   6,
   1
  ],
  "T_family_S1": [
   0,
   5,
   1
  ],
  "T_account_S1": [
   1,
   2,
   1
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ],
  "T_warning_S1": [
   1,
   1,
   1
  ],
  "T_delivery_F1": [
   0,
   3,
   1
  ],
  "T_account_F1": [
   0,
   3,
   1
  ]
 },
 "64c543a2fabfc144": {
  "T_delivery_F1": [
   1,
   4,
   1
  ],
  "T_family_S1": [
   1,
   2,
   0
  ],
  "T_account_S1": [
   1,
   2,
   1
  ],
  "T_family_F1": [
   0,
   3,
   0
  ],
  "T_delivery_S1": [
   0,
   4,
   1
  ],
  "T_account_F1": [
   1,
   4,
   1
  ],
  "T_warning_F1": [
   1,
   5,
   1
  ],
  "T_warning_S1": [
   1,
   3,
   1
  ]
 },
 "4e2a6bc5f103188b": {
  "T_warning_F1": [
   1,
   5,
   0
  ],
  "T_account_F1": [
   0,
   2,
   0
  ],
  "T_family_S1": [
   1,
   3,
   1
  ],
  "T_delivery_F1": [
   0,
   3,
   0
  ],
  "T_warning_S1": [
   0,
   4,
   1
  ],
  "T_delivery_S1": [
   1,
   3,
   0
  ],
  "T_family_F1": [
   0,
   3,
   1
  ],
  "T_account_S1": [
   1,
   3,
   1
  ]
 },
 "67bc37c8c6ab1c54": {
  "T_warning_F1": [
   1,
   6,
   1
  ],
  "T_warning_S1": [
   1,
   2,
   1
  ],
  "T_delivery_S1": [
   1,
   2,
   1
  ],
  "T_delivery_F1": [
   1,
   4,
   1
  ],
  "T_account_S1": [
   0,
   4,
   0
  ],
  "T_family_S1": [
   0,
   4,
   1
  ],
  "T_account_F1": [
   0,
   2,
   1
  ],
  "T_family_F1": [
   1,
   6,
   1
  ]
 },
 "b790e2d0118f5d7e": {
  "T_family_F1": [
   1,
   4,
   1
  ],
  "T_warning_S1": [
   1,
   1,
   0
  ],
  "T_account_F1": [
   1,
   5,
   1
  ],
  "T_delivery_F1": [
   1,
   5,
   0
  ],
  "T_family_S1": [
   1,
   3,
   1
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ],
  "T_delivery_S1": [
   0,
   5,
   0
  ],
  "T_account_S1": [
   1,
   2,
   1
  ]
 },
 "6c757b2a1002bce0": {
  "T_delivery_F1": [
   0,
   2,
   0
  ],
  "T_delivery_S1": [
   1,
   2,
   0
  ],
  "T_account_S1": [
   0,
   4,
   1
  ],
  "T_family_F1": [
   1,
   6,
   1
  ],
  "T_family_S1": [
   1,
   2,
   0
  ],
  "T_account_F1": [
   0,
   2,
   0
  ],
  "T_warning_S1": [
   1,
   2,
   0
  ],
  "T_warning_F1": [
   1,
   4,
   0
  ]
 },
 "75d39b1bfba1b866": {
  "T_account_F1": [
   0,
   3,
   0
  ],
  "T_warning_F1": [
   1,
   4,
   0
  ],
  "T_account_S1": [
   1,
   2,
   0
  ],
  "T_delivery_F1": [
   1,
   5,
   0
  ],
  "T_delivery_S1": [
   1,
   3,
   0
  ],
  "T_family_F1": [
   1,
   6,
   0
  ],
  "T_warning_S1": [
   0,
   5,
   0
  ],
  "T_family_S1": [
   1,
   3,
   0
  ]
 },
 "a1c6ce14bc6218b2": {
  "T_delivery_F1": [
   0,
   3,
   0
  ],
  "T_family_S1": [
   0,
   4,
   0
  ],
  "T_family_F1": [
   1,
   5,
   0
  ],
  "T_warning_S1": [
   0,
   5,
   0
  ],
  "T_account_F1": [
   0,
   2,
   0
  ],
  "T_warning_F1": [
   1,
   5,
   0
  ],
  "T_account_S1": [
   1,
   2,
   0
  ],
  "T_delivery_S1": [
   1,
   3,
   0
  ]
 },
 "ea05f47bc2b2963c": {
  "T_delivery_S1": [
   1,
   3,
   0
  ],
  "T_family_S1": [
   1,
   3,
   0
  ],
  "T_family_F1": [
   1,
   4,
   1
  ],
  "T_delivery_F1": [
   0,
   3,
   1
  ],
  "T_account_S1": [
   1,
   2,
   1
  ],
  "T_warning_F1": [
   1,
   5,
   1
  ],
  "T_warning_S1": [
   1,
   2,
   1
  ],
  "T_account_F1": [
   0,
   2,
   1
  ]
 },
 "b3bf2090a3a8aea0": {
  "T_delivery_F1": [
   0,
   2,
   1
  ],
  "T_account_S1": [
   1,
   2,
   1
  ],
  "T_warning_F1": [
   0,
   3,
   0
  ],
  "T_warning_S1": [
   1,
   3,
   1
  ],
  "T_family_F1": [
   1,
   6,
   0
  ],
  "T_account_F1": [
   1,
   5,
   0
  ],
  "T_delivery_S1": [
   0,
   4,
   0
  ],
  "T_family_S1": [
   0,
   5,
   1
  ]
 },
 "9716ff9d57fc0b14": {
  "T_delivery_S1": [
   1,
   2,
   0
  ],
  "T_account_S1": [
   0,
   6,
   0
  ],
  "T_warning_F1": [
   1,
   4,
   0
  ],
  "T_family_S1": [
   1,
   3,
   0
  ],
  "T_account_F1": [
   1,
   6,
   0
  ],
  "T_family_F1": [
   0,
   3,
   0
  ],
  "T_warning_S1": [
   0,
   5,
   0
  ],
  "T_delivery_F1": [
   0,
   3,
   0
  ]
 },
 "5ed8a0a5a12002c3": {
  "T_family_S1": [
   0,
   6,
   0
  ],
  "T_account_F1": [
   1,
   6,
   0
  ],
  "T_delivery_F1": [
   1,
   6,
   0
  ],
  "T_warning_S1": [
   1,
   1,
   0
  ],
  "T_warning_F1": [
   1,
   6,
   0
  ],
  "T_delivery_S1": [
   1,
   2,
   0
  ],
  "T_family_F1": [
   1,
   6,
   0
  ],
  "T_account_S1": [
   1,
   2,
   0
  ]
 },
 "4cef8b8dcefdaaa0": {
  "T_account_F1": [
   0,
   3,
   0
  ],
  "T_family_S1": [
   1,
   1,
   1
  ],
  "T_delivery_F1": [
   0,
   2,
   0
  ],
  "T_account_S1": [
   1,
   3,
   1
  ],
  "T_family_F1": [
   1,
   4,
   1
  ],
  "T_delivery_S1": [
   1,
   2,
   0
  ],
  "T_warning_S1": [
   0,
   5,
   1
  ],
  "T_warning_F1": [
   1,
   5,
   1
  ]
 },
 "e921824a9dade35e": {
  "T_family_F1": [
   1,
   5,
   1
  ],
  "T_account_F1": [
   0,
   2,
   1
  ],
  "T_family_S1": [
   1,
   2,
   1
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ],
  "T_account_S1": [
   1,
   1,
   1
  ],
  "T_delivery_F1": [
   0,
   3,
   0
  ],
  "T_warning_S1": [
   1,
   2,
   1
  ],
  "T_delivery_S1": [
   1,
   3,
   0
  ]
 },
 "bbb3940c3385cf1e": {
  "T_delivery_S1": [
   0,
   6,
   1
  ],
  "T_delivery_F1": [
   1,
   5,
   1
  ],
  "T_account_S1": [
   1,
   1,
   0
  ],
  "T_account_F1": [
   1,
   6,
   1
  ],
  "T_family_S1": [
   1,
   2,
   1
  ],
  "T_family_F1": [
   1,
   5,
   1
  ],
  "T_warning_S1": [
   1,
   1,
   1
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ]
 },
 "174dd5edf8b54897": {
  "T_account_S1": [
   1,
   1,
   0
  ],
  "T_warning_F1": [
   1,
   6,
   0
  ],
  "T_delivery_F1": [
   0,
   1,
   0
  ],
  "T_family_S1": [
   1,
   1,
   0
  ],
  "T_delivery_S1": [
   1,
   2,
   0
  ],
  "T_account_F1": [
   1,
   6,
   0
  ],
  "T_warning_S1": [
   1,
   1,
   0
  ],
  "T_family_F1": [
   1,
   6,
   0
  ]
 },
 "2abf5e2a2b436f46": {
  "T_warning_S1": [
   1,
   1,
   0
  ],
  "T_account_F1": [
   0,
   2,
   1
  ],
  "T_family_S1": [
   1,
   3,
   1
  ],
  "T_delivery_F1": [
   1,
   6,
   1
  ],
  "T_delivery_S1": [
   1,
   1,
   1
  ],
  "T_account_S1": [
   1,
   1,
   1
  ],
  "T_warning_F1": [
   1,
   6,
   1
  ],
  "T_family_F1": [
   0,
   2,
   0
  ]
 },
 "2a8b603727592373": {
  "T_family_F1": [
   1,
   6,
   0
  ],
  "T_account_S1": [
   0,
   6,
   0
  ],
  "T_account_F1": [
   1,
   6,
   0
  ],
  "T_family_S1": [
   0,
   6,
   0
  ],
  "T_delivery_S1": [
   0,
   6,
   0
  ],
  "T_warning_F1": [
   1,
   6,
   0
  ],
  "T_warning_S1": [
   0,
   6,
   0
  ],
  "T_delivery_F1": [
   1,
   6,
   0
  ]
 },
 "947890ffe7af05ef": {
  "T_account_F1": [
   1,
   4,
   0
  ],
  "T_family_S1": [
   0,
   6,
   1
  ],
  "T_family_F1": [
   1,
   6,
   1
  ],
  "T_delivery_F1": [
   1,
   5,
   0
  ],
  "T_account_S1": [
   0,
   5,
   1
  ],
  "T_delivery_S1": [
   0,
   5,
   1
  ],
  "T_warning_F1": [
   1,
   5,
   0
  ],
  "T_warning_S1": [
   0,
   5,
   0
  ]
 },
 "445c342090100692": {
  "T_delivery_S1": [
   0,
   6,
   1
  ],
  "T_warning_F1": [
   1,
   6,
   0
  ],
  "T_account_S1": [
   0,
   5,
   0
  ],
  "T_account_F1": [
   0,
   3,
   1
  ],
  "T_delivery_F1": [
   1,
   6,
   1
  ],
  "T_warning_S1": [
   1,
   3,
   1
  ],
  "T_family_F1": [
   0,
   1,
   0
  ],
  "T_family_S1": [
   1,
   1,
   0
  ]
 }
};
