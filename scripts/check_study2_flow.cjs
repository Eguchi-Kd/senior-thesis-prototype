// 研究2（/study・/study/delayed）の通し確認。headless Edge を CDP で操作する（capture_ratingtest.cjs と同じ方式。新しい依存は入れない）。
// Firestore への通信は遮断する（実データには何も送らない）。
// 使い方：NEXT_DIST_DIR=.next-claude pnpm dev -p 3123 を起動した状態で
//         node scripts/check_study2_flow.cjs [baseUrl] [スクリーンショットの出力先]
// 確かめること：
//   A. グループ2（資料 → ゲーム）：同意 → 配属前の確認テスト（主任の一言）→ 練習1問 → 事前8問（途中で再読み込みして続きから）→
//      研修 1/2「研修資料」の掲示 → 資料3ページ → 負荷 → 研修 2/2「実地研修」の掲示 →
//      ゲーム（導入・朝の掲示にルール3つ・練習の窓口が出るまで。案件の操作は人が確認する）→ 段階を飛ばす → 負荷 →
//      事後8問 → アンケート → 終了画面に参加者コード
//      保存される状態：事前・事後8問ずつ、同じテンプレートの双子が事前と事後で逆、学習条件の付与、資料の表示記録、負荷2回、アンケート
//   B. 遅延テスト：A のコードを入力 → 練習1問 → 8問 → 答え合わせ8問。出題された表層が事前と同じ
//   C. グループの自動割付（本番の URL /study/?g=1。fixed がないので g は使わない）：同意画面にグループ番号が出ない →
//      同意すると割り付けられる。ここでは Firestore を遮断しているので、カウンタに届かずランダムな割付（fallback）で先へ進む。
//      再読み込みしても割り付け直さない。カウンタで来た順に割り付けられることは、ルールを反映した後に実際の Firestore で確かめる
//   ※ A はグループを URL で指定する試験用の入り方（?g=2&fixed=1）で通す
// 終了コード：不整合があれば 1。
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const WS = require('next/dist/compiled/ws');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || 'http://127.0.0.1:3123/senior-thesis-prototype/';
const outDir = process.argv[3] || path.join(os.tmpdir(), 'study2-flow');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9243;

