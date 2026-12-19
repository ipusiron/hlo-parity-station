"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { activityContext, FakeElement } = require("./dom.cjs");

function mountRecovery(lang, patterns) {
  const context = activityContext(["recovery.js"]);
  if (patterns) {
    const base = context.recoveryExamples();
    context.recoveryExamples = () => [...base, ...patterns];
  }
  context.mountRecovery(lang);
  return {context, $: id => context.document.getElementById(id)};
}

test("候補が複数あるときは、確定できる位置より先に候補を分ける1枚を再送する", () => {
  // A1は1行目だけで決まるが、残りの四隅は「2」と「5」の2通りに分かれる。
  const {$} = mountRecovery("en", [{name: ["5枚", "5 missing"], holes: [0, 3, 5, 9, 11], digit: 2}]);
  $("example").onchange({target: {value: "5"}});
  $("many").onclick();
  assert.equal($("question").textContent, "Both images pass every check");
  assert.equal($("advance").textContent, "Request A2 again");
  $("advance").onclick();
  assert.equal($("question").textContent, "What color fills A1?");
  assert.equal($("colors").hidden, false);
  assert.match($("finding").textContent, /^A2 arrived as 0\./);
});

test("5配置では再送する位置が従来どおり先頭の未着になる", () => {
  const {context} = mountRecovery("ja");
  const {solve, checks} = context.Erasures;
  for (const {holes, digit} of context.recoveryExamples()) {
    const original = context.Parity.digit(digit);
    const received = original.map((bit, i) => holes.includes(i) ? null : bit);
    const {candidates} = solve(received, checks(original));
    if (candidates.length > 1) assert.equal(context.resendIndex(candidates), received.indexOf(null));
  }
});

test("復元の誤答では、日英とも黄色の枚数と記録に合わないことを示す", () => {
  for (const [lang, expected] of [
    ["ja", "その色なら黄色は4枚。記録と合いません。"],
    ["en", "That color gives 4 yellow dots, which does not match the check bit."]
  ]) {
    const {$} = mountRecovery(lang);
    $("example").onchange({target: {value: "1"}});
    $("only").onclick();
    // B4は紺（0）。B列のほかの4枚に黄色が3枚ある。
    $("yellow").onclick();
    assert.equal($("finding").textContent, expected);
  }
});

test("2駅の通信で誤答すると、日英とも黄色の枚数と偶奇を示す", () => {
  for (const [lang, expected] of [
    ["ja", "その色だと黄色が2枚で偶数になります。奇数になる色を選びましょう。"],
    ["en", "That color gives 2 yellow dots, an even count. Choose the color that makes it odd."]
  ]) {
    const context = activityContext(["relay.js"]);
    context.mountRelay(lang);
    const $ = id => context.document.getElementById(id);
    $("action").onclick();
    $("zero").onclick();
    assert.equal($("error").textContent, expected);
  }
});

function runNavigation(href, lang) {
  const handlers = {};
  const history = {
    state: null, length: 1,
    replaceState(state, title, url) { this.state = state; location.href = new URL(url, location.href).href; },
    pushState(state, title, url) { this.length++; this.replaceState(state, title, url); }
  };
  const location = {
    href,
    get protocol() { return new URL(this.href).protocol; },
    get pathname() { return new URL(this.href).pathname; },
    get search() { return new URL(this.href).search; },
    get hash() { return new URL(this.href).hash; },
    get origin() { return new URL(this.href).origin; }
  };
  const view = () => ({resume() {}});
  const context = activityContext([], {
    URL, URLSearchParams, location, history, scrollY: 0,
    stationView: {mode: 0, updateMenu() {}, resume() {}, choose() {}, showTextLesson() {}},
    mountRelay: view, mountRecovery: view, mountQuiz: view
  });
  const {document} = context;
  context.window = Object.assign(context.window, {
    scrollTo() {},
    addEventListener: (type, handler) => { handlers[type] = handler; }
  });
  context.addEventListener = context.window.addEventListener;
  document.addEventListener = (type, handler) => { (handlers["document:" + type] ??= []).push(handler); };
  document.querySelector = selector => selector === "dialog[open]" ? null : new FakeElement("h2");
  for (const name of ["relay", "recovery", "quiz"]) {
    Object.assign(document.getElementById("view-" + name), {content: new FakeElement("fragment"), remove() {}});
  }
  document.documentElement.lang = lang;
  const {readFileSync} = require("node:fs");
  require("node:vm").runInContext(readFileSync(require.resolve("../navigation.js"), "utf8"), context);
  return {
    location,
    switchLanguage(next) {
      document.documentElement.lang = next;
      const target = {closest: selector => selector === "#lang" ? target : null};
      for (const handler of handlers["document:click"]) handler({defaultPrevented: false, button: 0, target});
    },
    popstate(next) {
      document.documentElement.lang = next;
      handlers.popstate({state: history.state});
    }
  };
}

test("HTMLを直接開いても、URLの言語を表示中の言語に合わせ、再読込で戻らない", () => {
  const page = runNavigation("file:///D:/site/index.html?lang=ja&v=0123456789ab#quiz", "ja");
  page.switchLanguage("en");
  assert.equal(page.location.href, "file:///D:/site/index.html?lang=en&v=0123456789ab#quiz");
  page.popstate("ja");
  assert.equal(page.location.href, "file:///D:/site/index.html?lang=ja&v=0123456789ab#quiz");

  // 言語を含まないURLには足さない。
  const plain = runNavigation("file:///D:/site/index.html#relay", "ja");
  plain.switchLanguage("en");
  assert.equal(plain.location.href, "file:///D:/site/index.html#relay");
});

test("HTTP配信では言語の切り替えで個別ページのURLに今の言語を書く", () => {
  const page = runNavigation("https://example.test/site/index.html?lang=ja#quiz", "ja");
  assert.equal(page.location.href, "https://example.test/site/quiz.html?lang=ja");
  page.switchLanguage("en");
  assert.equal(page.location.href, "https://example.test/site/quiz.html?lang=en");
});
