(() => {
  'use strict';
  const names = ['relay', 'recovery', 'quiz'];
  const entry = document.body.dataset.activity;
  if (names.includes(entry)) {
    // Old bookmarks and shared URLs enter the same app, even on file://.
    const lang = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'ja';
    // A new entry page must not reopen a cached copy of the old shell.
    // Only take a version from our own script, never from the incoming URL.
    const version = document.currentScript?.getAttribute('src')?.match(/\?v=([a-f0-9]{12})$/)?.[1];
    location.replace('index.html?lang=' + lang + (version ? '&v=' + version : '') + '#' + entry);
    return;
  }

  const modes = document.getElementById('modes');
  const activity = document.getElementById('activity');
  // The header, menu and footer stay mounted. Only
  // the visible experiment and its controls receive keyboard focus.
  const views = {main: {nodes: document.createDocumentFragment(), controller: stationView}};
  const mounts = {relay: mountRelay, recovery: mountRecovery, quiz: mountQuiz};
  for (const name of names) {
    const template = document.getElementById('view-' + name);
    views[name] = {nodes: template.content, mount: mounts[name]};
    template.remove();
  }
  // Toggle the loaded sheets themselves. Changing link.media on every
  // transition can refetch the styles and briefly expose an unstyled page.
  const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"]'));
  function useStyles(name) {
    for (const style of styles) {
      const file = style.getAttribute('href').split('?')[0];
      const enabled = file === 'style.css' || file === name + '.css';
      if (style.sheet) style.sheet.disabled = !enabled;
    }
  }
  useStyles('main');
  const language = () => document.documentElement.lang;
  const home = location.pathname.endsWith('/') ? './' : 'index.html';
  let active = 'main';

  function path(screen) {
    const hash = screen === 'main' ? '' : '#' + screen;
    // File URLs stay on the same file. Keep a language the URL already names
    // in step with the display, so a reload does not undo a language switch.
    if (location.protocol === 'file:') {
      const url = new URL(location.href);
      if (url.searchParams.has('lang')) url.searchParams.set('lang', language());
      url.hash = hash;
      return url.href;
    }
    const page = names.includes(screen) ? screen + '.html' : home;
    return page + '?lang=' + language() + (screen === 'text-parity' ? hash : '');
  }

  // Some browsers refuse a query change on a file URL. Then keep the
  // address as it is and change only the fragment.
  function record(method, state, url) {
    try {
      history[method](state, '', url);
    } catch (error) {
      if (location.protocol !== 'file:') throw error;
      history[method](state, '', location.href.split('#')[0] + new URL(url, location.href).hash);
    }
  }

  function returnLabel() {
    const back = document.getElementById('back');
    if (!back) return;
    const previous = history.state?.previous;
    if (active === 'quiz' && ['relay','recovery'].includes(previous)) {
      back.dataset.screen = previous;
      back.textContent = language() === 'ja' ? '← 実験05に戻る' : '← Back to Step 05';
      return;
    }
    back.dataset.screen = 'main';
    const step = history.state?.originStep;
    if (step === undefined) {
      back.textContent = language() === 'ja' ? '← 本編へ' : '← Main activity';
      return;
    }
    const ja = language() === 'ja';
    const label = step < 4 ? (ja ? '実験' : 'Step ') + '0' + (step + 1) :
      step === 4 ? (ja ? '自由実験' : 'Draw & test') : (ja ? '原理解説' : 'How it works');
    back.textContent = '← ' + (ja ? label + 'に戻る' : 'Back to ' + label);
  }

  function swap(name, trigger, step) {
    const current = views[active];
    const next = views[name];
    if (active !== name) {
      document.querySelector('dialog[open]')?.close();
      current.focus = trigger || document.activeElement;
      current.top = scrollY;
      current.title = document.title;
      current.controller.pause?.();
      current.nodes.append(...activity.childNodes);
      active = name;
      useStyles(name);
      activity.append(next.nodes);
      stationView.updateMenu();
      if (!next.controller) next.controller = next.mount(language());
      else {
        document.title = next.title;
        next.controller.resume(language(), step);
      }
    } else if (name === 'main') stationView.resume(language(), step);
    returnLabel();
    const title = document.querySelector('#quiz #question, #heading') || document.querySelector('h1');
    title.tabIndex = -1;
    const focus = next.focus;
    const restore = !(step !== undefined && trigger) && focus && focus !== document.body && focus.isConnected &&
      !focus.disabled && focus.getClientRects().length;
    (restore ? focus : title).focus({preventScroll:true});
    window.scrollTo(0, step !== undefined && trigger ? 0 : (next.top || 0));
  }

  // Only navigation information goes into history. Answers and drawings stay
  // with their controllers, and a full reload always starts a new session.
  function enter(route, trigger) {
    const text = route.screen === 'text-parity';
    swap(text ? 'main' : route.screen, trigger, route.step);
    if (text) stationView.showTextLesson();
  }

  function go(screen, trigger) {
    const route = history.state;
    const returning = trigger?.matches('#back, #oneBit, #oneBitAfter');
    if (returning && route?.previous === screen && names.includes(screen)) {
      history.back();
      return;
    }
    if (screen === 'main' && route?.depth && route.depth < history.length) {
      // A return link goes straight back to the experiment, even after
      // moving between the two stations and the missing-dot exercise.
      history.go(-route.depth);
      return;
    }
    if (active === 'main') {
      history.replaceState({screen:'main', step:stationView.mode, depth:0}, '');
    }
    const depth = !names.includes(screen) ? 0 :
      active === 'main' ? 1 : route?.depth ? route.depth + 1 : 0;
    const next = {screen, depth, previous:active};
    if (depth) next.originStep = active === 'main' ? stationView.mode : route.originStep;
    record('pushState', next, path(screen));
    enter(next, trigger);
  }

  function pickStep(step, control) {
    if (active === 'main') {
      if (location.hash && step !== 5) {
        record('replaceState', {screen:'main', step, depth:0}, path('main'));
      }
      stationView.choose(step);
      return;
    }
    const route = {screen:'main', step, depth:0};
    record('pushState', route, path('main'));
    enter(route, control);
    control.focus({preventScroll:true});
  }
  document.getElementById('action').addEventListener('open-relay', event => go('relay', event.currentTarget));
  modes.addEventListener('click', event => {
    const button = event.target.closest('[data-step]');
    if (button) pickStep(Number(button.dataset.step), button);
  });
  document.getElementById('lesson').addEventListener('change',event => {
    const selected = event.target.value;
    if (names.includes(selected)) {
      if (selected !== active) go(selected, event.target);
    } else pickStep(Number(selected),event.target);
  });
  // A tap can arrive in WebKit as a click with a stray keyboard modifier.
  // Preserve modified mouse clicks and explicit keyboard shortcuts.
  const modified = e => e.altKey || e.shiftKey || e.metaKey || e.ctrlKey;
  let tappedLink = null;
  document.addEventListener('pointerdown', e => {
    tappedLink = e.pointerType === 'touch' && !modified(e) ? e.target.closest('a[href]') : null;
  });
  const clearTap = () => { tappedLink = null; };
  document.addEventListener('pointercancel', clearTap);
  document.addEventListener('keydown', clearTap);
  document.addEventListener('click', event => {
    const tap = tappedLink;
    clearTap();
    if (event.defaultPrevented || event.button) return;
    const back = event.target.closest('#back');
    if (back) {
      go(back.dataset.screen, back);
      return;
    }
    if (event.target.closest('#lang')) {
      if (active !== 'main') views[active].controller.resume(language());
      returnLabel();
      if (history.state) record('replaceState', history.state, path(history.state.screen));
      return;
    }
    const link = event.target.closest('a[href]');
    if (!link || link.target || link.hasAttribute('download') || (modified(event) && tap !== link)) return;
    const dest = new URL(link.href);
    if (dest.origin !== location.origin) return;
    const screen = link.id === 'textExample' ? 'text-parity' :
      names.find(name => dest.pathname.endsWith('/' + name + '.html'));
    if (screen) {
      event.preventDefault();
      if (screen !== active) go(screen, link);
      else if (screen === 'quiz') document.getElementById('question').focus();
    }
  });

  function fromHash() {
    const hash = location.hash.slice(1);
    return {screen: names.includes(hash) || hash === 'text-parity' ? hash : 'main', depth:0};
  }
  history.scrollRestoration = 'manual';
  window.addEventListener('popstate', event => {
    const route = event.state || fromHash();
    enter(route);
    // A language switch applies to the entire session, including previously
    // visited history entries. Keep shared URLs in the displayed language.
    const url = new URL(location.href);
    const named = location.protocol !== 'file:' || url.searchParams.has('lang');
    if (named && url.searchParams.get('lang') !== language()) {
      url.searchParams.set('lang', language());
      record('replaceState', route, url.href);
    }
  });
  const initial = fromHash();
  record('replaceState', initial, names.includes(initial.screen) ? path(initial.screen) : location.href);
  if (initial.screen !== 'main') enter(initial);
})();