const failures = [];
const check = (ok, label) => {
  if (!ok) failures.push(label);
  console.log(ok ? '  ok ' : '  NG ', label);
  return ok;
};

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'study2-edge-'));
  const proc = spawn(
    EDGE,
    ['--headless=new', '--remote-debugging-port=' + PORT, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--user-data-dir=' + profile, 'about:blank'],
    { windowsHide: true, stdio: 'ignore' },
  );
  let ws;
  const errors = [];
  try {
    let targets;
    for (let i = 0; i < 40; i++) {
      try {
        targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
        break;
      } catch {
        await sleep(250);
      }
    }
    if (!targets) throw Error('browser unavailable');
    ws = new WS(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((r) => ws.on('open', r));
    let id = 0;
    const pending = new Map();
    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const n = ++id;
        pending.set(n, { resolve, reject });
        ws.send(JSON.stringify({ id: n, method, params }));
      });
    ws.on('message', (raw) => {
      const m = JSON.parse(raw);
      if (m.id) {
        const p = pending.get(m.id);
        pending.delete(m.id);
        if (m.error) p.reject(Error(JSON.stringify(m.error)));
        else p.resolve(m.result);
      } else if (m.method === 'Runtime.exceptionThrown') {
        errors.push(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text);
      }
    });
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Network.setBlockedURLs', { urls: ['*firestore.googleapis.com*', '*firebase*'] });
    await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });

    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails.exception?.description ?? r.exceptionDetails));
      return r.result.value;
    };
    const text = () => evaluate('document.body.innerText');
    const snap = async (name) => {
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(outDir, name + '.png'), Buffer.from(shot.data, 'base64'));
    };
    // 文字列を含むまで待つ（開発サーバーの初回コンパイルを含む）
    const waitFor = async (pattern, timeout = 60000) => {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        const t = await text().catch(() => '');
        if (pattern.test(t)) return t;
        await sleep(300);
      }
      throw Error('timeout waiting for ' + pattern + '\n--- page ---\n' + (await text().catch(() => '')).slice(0, 400));
    };
    const click = async (label, exact = true) => {
      await evaluate(
        `(()=>{const want=${JSON.stringify(label)};const b=[...document.querySelectorAll('button')].find(b=>!b.disabled&&(${exact}?b.innerText.trim()===want:b.innerText.includes(want)));if(!b)throw Error('missing button: '+want+' / buttons: '+[...document.querySelectorAll('button')].map(x=>(x.disabled?'[x]':'')+x.innerText.trim().slice(0,12)).join('|')+' / text: '+document.body.innerText.slice(0,120));b.click()})()`,
      );
      await sleep(350);
    };
    // headless では再読み込み・移動の後にページが「非表示」扱いになり、requestAnimationFrame が止まる
    // （framer-motion の切り替えが終わらず、古いカードが残る）。実際のブラウザでは起きないので、毎回前面に出す
    const open = async (url) => {
      await send('Page.navigate', { url });
      await sleep(1500);
      await send('Page.bringToFront');
    };
    const state = (key) => evaluate(`JSON.parse(sessionStorage.getItem(${JSON.stringify(key)}) || 'null')?.state`);
    // スライダー（input[type=range]）を i 番目から順に値 vals[i] にする。React が拾うよう input イベントを送り、
    // 指を離す（pointerup）も送る。未回答のつまみの位置（中央）と同じ値を選んだときは input では変化が伝わらないため、
    // 実際の操作と同じく pointerup で値が取られることも確かめる
    const setSliders = (vals) =>
      evaluate(
        `(()=>{const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;const v=${JSON.stringify(vals)};[...document.querySelectorAll('input[type=range]')].forEach((el,i)=>{set.call(el,String(v[i%v.length]));el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));});})()`,
      );
    const nextDisabled = () => evaluate(`[...document.querySelectorAll('button')].find((b)=>b.innerText.trim()==='次へ →')?.disabled`);
    const hint = () => evaluate(`document.body.innerText.includes('下にスクロール')`);

    // 評定式テストを n 問解く（評定はばらす。決め手は「特になし」）
    // 「どちらかといえば」のあとは改行して表示している（ボタンの innerText にも改行が入る）
    const ratings = ['確実に正常', 'たぶん詐欺', 'どちらかといえば\n正常', '確実に詐欺'];
    const answer = async (n, header) => {
      for (let i = 0; i < n; i++) {
        await waitFor(new RegExp(header));
        // 前の問題のカードが消えきる（切り替えの動き）まで待つ。待たないと消えかけのカードのボタンを押すことがある
        await send('Page.bringToFront');
        await sleep(700);
        await click(ratings[i % ratings.length]);
        await click('特になし／勘で答えた');
        await sleep(300);
      }
    };

    console.log('A. /study?g=2&fixed=1（資料 → ゲーム）');
    await open(base + 'study/?g=2&fixed=1&debug=1');
    await waitFor(/研究への参加の確認/);
    check(/実験者確認：グループ 2/.test(await text()), '同意画面にグループ番号が出る');
    check(!/試行版|仮の文面/.test(await text()), '同意画面が本番用の文面（試行版の注記がない）');
    await snap('01-consent');
    await evaluate(`document.querySelector('input[type=checkbox]').click()`);
    await sleep(200);
    await click('同意して始める →');
    const preIntro = await waitFor(/全部で8問/);
    check(/配属前の確認テスト/.test(preIntro) && /主任/.test(preIntro), '事前テストの前に「配属前の確認テスト」の掲示と主任の一言');
    // パイロット1を受けた説明の調整
    check(/気楽に答えてね/.test(preIntro) && !/結果はこの場では伝えない/.test(preIntro), 'テストの説明：主任の一言がやわらかい表現になっている');
    check(/直感で答えて/.test(preIntro) && !/約2分|1問15秒/.test(preIntro), 'テストの説明：「直感で答えて」の一言があり、時間の目安は出さない');
    check(/送信元が名前なら連絡先に登録済み/.test(preIntro), 'テストの説明：連絡先の注記（1行）がある');
    check(!/自信の度合い/.test(preIntro) && !/正解はこのテストの中では/.test(preIntro), 'テストの説明：「自信の度合い」「正解は表示されません」がない');
    await snap('02-pre-intro');
    await click('練習問題を1問解く →');
    await answer(1, '練習問題');
    const PRE = '配属前の確認テスト[\\s\\S]*/ 8';
    await waitFor(new RegExp(PRE));
    const twoLine = await evaluate(`[...document.querySelectorAll('button')].filter((b)=>b.innerText.split('\\n').length===2&&b.innerText.startsWith('どちらかといえば')).map((b)=>b.innerText.split('\\n')[1])`);
    check(JSON.stringify(twoLine) === '["正常","詐欺"]', `評定ボタン：「どちらかといえば」のあとで改行（${JSON.stringify(twoLine)}）`);
    await snap('03-pre-item');
    await answer(5, PRE);
    // 途中で再読み込み → 6問目から
    await send('Page.reload');
    await sleep(2000);
    await send('Page.bringToFront');
    const afterReload = await waitFor(/問 \d+ \/ 8/);
    check(/問 6 \/ 8/.test(afterReload), '事前テストの途中で再読み込みすると続き（6問目）から再開する');
    await answer(3, PRE);

    const b1 = await waitFor(/研修 1 \/ 2/);
    check(/研修資料/.test(b1) && /先輩/.test(b1), '研修 1/2：「研修資料」の掲示と先輩の一言（グループ2は資料が先）');
    await snap('04a-block1-intro');
    await click('はじめる →');
    await waitFor(/窓口の仕事/);
    const intro = await text();
    check(/確認ルール/.test(intro) && (intro.match(/見比べる|可能性が高い/g) || []).length >= 3, '資料の1ページ目に確認ルール3つ（短くした文面）');
    await snap('04-material-intro');
    await click('次のページ →');
    await waitFor(/事例 1/);
    const m1 = await text();
    check(/家族|兄/.test(m1) && /答え：/.test(m1), '資料の事例1（組B：S2）に証拠と答えが出る');
    // 事例ページはゲームの解説メモと同じ形：判定に関係しない資料と詳しい解説は閉じておく
    check(!/やることメモ|星降る港/.test(m1) && /見比べる資料/.test(m1) && /覚えておくこと/.test(m1), '資料：判定に関係しない資料は最初は見せない（要点と覚えておくことは見せる）');
    check(/詳しい解説を読む/.test(m1) && !/オレオレ/.test(m1) && (await evaluate(`[...document.querySelectorAll('details')].every((d) => !d.open)`)), '資料：詳しい解説・そのほかの資料は閉じている');
    check(/登録済みの番号にかけ直して確かめる。/.test(m1) && !/決まり文句/.test(m1), '資料：要点・覚えておくことは研究2の短い文面（lib/research2/conciseText.ts）');
    check(!/判定には関係なし|（大学生）/.test(m1), '資料：相談者の立場と「判定には関係なし」を出さない');
    await snap('05-material-case1');
    // 「下にスクロール」：画面に収まらないときだけ出る → いちばん下まで見る → 上へ戻っても出ない
    const tall = await evaluate('document.documentElement.scrollHeight > window.innerHeight + 40');
    check(!tall || (await hint()), `資料：長いページなら「下にスクロール」が出る（スクロールが必要：${tall}）`);
    await evaluate('window.scrollTo(0, document.documentElement.scrollHeight)');
    await sleep(600);
    await evaluate('window.scrollTo(0, 0)');
    await sleep(600);
    check(!(await hint()), '資料：一度いちばん下まで見たら、上へ戻っても「下にスクロール」を出さない');
    await click('次のページ →');
    await waitFor(/事例 2/);
    await sleep(600);
    const tall2 = await evaluate('document.documentElement.scrollHeight > window.innerHeight + 40');
    check(!tall2 || (await hint()), `資料：次のページでも、長ければ改めて「下にスクロール」が出る（スクロールが必要：${tall2}）`);
    await snap('06-material-case2');
    await click('読み終えた →');
    await waitFor(/いま終えた「資料を読む学習」について/);
    await snap('07-tlx');
    check((await nextDisabled()) === true, '負荷の評定：未回答のうちは「次へ」が押せない');
    check((await evaluate(`document.querySelectorAll('input[type=range].is-unset').length`)) === 6, '負荷の評定：6項目ともつまみなし（未回答）で始まる');
    const tlxText = await text();
    check(/低い（うまくできた）/.test(tlxText) && !/^うまくできた$/m.test(tlxText), '負荷の評定：「うまくいかなかった感じ」も他と同じ「低い ↔ 高い」の向き');
    await setSliders([0, 3, 6, 9, 12, 15]);
    await sleep(200);
    check(/選んだ目盛り：15/.test(await text()), '負荷の評定：選んだ目盛りの数字が出る');
    await snap('07b-tlx-answered');
    await click('次へ →');

    // ゲーム（研究モード）：研修 2/2 の掲示 → 導入 → 朝の掲示 → 練習の窓口
    const b2 = await waitFor(/研修 2 \/ 2/);
    check(/実地研修/.test(b2), '研修 2/2：「実地研修」の掲示');
    await snap('07a-block2-intro');
    await click('はじめる →');
    await waitFor(/スキップ|スマホ相談窓口へ/);
    await snap('08-game-intro');
    // 会話：枠のクリックで進む（打ち途中なら全文表示 → もう一度で次の行）
    const talk = `document.querySelector('[aria-label="クリックで会話を進める"]').click()`;
    await evaluate(talk);
    await sleep(150);
    await evaluate(talk);
    await sleep(300);
    check(/2 \/ 3/.test(await text()), '会話：枠をクリックすると次の行へ進む');
    check(!(await evaluate(`[...document.querySelectorAll('button')].some((b)=>b.innerText.includes('次へ ▶'))`)), '会話：「次へ」ボタンがない');
    await click('スキップ', false);
    await waitFor(/窓口だより/);
    const morning = await text();
    check(/今日の確認ルール/.test(morning) && !/本日から追加/.test(morning) && !/研修 1 日目/.test(morning), '朝の掲示：ルール3つを「今日の確認ルール」として表示');
    check((morning.match(/見比べる|可能性が高い/g) || []).length >= 3, '朝の掲示：ルールが3つとも出ている');
    check(!/音：/.test(morning), '朝の掲示：音のオン・オフを出さない');
    await snap('09-game-morning');
    await click('窓口を開ける →');
    await sleep(2500);
    await snap('10-game-booth');
    const booth = await text();
    check(/練習/.test(booth), 'ゲーム：練習の窓口が開く');
    const props = await evaluate(`[...document.querySelectorAll('img')].filter((i)=>i.src.includes('/props/pencup.png')||i.src.includes('/props/tray.png')).length`);
    check(props === 2, `窓口：手前の小物（ペン立て・書類トレイ）がある（${props}）`);
    check(/スマホ相談窓口/.test(booth), '窓口：ガラスのステッカーがある');
    const desk = await state('scamDetective.desk');
    check(desk?.studyMode === true && JSON.stringify(desk?.caseOrder) === '[1,101]', 'ゲーム：研究モード・組A（S1・S101）で始まっている');
    // 「整理」：相談者を呼び、カウンターの書類を3枚机へ出してから整理 → 見出しが見えるよう段差が付く
    await click('🔊 次の方どうぞ');
    for (let i = 0; i < 40; i++) {
      if ((await evaluate(`document.querySelectorAll('[aria-label$="を机へ出す"]').length`)) >= 3) break;
      await sleep(250);
    }
    // 研究2の練習：手順は先輩のセリフで伝える（画面上部は手順の番号だけ）
    await waitFor(/まずはカウンターの書類を/);
    const step1 = await text();
    check(/手順 1 \/ 4/.test(step1) && !/① カウンターの書類を/.test(step1), '練習：手順1を先輩のセリフで伝え、上部は手順の番号だけ');
    check(!/（窓口の先輩）|・練習/.test(step1), '練習：相談票に立場と「・練習」を出さない');
    // カウンターのミニを1枚ずつタップ（押して離す）して机へ出す（同時にタップすると1枚目の処理中で受け付けられない）
    for (const name of ['カレンダー', 'メモ', 'ポスター']) {
      await evaluate(`(()=>{const b=[...document.querySelectorAll('[aria-label$="を机へ出す"]')].find((x)=>x.getAttribute('aria-label').startsWith(${JSON.stringify(name)}));if(!b)return;const r=b.getBoundingClientRect();const o={bubbles:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2,pointerId:1,isPrimary:true,button:0};b.dispatchEvent(new PointerEvent('pointerdown',o));window.dispatchEvent(new PointerEvent('pointerup',o));})()`);
      await sleep(500);
    }
    await waitFor(/次は右上の赤い/);
    check(/手順 2 \/ 4/.test(await text()), '練習：書類を机に出すと、先輩のセリフが手順2に進む');
    const onDesk = await evaluate(`[...document.querySelectorAll('[data-doc]')].map((d)=>d.getAttribute('data-doc'))`);
    check(['calendar', 'receipt', 'poster'].every((k) => onDesk.includes(k)), `整理の前：資料3枚が机に出ている（${onDesk}）`);
    await click('▤ 整理');
    await sleep(600);
    const tops = await evaluate(`['calendar','receipt','poster'].map((k)=>parseFloat(document.querySelector('[data-doc="'+k+'"]').style.top))`);
    check(tops[1] - tops[0] >= 30 && tops[2] - tops[1] >= 30, `整理：資料が見出しの見える段差で重なる（上端 ${tops}）`);
    await snap('10b-game-arranged');
    // 日次レポート（今日の記録）：判定2件を入れた状態にして再読み込み → 画面全体を横に使う配置、カードなし。
    // あわせて、判定のたびに案件ログが研究の記録（gameCasesSoFar）へ写ることを確かめる
    await evaluate(`(()=>{const k='scamDetective.desk';const o=JSON.parse(sessionStorage.getItem(k));const base={day:1,decision:'report',confidence:4,hintUsed:false,hintAt:null,docTabViews:[],fieldSelections:[],linkEvents:[],comparisons:[],keyPairCompared:false,bulletinOpens:0,bulletinPages:[],inspectToggles:0,docEvents:[],reviewViewMs:1000,stampDrops:0,memoOpens:0,memoOpenMs:0,dialogueSkipped:false,portraitShown:true,openedAt:1,decidedAt:60001,rtMs:60000};o.state.logs=[{...base,scenarioId:0,order:0,correct:true,outcome:'hit',scoreDelta:0},{...base,scenarioId:1,order:1,correct:true,outcome:'hit',scoreDelta:10},{...base,scenarioId:101,order:2,decision:'report',correct:false,outcome:'fa',scoreDelta:-10}];o.state.practiceDone=true;o.state.phase='dayReport';sessionStorage.setItem(k,JSON.stringify(o));})()`);
    await open(base + 'study/?g=2&fixed=1&debug=1');
    await waitFor(/今日の記録/);
    await sleep(4000);
    const report = await text();
    check(/今日の記録/.test(report) && !/1日目の記録|手口カード/.test(report) && /止めすぎ/.test(report), '今日の記録：日付と手口カードを出さず、講評を出す');
    const wide = await evaluate(`(()=>{const m=document.querySelector('main.night-screen');const cols=getComputedStyle(m).gridTemplateColumns.split(' ').length;return {w:m.getBoundingClientRect().width,vw:window.innerWidth,cols};})()`);
    check(wide.cols === 2 && wide.w >= wide.vw - 2, `今日の記録：画面全体を横に使う2列の配置（幅 ${Math.round(wide.w)}/${wide.vw}・${wide.cols}列）`);
    await snap('10c-game-dayreport');
    const prog = await state('scamDetective.study2');
    check(prog.gameCasesSoFar?.length === 3, `判定のたびに案件ログを研究の記録へ写す（gameCasesSoFar ${prog.gameCasesSoFar?.length} 件）`);
    // 案件の操作（照合・スタンプ）は人が確認する。ここでは段階を飛ばす
    await click('段階を飛ばす');
    await waitFor(/いま終えた「ゲーム」について/);
    await setSliders([5, 10, 15, 20, 1, 2]);
    await sleep(200);
    await click('次へ →');

    const postIntro = await waitFor(/研修後の確認テスト/);
    check(/1回目とは別の問題/.test(postIntro), '事後テストの前に「研修後の確認テスト」の掲示');
    await click('はじめる →');
    await answer(8, '研修後の確認テスト[\\s\\S]*/ 8');
    await waitFor(/アンケート/);
    await snap('11-survey');
    check((await evaluate(`document.querySelectorAll('input[type=range].is-unset').length`)) === 4, 'アンケート：4項目ともつまみなし（未回答）で始まる');
    await setSliders([4]);
    await sleep(200);
    await snap('11b-survey-answered');
    await click('ゲーム');
    await click('送信する →');
    const done = await waitFor(/参加者コード/);
    check(/研修修了/.test(done), '終了画面が「研修修了」');
    check(!/study\/delayed/.test(done), '終了画面にふりかえりテストのURLを出さない');
    await snap('12-done');
    const code = (done.match(/\n([1-4][A-Z2-9]{5})\n/) || [])[1];
    check(!!code && code[0] === '2', `終了画面に参加者コード（先頭がグループ番号）：${code}`);

    const s = await state('scamDetective.study2');
    check(s.phase === 'done' && s.completed, '段階が done・完了フラグ');
    check(s.preTest.length === 8 && s.postTest.length === 8, `事前 ${s.preTest.length}・事後 ${s.postTest.length} 問を記録`);
    check(new Set(s.preTest.map((a) => a.twinId)).size === 8, '事前：8テンプレートが1回ずつ');
    const pre = Object.fromEntries(s.preTest.map((a) => [a.twinId, a.questionId]));
    check(s.postTest.every((a) => pre[a.twinId] && pre[a.twinId] !== a.questionId), '同じテンプレートの双子が事前と事後で逆');
    const gameTactics = new Set(s.preTest.filter((a) => a.condition === 'game').map((a) => a.tactic));
    check(gameTactics.size === 2 && gameTactics.has('delivery') && gameTactics.has('warning'), 'グループ2：宅配・警告がゲーム、家族・アカウントが資料');
    check(s.materialBlock?.set === 'B' && s.materialBlock.views.length === 3, `資料の表示記録 ${s.materialBlock?.views.length} ページ（組B）`);
    check(s.tlx.length === 2 && s.tlx[0].kind === 'material' && s.tlx[1].kind === 'game', '負荷の評定がブロックごとに2回（資料 → ゲーム）');
    check(s.tlx[0].mental === 0 && s.tlx[0].frustration === 15 && s.tlx[1].performance === 20, 'スライダーの値がそのまま記録される');
    check(s.tlx[1].physical === 10, '未回答のつまみの位置（中央）と同じ値を選んでも回答として記録される');
    check(s.survey?.preference === 'game' && s.survey.gameEnjoy === 4, 'アンケートを記録');
    check(s.playStyle === null && s.contentVersion === 'study2-v9-8q' && s.schemaVersion === 4, 'ゲームを飛ばしたのでタイプ診断は null、版は study2-v9-8q・保存形式 4');
    check(s.assignMethod === 'manual' && s.assignSlot === null && s.group === 2, 'URL で指定したグループは assignMethod: manual で記録');
    // タイプ診断の表示：保存された状態に診断結果を入れて再読み込み → 研修修了に出る。正誤は出さない
    await evaluate(`(()=>{const k='scamDetective.study2';const o=JSON.parse(sessionStorage.getItem(k));o.state.playStyle={id:'carefulChecker',cases:2,avgComparisons:3,medianRtMs:150000,meanConfidence:4.5,sure:true};sessionStorage.setItem(k,JSON.stringify(o));})()`);
    await send('Page.reload');
    await sleep(2000);
    await send('Page.bringToFront');
    const doneStyle = await waitFor(/あなたの研修スタイル/);
    check(/じっくり照合タイプ/.test(doneStyle) && /判定までの時間/.test(doneStyle) && !/1件あたりの照合/.test(doneStyle), '研修修了：タイプ診断が出る（照合の回数の行は出さない）');
    check(!/正解率|点数|\d+ ?問中/.test(doneStyle), '研修修了：正誤や点数を出していない');
    await snap('12b-done-style');
    check(['consent', 'preIntro', 'pre', 'block1', 'tlx1', 'block2', 'tlx2', 'postIntro', 'post', 'survey', 'done'].every((k) => typeof s.phaseTimes[k] === 'number'), '各段階の開始時刻を記録');
    check(s.preTest.every((a) => a.reactionTimeMs >= 0 && a.position >= 1), '反応時間と出題位置を記録');

    console.log('B. /study/delayed');
    await open(base + 'study/delayed/');
    await waitFor(/ふりかえりテスト/);
    await evaluate(`(()=>{const i=document.querySelector('input');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(i,${JSON.stringify((code || '').toLowerCase())});i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await sleep(200);
    await click('次へ →');
    await waitFor(/研修の内容を覚えているか/);
    await click('練習問題を1問解く →');
    await answer(1, '練習問題');
    await answer(8, 'ふりかえりテスト[\\s\\S]*/ 8');
    const review = await waitFor(/全問の答えと見分け方/);
    await snap('13-delayed-review');
    check((review.match(/見分け方：/g) || []).length === 8 && /答え合わせ/.test(review), '答え合わせに8問');
    const d = await state('scamDetective.study2Delayed');
    check(d.answers.length === 8, `遅延 ${d.answers.length} 問を記録`);
    check(d.answers.every((a) => pre[a.twinId] === a.questionId), '遅延の表層が事前と同じ');
    check(d.answers.every((a, i) => a.condition === s.preTest.find((p) => p.twinId === a.twinId).condition), '遅延の学習条件が本実験と同じ');

    console.log('C. /study/?g=1（自動割付・通信なし）');
    await evaluate('sessionStorage.clear()');
    await open(base + 'study/?g=1&debug=1');
    const consentAuto = await waitFor(/研究への参加の確認/);
    check(!/実験者確認：グループ/.test(consentAuto), '自動割付：同意画面にグループ番号が出ない');
    const before = await state('scamDetective.study2');
    check(!before?.participantCode && before?.group === null, '自動割付：同意の前はグループ・参加者コードがない');
    await evaluate(`document.querySelector('input[type=checkbox]').click()`);
    await sleep(200);
    const t0 = Date.now();
    await click('同意して始める →');
    await waitFor(/全部で8問/, 20000);
    const waited = Date.now() - t0;
    const auto = await state('scamDetective.study2');
    check([1, 2, 3, 4].includes(auto.group) && auto.participantCode[0] === String(auto.group), `自動割付：グループ ${auto.group}・参加者コード ${auto.participantCode}（先頭がグループ番号）`);
    check(auto.assignMethod === 'fallback' && auto.assignSlot === null && typeof auto.assignedAt === 'number', `自動割付：カウンタに届かないのでランダム（${auto.assignMethod}）。待ち時間 ${waited}ms`);
    check(waited < 9000, `自動割付：通信できなくても待ち時間は約5秒以内（${waited}ms）`);
    check(auto.consent.agreed && Object.keys(auto.twinAssignment).length > 0, '自動割付：同意と双子の割付が記録される');
    await send('Page.reload');
    await sleep(2000);
    await send('Page.bringToFront');
    await waitFor(/全部で8問/);
    const again = await state('scamDetective.study2');
    check(again.participantCode === auto.participantCode && again.group === auto.group, '自動割付：再読み込みしても割り付け直さない');
    // テスト実行（?test=1）で割り付けたタブを本番の URL で開き直したときは、続きにせず同意からやり直す
    await evaluate(`(()=>{const k='scamDetective.study2';const o=JSON.parse(sessionStorage.getItem(k));o.state.testRun=true;sessionStorage.setItem(k,JSON.stringify(o));})()`);
    await open(base + 'study/?g=1');
    await waitFor(/研究への参加の確認/);
    const fresh = await state('scamDetective.study2');
    check(!fresh.participantCode && fresh.testRun === false, `テスト実行のタブを本番の URL で開き直すと、同意からやり直す（コード：${fresh.participantCode || 'なし'}）`);

    check(errors.length === 0, `ページの未処理例外 ${errors.length} 件${errors.length ? '：' + errors[0] : ''}`);
  } catch (e) {
    if (errors.length) console.error('ページの例外:', errors.slice(0, 3));
    throw e;
  } finally {
    try {
      ws && ws.close();
    } catch {}
    proc.kill();
    await sleep(500);
    try {
      fs.rmSync(profile, { recursive: true, force: true });
    } catch {}
  }
  console.log(`スクリーンショット：${outDir}`);
  if (failures.length) {
    console.error(`NG ${failures.length} 件`);
    process.exit(1);
  }
  console.log('通し確認 OK');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
