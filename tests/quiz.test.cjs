"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { digit, compare, flip } = require("../core.js");
const { checks, solve } = require("../erasures.js");
const { createQuiz, boardIndicators } = require("../quiz.js");

function expectedAnswers(other) {
  const either = ["どちらもあり得る", "Either is possible"];
  return [
    other ? ["1", "1"] : ["0", "0"],
    other ? ["110", "110"] : ["101", "101"],
    other ? ["紺色（0）", "Navy (0)"] : ["黄色（1）", "Yellow (1)"],
    either,
    other ? ["A・B列だけ", "Columns A and B only"] : ["A・C列だけ", "Columns A and C only"],
    ["裏返った板が1枚だけとわかっているか", "Do we know that exactly one dot flipped?"],
    ["消せない", "No"],
    other ? ["C4", "C4"] : ["C5", "C5"],
    other ? ["A4", "A4"] : ["B5", "B5"],
    either
  ];
}

test("初回・別例の10問で日英の正答が一致し、言語を切り替えても選択肢の順序を保つ", () => {
  const quiz = createQuiz();
  for (const other of [false, true]) {
    assert.equal(quiz.version, other);
    for (const answers of expectedAnswers(other)) {
      const order = quiz.order.slice();
      const ja = quiz.question(true);
      const en = quiz.question(false);
      assert.deepEqual([ja.answers[0], en.answers[0]], answers, ja.title);
      assert.deepEqual(ja.data, en.data);
      assert.deepEqual(quiz.order, order);
      assert.deepEqual(order.sort(), [0, 1, 2]);
      for (const q of [ja, en]) assert.equal(new Set(q.answers).size, 3);
      for (const key of ["title", "hint", "why"]) assert.notEqual(ja[key], en[key]);
      assert.ok(quiz.answer(0));
      assert.equal(quiz.answer(1), false);
      quiz.next();
    }
    assert.equal(quiz.ended, true);
    assert.equal(quiz.initialScore, 10);
    quiz.next();
  }
});

test("初回・別例の盤面で復元、矢印、交点の誤訂正と同一受信の条件を検算する", () => {
  const quiz = createQuiz();
  for (const other of [false, true]) {
    const [parity, xor, lost, four, two, repair, three, corners, a, b] =
      quiz.queue.map(n => quiz.question(true, n));
    const original = digit(other ? 0 : 8);
    assert.equal(parity.marks.reduce((p, i) => p ^ parity.data[i], 0), +parity.answers[0]);
    const sent = other ? [0, 1, 0] : [1, 1, 0];
    assert.equal(sent.map((bit, i) => bit ^ xor.data[6 + i]).join(""), xor.answers[0]);
    assert.equal(lost.data[7], null);
    assert.equal(lost.data[6] ^ lost.data[8] ^ lost.record[2], lost.restored);
    assert.equal(lost.restored, original[7]);
    const { candidates } = solve(four.data, four.record);
    assert.equal(four.data.filter(bit => bit === null).length, 4);
    assert.deepEqual(new Set(candidates), new Set((other ? [3, 7] : [2, 5]).map(digit)));

    assert.deepEqual(two.after, compare(two.data, flip(two.data, two.marks)));
    assert.deepEqual(two.after.rows, []);
    assert.deepEqual(two.after.cols, other ? [0, 1] : [0, 2]);
    const triple = other ? [0, 2, 3] : [3, 4, 9];
    const alternate = flip(original, triple);
    assert.equal(compare(original, alternate).crossing, repair.arrows.crossing);
    assert.equal(compare(original, flip(alternate, [repair.arrows.crossing])).changed.length, 4);
    for (const q of [three, corners]) {
      const solutions = original.flatMap((_, i) => compare(original, flip(q.data, [i])).pass ? [i] : []);
      assert.deepEqual(solutions, q === three ? [] : [corners.fourth]);
    }
    assert.equal(corners.fourth, other ? 11 : 14);
    assert.equal(corners.after.pass, true);

    assert.deepEqual(a.data, b.data);
    assert.deepEqual(a.record, b.record);
    assert.deepEqual(a.arrows, b.arrows);
    const possible = other ? [2, 5] : [3, 7];
    for (const [i, n] of possible.entries()) {
      assert.equal(checks(digit(n)).join(""), a.record.join(""));
      const diff = compare(digit(n), a.data);
      assert.equal(diff.changed.length, i === 0 ? 1 : 3);
      assert.equal(diff.crossing, a.arrows.crossing);
    }
    for (let n = 0; n < 10; n++) {
      quiz.answer(0);
      quiz.next();
    }
    quiz.next();
  }
});

