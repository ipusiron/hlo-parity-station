"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const { compare, digit, flip, line } = require("../core.js");

test("通常のscriptとして読み込んでも同じAPIが使える", () => {
  const context = {};
  runInNewContext(readFileSync(require.resolve("../core.js"), "utf8"), context);
  const api = context.Parity;
  assert.equal(api.line(api.digit(2), "c", 0).count, 4);
  assert.equal(api.compare(api.digit(2), api.flip(api.digit(2), [0])).crossing, 0);
});

test("0〜9は異なる15枚の字形で、取り出した配列を変更しても元の字形を保つ", () => {
  const boards = Array.from({ length: 10 }, (_, n) => digit(n));
  const strings = boards.map(board => board.join(""));
  assert.equal(new Set(strings).size, 10);
  for (const bits of strings) assert.match(bits, /^[01]{15}$/);
  assert.equal(strings[2], "111001111100111");
  assert.equal(strings[5], "111100111001111");
  boards[2][0] = 0;
  assert.equal(digit(2).join(""), strings[2]);
});

test("2と5の各行は奇数で、列は左から偶数、奇数、偶数", () => {
  for (const board of [digit(2), digit(5)]) {
    assert.deepEqual([0, 1, 2, 3, 4].map(n => line(board, "r", n).parity), [1, 1, 1, 1, 1]);
    assert.deepEqual([0, 1, 2].map(n => line(board, "c", n).parity), [0, 1, 0]);
  }
  const board = Object.freeze(digit(2));
  const row = line(board, "r", 1);
  assert.deepEqual(row, { indices: [3, 4, 5], bits: [0, 0, 1], count: 1, parity: 1 });
  assert.deepEqual(line(board, "c", 0), {
    indices: [0, 3, 6, 9, 12], bits: [1, 0, 1, 1, 1], count: 4, parity: 0
  });
  row.indices[2] = 0;
  row.bits[2] = 0;
  assert.equal(line(board, "r", 1).indices[2], 5);
  assert.equal(board[5], 1);
});

test("同じ板を2度裏返すと元に戻り、入力盤面は常に不変", () => {
  const board = Object.freeze(digit(2));
  assert.notStrictEqual(flip(board, []), board);
  assert.deepEqual(flip(board, [0, 0, 14, 14]), board);
});

test("実験03では同じ行・同じ列・対角の2枚で残る矢印が異なる。検査の合格と5の完成は区別できる", () => {
  const sent = digit(2);
  const goal = digit(5);
  for (const [flips, rows, cols, remaining] of [
    [[], [], [], [3, 5, 9, 11]],
    [[3], [1], [0], [5, 9, 11]],
    [[3, 5], [], [0, 2], [9, 11]],
    [[3, 9], [1, 3], [], [5, 11]],
    [[3, 11], [1, 3], [0, 2], [5, 9]],
    [[3, 5, 9, 11], [], [], []],
    [[0, 2, 3, 5], [], [], [0, 2, 9, 11]]
  ]) {
    const shown = flip(sent, flips);
    const check = compare(sent, shown);
    assert.deepEqual(check.rows, rows);
    assert.deepEqual(check.cols, cols);
    assert.equal(check.pass, !rows.length && !cols.length);
    assert.deepEqual(compare(shown, goal).changed, remaining);
    assert.deepEqual(flip(shown, remaining), goal);
  }
});

test("「2」を「5」に変える4枚のうち3枚だけを裏返すと、交点は未変更の残り1枚を指す", () => {
  const sent = Object.freeze(digit(2));
  const corners = [3, 5, 9, 11];
  for (const missing of corners) {
    const shown = flip(sent, corners.filter(i => i !== missing));
    const { pass, same, crossing } = compare(sent, shown);
    assert.equal(pass, false);
    assert.equal(same, false);
    assert.equal(crossing, missing);
    const mistaken = flip(shown, [crossing]);
    assert.deepEqual(mistaken, digit(5));
    assert.deepEqual(compare(sent, mistaken), {
      rows: [], cols: [], changed: corners, pass: true, same: false, crossing: null
    });
  }
});

test("3列×5行の全32,768通りを行・列ごとの反転枚数と照合する", () => {
  const sent = Object.freeze(digit(2));
  let undetected = 0;
  let fourUndetected = 0;
  let threeWithCrossing = 0;
  for (let mask = 0; mask < 2 ** 15; mask++) {
    const changed = [];
    const rowCounts = [0, 0, 0, 0, 0];
    const colCounts = [0, 0, 0];
    const shown = sent.map((bit, i) => {
      if (!(mask & (1 << i))) return bit;
      changed.push(i);
      rowCounts[Math.floor(i / 3)]++;
      colCounts[i % 3]++;
      return 1 - bit;
    });
    assert.deepEqual(flip(sent, changed), shown);
    const rows = [0, 1, 2, 3, 4].filter(n => rowCounts[n] % 2);
    const cols = [0, 1, 2].filter(n => colCounts[n] % 2);
    const result = compare(sent, shown);
    assert.deepEqual(result, {
      rows, cols, changed,
      pass: rows.length + cols.length === 0,
      same: mask === 0,
      crossing: rows.length === 1 && cols.length === 1 ? 3 * rows[0] + cols[0] : null
    }, "mask=" + mask);
    if (result.pass && !result.same) undetected++;
    if (changed.length === 1) assert.equal(result.crossing, changed[0]);
    if (changed.length === 2) assert.equal(result.pass, false);
    if (changed.length === 3 && result.crossing !== null) threeWithCrossing++;
    if (changed.length === 4 && result.pass) fourUndetected++;
  }
  assert.equal(threeWithCrossing, 120);
  assert.equal(fourUndetected, 30);
  assert.equal(undetected, 255);
});

test("範囲外の番号、軸、長さや値が不正な盤面を拒否する", () => {
  const board = digit(0);
  assert.throws(() => digit(10), RangeError);
  assert.throws(() => line(board, "r", 5), RangeError);
  assert.throws(() => line(board, "c", 3), RangeError);
  assert.throws(() => line(board, "x", 1), RangeError);
  for (const i of [-1, 1.2, "3", 15]) {
    assert.throws(() => flip(board, [i]), RangeError);
  }
  assert.throws(() => compare(board, []), TypeError);
  assert.throws(() => compare(board, Array(15)), TypeError);
  assert.throws(() => compare(board.fill(2), digit(1)), TypeError);
});
