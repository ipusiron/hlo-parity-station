"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const { digit, flip } = require("../core.js");
const { checks, solve } = require("../erasures.js");

const sent = Object.freeze(digit(2));
const record = Object.freeze(checks(sent));
const erase = (bits, indices) => bits.map((v, i) => indices.includes(i) ? null : v);

test("通常のscriptでも動作し、行5個・列3個の順で記録する", () => {
  const context = {};
  runInNewContext(readFileSync(require.resolve("../erasures.js"), "utf8"), context);
  assert.equal(context.Erasures.checks(sent).join(""), "11111010");
  assert.equal(context.Erasures.solve(sent, record).candidates.length, 1);
});

test("05の6例を届いた行または列の値とパリティだけで復元できる", () => {
  const context = {Parity: require("../core.js")};
  runInNewContext(readFileSync(require.resolve("../relay.js"), "utf8"), context);
  const examples = context.relayExamples();
  const cases = [
    ["B3", 2, 1, 1], ["B2", 1, 1, 0], ["A1", 0, 0, 1],
    ["B4", 3, 0, 0], ["A3", 5, 0, 0], ["C2", 7, 1, 1]
  ];
  assert.equal(examples.length, cases.length);
  examples.forEach(({pos, source, index, indices, check}, n) => {
    const bits = erase(source, [index]);
    const parity = checks(source);
    const known = indices.filter(i => i !== index).map(i => bits[i]);
    assert.equal(known.length, check < 5 ? 2 : 4);
    const value = known.reduce((v, bit) => v ^ bit, parity[check]);
    assert.deepEqual([pos, check, parity[check], value], cases[n]);
    assert.deepEqual(solve(bits, parity).candidates, [source]);
    assert.equal(value, source[index]);
  });
});

test("4枚欠けてもB4、A4、A2、C2の順に確定できる", () => {
  const received = Object.freeze(erase(sent, [3, 5, 9, 10]));
  assert.deepEqual(solve(received, record), {
    candidates: [sent],
    steps: [
      { index: 10, axis: "c", line: 1, value: 0 },
      { index: 9, axis: "r", line: 3, value: 1 },
      { index: 3, axis: "c", line: 0, value: 0 },
      { index: 5, axis: "r", line: 1, value: 1 }
    ]
  });
});

test("長方形の四隅が未着なら2と5の両方が成立し、どれか1枚を再送すれば決まる", () => {
  const holes = [3, 5, 9, 11];
  const received = erase(sent, holes);
  const result = solve(received, record);
  assert.deepEqual(result, { candidates: [sent, digit(5)], steps: [] });
  for (const candidate of result.candidates) {
    for (const i of holes) {
      const resent = received.slice();
      resent[i] = candidate[i];
      assert.deepEqual(solve(resent, record).candidates, [candidate]);
    }
  }
});

test("長方形の四隅以外でも6枚の輪があると確定しない。輪の外の1枚だけは直せる", () => {
  const cycle = [0, 1, 7, 8, 12, 14];
  const received = erase(sent, cycle);
  const result = solve(received, record);
  assert.deepEqual(result.steps, []);
  assert.deepEqual(result.candidates, [flip(sent, cycle), sent]);
  received[4] = null;
  assert.deepEqual(solve(received, record), {
    candidates: result.candidates,
    steps: [{ index: 4, axis: "r", line: 1, value: 0 }]
  });
});

test("矛盾した受信データに復元結果を出さない。不正な値や長さは拒否する", () => {
  assert.deepEqual(solve(erase(flip(sent, [14]), [0]), record), { candidates: [], steps: [] });
  assert.throws(() => checks(erase(sent, [0])), TypeError);
  assert.throws(() => solve(Array(15), record), TypeError);
  assert.throws(() => solve(sent.slice(1), record), TypeError);
  assert.throws(() => solve(sent, record.slice(1)), TypeError);
  assert.throws(() => solve(sent, Array(8).fill(null)), TypeError);
});

test("全32,768通りの欠落配置で、総当たりの候補と復元結果が一致する", () => {
  // 先に全ての絵を独立に数え、送信時の偶奇を満たす絵だけを残す。
  const limit = 1 << 15;
  const encode = bits => bits.reduce((sum, bit, i) => sum | (bit << i), 0);
  const original = encode(sent);
  const compatible = [];
  for (let image = 0; image < limit; image++) {
    const sums = Array(8).fill(0);
    for (let i = 0; i < 15; i++) {
      if (image & (1 << i)) {
        sums[Math.floor(i / 3)]++;
        sums[5 + i % 3]++;
      }
    }
    if (sums.map(n => n % 2).join("") === "11111010") compatible.push(image);
  }
  assert.equal(compatible.length, 256);
  let ambiguousFour = 0;
  for (let mask = 0; mask < limit; mask++) {
    const received = sent.map((b, i) => mask & (1 << i) ? null : b);
    const expected = compatible.filter(image => ((image ^ original) & ~mask) === 0);
    const { candidates, steps } = solve(received, record);
    assert.deepEqual(candidates.map(encode).sort((a, b) => a - b), expected);
    const count = received.filter(bit => bit === null).length;
    assert.equal(steps.length === count, expected.length === 1);
    if (count === 4 && expected.length > 1) ambiguousFour++;
  }
  assert.equal(ambiguousFour, 30);
});
