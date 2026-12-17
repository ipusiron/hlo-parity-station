(() => {
  "use strict";

  // One ASCII character per row. The empty corner is not a check bit.
  const messages = Object.freeze(["TRACK 02", "TRACK 03", "TRACK 31"]);
  const parity = values => values.reduce((p, bit) => p ^ Number(bit), 0);

  function byteChecks(message) {
    if (typeof message !== "string" || !message.length || /[^\x00-\x7f]/.test(message)) {
      throw new TypeError("Expected a nonempty ASCII string");
    }
    const bits = Array.from(message, char => char.charCodeAt(0).toString(2).padStart(8, "0"));
    const horizontal = bits.map(row => parity([...row]));
    const vertical = Array.from({length: 8}, (_, col) => parity(bits.map(row => row[col])));
    return {bits, horizontal, vertical};
  }

  const api = Object.freeze({messages, byteChecks});
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.TextParity = api;
})();
