(function () {
  "use strict";

  // 受信した値は0か1。届かなかった位置だけをnullで表す。
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14],
    [0, 3, 6, 9, 12], [1, 4, 7, 10, 13], [2, 5, 8, 11, 14]
  ];

  function validate(bits, length, allowMissing = false) {
    if (!Array.isArray(bits) || bits.length !== length) {
      throw new TypeError("Expected an array of " + length + " bits");
    }
    for (const bit of bits) {
      if (bit !== 0 && bit !== 1 && !(allowMissing && bit === null)) {
        throw new TypeError("Invalid bit");
      }
    }
  }

  function checks(bits) {
    validate(bits, 15);
    return lines.map(indices => indices.reduce((p, i) => p ^ bits[i], 0));
  }

  function solve(received, record) {
    validate(received, 15, true);
    validate(record, 8);
    const candidates = [];
    const steps = [];

    function search(board, certain) {
      // 行、列の順に探し、未着が1枚なら記録と既知の値のXORで埋める。
      for (let n = 0; n < lines.length; n++) {
        let count = 0, index, value = record[n];
        for (const i of lines[n]) {
          if (board[i] === null) {
            count++;
            index = i;
          } else {
            value ^= board[i];
          }
        }
        if (count === 0 && value !== 0) return;
        if (count === 1) {
          board[index] = value;
          if (certain) {
            steps.push({ index, axis: n < 5 ? "r" : "c", line: n < 5 ? n : n - 5, value });
          }
          return search(board, certain);
        }
      }

      const unknown = board.indexOf(null);
      if (unknown < 0) {
        candidates.push(board);
        return;
      }
      // 確定できない位置は両方を試す。仮定に依存する手順は表示しない。
      for (const bit of [0, 1]) {
        const branch = board.slice();
        branch[unknown] = bit;
        search(branch, false);
      }
    }

    search(received.slice(), true);
    return { candidates, steps: candidates.length ? steps : [] };
  }

  globalThis.Erasures = Object.freeze({ checks, solve });
  if (typeof module !== "undefined" && module.exports) module.exports = globalThis.Erasures;
})();
