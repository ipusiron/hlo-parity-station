"use strict";

const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { createContext, runInContext } = require("node:vm");

// A small stand-in for the DOM. It covers only what the activity scripts touch.
class FakeElement {
  constructor(tag = "div", id = "") {
    this.tagName = tag.toUpperCase();
    this.id = id;
    this.children = [];
    this.parentElement = null;
    this.dataset = {};
    this.attributes = {};
    this.style = {};
    this.hidden = false;
    this.disabled = false;
    this.value = "";
    this.href = "";
    this.className = "";
    this.tabIndex = 0;
    this.text = "";
    this.options = [];
    this.selected = {};
    const names = new Set();
    this.classList = {
      add: (...list) => list.forEach(name => names.add(name)),
      remove: (...list) => list.forEach(name => names.delete(name)),
      toggle: (name, force = !names.has(name)) => { if (force) names.add(name); else names.delete(name); return force; },
      contains: name => names.has(name)
    };
  }
  get textContent() {
    return this.text + this.children.map(child => typeof child === "string" ? child : child.textContent).join("");
  }
  set textContent(value) {
    this.text = String(value);
    this.children = [];
  }
  get childNodes() { return this.children.slice(); }
  get childElementCount() { return this.children.filter(child => typeof child !== "string").length; }
  get firstElementChild() { return this.children.find(child => typeof child !== "string") ?? null; }
  get lastElementChild() { return this.children.filter(child => typeof child !== "string").at(-1) ?? null; }
  get firstChild() { return this.children[0] ?? null; }
  get lastChild() { return this.children.at(-1) ?? null; }
  get selectedIndex() { return Math.max(0, this.options.findIndex(option => option.value === this.value)); }
  set selectedIndex(index) { this.value = this.options[index]?.value ?? ""; }
  append(...nodes) {
    for (const node of nodes) {
      if (typeof node !== "string") node.parentElement = this;
      this.children.push(node);
    }
  }
  add(option) {
    this.options.push(option);
    if (this.options.length === 1) this.value = option.value;
  }
  after() {}
  replaceChildren(...nodes) {
    this.text = "";
    this.children = [];
    this.options = [];
    this.append(...nodes.filter(node => !(node instanceof FakeOption)));
    for (const node of nodes) if (node instanceof FakeOption) this.add(node);
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  removeAttribute(name) { delete this.attributes[name]; }
  toggleAttribute(name, force) { if (force) this.attributes[name] = ""; else delete this.attributes[name]; }
  addEventListener() {}
  querySelector(selector) {
    this.queried ??= {};
    return this.queried[selector] ??= new FakeElement("span");
  }
  querySelectorAll() { return []; }
  focus() {}
  scrollIntoView() {}
  getBoundingClientRect() { return {top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0}; }
  getClientRects() { return []; }
  click() { this.onclick?.({target: this}); }
}

class FakeOption extends FakeElement {
  constructor(text = "", value = text) {
    super("option");
    this.text = String(text);
    this.value = String(value);
  }
}

function createDocument() {
  const elements = new Map();
  const document = {
    title: "",
    documentElement: new FakeElement("html"),
    body: new FakeElement("body"),
    activeElement: null,
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, new FakeElement("div", id));
      return elements.get(id);
    },
    createElement: tag => new FakeElement(tag),
    createElementNS: (namespace, tag) => Object.assign(new FakeElement(tag), {namespaceURI: namespace}),
    createDocumentFragment: () => new FakeElement("fragment"),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {}
  };
  return document;
}

// Load the shared scripts and one activity script as classic scripts.
function activityContext(files, extra = {}) {
  const document = createDocument();
  const context = createContext({
    document, Option: FakeOption, innerHeight: 800, console,
    window: {scrollBy() {}}, matchMedia: () => ({matches: true, addEventListener() {}}),
    requestAnimationFrame: () => 0, cancelAnimationFrame() {}, performance: {now: () => 0},
    finishStationFrame() {},
    ...extra
  });
  for (const file of ["core.js", "erasures.js", ...files]) {
    runInContext(readFileSync(join(__dirname, "..", file), "utf8"), context, {filename: file});
  }
  return context;
}

module.exports = {FakeElement, FakeOption, createDocument, activityContext};
