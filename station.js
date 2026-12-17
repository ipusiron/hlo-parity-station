const stationView = (() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const put = (id, value) => { $(id).textContent = value; };
  const P = globalThis.Parity;
  const requested = new URLSearchParams(location.search).get('lang');
  const storageKey = 'hlo-parity-station-';
  function saved(key) {
    try { return localStorage.getItem(storageKey + key); } catch { return null; }
  }
  function remember(key, val) {
    try { localStorage.setItem(storageKey + key, val); } catch { /* Private session. */ }
  }
  const preferred = [requested, saved('lang')].find(value => ['ja', 'en'].includes(value));
  let ja = preferred ? preferred === 'ja' : /^ja/i.test(navigator.language);
  const t = (jp, en) => ja ? jp : en;
  const corners = [3, 5, 9, 11];
  const labels = () => [
    t('1枚を直す', 'Repair a dot'), t('検査のしくみ', 'Parity check'),
    t('2から5へ', 'Turn 2 into 5'), t('修理の落とし穴', 'Repair trap'),
    t('自由実験', 'Draw & test'), t('原理解説', 'How it works')
  ];
  const titles = () => [
    t('元の数字を知らなくても直せる？', 'Fix it without the original?'),
    t('なぜ矢印が出る？', 'What triggers an arrow?'),
    t('2番線を5番線に変えよう', 'Change platform 2 to 5'),
    t('同じ直し方で大丈夫？', 'Will the same repair work?'),
    state.edit ? t('好きな絵を描こう', 'Draw your own sign') : t('絵を変えても検査に合格できる？', 'Can a different sign pass?')
  ];
  const col = i => 'ABC'[i];
  const coord = i => col(i % 3) + (Math.floor(i / 3) + 1);
  const odd = bit => bit ? t('奇数', 'odd') : t('偶数', 'even');
  const cells = [...Array(15).keys()];
  const digits = [...Array(10).keys()];
  function blank() { return Array(15).fill(0); }
  function initial(i) {
    const sent = P.digit(2);
    const changed = [[7], [7], [], corners.slice(0, 3), []][i] || [];
    return {sent, shown:P.flip(sent, changed), history:[], guide:false, edit:i === 4, axis:'r2', lines:{r:'r2',c:'c1'}, preset:'2'};
  }
  const states = labels().map((_, i) => initial(i));
  let mode = 0, state = states[mode], audio, sound = saved('click') === 'on';
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) sound = false;
  function audioLabel() {
    $('sound').disabled = !Audio;
    $('sound').setAttribute('aria-pressed', String(sound));
    put('volume', Audio ? t('音 ', 'Sound ') + (sound ? 'ON' : 'OFF') : t('音なし', 'No audio'));
  }
  function tap(total = 1) {
    if (!sound || !Audio) return;
    try {
      audio ??= new Audio();
      if (audio.state !== 'running') audio.resume().catch(() => { sound = false; audioLabel(); });
      const tick = audio.createBuffer(1, Math.floor(audio.sampleRate * .037), audio.sampleRate);
      const values = tick.getChannelData(0);
      for (let n = 0; n < values.length; n++) {
        const s = n / audio.sampleRate;
        values[n] = (.48 * Math.sin(6000 * s) + .28 * Math.sin(14700 * s) + Math.random() - .5) * Math.exp(-140 * s) * .16;
      }
      for (let n = 0; n < Math.min(total, 4); n++) {
        const src = audio.createBufferSource();
        src.buffer = tick;
        src.playbackRate.value = 1 - .08 * n;
        src.connect(audio.destination);
        src.start(audio.currentTime + .045 * n);
      }
    } catch { sound = false; audioLabel(); }
  }

  const append = (parent, tag, cls = '', txt = '') => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    node.textContent = txt;
    parent.append(node);
    return node;
  };
  const nav = labels().map((_, i) => {
    const button = append($('modes'), 'button');
    button.type = 'button';
    button.dataset.step = String(i);
    return button;
  });
  const quiz = document.createElement('a');
  const relay = document.createElement('a');
  nav[3].after(relay, quiz);
  const controls = cells.map(i => {
    const btn = append($('dots'), 'button', 'dot');
    btn.type = 'button';
    const disc = append(btn, 'span', 'rotor');
    append(disc, 'i');
    append(disc, 'i');
    append(btn, 'strong').setAttribute('aria-hidden','true');
    btn.addEventListener('click', () => change([i]));
    btn.addEventListener('keydown', event => {
      const off = {ArrowUp:-3, ArrowDown:3, ArrowLeft:-1, ArrowRight:1}[event.key];
      if (off === undefined) return;
      event.preventDefault();
      if (Math.abs(off) === 1 && Math.floor(i / 3) !== Math.floor((i + off) / 3)) return;
      controls[i + off]?.focus();
    });
    return btn;
  });
  // While drawing, preview the parity that will be sent. After sending, it is fixed.
  const sentChecks = () => Erasures.checks(state.edit ? state.shown : state.sent);
  const japaneseIntro = Array.from($('intro').children);
  const ticket = $('specs').parentElement;
  $('spec-title').addEventListener('click', () => {
    const expand = $('rules').hidden;
    $('rules').hidden = !expand;
    $('spec-title').setAttribute('aria-expanded', String(expand));
    if (expand) $('specs').scrollIntoView({block:'nearest'});
  });

  function describeSign() {
    put('spec-title', t('判定ルール', 'Rules'));
    const rules = $('rules');
    rules.replaceChildren();
    function rule(heading, description) {
      const row = append(rules, 'div');
      append(row, 'dt', '', heading);
      append(row, 'dd', '', description);
    }
    rule(t('表示するデータ', 'Display data'),
      t('この架空の発車標は、5行×3列の板で15ビットの絵を表します。黄色は1、紺色は0です。A2は左端の列の上から2枚目です。',
        'This fictional sign has 15 dots in five rows and three columns. Each dot represents one bit. Yellow is 1 and navy is 0. A2 is the leftmost dot in the second row.'));
    rule(t('検査用の8ビット', 'Eight parity bits'),
      t('右の5枚は行ごとの水平パリティ、下の3枚は列ごとの垂直パリティです。大きな板の黄色が偶数枚なら0、奇数枚なら1を記録します。検査用の8ビットは正しく届くと仮定し、送信後は固定します。',
        'The five bits on the right store horizontal parity. The three below store vertical parity. Count only the large yellow dots. Record 0 for even and 1 for odd. We assume all eight bits arrive intact and stay fixed.'));
    rule(t('縦・横の検査', 'Parity check'),
      t('黄色の枚数が偶数から奇数、または奇数から偶数に変わると、その行の右や列の下に矢印が出ます。8ビットがすべて送信時と同じなら「合格」です。',
        'An arrow on the right marks a row whose parity changed. An arrow below the sign marks a column whose parity changed. The check passes if all eight parity bits match.'));
    rule(t('1枚を直せる条件', 'Correcting one error'),
      t('裏返った板が1枚だけとわかっていれば、矢印の交点を押すと元に戻ります。矢印が縦横に1本ずつ出ただけでは、誤りが1枚とは限りません。',
        'If you know that exactly one dot flipped, press the intersection to restore it. A single pair of arrows alone cannot tell you how many dots flipped.'));
    rule(t('送った絵と比較', 'Original image'),
      t('答え合わせのために、送った絵も別に残しています。15枚を1枚ずつ比べ、すべて同じときだけ「元の絵と一致」と表示します。実験1では修理が終わるまで答えを隠します。',
        'The lesson keeps a separate copy of the original for feedback. The images are identical only if all 15 dots match. Experiment 1 hides the answer until the repair is complete.'));
    $('spec-title').hidden = false;
  }

  function localizeHeader() {
    const lang = t('ja','en');
    $('home').href = 'https://hackinglab.online/?lang=' + lang;
    $('previous').href = 'https://ipusiron.github.io/hlo-cipher-mill/?lang=' + lang;
    $('lang').lang = t('en','ja');
    put('lang',t('EN','日本語'));
    if (ja) $('intro').replaceChildren(...japaneseIntro);
    else put('intro', 'Use a departure board to see which errors you can fix.');
    put('choose',t('実験を選ぶ','Activity'));
    $('lesson').setAttribute('aria-label',$('choose').textContent);
    const transfer = t('2駅で通信実験','Two stations');
    const check = t('確認10問','Quiz');
    for (const [link, name, num, label] of [[relay,'relay','05',transfer],[quiz,'quiz','06',check]]) {
      link.href = name + '.html?lang=' + lang;
      link.replaceChildren();
      append(link,'b','',num);
      append(link,'span','',label);
    }
    $('modes').setAttribute('aria-label', $('choose').textContent);
    $('lesson').replaceChildren();
    labels().forEach((label,i) => {
      const num = i < 4 ? '0' + (i + 1) : '';
      nav[i].replaceChildren();
      if (num) append(nav[i], 'b', '', num);
      append(nav[i], 'span', '', label);
      $('lesson').add(new Option((num ? num + '  ' : '') + label, String(i)));
    });
    const menu = $('lesson');
    menu.add(new Option('05  ' + transfer, 'relay'), 4);
    menu.add(new Option('06  ' + check, 'quiz'), 5);
    updateMenu();
    audioLabel();
  }
  function updateMenu() {
    const isRelay = $('relay') || $('recovery');
    const current = isRelay ? relay : $('quiz') ? quiz : null;
    for (const link of [relay, quiz]) {
      if (link === current) link.setAttribute('aria-current','step');
      else link.removeAttribute('aria-current');
    }
    $('lesson').value = isRelay ? 'relay' : current ? 'quiz' : String(mode);
    nav.forEach((button,i) => button.setAttribute('aria-pressed',String(!current && i === mode)));
  }
  let headerChanged = false;
  function localize() {
    const lang = t('ja','en');
    document.documentElement.lang = lang;
    document.title = 'HLO Parity Station | ' + t('発車標で学ぶ誤り検出', 'Find errors on a station sign');
    localizeHeader();
    headerChanged = false;
    put('textJump',t('「TRACK 02」を送るには？ →','How can we send “TRACK 02”? →'));
    $('undo').querySelector('span').textContent = t('1手戻す','Undo');
    $('view3d').querySelector('span').textContent = t('立体で見る','3D view');
    put('caption',stationCaptions[lang]);
    put('sentlabel',t('送った絵','Sent'));
    put('shownlabel',t('今の表示','On display'));
    put('parityLabel',t('縦・横の検査','Parity check'));
    put('sameLabel',t('送った絵と比較','Original image '));
    append($('sameLabel'),'span','',t('（答え合わせ用）','(for feedback)'));
    put('horizontal',t('水平パリティ','Horizontal parity'));
    put('vertical',t('垂直パリティ','Vertical parity'));
    put('template',t('下絵','Template'));
    $('digit').replaceChildren();
    $('digit').add(new Option(t('空白','Blank'),'blank'));
    digits.forEach(i => $('digit').add(new Option(String(i), String(i))));
    const custom = new Option(t('手描き','Custom'),'custom');
    custom.disabled = true;
    $('digit').add(custom);
    put('tip',t('大きな板で絵を描くと、右と下の小さな板も変わります。「この絵を送る」で小さな板の値を固定します。','Draw with the large dots. The small dots update until you send the sign, then stay fixed.'));
    describeSign();
    audioLabel();
    theory();
  }

  function miniature(id, board, hidden) {
    const el = $(id);
    el.replaceChildren();
    el.classList.toggle('conceal', hidden);
    el.setAttribute('role','img');
    if (hidden) {
      el.textContent = '?';
      el.setAttribute('aria-label', t('修理後に表示','Revealed after the repair'));
      return;
    }
    board.forEach(bit => append(el,'i',bit ? 'on' : ''));
    const num = digits.find(n => P.digit(n).every((bit,i) => board[i] === bit));
    const asBits = Array.from({length:5},(_,i) => board.slice(i*3,i*3+3).join('')).join(' / ');
    el.setAttribute('aria-label', num === undefined ? asBits : t('数字の','Digit ') + num);
  }

  function describeMismatch(rs,cs) {
    const mismatchRows = rs.map(i => i+1).join(', ');
    const mismatchCols = cs.map(col).join(', ');
    return [rs.length ? t(mismatchRows+'行目', (rs.length === 1 ? 'Row ' : 'Rows ') + mismatchRows) : '',
      cs.length ? t(mismatchCols+'列', (cs.length === 1 ? 'Column ' : 'Columns ') + mismatchCols) : ''].filter(Boolean).join(t('・',' + '));
  }

  const changesToFive = () => P.compare(state.shown, P.digit(5)).changed;

  function assess() {
    const data = P.compare(state.sent, state.shown);
    const remaining = mode === 2 ? changesToFive() : [];
    const success = mode === 2 ? remaining.length === 0 :
      mode === 4 && !state.edit && data.changed.length === 4 && data.pass;
    return {...data, remaining, success};
  }

  function indicators(data) {
    const {edit, shown, sent} = state;
    const {rows:rs, cols:cs, pass, same, changed} = data;
    const concealed = mode === 0 && !same;
    $('checks').hidden = edit || mode === 1;
    const legend = $('assumption');
    legend.replaceChildren();
    if (mode === 0 || mode === 3) {
      for (const [name,meaning] of [
        [t('水平パリティ','Horizontal parity'),t('横に3枚ずつ数え、右に記録','Count across 3 dots. Read the bit on the right.')],
        [t('垂直パリティ','Vertical parity'),t('縦に5枚ずつ数え、下に記録','Count down 5 dots. Read the bit below.')]
      ]) {
        const line = append(legend,'span');
        append(line,'strong','',name);
        line.append(meaning);
      }
      legend.append(t('大きな板の黄色が偶数枚なら0、奇数枚なら1です。','Count only large yellow dots. Even gives 0, odd gives 1.'));
    }
    $('inspector').hidden = mode !== 1;
    $('sketch').hidden = !edit;
    $('digit').value = state.preset;
    const record = sentChecks();
    const focus = mode === 1 ? Number(state.axis[1]) + (state.axis[0] === 'r' ? 0 : 5) : -1;
    P.renderChecks($('rows'), $('cols'), record, edit ? null : data, focus);
    put('boardRecord', (edit ? t('送信前の値。','Preview. ') : t('送信時の記録。','Sent parity. ')) +
      t('右の水平パリティ、上から ', 'Horizontal parity on the right, top to bottom: ') + record.slice(0,5).join(' ') +
      t('。下の垂直パリティ、左から ', '. Vertical parity below, left to right: ') + record.slice(5).join(' '));
    miniature('sent', sent, concealed);
    miniature('shown', shown, false);
    const start = mode === 2 && same;
    $('parity').className = start ? '' : pass ? 'yes' : 'no';
    put('parity', start ? t('8ビットすべて一致','All 8 bits match') :
      pass ? t('✓ 合格','✓ Passed') : t('! 不一致','! Mismatch'));
    $('same').className = concealed || mode === 2 ? '' : same ? 'yes' : 'no';
    $('same').toggleAttribute('data-goal',data.success);
    put('same', concealed ? t('修理後に表示','Hidden for now') : start ? t('違いなし（0枚）','0 differences') :
      same ? t('✓ 元の絵と一致','✓ Identical') :
      (data.success || mode === 2 ? '' : '× ') + t(changed.length + '枚違う',changed.length + (changed.length === 1 ? ' difference' : ' differences')));
    const mismatch = describeMismatch(rs,cs);
    const note = edit ? t('作図中　検査は送信後に始まります。','Drawing mode · Send to start checking.') :
      start ? t('送った「2」と同じなので、矢印は点いていません。','The sign still shows the original 2, so no arrows are lit.') :
      mode === 2 && data.success ? t('✓ 目標達成。「5」に変わっても、検査用の8ビットはすべて一致します。','✓ You made a 5. All eight parity bits still match.') :
      mode === 2 && pass ? t('検査は通りましたが、まだ「5」ではありません。','The checks pass, but the sign does not show 5 yet.') :
      data.success ? t('✓ 目標達成。4枚変えても矢印は出ません。','✓ Goal reached. Four dots changed and no arrows remain.') :
      !pass ? t('矢印が出た場所　' + mismatch, 'Arrows at ' + mismatch) :
      same ? t('✓ 検査に合格。送った絵と同じです。','✓ Check passed. The images match.') :
      t('！ 検査に合格。でも絵が違います。','! Check passed, but the images differ.');
    $('quick').classList.toggle('neutral', mode === 2 && !data.success);
    $('quick').classList.toggle('danger', mode !== 2 && !edit && !same && !data.success);
    if ($('quick').textContent !== note) put('quick',note);
  }

  function inspect() {
    const [axis,index] = state.axis;
    const view = P.line(state.shown,axis,+index), original = P.line(state.sent,axis,+index);
    const horizontal = axis === 'r';
    $('horizontal').setAttribute('aria-pressed', String(horizontal));
    $('vertical').setAttribute('aria-pressed', String(!horizontal));
    put('lineLabel', horizontal ? t('横に3枚','Across 3 dots') : t('縦に5枚','Down 5 dots'));
    const picker = $('line');
    if (picker.options[0]?.value !== axis + '0' || picker.lang !== document.documentElement.lang) {
      picker.lang = document.documentElement.lang;
      picker.replaceChildren();
      for (let i=0; i < (horizontal ? 5 : 3); i++) {
        const name = horizontal ? t((i + 1)+'行目','Row '+(i + 1)) : t(col(i)+'列','Column '+col(i));
        picker.add(new Option(name,axis+i));
      }
    }
    picker.value = state.axis;
    $('bits').replaceChildren();
    view.bits.forEach(bit => append($('bits'),'b',bit ? 'on' : '', String(bit)));
    put('arithmetic', view.bits.join(' ⊕ ') + ' = ' + view.parity);
    const match = original.parity === view.parity;
    const side = horizontal ? t('右','right') : t('下','bottom');
    const comparison = t('送信時 ','Sent ') + original.parity + (match ? ' ＝ ' : ' ≠ ') + t('今 ','Now ') + view.parity;
    put('comparison',comparison);
    append($('comparison'),'strong','',match ? t('一致','Match') : t('不一致','Mismatch'));
    $('comparison').classList.toggle('different',!match);
    put('counts',t('黄色は送信時に'+original.count+'枚（'+odd(original.parity)+'）、今は'+view.count+'枚（'+odd(view.parity)+'）です。',
      'Yellow dots when sent: '+original.count+' ('+odd(original.parity)+'). Now: '+view.count+' ('+odd(view.parity)+'). ') +
      (match ? t(side+'の小さな板の値と同じなので、矢印は出ません。','The result matches the small dot at the '+side+', so the arrow stays off.') :
        t(side+'の小さな板の値と違うので、矢印が点きます。','The result differs from the small dot at the '+side+', so the arrow lights up.')));
    $('xorDetail').hidden = !state.guide;
    if (state.guide) {
      const diff = view.bits.map((bit,i) => bit ^ original.bits[i]);
      const positions = view.indices.filter((_,i) => diff[i]).map(coord);
      put('xorIntro', t('⊕ は同じ値なら0、違えば1です。上の式のように' + (axis === 'r' ? '1行分' : '1列分') + 'を順に計算すると、偶数なら0、奇数なら1になります。今度は、送信時と今の同じ位置どうしを比べましょう。',
        'XOR (⊕) gives 0 for equal bits and 1 for different bits. Across one line it gives parity, 0 for even and 1 for odd. Now compare matching positions vertically.'));
      const pairs = $('pairs');
      pairs.replaceChildren();
      for (const [label,bits] of [[t('送信時','Sent'),original.bits],[t('今の表示','Now'),view.bits],[t('同じ位置のXOR','Pairwise XOR'),diff]]) {
        append(pairs,'dt','',label);
        append(pairs,'dd','',bits.join(''));
      }
      put('xorChange',positions.length ?
        t('結果が1の位置が変わりました。今回は' + positions.join('、') + 'です。','Each 1 marks a change. Changed dots: ' + positions.join(', ') + '.') :
        t('すべて0なので、この範囲に変わった板はありません。','All zeros. No dots changed along this line.'));
    }
    return view.indices;
  }

  const guideOn = () => t('ヒントを隠す','Hide hint');
  function sandboxAdvice(data) {
    const n = data.changed.length;
    const previous = state.history.at(-1);
    const reducedByUndo = previous && P.compare(state.sent, previous.shown).changed.length < n;
    const retry = t('「送った絵に戻す」で同じ絵からやり直せます。','Use “Restore sent sign” to try again with your drawing.');
    if (n === 0) return [
      t('4枚だけ変えて検査に合格させましょう。まず好きな板を1枚押してください。','Make four dots different and still pass. Flip any dot to begin.'),
      t('同じ板を2回押すと元に戻ります。送った絵と違う位置を数えます。','Flipping a dot twice restores it. Count positions that differ from the sent sign.')];
    if (n < 3) return [
      t('今は' + n + '枚違います。別の板を押すと、どの矢印が消えそうですか？',
        n + (n === 1 ? ' dot differs.' : ' dots differ.') + ' Which arrows might disappear if you flip another dot?'),
      t('右の矢印は行、下の矢印は列を指します。1枚押すと、その行と列の矢印が切り替わります。','Look on the right for rows and below for columns. Each flip toggles one row arrow and one column arrow.')];
    if (n === 3) {
      if (data.crossing !== null) return [
        t('あと1枚で矢印を全部消せます。どの板を押しますか？','One more flip can clear every arrow. Which dot would you choose?'),
        t('矢印は縦と横に1本ずつです。両方を一度に変える位置を探しましょう。','One row and one column have arrows. Find the dot that changes both.')];
      return [
        t('あと1枚では矢印を全部消せません。','One more flip cannot clear every arrow. ') +
          (reducedByUndo ? t('1手戻して、3枚目の場所を変えましょう。','Undo and choose a different third dot.') : retry),
        t('矢印は右に' + data.rows.length + '本、下に' + data.cols.length + '本です。1枚で変えられるのは1行と1列だけです。',
          'Row arrows: ' + data.rows.length + '. Column arrows: ' + data.cols.length + '. One flip changes only one row and one column.')];
    }
    if (n === 4 && data.pass) return [
      t('4枚違うのに、検査に合格しました！','Four differences and the check still passes!'),
      t('変えた板は長方形の四隅です。関係する行と列では2枚ずつが裏返り、黄色の枚数の偶奇が変わりません。','The four dots form a rectangle. Each affected row and column changed twice, so its parity stayed the same.')];
    if (n === 4) return [
      t('4枚変えましたが、矢印が残っています。','Four dots differ and arrows remain. ') +
        (reducedByUndo ? t('1手戻し、矢印が縦と横に何本ずつあるか数えましょう。','Undo and count the row and column arrows.') : retry),
      t('3枚のときに矢印が縦と横に1本ずつなら、次の1枚で全部消せます。','After three flips, a single pair of arrows can be cleared with one more flip.')];
    return [
      t('今は' + n + '枚違い、検査は' + (data.pass ? '合格' : '不合格') + 'です。次は4枚だけ変えてみましょう。',
        n + ' dots differ. The check ' + (data.pass ? 'passes' : 'fails') + '. Try changing exactly four.'),
      retry];
  }

  function trapAdvice(data, guide) {
    const matchesStart = data.changed.join() === corners.slice(0,3).join();
    if (matchesStart) return [
      t('最初に3枚が裏返りました。実験1と同じように、矢印の交点を押してみましょう。','Three dots flipped in transit. Try pressing the intersection as in step 1.'),
      guide ? t('変わった3枚はA2、C2、A4です。矢印が指すC4は、送信時のままです。','A2, C2 and A4 changed. The arrows point to C4, which is still correct.') :
        t('交点の板を裏返せば、元の数字に戻るでしょうか？','Will flipping that dot restore the original?')];
    if (data.same) return [
      t('送った絵に戻せました。','You restored the original sign.'),
      t('最初に裏返っていたのはA2、C2、A4の3枚です。矢印が交わっていたC4は、送ったときと同じ色でした。',
        'A2, C2 and A4 were the three dots that flipped in transit. C4, where the arrows met, still had its original color.')];
    const retry = t('「やり直す」で最初の配置に戻すと、交点が1カ所でも修理を間違える例を試せます。','Restart to see how a single intersection can lead to a wrong repair.');
    if (data.pass) {
      const last = state.history.at(-1);
      const direct = last && P.compare(state.sent,last.shown).changed.join() === corners.slice(0,3).join();
      return [
        direct ? t('正しいC4を裏返し、誤りが3枚から4枚に増えました。','Flipping the correct dot C4 raised the error count from three to four.') :
          t('矢印は消えましたが、送った絵と' + data.changed.length + '枚違います。','The arrows are gone, but ' + data.changed.length + ' dots still differ.'),
        t('矢印が縦横1本ずつでも、誤りが1枚とは限りません。交点を直せるのは、1枚だけが裏返ったとわかっているときです。','One pair of arrows can also mean three errors. Repairing the intersection is reliable only when exactly one dot flipped.')];
    }
    const count = data.rows.length * data.cols.length;
    if (count === 1) return [
      t('交点は' + coord(data.crossing) + 'です。送った絵と比べ、その板が本当に違うか調べましょう。',
        'The arrows meet at ' + coord(data.crossing) + '. Compare the two pictures. Did that dot change?'), retry];
    return [count ? t('今は交点が' + count + 'カ所あります。矢印だけでは直す場所を選べません。','There are ' + count + ' intersections. The arrows alone cannot tell you which dot to fix.') :
      t('今は矢印が一方向だけに出ていて、交点がありません。','Only one direction has arrows. There is no intersection.'), retry];
  }

  function fiveAdvice({same, success, remaining, changed, rows, cols}) {
    if (same) return t('最初の1枚を裏返すと、どの行と列に矢印が点くでしょう？',
      'Which row and column will light up when you flip the first dot?');
    if (success) return t('2行目・4行目とA列・C列で、2枚ずつ変わりました。水平パリティも垂直パリティも元に戻り、検査では「2」と「5」を区別できません。',
      'Rows 2 and 4 and columns A and C each changed in two places. Both horizontal and vertical parity returned to their original values. The checks cannot tell 2 from 5.');
    if (remaining.length === 1) return t('最後の1枚（' + coord(remaining[0]) + '）を裏返すと、矢印はどうなるでしょう？',
      'What will happen to the arrows when you flip the last dot, ' + coord(remaining[0]) + '?');
    if (changed.some(i => !corners.includes(i))) return t('点線は「5」と違う場所です。余分に裏返した板にも点線が付きます。',
      'The rings mark every dot that differs from 5, including any extra dots you flipped.');
    if (changed.length === 1) return t('1枚を裏返すと、その行の水平パリティと、その列の垂直パリティが変わります。',
      'One flip changes horizontal parity in its row and vertical parity in its column.');
    if (!rows.length) return t('同じ行で2枚変わり、水平パリティが元に戻りました。列の矢印は2本残ります。',
      'Two flips in one row restored its horizontal parity. Two column arrows remain.');
    if (!cols.length) return t('同じ列で2枚変わり、垂直パリティが元に戻りました。行の矢印は2本残ります。',
      'Two flips in one column restored its vertical parity. Two row arrows remain.');
    return t('別々の行と列で1枚ずつ変わり、行と列に2本ずつ矢印が点きました。',
      'The flipped dots are in different rows and columns. Two row arrows and two column arrows light up.');
  }

  function lesson(data) {
    const {guide, edit, history} = state;
    const {same, changed, pass} = data;
    const pristine = !history.length;
    let prompt, text, hint = '', next = '', command = 'next';
    const last = t('最初から試す','Start over');
    const assist = guide ? guideOn() : t('ヒントを見る','Show hint');
    const {success} = data;
    const more = $('further');
    // Step 04 can end with the original sign or a different sign that passes.
    const relayNext = mode === 3 && pass;
    more.hidden = relayNext;
    $('drawJump').hidden = !relayNext;
    put('drawJump',t('自由実験へ →','Draw & test →'));
    $('explore').hidden = mode !== 1 && mode !== 3;
    $('textJump').hidden = mode !== 3;
    if (!$('explore').hidden) {
      more.href = (mode === 1 ? 'relay' : 'quiz') + '.html?lang=' + t('ja','en');
      more.textContent = mode === 1 ? t('2駅で欠けた1枚を復元する →','Restore a missing dot between stations →') :
        t('06　確認10問に挑戦する →','06　Take the 10-question quiz →');
    }
    if (mode === 0) {
      prompt = same ? t('修理できました！ 送った数字は「2」。横と縦の矢印が両方とも消えました。','Fixed! The original number was 2. Both arrows disappeared.') :
        pristine ? t('丸い板が1枚だけ裏返りました。右と下の矢印が交わるところの板を押してください。','One dot flipped. Press the dot where the two arrows meet.') :
        t('まだ元の絵に戻っていません。直前の操作を戻して、もう一度試しましょう。','The sign still differs. Undo your last move and try again.');
      text = same ? t('1枚だけが違うときは、矢印が指す行と列の交点が誤りの場所です。','With exactly one wrong dot, the two arrows pinpoint its location.') :
        guide ? t('上から3行目、左から2列目のB3です。紺色の板を押すと黄色に変わります。','Find B3, the middle dot in the third row. Press it to turn it yellow.') :
        t('小さな板は送信時の記録です。今の偶奇と違うところに矢印が点きます。','Small dots store the original parity. Only a mismatch lights an arrow.');
      if (same) next = t('次へ　検査のしくみ →','Next · Parity check →');
      else if (pristine) { next = assist; command = 'guide'; }
      else { next = last; command = 'reset'; }
    } else if (mode === 1) {
      prompt = t('水平と垂直を切り替え、白い点線の中の黄色を数えましょう。大きな板を1枚裏返すと、どの矢印が変わりますか？','Switch between horizontal and vertical parity. Count the yellow dots with dashed rings. Flip one large dot. Which arrows change?');
      text = guide ? '' :
        t('黄色が偶数枚なら0、奇数枚なら1です。⊕（XOR）はこの偶奇を求める計算に使います。','An even number of yellow dots gives 0 and an odd number gives 1. Use ⊕ (XOR) to calculate this parity.');
      hint = guide ? t('計算を閉じる','Hide XOR') : t('XOR（⊕）の計算','How XOR (⊕) works');
      next = t('次へ　2から5へ →','Next · 2 to 5 →');
    } else if (mode === 2) {
      const left = data.remaining.length;
      prompt = success ? t('2番線が5番線に変わりました。','The sign now shows platform 5.') :
        same ? t('白い点線の4枚（A2、C2、A4、C4）を1枚ずつ裏返してください。','Flip the four outlined dots (A2, C2, A4 and C4) one at a time.') :
        t('「5」まであと' + left + '枚。白い点線の板を裏返してください。',
          left === 1 ? 'Flip the last outlined dot to make a 5.' : 'Flip the ' + left + ' outlined dots to make a 5.');
      text = fiveAdvice(data);
      if (success) next = t('次へ　修理の落とし穴 →','Next · Repair trap →');
      else {
        next = left === 1 ? t(coord(data.remaining[0]) + 'を裏返す','Flip ' + coord(data.remaining[0])) :
          t(left + '枚をまとめて裏返す','Flip all ' + left + ' at once');
        command = 'finish';
      }
    } else if (mode === 3) {
      [prompt,text] = trapAdvice(data,guide);
      if (relayNext) { next = t('05 2駅で通信実験へ →','05 Two stations →'); command = 'relay'; }
      else if (changed.join() === corners.slice(0,3).join()) { next = assist; command = 'guide'; }
      else { next = last; command = 'reset'; }
    } else {
      if (edit) {
        prompt = t('数字を選ぶか、空白から好きな形を作ってください。','Choose a digit or start with a blank sign.');
        text = '';
      } else {
        [prompt,text] = sandboxAdvice(data);
        hint = success ? t('原理解説へ','How it works') : assist;
      }
      next = edit ? t('この絵を送る →','Send this sign →') : t('元の絵を編集','Edit original');
      command = edit ? 'send' : 'edit';
    }
    put('extraHint',mode === 4 && !edit && guide && !success ?
      t('ヒント　好きな長方形を決め、その四隅の板だけを裏返しましょう。','Hint: Pick a rectangle and flip only its four corners.') : '');
    $('hint').dataset.cmd = success ? 'theory' : 'guide';
    const complete = (mode === 0 && same) || relayNext || success;
    put('toResults', edit ? t('下絵・送信へ ↓','Draw & send ↓') :
      mode === 1 ? t('計算を見る ↓','See calculation ↓') :
      complete && mode !== 4 ? t('答え合わせ・次へ ↓','Results & next ↓') : t('判定を見る ↓','See results ↓'));
    put('prompt',prompt);
    put('explain',text);
    put('hint',hint);
    $('hint').hidden = !hint;
    put('action',next);
    $('action').dataset.cmd = command;
  }

  function render() {
    updateMenu();
    $('exercise').hidden = mode === 5;
    $('theory').hidden = mode !== 5;
    // Keep a single disclosure and its open state across all six activities.
    const host = mode === 5 ? $('theory') : ticket;
    if ($('specs').parentElement !== host) host.append($('specs'));
    if (mode === 5) {
      $('hint').hidden = true;
      put('action', t('実験1に戻る','Back to experiment 1'));
      $('action').dataset.cmd = 'first';
      return;
    }
    const data = assess();
    $('step').closest('.task').dataset.mode = mode;
    $('step').replaceChildren();
    if (mode < 4) {
      append($('step'),'span','prefix',t('実験 ','STEP '));
      $('step').append('0' + (mode+1) + ' / 06');
    } else put('step',t('自由実験','SANDBOX'));
    const keep = mode === 4 && !state.edit;
    $('reset').classList.toggle('keep',keep);
    $('reset').querySelector('span').textContent = keep ? t('送った絵に戻す','Restore sent sign') : t('やり直す','Restart');
    put('title',titles()[mode]);
    const inspection = mode === 1 ? inspect() : [];
    const marked = mode === 2 ? data.remaining :
      state.guide && [0,3].includes(mode) && data.crossing !== null ? [data.crossing] : [];
    controls.forEach((btn,i) => {
      const bit = state.shown[i];
      btn.setAttribute('aria-pressed', String(!!bit));
      btn.setAttribute('aria-label', coord(i) + t(bit ? ' 黄色' : ' 紺色', bit ? ' yellow' : ' navy') +
        (marked.includes(i) ? t('、点線',' outlined') : ''));
      btn.classList.toggle('track',inspection.includes(i));
      btn.classList.toggle('target',marked.includes(i) || inspection.includes(i));
      btn.lastChild.textContent = inspection.includes(i) ? String(bit) : '';
    });
    indicators(data);
    lesson(data);
    $('undo').disabled = !state.history.length;
  }
  function change(indices) {
    if (!indices.length) return;
    if (state.history.length >= 200) state.history.shift();
    state.history.push({shown:state.shown,preset:state.preset});
    state.shown = P.flip(state.shown,indices);
    if (state.edit) state.preset = 'custom';
    if (mode === 0 || mode === 3) state.guide = false;
    tap(indices.length);
    render();
  }
  function choose(i, fromAction = false) {
    mode = i;
    state = states[i];
    render();
    if (fromAction) {
      const title = i === 5 ? $('theory-copy').firstElementChild : $('title');
      title.tabIndex = -1;
      title.focus({preventScroll:true});
      if ($('lesson').getClientRects().length) $('lesson').scrollIntoView({block:'start'}); else title.scrollIntoView({block:'nearest'});
    }
  }
  function returnToBoard() {
    $('title').tabIndex = -1;
    $('title').focus({preventScroll:true});
    $('exercise').scrollIntoView({block:'start'});
  }
  function reset() {
    if (mode === 4 && !state.edit) {
      state.shown = state.sent.slice();
      state.history = [];
      state.guide = false;
      render();
      returnToBoard();
      return;
    }
    states[mode] = initial(mode);
    choose(mode);
  }
  function send(edit) {
    if (edit) state.shown = state.sent.slice();
    else state.sent = state.shown.slice();
    state.history = [];
    state.edit = edit;
    state.guide = false;
    render();
    returnToBoard();
  }
  function hint() {
    state.guide = !state.guide;
    render();
  }
  $('action').addEventListener('click',() => {
    switch ($('action').dataset.cmd) {
      case 'first': choose(0,true); break;
      case 'next': choose(mode + 1,true); break;
      case 'relay': $('action').dispatchEvent(new Event('open-relay')); break;
      case 'guide': hint(); break;
      case 'reset': reset(); break;
      case 'finish': change(changesToFive()); break;
      case 'send': send(false); break;
      case 'edit': send(true); break;
    }
  });
  $('hint').addEventListener('click',() => {
    if ($('hint').dataset.cmd === 'theory') choose(5,true);
    else {
      hint();
      if (mode === 1 && state.guide) $('xorDetail').scrollIntoView({block:'nearest'});
    }
  });
  function showTextLesson() {
    choose(5);
    const title = $('text-parity');
    title.tabIndex = -1;
    title.focus({preventScroll:true});
    title.scrollIntoView({block:'start'});
  }
  $('drawJump').addEventListener('click', () => choose(4, true));
  $('textJump').addEventListener('click',showTextLesson);

  $('reset').addEventListener('click',reset);
  function undo(inModel = false) {
    if (!state.history.length) return;
    const prev = state.history.pop();
    const changes = P.compare(prev.shown,state.shown).changed;
    Object.assign(state,prev);
    tap(changes.length);
    render();
    if (!inModel && $('undo').disabled) controls[changes[0] ?? 0].focus({preventScroll:true});
  }
  $('undo').addEventListener('click',() => undo());
  $('line').addEventListener('change', e => {
    state.axis = e.target.value;
    state.lines[state.axis[0]] = state.axis;
    render();
  });
  for (const [id,axis] of [['horizontal','r'],['vertical','c']]) {
    $(id).addEventListener('click', () => { state.axis = state.lines[axis]; render(); });
  }
  $('digit').addEventListener('change',e => {
    const preset = e.target.value;
    if (preset === 'custom') return;
    const picture = preset === 'blank' ? blank() : P.digit(Number(preset));
    change(P.compare(state.shown, picture).changed);
    state.preset = preset;
    render();
  });
  $('lang').addEventListener('click',() => {
    ja = !ja;
    remember('lang',t('ja','en'));
    if ($('quiz') || $('relay') || $('recovery')) {
      document.documentElement.lang = t('ja','en');
      headerChanged = true;
      localizeHeader();
      return;
    }
    localize();
    render();
  });
  $('sound').addEventListener('click', () => {
    sound = !sound;
    if (sound) tap();
    else if (audio) audio.suspend().catch(() => {});
    remember('click',sound ? 'on' : 'off');
    audioLabel();
  });

  const {messages, byteChecks} = globalThis.TextParity;
  // Two encodings of the same digit. The 15 image bits are not compressed into the byte.
  function digitFigure(notes) {
    const digit = messages[0].at(-1);
    const picture = P.digit(Number(digit));
    const ascii = digit.charCodeAt(0);
    const [byte] = byteChecks(digit).bits;
    const figure = append(notes,'figure','digit-figure');
    const left = append(figure,'div','digit-side');
    append(left,'strong','',t('絵の「2」 · 15ビット','Picture of 2 · 15 bits'));
    const sign = append(left,'div','digit-sign');
    sign.setAttribute('role','img');
    const board = append(sign,'div','digit-panel');
    const rows = append(sign,'div','digit-rows');
    picture.forEach((bit,i) => {
      append(board,'i',bit ? 'yellow' : '');
      if (i%3 === 0) append(rows,'b','',picture.slice(i,i+3).join(''));
    });
    sign.setAttribute('aria-label',t('上の行から ','From the top row: ') +
      Array.from(rows.children,row => [...row.textContent].join(' ')).join(' / '));
    append(left,'span','',t('黄色は1、紺色は0','Yellow is 1, navy is 0'));
    const right = append(figure,'div','digit-side');
    append(right,'strong','',t('文字の「2」 · 8ビット','Character “2” · 8 bits'));
    const ticket = append(right,'div','ascii-ticket');
    ticket.setAttribute('aria-hidden','true');
    append(ticket,'b','',digit);
    const code = append(ticket,'div');
    append(code,'small','','ASCII');
    append(code,'b','',String(ascii));
    const bits = append(right,'div','ascii-bits');
    bits.setAttribute('role','img');
    bits.setAttribute('aria-label',[...byte].join(' '));
    const places = [];
    [...byte].forEach((bit,i) => {
      const cell = append(bits,'b',bit === '1' ? 'set-bit' : '',bit);
      if (bit === '1') {
        const weight = 2 ** (7-i);
        places.push(weight);
        append(cell,'small','',String(weight));
      }
    });
    append(right,'span','',places.join(' + ') + ' = ' + ascii);
    append(figure,'figcaption','',t(
      '「1」の下の数を足すと、文字「2」の番号（50）になります。どちらの図も検査用のビットは含みません。',
      'Add the numbers under the 1s to get 50, the ASCII code for “2”. Neither bit count includes the check bits.'));
  }

  // Each car has eight windows. A data window carries a byte, a check window carries a bit.
  function packetFigure(notes) {
    const message = messages[0];
    const {horizontal,vertical} = byteChecks(message);
    const figure = append(notes,'figure','packet-figure');
    const caption = append(figure,'figcaption','',t('「TRACK 02」を送る順序','Sending “TRACK 02” in order'));
    append(caption,'span','',t('合計80ビット','80 bits in total'));
    const train = append(figure,'ol','packet-train');
    const cars = [
      [t('本文','Text'), message.length * 8, [...message]],
      [t('水平パリティ','Row checks'), horizontal.length, horizontal],
      [t('垂直パリティ','Column checks'), vertical.length, vertical]
    ];
    cars.forEach(([label,count,values],i) => {
      const item = append(train,'li');
      const name = append(item,'div','car-label');
      append(name,'b','',String(i+1));
      append(name,'strong','',label);
      append(name,'span','',count + t('ビット',' bits'));
      const car = append(item,'div','packet-car');
      car.setAttribute('role','img');
      car.setAttribute('aria-label',values.map(v => v === ' ' ? t('空白','space') : v).join(' '));
      car.append($('parityCar').content.cloneNode(true));
      const windows = append(car,'div','car-windows');
      windows.setAttribute('aria-hidden','true');
      for (const v of values) {
        const blank = v === ' ';
        append(windows,'b',blank ? 'space-char' : v === 1 ? 'set-bit' : '',blank ? t('空','SP') : String(v));
      }
    });
    append(figure,'div','car-key',t(
      '1両目の窓1つが表の1行（8ビット）です。6番目の「空」は空白です。2両目と3両目は、窓1つに検査用の1ビットを載せます。',
      'Each window in the first car is one row of the table, a single character (8 bits). SP is a space. Each window in the other two cars holds one check bit.'));
  }

  let example = 0, selectedRow = 7, selectedCol = 7;
  function byteFigure(notes) {
    const figure = append(notes,'figure','byte-figure');
    const stages = [t('送信時','Sent'),t('受信時','Received'),t('別の送信例','Also possible')];
    const choices = append(figure,'div','byte-stages');
    choices.setAttribute('role','group');
    choices.setAttribute('aria-label',t('表で見る文字列','Message to inspect'));
    const picks = stages.map((stage,i) => {
      const button = append(choices,'button');
      append(button,'span','',stage);
      append(button,'b','',messages[i]);
      button.addEventListener('click',() => {
        example = i;
        draw();
      });
      return button;
    });
    const table = append(figure,'table');
    const legend = append(figure,'div','trace-key');
    append(legend,'b','',t('選んだ行と列','Selected row and column'));
    append(legend,'span','',t('マスを押しても数字は変わりません。','Selecting a bit leaves its value unchanged.'));
    const counts = append(figure,'div','byte-counts');
    counts.setAttribute('role','status');
    counts.setAttribute('aria-atomic','true');
    counts.setAttribute('aria-label',t('選んだ行と列','Selected row and column'));
    const note = append(figure,'figcaption');
    note.setAttribute('role','status');
    const sent = byteChecks(messages[0]);

    function draw() {
      picks.forEach((button,i) => button.setAttribute('aria-pressed',String(i===example)));
      const message = messages[example];
      const {bits,horizontal,vertical} = byteChecks(message);
      table.replaceChildren();
      append(table,'caption','',[
        t('本文の数字を選ぶと、その行と列の「1」を数えます。右端と下端は数えません。','Select a data bit to trace its row and column. Skip the right and bottom edges when counting.'),
        t('右端と下端は再計算した値です。赤い枠は届いた記録と合わない場所です。','The edges show recalculated bits. Red borders mark checks that disagree with the received record.'),
        t('「02」との違い（点線）は4ビットです。行と列の「1」を数えてみましょう。','Four dashed outlines mark differences from “TRACK 02”. Count the ones along each line.')
      ][example]);
      const head = table.createTHead().insertRow();
      const body = table.createTBody();
      const bottom = table.createTFoot().insertRow();
      function heading(row, title) {
        const th = append(row,'th','',title);
        th.scope = row === head ? 'col' : 'row';
      }
      heading(head,t('文字','Char'));
      for (let c=1;c<=8;c++) heading(head,String(c));
      heading(head,t('横','Row'));
      bits.forEach((byte,r) => {
        const row = body.insertRow();
        heading(row, (r+1) + ' ' + (message[r] === ' ' ? t('空','SP') : message[r]));
        [...byte].forEach((bit,c) => {
          const cell = append(row,'td',bit === '1' ? 'one' : '');
          const different = bit !== sent.bits[r][c];
          if (different) cell.classList.add('flipped');
          const button = append(cell,'button','',bit);
          button.setAttribute('aria-label',t(
            (r+1)+'行目、'+(c+1)+'列目、'+bit+(different?'、02と異なる':''),
            'Row '+(r+1)+', column '+(c+1)+', '+bit+(different?', differs from 02':'')));
          button.addEventListener('click',() => inspect(r,c));
        });
        append(row,'td',horizontal[r] !== sent.horizontal[r] ? 'mismatch' : '',String(horizontal[r]));
      });
      heading(bottom,t('縦','Col'));
      vertical.forEach((value,c) => append(bottom,'td',value !== sent.vertical[c] ? 'mismatch' : '',String(value)));
      append(bottom,'td','','—');

      // One tab stop for the data area. Only the eight data bits on each axis count.
      const buttons = [...body.querySelectorAll('button')];
      body.addEventListener('keydown',event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const moves = {ArrowUp:[-1,0], ArrowDown:[1,0], ArrowLeft:[0,-1], ArrowRight:[0,1]};
        const move = moves[event.key];
        if (!move) return;
        event.preventDefault();
        const r = selectedRow + move[0], c = selectedCol + move[1];
        if (r<0 || r>=8 || c<0 || c>=8) return;
        inspect(r,c);
        buttons[r*8+c].focus();
      });
      function inspect(r,c) {
        selectedRow = r;
        selectedCol = c;
        [...table.rows].forEach((row,i) => {
          row.classList.toggle('trace-row',i===r+1);
          [...row.cells].forEach((cell,j) => cell.classList.toggle('trace-col',j===c+1));
        });
        buttons.forEach((button,i) => {
          const selected = i===r*8+c;
          button.tabIndex = selected ? 0 : -1;
          button.setAttribute('aria-pressed',String(selected));
        });
        counts.replaceChildren();
        function result(axis,title,values,value,record) {
          const line = append(counts,'div',axis+(example===1?' with-record':''));
          const n = values.filter(bit => bit==='1').length;
          append(line,'b','',title);
          append(line,'span','',t('1が'+n+'個',n+(n===1?' one':' ones')));
          append(line,'span','',value ? t('奇数','Odd') : t('偶数','Even'));
          append(line,'strong',value===record ? '' : 'mismatch',String(value));
          if (example===1) append(line,'b',value===record ? '' : 'mismatch',
            (value===record?'＝ ':'≠ ')+t('記録 ','sent ')+record);
        }
        result('row-count',t((r+1)+'行目','Row '+(r+1)),[...bits[r]],horizontal[r],sent.horizontal[r]);
        result('col-count',t((c+1)+'列目','Col '+(c+1)),bits.map(byte => byte[c]),vertical[c],sent.vertical[c]);
      }
      inspect(selectedRow,selectedCol);
      note.replaceChildren();
      append(note,'b','whole-label',t('表全体','Whole table'));
      if (example === 1) {
        append(note,'strong','mismatch',t('8行目と8列目で不一致。届いた記録はどちらも1、再計算すると0です。',
          'Row 8 and column 8 both fail. Each received check is 1, but the new count gives 0.'));
      }
      note.append([
        t('右端が水平パリティ、下端が垂直パリティです。6行目の「空」は半角スペースです。',
          'The right edge holds row parity and the bottom edge holds column parity. SP in row 6 is a space.'),
        t('本文の誤りが1ビットだけなら、8行目と8列目の交点（点線のマス）を1から0に戻すと「02」になります。',
          'If just one data bit changed, restoring the bit at the intersection (dashed outline) from 1 to 0 gives “02”.'),
        t('4か所は長方形の四隅です。同じ行や列で2ビットずつ変わるので、偶数・奇数は「TRACK 02」と同じです。',
          'The four bits form a rectangle. Each affected row and column has two flips, keeping the same parity as “TRACK 02”.')
      ][example]);
      if (example !== 0) {
        const compare = append(note,'div','byte-compare');
        append(compare,'div','legend',t('「03」との違い（下線）　「02」は1ビット、「31」は3ビット。',
          'Differences from “03” are underlined. “02” differs by one bit and “31” by three.'));
        const received = byteChecks(messages[1]).bits;
        for (const index of [1,0,2]) {
          const rowBits = byteChecks(messages[index]).bits;
          const line = append(compare,'div','compare-line');
          append(line,'b','',messages[index].slice(-2));
          let flips = 0;
          for (const r of [6,7]) {
            const byte = append(line,'span');
            for (const [c,bit] of [...rowBits[r]].entries()) {
              if (bit === received[r][c]) byte.append(bit);
              else { append(byte,'mark','',bit); flips++; }
            }
          }
          append(line,'b','changes',flips ? t(flips+'ビット差',flips===1?'1 flip':flips+' flips') : t('受信','Received'));
        }
      }
    }
    draw();
  }

  function textParity(notes,text) {
    const title = text('h3','5　発展解説　','5　Going further · ');
    append(title,'span','',t('この発車標で','How can the stations '));
    append(title,'span','',t('「TRACK 02」を送るには？','send “TRACK 02”?'));
    title.id = 'text-parity';
    text('p','実験05では、発車標の15枚の板で数字の「2」を描きました。送信駅は、黄色を1、紺色を0として、15枚の板の色を受信駅に伝えました。',
      'In Step 05, the 15 dots on the departure board formed the shape of a 2. The sending station sent one bit for each dot, 1 for yellow and 0 for navy.');
    text('p','今度は、同じ2駅の間で「TRACK 02」という文字列を送る方法を考えてみましょう。',
      'How could the same two stations send the text “TRACK 02”?');
    text('h4','最後の1文字「2」を送る','Send the last character, “2”');
    text('p','両方の駅で、文字と番号の対応表を用意します。たとえば、ASCII（アスキー）という文字コードでは、文字「2」の番号は10進数の50です。',
      'If both stations use the same table of characters and numbers, the sender can send a character by sending its number. In ASCII, the number for the character “2” is 50 in decimal.');
    text('p','50をASCIIの7ビットで表すと0110010です。ここでは先頭に0を付けて、1文字を8ビット（1バイト）にそろえます。送信駅が00110010を送ると、受信駅は対応表を見て「2」と読み取れます。',
      'In seven-bit ASCII, 50 is 0110010. For this experiment we add a leading zero so each character takes eight bits (one byte). The receiver reads 00110010 as “2”.');
    digitFigure(notes);
    text('h4','「TRACK 02」を8行×8列の表にする','Give each of the eight characters its own row');
    text('p','「TRACK 02」は空白を含めて8文字です。パリティを計算するために、1文字分の8ビットを1行に書きます。左端が最上位ビットです。下の表で、1行目の「T」、6行目の空白、8行目の「2」を確認してみましょう。',
      '“TRACK 02” has eight characters including the space. To calculate parity, write the eight bits for each character in a separate row, starting at the top. Row 1 holds “T”, row 6 holds the space and row 8 holds “2”. The most significant bit goes on the left.');
    text('h4','行と列に1ビットずつ、検査用の記録を付ける','Add one check bit per row and per column');
    text('p','「TRACK 02」の本文は8行×8列で64ビットです。検査用に各行に1ビットずつ、各列にも1ビットずつ加えます。送るデータは合計で64＋8＋8＝80ビットです。',
      'The eight rows of eight bits give 64 data bits for “TRACK 02”. Eight row checks and eight column checks add 16 bits, bringing the total to 80 bits.');
    packetFigure(notes);
    text('h4','行と列の「1」を数えてみよう','Count the ones along a row and a column');
    text('p','まずは8行目の「2」と8列目に注目します。「1」の数が偶数なら0、奇数なら1です。「受信時」に切り替えると、どこが変わるでしょうか。',
      'Start with the “2” in row 8 and follow column 8. An even count of ones gives 0 and an odd count gives 1. What changes when you choose “Received”?');
    byteFigure(notes);
    text('p','「TRACK 02」を送るときは、本文64ビットを1行目から順に、各行を左から右へ読みます。続けて、行の記録8ビット（11010101）を上から順に、列の記録8ビット（01101101）を左から順に付けます。右下の「—」にはビットを置きません。送るのは合計80ビットです。',
      'To send “TRACK 02”, read the 64 data bits left to right, one row at a time from the top. Append the eight row bits (11010101) from top to bottom, then the eight column bits (01101101) from left to right. The dash in the corner adds no bit. We send 80 bits in all.');
    text('h4','「TRACK 03」と届いたら、どこを直す？','If “TRACK 03” arrives, which bit should change?');
    text('p','受け手は先頭の64ビットを同じ8行×8列に戻し、行と列のパリティを計算し直して、残りの16ビットと比べます。最後の文字が「3」（00110011）になると、8行目も8列目も1が4個になります。計算結果は0で、届いた記録の1と食い違います。',
      'The receiver rebuilds the grid from the first 64 bits, recomputes the checks and compares them with the last 16 bits. With a final “3” (00110011), row 8 and column 8 each have four ones. Both now give 0, while the received checks say 1.');
    text('p','検査用の16ビットが正しく届き、本文の誤りが1ビットだけとわかっていれば、8行目と8列目の交点を1から0に戻せます。再び検査するとすべて一致し、「TRACK 02」に戻ります。',
      'If the 16 check bits arrived intact and we know exactly one data bit flipped, change the bit at row 8, column 8 from 1 back to 0. All checks now match and the text reads “TRACK 02” again.');
    text('p','誤りの数がわからないときは、交点を直してよいとは限りません。表の「別の送信例」を見ると、「TRACK 31」も「TRACK 02」と同じ検査結果です。「31」のうち「3」の2ビットと「1」の1ビットが変わると、「03」と届きます。ここで「02」に直すと、検査には合格しても番線を間違えます。実験4と同じ落とし穴です。',
      'What if we do not know how many bits flipped? Choose “Also possible”. “TRACK 31” has the same check bits as “TRACK 02”. Two flips can change “3” to “0” and one flip can change “1” to “3”. The receiver sees “03” again. Changing it to “02” would pass every check and still give the wrong track, just as in step 4.');
    text('h4','「02」の2文字だけなら何ビット？','How many bits for just “02”?');
    text('p','もし末尾の「02」だけを送るなら、本文は2行×8列で16ビットです。検査用のビットは2行と8列の分で10ビットなので、合計は26ビットです。',
      'If we send only the last two characters, “02”, the two rows of eight bits give 16 data bits. Two row checks and eight column checks add 10 bits, for a total of 26 bits.');
    text('h4','インターネットでも同じ方法を使う？','Does the Internet use this format?');
    text('p','8行×8列に並べて80ビットを送るのは、この教材で決めたルールです。文字の表し方は文字符号化方式によって変わります。たとえばUTF-8では「2」は1バイト、「駅」は3バイトです。',
      'The 80-bit format is a teaching example. The encoding determines how many bytes a character uses. In UTF-8, “2” takes one byte and “駅” takes three.');
    text('p','インターネットで使われる通信方式の1つにTCPがあります。TCPでは、受け手がチェックサムという検査値で誤りを検出し、検査に失敗したデータを破棄します。送り手は届いたことを確認できなかったデータを再送します。',
      'TCP is one protocol used on the Internet. The receiver discards segments that fail a checksum test. The sender retransmits data that remains unacknowledged.');
  }

  function theory() {
    const notes = $('theory-copy');
    notes.replaceChildren();
    const text = (tag, jp, en) => append(notes,tag,'',t(jp,en));
    text('h2','発車標は何を調べている？','What does the station sign check?');
    const jump = text('button','発展解説へ　「TRACK 02」を送るには？ ↓','How can we send “TRACK 02”? ↓');
    jump.type = 'button';
    jump.className = 'jump';
    jump.addEventListener('click',showTextLesson);
    text('p','送り手は、黄色い板の枚数が偶数か奇数かを、5行と3列のそれぞれで記録します。受け手も同じように数え直し、記録と違うところに矢印をつけます。',
      'The sender records whether each of the five rows and three columns has an even or odd number of yellow dots. The receiver counts again. Each mismatch lights an arrow.');
    text('h3','1　パリティは偶数・奇数のこと','1　Parity means even or odd');
    text('p','黄色を1、紺色を0とします。黄色が偶数枚なら検査用の数字は0、奇数枚なら1です。この1桁をパリティビットといいます。0枚も偶数です。',
      'Yellow is 1 and navy is 0. Store a single parity bit for each line. It is 0 for an even number of yellow dots and 1 for an odd number. Zero counts as even.');
    text('p','水平パリティは、横に並ぶ大きな板3枚から求めて右に記録します。垂直パリティは、縦に並ぶ5枚から求めて下に記録します。絵の15ビットと、5行と3列の検査用の8ビットを合わせて23ビットです。小さな板は黄色の枚数に含めません。',
      'For horizontal parity, count across three large dots and record the bit on the right. For vertical parity, count down five and record the bit below. Count only large dots. The 15 image bits and eight parity bits make 23 bits in all.');
    text('p','実験01では、B3が黄色から紺色に変わりました。3行目もB列も、黄色が3枚から2枚に減ります。送信時の記録は両方とも1のままですが、今はどちらも0です。この違いが2本の矢印でわかります。実験05の「？」はまだ値がわからないので、その行と列の検査は保留です。',
      'In step 01, B3 changes from yellow to navy. Row 3 and column B each drop from three yellow dots to two. Both stored bits stay at 1. Both new results are 0, so two arrows light up. In step 05 a question mark means a value is missing. Its row and column cannot be checked yet.');
    text('p','パリティビットはXOR（排他的論理和）で計算できます。2つの値が同じなら0、違えば1です。たとえば黄色が3枚なら、1 ⊕ 1 ⊕ 1 ＝ 0 ⊕ 1 ＝ 1 です。',
      'Use XOR (exclusive OR) to compute parity. Equal bits give 0 and different bits give 1. For three yellow dots, 1 ⊕ 1 ⊕ 1 = 0 ⊕ 1 = 1.');
    text('p','変更前と変更後で、同じ位置どうしのXORを計算すると、変わった位置だけが1になります。たとえば110と011なら結果は101です。両端が変わっても、黄色はどちらも2枚で、行のパリティは0のままです。',
      'Apply XOR to matching positions before and after a change. For 110 and 011 you get 101. Both ends changed, but both rows still have two yellow dots and parity 0.');
    text('h3','2　誤りに気づくことと、直すこと','2　Detecting and correcting errors');
    text('p','違う行や列があるとわかるのが誤り検出です。裏返った板が1枚だけとわかっていれば、矢印の交点を裏返して元に戻せます。これが誤り訂正です。',
      'Finding a mismatch is error detection. If exactly one dot flipped, undoing the flip at the intersection restores the original. That is error correction.');
    text('h3','3　検査に合格しても絵が違う理由','3　Why a different sign can pass');
    text('p','長方形の四隅を裏返すと、関係する行と列では2枚ずつが変わります。黄色い板が2枚増えても、2枚減っても、1枚ずつ入れ替わっても、偶奇は変わりません。',
      'Flip the four corners of a rectangle. Each affected line changes twice. Adding two yellow dots, removing two, or swapping one for another all preserve parity.');
    text('p','この実験では答え合わせのために元の絵も残しています。検査用の8ビットしか残っていなければ、「2」と「5」のどちらを送ったかは決められません。',
      'This lesson keeps the original image separately so you can check your answer. The eight parity bits alone cannot tell which of 2 or 5 was sent.');
    text('h3','4　水平・垂直パリティで復元できない場合','4　When row and column parity cannot recover an image');
    text('p','今度は、板の色が届かず、欠けた場所だけがわかる場合です。4枚が欠けた2つの例を比べます。水平パリティは行ごと、垂直パリティは列ごとの記録です。',
      'Now a missing value has a known location. Compare two patterns with four missing dots each. The checks record parity for each row and column.');
    function activityLink(page,jp,en) {
      const link = text('a',jp,en);
      link.href = page + '.html?lang=' + t('ja','en');
    }
    activityLink('relay','2駅で欠けた1枚を復元する →','Restore one missing dot between stations →');
    activityLink('recovery','欠けた絵の復元を試す →','Try recovering a sign with missing dots →');
    textParity(notes,text);
    activityLink('quiz','06　確認10問に挑戦する →','06　Take the 10-question quiz →');
  }
  finishStationFrame($('surface'));
  localize();
  render();
  installSignViewer({
    t, coord,
    snapshot: () => {
      const check = assess();
      return {bits: state.shown, record: sentChecks(), edit: state.edit, mode, history: state.history,
        check, success: check.success, mismatch: describeMismatch(check.rows,check.cols), note: $('quick').textContent, ja};
    },
    flip: i => change([i]),
    undo: () => undo(true)
  });
  return {
    get mode() { return mode; },
    choose, updateMenu,
    resume(lang, step) {
      if (headerChanged || ja !== (lang === 'ja')) {
        ja = lang === 'ja';
        localize();
        render();
      }
      if (step !== undefined && step !== mode) choose(step);
    },
    showTextLesson
  };
})();
