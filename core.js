(function () {
  "use strict";

  // 左上から右へ3枚ずつ、上から下へ5行。黄が1、紺が0。
  const glyphs = [
    "111 101 101 101 111",
    "010 110 010 010 111",
    "111 001 111 100 111",
    "111 001 111 001 111",
    "101 101 111 001 001",
    "111 100 111 001 111",
    "111 100 111 101 111",
    "111 001 001 001 001",
    "111 101 111 101 111",
    "111 101 111 001 111"
  ];
  const rows = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14]];
  const cols = [[0, 3, 6, 9, 12], [1, 4, 7, 10, 13], [2, 5, 8, 11, 14]];

  function checkIndex(n, length) {
    if (!Number.isInteger(n) || n < 0 || n >= length) {
      throw new RangeError("Index out of range");
    }
  }

  function checkBoard(board) {
    if (!Array.isArray(board) || board.length !== 15) {
      throw new TypeError("Expected a board of 15 cells");
    }
    for (const bit of board) {
      if (bit !== 0 && bit !== 1) throw new TypeError("Expected 0 or 1");
    }
  }

  function digit(n) {
    checkIndex(n, glyphs.length);
    return Array.from(glyphs[n].replaceAll(" ", ""), Number);
  }

  function flip(board, indices) {
    checkBoard(board);
    const result = board.slice();
    for (const i of indices) {
      checkIndex(i, result.length);
      result[i] ^= 1;
    }
    return result;
  }

  function line(board, axis, n) {
    checkBoard(board);
    if (axis !== "r" && axis !== "c") throw new RangeError("Expected r or c");
    const lines = axis === "r" ? rows : cols;
    checkIndex(n, lines.length);
    const indices = lines[n].slice();
    const bits = indices.map(i => board[i]);
    const count = bits.reduce((sum, bit) => sum + bit, 0);
    return { indices, bits, count, parity: count % 2 };
  }

  function compare(sent, shown) {
    checkBoard(sent);
    checkBoard(shown);
    const changed = [];
    const rowDiff = [];
    const colDiff = [];
    // 同じ行や列で2枚変わると、偶奇の変化が打ち消し合う。
    function inspect(lines, diff) {
      lines.forEach((indices, n) => {
        let parity = 0;
        for (const i of indices) parity ^= sent[i] ^ shown[i];
        if (parity) diff.push(n);
      });
    }
    inspect(rows, rowDiff);
    inspect(cols, colDiff);
    for (let i = 0; i < sent.length; i++) {
      if (sent[i] !== shown[i]) changed.push(i);
    }
    return {
      rows: rowDiff,
      cols: colDiff,
      changed,
      pass: rowDiff.length === 0 && colDiff.length === 0,
      same: changed.length === 0,
      // 交点が実際の反転位置だと言えるのは、1枚だけが変化した場合。
      crossing: rowDiff.length === 1 && colDiff.length === 1
        ? rows[rowDiff[0]][colDiff[0]] : null
    };
  }

  globalThis.Parity = Object.freeze({ digit, flip, line, compare });
  if (typeof module !== "undefined" && module.exports) module.exports = globalThis.Parity;
})();