test("誤答だけを別例で復習し、2回の復習を終えても初回点を保持する", () => {
  const quiz = createQuiz();
  quiz.next();
  assert.equal(quiz.pos, 0);
  const all = Array.from({length: 10}, (_, i) => i);
  for (const [queue, missed, other] of [[all, [1, 3, 9], false], [[1, 3, 9], [3], true], [[3], [], false]]) {
    assert.deepEqual(quiz.queue, queue);
    assert.equal(quiz.version, other);
    for (const n of queue) {
      assert.equal(quiz.queue[quiz.pos], n);
      const id = missed.includes(n) ? 2 : 0;
      assert.ok(quiz.answer(id));
      quiz.question(false);
      assert.equal(quiz.selection, id);
      assert.equal(quiz.answer(0), false);
      quiz.next();
    }
    assert.equal(quiz.ended, true);
    assert.deepEqual(quiz.missed, missed);
    assert.equal(quiz.initialScore, 7);
    quiz.next();
  }
  assert.equal(quiz.round, 0);
  assert.deepEqual(quiz.queue, all);
  assert.equal(quiz.initialScore, null);
});

test("確認問題と復習で矢印の位置を検算し、予想の答えを伏せる", () => {
  const quiz = createQuiz();
  const arrows = (q, answered = false) => {
    const {rows, cols} = boardIndicators(q, answered);
    return rows.map(i => i + 1).join("") + cols.map(i => "ABC"[i]).join("");
  };
  for (const retry of [false, true]) {
    const [one, xor, lost, four, predict, repair, triple, fourth, a, b] =
      quiz.queue.map(n => quiz.question(true, n));
    for (const q of [one, xor, predict]) assert.equal(arrows(q), "");
    assert.equal(arrows(xor, true), retry ? "AB" : "AC");
    assert.deepEqual(lost.record, checks(digit(retry ? 0 : 8)));
    assert.equal(arrows(lost), "");
    lost.data[7] = lost.restored;
    assert.equal(arrows(lost, true), "");
    for (const answered of [false, true]) {
      assert.equal(arrows(four, answered), "");
      assert.equal(arrows(repair, answered), retry ? "2C" : "4B");
      assert.equal(arrows(triple, answered), retry ? "2ABC" : "135A");
      for (const q of [a, b]) assert.equal(arrows(q, answered), retry ? "4A" : "5B");
    }
    assert.equal(arrows(predict, true), retry ? "AB" : "AC");
    assert.equal(arrows(fourth), retry ? "4C" : "5C");
    assert.equal(arrows(fourth, true), "");
    while (!quiz.ended) {
      quiz.answer(1);
      quiz.next();
    }
    quiz.next();
  }
});

