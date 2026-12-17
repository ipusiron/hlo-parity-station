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
    ["直せる。1枚だけとわかっている", "Yes. Exactly one dot flipped."],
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
    assert.equal(lost.data[6] ^ lost.data[8] ^ Number(lost.rec.rows[2]), lost.restored);
    assert.equal(lost.restored, original[7]);
    const record = Array.from(four.rec.rows + four.rec.cols, Number);
    const { candidates } = solve(four.data, record);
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
    assert.deepEqual(a.rec, b.rec);
    assert.deepEqual(a.arrows, b.arrows);
    const possible = other ? [2, 5] : [3, 7];
    for (const [i, n] of possible.entries()) {
      assert.equal(checks(digit(n)).join(""), a.rec.rows + a.rec.cols);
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

test("確認問題と復習で、未着の印と反転の矢印を区別し、予想の答えを伏せる", () => {
  const quiz = createQuiz();
  const display = (q, answered = false) => {
    const {rows, cols} = boardIndicators(q, answered);
    assert.equal(rows.length, 5);
    assert.equal(cols.length, 3);
    const cells = rows.concat(cols);
    const places = state => cells.flatMap((m, i) => m.state === state ? ["12345ABC"[i]] : []).join("");
    return [cells.map(m => m.bit ?? "-").join(""), places("pending"), places("lit")];
  };
  const blank = ["--------", "", ""];
  for (const retry of [false, true]) {
    const [one, xor, lost, four, predict, repair, triple, fourth, a, b] =
      quiz.queue.map(n => quiz.question(true, n));
    for (const q of [one, xor, predict]) assert.deepEqual(display(q), blank);
    const rows = retry ? "10001---" : "10101---";
    assert.deepEqual(display(lost), [rows, "3", ""]);
    lost.data[7] = lost.restored;
    assert.deepEqual(display(lost, true), [rows, "", ""]);
    for (const answered of [false, true]) {
      assert.deepEqual(display(four, answered), retry ? ["11111111", "35AB", ""] : ["11111010", "24AC", ""]);
      assert.deepEqual(display(repair, answered), ["--------", "", retry ? "2C" : "4B"]);
      assert.deepEqual(display(triple, answered), ["--------", "", retry ? "2ABC" : "135A"]);
      for (const q of [a, b]) {
        assert.deepEqual(display(q, answered), retry ? ["11111010", "", "4A"] : ["11111111", "", "5B"]);
      }
    }
    assert.deepEqual(display(predict, true), ["--------", "", retry ? "AB" : "AC"]);
    assert.deepEqual(display(fourth), ["--------", "", retry ? "4C" : "5C"]);
    assert.deepEqual(display(fourth, true), blank);
    while (!quiz.ended) {
      quiz.answer(1);
      quiz.next();
    }
    quiz.next();
  }
});
