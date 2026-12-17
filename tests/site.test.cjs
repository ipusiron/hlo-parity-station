"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, existsSync, readdirSync } = require("node:fs");
const { join } = require("node:path");
const { Script } = require("node:vm");
const { createHash } = require("node:crypto");
const root = join(__dirname, "..");
const read = name => readFileSync(join(root, name), "utf8");
const base = "https://ipusiron.github.io/hlo-parity-station/";
const pages = ["index", "relay", "recovery", "quiz"];
const dependencies = {
  index: ["core", "erasures", "enamel", "model", "viewer", "text-parity", "station", "relay", "recovery", "quiz", "navigation"],
  relay: ["navigation"],
  recovery: ["navigation"],
  quiz: ["navigation"]
};

function localTarget(path) {
  if (/^(?:https:|#)/.test(path)) return;
  const target = path.split(/[?#]/)[0];
  assert.ok(!/^(?:[a-z]+:|\/)|\.\./i.test(target), target);
  assert.ok(existsSync(join(root, target)), "Missing file " + target);
  const parts = target.split("/");
  const last = parts.pop();
  assert.ok(readdirSync(join(root, ...parts)).includes(last), "Check case of " + target);
}

test("05の両駅に共通の矢印用ランプを置き、送信時の記録は設問に添える", () => {
  const html = read("index.html");
  const relay = html.match(/<template id="view-relay">([\s\S]*?)<\/template>/)[1];
  for (const id of ["sendStation", "receiveStation"]) {
    const panel = relay.split('id="' + id + '"')[1].split('class="foot"')[0];
    assert.match(panel, /class="rows"/);
    assert.match(panel, /class="cols"/);
    assert.doesNotMatch(panel, /rowChecks|colChecks|rowRecord|colRecord/);
  }
  const message = relay.split('id="transfer"')[1].split('id="error"')[0];
  assert.match(message, /id="rowRecord"/);
  assert.match(message, /id="colRecord"/);
});

// Each entry and the relay and quiz assets must switch to the same fresh cache key.
const versionedFiles = ["navigation.js", "quiz.js", "quiz.css", "relay.js", "relay.css"];
const digest = createHash("sha256");
for (const file of versionedFiles) digest.update(readFileSync(join(root, file)));
const revision = digest.digest("hex").slice(0, 12);

test("通信実験・確認問題・画面切り替えの変更時に古いファイルを再利用しない", () => {
  for (const name of pages) {
    const html = read(name + ".html");
    for (const file of name === "index" ? versionedFiles : ["navigation.js"]) {
      const attr = file.endsWith(".js") ? "src" : "href";
      const expected = attr + '="' + file + '?v=' + revision + '"';
      assert.ok(html.includes(expected), name + ".html needs " + expected);
    }
  }
});

for (const name of pages) {
  test(name + ".html loads local files in dependency order and keeps the offline policy", () => {
    const html = read(name + ".html");
    const scripts = Array.from(html.matchAll(/<script defer src="([^"?]+)\.js(?:\?v=[a-f0-9]{12})?"><\/script>/g), m => m[1]);
    assert.deepEqual(scripts, dependencies[name]);
    assert.equal(html.match(/<script\b/g).length, scripts.length);
    for (const file of scripts) new Script(read(file + ".js"), {filename: file + ".js"});
    // Templates are separate document fragments. Only one view is mounted.
    const panels = /<template\b[^>]*>([\s\S]*?)<\/template>/g;
    for (const part of [html.replace(panels, ""), ...Array.from(html.matchAll(panels), m => m[1])]) {
      const ids = Array.from(part.matchAll(/\bid="([^"]+)"/g), m => m[1]);
      assert.equal(ids.length, new Set(ids).size);
    }
    for (const [, value] of html.matchAll(/(?:src|href)="([^"]+)"/g)) localTarget(value);
    assert.doesNotMatch(html, /<[^>]+(?:src="https?:|on(?:click|load|error)=|href="javascript:)/i);
    for (const [a] of html.matchAll(/<a\b[^>]+target="_blank"[^>]*>/g)) {
      assert.match(a, /href="https:\/\//);
      assert.ok(!a.includes(base), "An activity must not open another tab");
      assert.match(a, /rel="noopener noreferrer"/);
    }
    const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    for (const directive of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "connect-src 'none'", "base-uri 'none'", "form-action 'none'"]) {
      assert.ok(csp.split(/;\s*/).includes(directive));
    }
    const canonical = base + (name === "index" ? "" : name + ".html");
    assert.ok(html.includes('<link rel="canonical" href="' + canonical + '">'));
    assert.ok(html.includes('property="og:url" content="' + canonical + '"'));
    assert.ok(html.includes('property="og:image" content="' + base + 'assets/share.png"'));
  });
}

test("The shared image has the advertised size and the README captures exist in both languages", () => {
  for (const file of ["share", ...["station", "model", "relay", "trap"].flatMap(name => [name + "-ja", name + "-en"])]) {
    const bytes = readFileSync(join(root, "assets", file + ".png"));
    assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    const dimensions = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
    if (file === "share") assert.deepEqual(dimensions, [1200, 630]);
    else assert.ok(dimensions[0] >= 700 && dimensions[1] >= 480);
  }
});

test("Both guides use valid local links and match the Day138 manifest", () => {
  const ja = read("README.md"), en = read("README.en.md");
  const meta = ja.match(/^<!--\s*---\n([\s\S]*?)\n---\s*-->/)[1];
  for (const line of ["id: day138", "slug: hlo-parity-station", 'title: "HLO Parity Station"',
    'repo_url: "https://github.com/ipusiron/hlo-parity-station"', 'demo_url: "' + base + '"']) {
    assert.ok(meta.split("\n").includes(line), line);
  }
  assert.match(meta, /^hub: (?:true|false)$/m);
  for (const [lang, text] of [["ja", ja], ["en", en]]) {
    for (const [, url] of text.matchAll(/\]\(([^)]+)\)/g)) localTarget(url);
    assert.match(text, /^# HLO Parity Station - /m);
    assert.match(text, /Day138/);
    for (const name of ["station", "model", "relay", "trap"]) {
      assert.ok(text.includes("assets/" + name + "-" + lang + ".png"), name);
    }
  }
});

test("Old activity URLs select the correct panel and forward only the language", () => {
  const shell = read("index.html");
  const script = new Script(read("navigation.js"));
  for (const screen of pages.slice(1)) {
    const html = read(screen + ".html");
    const activity = html.match(/<body data-activity="([a-z]+)">/)[1];
    assert.equal(activity, screen);
    assert.ok(shell.includes('<template id="view-' + screen + '">'));
    const style = screen + ".css" + (versionedFiles.includes(screen + ".css") ? "?v=" + revision : "");
    assert.ok(shell.includes('href="' + style + '"'));
    for (const lang of ["ja", "en"]) {
      for (const version of ["", revision]) {
        const src = "navigation.js" + (version ? "?v=" + version : "");
        let newURL;
        script.runInNewContext({
          document: {body: {dataset: {activity}}, currentScript: {getAttribute: () => src}}, URLSearchParams,
          location: {search: "?lang=" + lang + "&v=000000000000&other=abc", replace: value => {newURL = value;}}
        });
        const suffix = version ? "&v=" + version : "";
        assert.equal(newURL, "index.html?lang=" + lang + suffix + "#" + screen);
      }
    }
  }
});

test("The main menu, experiment links and quiz results all stay in this tab", () => {
  for (const code of ["station.js", "quiz.js", "relay.js", "recovery.js", "navigation.js"]) {
    assert.doesNotMatch(read(code), /_blank|window\.open\s*\(|↗/);
  }
  assert.ok(read("index.html").includes('id="textExample"'));
});

test("The six steps share one header, activity picker and footer without duplicate live IDs", () => {
  const html = read("index.html");
  const base = html.split('<div id="activity">')[0] + html.match(/<footer\b[\s\S]*?<\/footer>/)[0];
  for (const tag of ["main","header","footer","h1"]) {
    assert.equal(html.match(new RegExp("<" + tag + "\\b", "g")).length, 1, tag);
  }
  for (const id of ["modes", "lesson", "intro", "lang", "sound"]) assert.ok(base.includes('id="' + id + '"'), id);
  for (const [, name, fragment] of html.matchAll(/<template id="view-(\w+)">([\s\S]*?)<\/template>/g)) {
    const ids = Array.from((base + fragment).matchAll(/\bid="([^"]+)"/g), m => m[1]);
    assert.equal(new Set(ids).size, ids.length, name);
    if (name !== "quiz") assert.match(fragment, /id="toQuiz" href="quiz\.html"/);
    if (name !== "recovery") assert.match(fragment, /<button type="button" id="back"/);
  }
});
