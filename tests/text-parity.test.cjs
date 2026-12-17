"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { messages, byteChecks } = require("../text-parity.js");

function packet(message) {
  const { bits, horizontal, vertical } = byteChecks(message);
  return bits.join("") + horizontal.join("") + vertical.join("");
}

test("文字の例は7ビットのASCIIを1バイトに収め、行・列の順に記録を付ける", () => {
  assert.equal(packet("02"), "00110000" + "00110010" + "01" + "00000010");
  assert.equal(packet("ABC").length, 35);
  assert.deepEqual(messages, ["TRACK 02", "TRACK 03", "TRACK 31"]);
  for (const [i, message] of messages.entries()) {
    const payload = [...Buffer.from(message, "ascii")].map(b => b.toString(2).padStart(8, "0")).join("");
    const checks = i === 1 ? "1101010001101100" : "1101010101101101";
    assert.equal(packet(message), payload + checks);
    assert.equal(packet(message).length, 80);
  }
});

test("1文字を8ビットに収められない入力をASCII扱いしない", () => {
  for (const value of ["駅", "é", "🚃", "", 2, null]) {
    assert.throws(() => byteChecks(value), TypeError);
  }
  for (let i = 0; i < 128; i++) {
    const { bits } = byteChecks(String.fromCharCode(i));
    assert.equal(bits[0].length, 8);
    assert.equal(Number.parseInt(bits[0], 2), i);
  }
});

test("検査ビットが正常なら、本文のどの1ビットが反転しても交点で直せる", () => {
  const message = messages[0];
  const { bits, horizontal, vertical } = byteChecks(message);
  const odd = values => values.filter(x => x === "1").length % 2;
  for (let i = 0; i < 64; i++) {
    const grid = bits.map(row => [...row]);
    grid[i >> 3][i % 8] = String(1 - Number(grid[i >> 3][i % 8]));
    const rows = [], cols = [];
    for (let j = 0; j < 8; j++) {
      if (odd(grid[j]) !== horizontal[j]) rows.push(j);
      if (odd(grid.map(row => row[j])) !== vertical[j]) cols.push(j);
    }
    assert.deepEqual(rows, [i >> 3]);
    assert.deepEqual(cols, [i % 8]);
    grid[rows[0]][cols[0]] = String(1 - Number(grid[rows[0]][cols[0]]));
    assert.equal(grid.map(row => String.fromCharCode(parseInt(row.join(""), 2))).join(""), message);
  }
});

test("「03」との違いは1カ所と3カ所で、送信候補どうしの違いは長方形の四隅", () => {
  const [a, received, b] = messages.map(m => packet(m).slice(0, 64));
  const diff = (x, y) => [...x].flatMap((bit, i) => bit === y[i] ? [] : [[1 + (i >> 3), 1 + i % 8]]);
  assert.deepEqual(diff(a, received), [[8, 8]]);
  assert.deepEqual(diff(b, received), [[7, 7], [7, 8], [8, 7]]);
  assert.deepEqual(diff(a, b), [[7, 7], [7, 8], [8, 7], [8, 8]]);
});
