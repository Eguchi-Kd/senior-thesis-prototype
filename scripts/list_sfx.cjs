// public/desk/sfx/ に置いてある効果音（.mp3）の一覧を public/desk/sfx/index.json に書き出す。
// ゲーム（lib/desk/sfx.ts）はこの一覧にある音だけを読み込み、無い音は要求しない（404 を出さない）。
// package.json の predev / prebuild で自動実行する。音を足したら pnpm dev（または pnpm build）し直すだけでよい。
const fs = require("node:fs");
const path = require("node:path");

const dir = path.join(__dirname, "..", "public", "desk", "sfx");
try {
  fs.mkdirSync(dir, { recursive: true });
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith(".mp3"))
    .sort();
  fs.writeFileSync(path.join(dir, "index.json"), JSON.stringify({ files }, null, 2) + "\n");
  console.log(`[list_sfx] 効果音 ${files.length} 件を index.json に書き出しました`);
} catch (e) {
  // 一覧が作れなくてもゲームは無音で動くので、起動は止めない
  console.warn("[list_sfx] 効果音の一覧を作れませんでした:", e.message);
}