test("水平・垂直の送信記録を固定し、問1と問2の解答に直結する値だけを伏せる", () => {
  const quiz = createQuiz();
  for (const retry of [false, true]) {
    for (const n of quiz.queue) {
      const q = quiz.question(true, n);
      const original = digit(n === 3 ? (retry ? 3 : 2) : n >= 8 ? (retry ? 2 : 3) : (retry ? 0 : 8));
      if (n === 1) original.splice(6, 3, ...(retry ? [0, 1, 0] : [1, 1, 0]));
      const record = checks(original);
      const shown = record.slice();
      if (n === 0) {
        shown[retry ? 5 : 1] = null;
        assert.deepEqual(q.marks, retry ? [0, 3, 6, 9, 12] : [3, 4, 5]);
      }
      if (n === 1) shown.fill(null, 5);
      if (n === 2) {
        assert.deepEqual(q.marks, retry ? [6, 7, 8] : [1, 4, 7, 10, 13]);
        const known = q.marks.filter(i => i !== 7).map(i => q.data[i]);
        assert.equal(known.reduce((xor, bit) => xor ^ bit, record[retry ? 2 : 6]), q.restored);
        assert.ok(q.why.includes([record[retry ? 2 : 6], ...known].join(" ⊕ ")));
      }
      for (const question of [q, quiz.question(false, n)]) {
        assert.deepEqual(boardIndicators(question, false).record, shown);
        assert.deepEqual(boardIndicators(question, true).record, record);
        assert.deepEqual(question.record, record);
      }
    }
    while (!quiz.ended) {
      quiz.answer(1);
      quiz.next();
    }
    quiz.next();
  }
});

test("問5は黄の枚数と記録を区別し、初回と別例の矢印に一致する", () => {
  const quiz = createQuiz();
  for (const other of [false, true]) {
    quiz.version = other;
    const q = quiz.question(true, 4);
    const received = flip(q.data, q.marks);
    assert.deepEqual(q.trace, quiz.question(false, 4).trace);
    const counts = q.trace.map(({axis, index, before, after, record, now}) => {
      const horizontal = axis === "r";
      const count = board => board.filter((bit, i) =>
        bit && (horizontal ? Math.floor(i / 3) : i % 3) === index).length;
      assert.equal(count(q.data), before);
      assert.equal(count(received), after);
      assert.equal(record, q.record[horizontal ? index : 5 + index]);
      assert.equal(now, after % 2);
      const mismatch = horizontal ? q.after.rows : q.after.cols;
      assert.equal(mismatch.includes(index), record !== now);
      return [axis, index, before, after];
    });
    assert.deepEqual(counts, other
      ? [["r", 1, 2, 2], ["c", 0, 5, 4], ["c", 1, 2, 3]]
      : [["r", 2, 3, 1], ["c", 0, 5, 4], ["c", 2, 5, 4]]);
  }
});

test("問9は矢印の交点を自分で選ぶ。問10の受信板と検査記録は同じ", () => {
  const quiz = createQuiz();
  for (const other of [false, true]) {
    quiz.version = other;
    for (const ja of [true, false]) {
      const q = quiz.question(ja, 8);
      const next = quiz.question(ja, 9);
      assert.deepEqual(q.data, next.data);
      assert.deepEqual(q.record, next.record);
      assert.ok(!q.title.includes(q.answers[0]) && !q.hint.includes(q.answers[0]));
      const passing = q.answers.filter(coord => {
        assert.match(coord, /^[ABC][1-5]$/);
        const i = (Number(coord[1]) - 1) * 3 + "ABC".indexOf(coord[0]);
        return checks(flip(q.data, [i])).join("") === q.record.join("");
      });
      assert.deepEqual(passing, [q.answers[0]]);
    }
  }
});

test("結果には候補を決め打ちせず、最後に解いた受信記録Bと矢印を残す", () => {
  for (const repeatB of [false, true]) {
    const quiz = createQuiz();
    let last;
    for (let round = 0; round < 2; round++) {
      while (!quiz.ended) {
        const n = quiz.queue[quiz.pos];
        if (n === 9) last = quiz.question(true);
        quiz.answer(round === 0 && n === (repeatB ? 9 : 4) ? 1 : 0);
        quiz.next();
      }
      for (const ja of [true, false]) {
        const board = quiz.resultBoard(ja);
        assert.deepEqual(board.data, last.data);
        assert.deepEqual(boardIndicators(board, false), boardIndicators(last, true));
        assert.equal(board.arrows.pass, false);
      }
      quiz.next();
    }
  }
});
