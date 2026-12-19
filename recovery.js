// The loop drawing uses the fourth pattern.
function recoveryExamples() {
  return [
    { name: ["4枚　長方形の四隅", "4 missing · corners"], holes: [3,5,9,11], digit: 2 },
    { name: ["4枚　1カ所を移動", "4 missing · one moved"], holes: [3,5,9,10], digit: 2 },
    { name: ["2枚　同じ行", "2 missing · one row"], holes: [3,5], digit: 2 },
    { name: ["6枚　輪の形", "6 missing · loop"], holes: [0,1,7,8,12,14], digit: 2 },
    { name: ["4枚　別の長方形", "4 missing · new corners"], holes: [6,7,12,13], digit: 7 }
  ];
}

// Request a bit that still differs between the candidate images.
function resendIndex(candidates) {
  return candidates[0].findIndex((bit, i) => candidates.some(other => other[i] !== bit));
}

function mountRecovery(lang) {
  "use strict";
  const $ = id => document.getElementById(id);
  const put = (id, value) => { $(id).textContent = value; };
  const address = i => "ABC"[i % 3] + (1 + Math.floor(i / 3));
  const indices = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14];
  let ja = lang === "ja";
  const t = (jp, en) => ja ? jp : en;
  const examples = recoveryExamples();
  let current = 0, received, record, prediction, last, wrongBit;
  function start(index) {
    current = index;
    const preset = examples[current];
    const original = Parity.digit(preset.digit);
    record = Erasures.checks(original);
    received = original.map((bit, i) => preset.holes.includes(i) ? null : bit);
    prediction = last = wrongBit = null;
    draw();
  }
  function add(parent, tag, cls, value = "") {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = value;
    parent.append(el);
    return el;
  }
  function board(highlight, target) {
    const table = $("received");
    table.replaceChildren();
    const focused = i => highlight && (highlight.axis === "r" ? Math.floor(i / 3) === highlight.line :
      highlight.axis === "c" ? i % 3 === highlight.line : i === highlight.index);
    const check = (i,axis,line) => {
      const disk = add(table,"b","check checkBit",record[i]);
      disk.dataset.bit = record[i];
      if (highlight?.axis === axis && highlight.line === line) disk.classList.add("activeCheck");
    };
    add(table,"span","");
    for (const c of "ABC") add(table,"span","",c);
    add(table,"span","");
    for (let row = 0; row < 5; row++) {
      add(table,"span","",row + 1);
      for (let i = row * 3; i < row * 3 + 3; i++) {
        const bit = received[i];
        const dot = add(table,"span",focused(i) ? "dot focus" : "dot");
        if (target === i) dot.classList.add("target-bit");
        add(dot,"span","rotor " + (bit === null ? "missing" : bit ? "yellow" : ""),bit ?? "?");
      }
      check(row,"r",row);
    }
    add(table,"span","");
    for (let col = 0; col < 3; col++) check(5+col,"c",col);
    const rows = received.map(b => b ?? "?").join("").match(/.../g);
    table.setAttribute("aria-label",t("上から順に ","Rows from top ") + rows.join(" / ") +
      t("。行の記録 ",". Row checks ") + record.slice(0,5).join(" ") +
      t("、列の記録 ",", column checks ") + record.slice(5).join(" "));
  }
  function candidate(bits, n) {
    const card = add($("options"),"div","");
    const num = current === 3 ? undefined :
      Array.from({length:10},(_,i) => i).find(i => Parity.digit(i).join("") === bits.join(""));
    add(card,"span","",num === undefined ? t("候補","Image ") + (n+1) : t("数字の","Digit ") + num);
    const picture = add(card,"div","mini");
    picture.setAttribute("role","img");
    picture.setAttribute("aria-label",bits.join("").match(/.../g).join(" / "));
    bits.forEach((bit,i) => add(picture,"i",(bit ? "on" : "") + (received[i] === null ? " diff" : "")));
    add(card,"span","",t("✓ 縦横とも一致","✓ Checks match"));
  }
  // Trace the missing positions only, leaving the received values visible on the sign.
  const loop = document.createElementNS("http://www.w3.org/2000/svg","svg");
  loop.id = "loop";
  loop.setAttribute("viewBox","0 0 222 120");
  loop.setAttribute("role","img");
  function diagramElement(tag, attrs) {
    const node = document.createElementNS(loop.namespaceURI, tag);
    for (const [name,value] of Object.entries(attrs)) node.setAttribute(name,value);
    loop.append(node);
    return node;
  }
  diagramElement("path",{d:"M23 18 H111 V60 H199 V102 H23 Z"});
  for (const index of examples[3].holes) {
    const x = 23 + index % 3 * 88, y = 18 + Math.floor(index / 3) * 21;
    diagramElement("rect",{x:x-20,y:y-13,width:40,height:26,rx:6});
    diagramElement("text",{x,y:y+5}).textContent = address(index);
  }
  $("why").after(loop);
  function lineInfo(step) {
    const {axis,line,index,value} = step;
    const row = axis === "r";
    const key = row ? line : line + 5;
    const others = indices.filter(i => i !== index && (row ? Math.floor(i/3) === line : i%3 === line));
    const label = row ? t((line+1)+"行目","row "+(line+1)) : t("ABC"[line]+"列","column "+"ABC"[line]);
    const values = [record[key], ...others.map(i => received[i])];
    return {label, values, check:record[key], position:address(index), value};
  }
  function askColor(step) {
    const {label,values,check,position} = lineInfo(step);
    const known = values.slice(1).filter(Boolean).length;
    const odd = check ? t("奇数","odd") : t("偶数","even");
    put("question",t(position+"に入る色は？","What color fills "+position+"?"));
    if (wrongBit !== null) {
      const attempted = known + wrongBit;
      put("finding",t("その色なら黄色は"+attempted+"枚。記録と合いません。",
        "That color gives "+attempted+" yellow "+(attempted===1?"dot":"dots")+", which does not match the check bit."));
    } else if (last) {
      put("finding",t(address(last.index)+"は"+received[last.index]+"と届き、候補が1つに絞れました。",
        address(last.index)+" arrived as "+received[last.index]+". Only one image fits."));
    }
    const hint = !last && wrongBit === null ? (current === 2 ?
      t("2行目の未着は2枚ですが、A列では1枚です。","Row 2 has two gaps but column A has only one. ") :
      t("C4の欠落がB4に移ると、B列とC列の未着は1枚ずつです。","Moving the gap from C4 to B4 leaves one gap each in columns B and C. ")) : "";
    put("why",hint+t(label+"の記録は"+check+"（黄色が"+odd+"枚）。今見える黄色は"+known+"枚です。",
      "The check for "+label+" is "+check+" ("+odd+"). You can see "+known+" yellow "+(known===1?"dot":"dots")+"."));
  }
  function explainStep(step) {
    const {label,values,check,position,value} = lineInfo(step);
    const correct = step.answered ? t("正解。","Correct. ") : "";
    put("finding",correct+t(position+"は"+value+"に決まります。",position+" must be "+value+"."));
    put("why",t(label+"で不明なのは"+position+"だけでした。検査記録の"+check+"と、わかっている値をXORで計算します。",
      "Only "+position+" was missing in "+label+". XOR its check bit ("+check+") with the known values."));
    put("math",values.join(" ⊕ ")+" = "+value);
  }
  function draw() {
    document.documentElement.lang = ja ? "ja" : "en";
    $("toQuiz").href = "quiz.html?lang="+(ja?"ja":"en");
    put("toQuiz", t("06 確認10問へ →","06 Quiz →"));
    for (const id of ["oneBit","oneBitAfter"]) {
      $(id).href = "relay.html?lang="+(ja?"ja":"en");
      put(id,t("← 1枚の通信実験に戻る","← Back to the one-bit experiment"));
    }
    put("heading",t("水平・垂直パリティで復元できる？","Can row and column parity recover the image?"));
    document.title = "HLO Parity Station | " + $("heading").textContent;
    put("missingIntro",t("「？」が未着の板です。ほかの板と、小さな板が示す水平パリティ（右・行ごと）と垂直パリティ（下・列ごと）は正しく届きました。",
      "Each ? marks a missing dot. The other dots and all checks arrived intact. Small dots show horizontal parity for each row on the right and vertical parity for each column below."));
    put("which",t("欠け方","Pattern"));
    $("example").replaceChildren(...examples.map((p,i) => new Option(t(...p.name), i)));
    $("example").value = String(current);
    put("caption",t("受信駅","RECEIVER"));
    put("only",t("1通りに決まる","One solution"));
    put("many",t("候補が複数ある","Several solutions"));
    put("navy",t("紺色 0","Navy 0"));
    put("yellow",t("黄色 1","Yellow 1"));
    put("reset",t("同じ配置でやり直す","Restart this pattern"));
    put("help",t("復元の手順と、色の反転との違い","How recovery works and how a flip differs"));
    put("how",t("各行と各列で、黄色が偶数枚なら0、奇数枚なら1を記録します。「？」が1個だけの行か列を探し、偶奇が記録と合うように埋めます。⊕はXOR（エックスオア）と読みます。2つの値が同じなら0、違えば1です。たとえば、1 ⊕ 1 ⊕ 0 ＝ 0です。",
      "An even number of yellow dots gives 0 and an odd number gives 1. Find a row or column with one gap and fill it to match its check. Read ⊕ as XOR (exclusive OR). Equal bits give 0 and different bits give 1. For example, 1 ⊕ 1 ⊕ 0 = 0."));
    put("limit",t("「？」は場所がわかる欠落です。色が反転すると、0か1が届くので、誤った場所も調べる必要があります。この実験では欠落だけを扱い、数字以外の絵も候補に含めます。",
      "A missing bit has a known location. A flipped bit arrives as 0 or 1 and you must locate the error too. Here we consider only missing bits. Any image is allowed, including pictures that are not digits."));
    const count = received.filter(b => b === null).length;
    const {steps,candidates} = Erasures.solve(received,record);
    const single = candidates.length === 1;
    const asking = prediction === null;
    const blocked = !asking && !single;
    const firstStep = !asking && single && (!last || last.axis === "resend") ? steps[0] : null;
    const request = blocked ? resendIndex(candidates) : null;
    board(firstStep || last, firstStep?.index ?? request);
    loop.classList.toggle("visible",blocked && current === 3);
    loop.setAttribute("aria-label",t("欠けた位置を結んだ輪。","Loop of missing dots. ")+"A1 → B1 → B3 → C3 → C5 → A5 → A1");
    put("stamp",t("未着　"+count+"枚","Missing dots · "+count));
    put("question",asking ? t("元の絵は1通りに決まる？","Is there just one possible image?") :
      count === 0 ? t("すべて復元できました","All dots recovered") :
      blocked ? t("どちらの絵も検査に合格","Both images pass every check") :
      t("「？」を1枚ずつ埋めよう","Fill the gaps one at a time"));
    $("guesses").hidden = !asking;
    $("colors").hidden = !firstStep;
    $("reset").hidden = asking;
    $("oneBitAfter").hidden = count !== 0;
    $("advance").hidden = asking || !!firstStep;
    $("finding").classList.toggle("incorrect",wrongBit !== null);
    $("options").hidden = !blocked;
    $("options").replaceChildren();
    put("finding",""); put("math","");
    if (asking) {
      put("why",t("黄色は1、紺色は0です。各行・各列で大きな板の黄色を数え、偶数枚なら0、奇数枚なら1を記録します。「？」が1個だけの行や列を探してください。",
        "Yellow is 1 and navy is 0. Count only the large yellow dots in each row or column. Even gives 0 and odd gives 1. Look for a row or column with just one gap."));
      return;
    }
    if (!last) put("finding",(prediction === single ? t("正解。","Correct. ") : t("もう一度確認。","Look again. ")) +
      (single ? t("元の絵は1通りです。","One image fits.") : t("候補は2通りです。","Two images fit.")));
    if (blocked) {
      put("why",current === 3 ?
        t("数字以外の絵も送れる例です。未着の6枚を横、縦と交互にたどると輪になります。どの行や列も変化は0枚か2枚なので、輪の6枚を全部反転しても偶奇は同じです。",
          "Any picture is allowed here. Trace the gaps across and down to form a loop. Flipping all six changes zero or two dots per line, preserving every check.") :
        t("長方形の四隅が欠けています。関係する行と列には「？」が2個ずつあり、四隅を全部反転しても偶奇が変わりません。",
          "The missing corners leave two gaps in every affected row and column. Flipping all four corners preserves every check."));
      put("math",t("四角い枠は未着の位置です。今回は下のボタンで"+address(request)+"の値を聞き直します。",
        "Squares mark missing dots. Use the button below to request "+address(request)+" again."));
      candidates.forEach(candidate);
      put("advance",t(address(request)+"の値を再送してもらう","Request "+address(request)+" again"));
      return;
    }
    if (firstStep) {
      askColor(firstStep);
      return;
    }
    explainStep(last);
    put("advance",count ? t(address(steps[0].index)+"を復元する","Recover "+address(steps[0].index)) :
      t("次の配置を試す →","Try the next pattern →"));
  }
  // Keep the first row in view when the long comparison collapses after a resend.
  function reveal(target) {
    target.focus({preventScroll:true});
    const top = $("received").getBoundingClientRect().top;
    const bottom = ($("oneBitAfter").hidden ? target : $("oneBitAfter")).getBoundingClientRect().bottom;
    const margin = 10;
    if (!$("options").hidden) {
      const question = $("question");
      if (bottom > innerHeight - margin || question.getBoundingClientRect().top < margin) {
        question.tabIndex = -1;
        question.focus({preventScroll:true});
        question.scrollIntoView({block:"start"});
      }
    } else if (bottom - top > innerHeight - margin * 2) {
      $("question").scrollIntoView({block:"start"});
    } else if (top < margin) {
      window.scrollBy(0,top - margin);
    } else if (bottom > innerHeight - margin) {
      window.scrollBy(0,bottom - innerHeight + margin);
    }
  }
  function predict(value) {
    prediction = value;
    draw();
    reveal($("colors").hidden ? $("advance") : $("navy"));
  }
  function answer(bit) {
    const step = Erasures.solve(received,record).steps[0];
    if (bit !== step.value) {
      wrongBit = bit;
      draw();
      reveal(bit ? $("yellow") : $("navy"));
      return;
    }
    wrongBit = null;
    last = {...step, answered:true};
    received[last.index] = bit;
    draw();
    reveal($("advance"));
  }
  $("navy").onclick = () => answer(0);
  $("yellow").onclick = () => answer(1);
  $("only").onclick = () => predict(true);
  $("many").onclick = () => predict(false);
  $("advance").onclick = () => {
    const {steps,candidates} = Erasures.solve(received,record);
    if (candidates.length > 1) {
      // Only a retransmission may consult the sender, and only for the requested bit.
      const resent = resendIndex(candidates);
      received[resent] = Parity.digit(examples[current].digit)[resent];
      last = {index:resent,axis:"resend"};
    } else if (steps.length) {
      last = steps[0];
      received[last.index] = last.value;
    } else {
      start((current + 1) % examples.length);
      $("example").focus();
      return;
    }
    draw();
    reveal($("colors").hidden ? $("advance") : $("navy"));
  };
  $("reset").onclick = () => { start(current); reveal($("only")); };
  $("example").onchange = e => start(Number(e.target.value));

  finishStationFrame($("surface"));
  start(0);
  return {
    resume(lang) {
      if (ja === (lang === "ja")) return;
      ja = lang === "ja";
      draw();
    }
  };
}
