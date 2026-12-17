(() => {
  'use strict';
  const names = ['relay', 'recovery', 'quiz'];
  const entry = document.body.dataset.activity;
  if (names.includes(entry)) {
    // Old bookmarks and shared URLs enter the same app, even on file://.
    const lang = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'ja';
    location.replace('index.html?lang=' + lang + '#' + entry);
    return;
  }

  // Keep live nodes, including canvases and form controls, in memory. Only
  // the active screen belongs to the document and receives keyboard focus.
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
      const file = style.getAttribute('href');
      const enabled = file === 'style.css' ? name !== 'relay' : file === name + '.css';
      if (style.sheet) style.sheet.disabled = !enabled;
    }
  }
  useStyles('main');
  const language = () => document.documentElement.lang;
  const home = location.pathname.endsWith('/') ? './' : 'index.html';
  let active = 'main';

  function path(screen) {
    const hash = screen === 'main' ? '' : '#' + screen;
    // File URLs may only change their fragment via the History API.
    if (location.protocol === 'file:') return location.href.split('#')[0] + hash;
    const page = names.includes(screen) ? screen + '.html' : home;
    return page + '?lang=' + language() + (screen === 'text-parity' ? hash : '');
  }

  function returnLabel() {
    const back = document.getElementById('back');
    if (!back) return;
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
      current.nodes.append(...document.body.childNodes);
      active = name;
      useStyles(name);
      document.body.append(next.nodes);
      if (!next.controller) next.controller = next.mount(language());
      else {
        document.title = next.title;
        next.controller.resume(language(), step);
      }
    } else if (name === 'main') stationView.resume(language(), step);
    returnLabel();
    const title = document.querySelector('h1');
    title.tabIndex = -1;
    const focus = next.focus;
    const restore = focus && focus !== document.body && focus.isConnected &&
      !focus.disabled && focus.getClientRects().length;
    (restore ? focus : title).focus({preventScroll:true});
    window.scrollTo(0, next.top || 0);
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
    if (route?.previous === screen && names.includes(active) && names.includes(screen)) {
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
    history.pushState(next, '', path(screen));
    enter(next, trigger);
  }

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.altKey || event.shiftKey ||
        event.metaKey || event.ctrlKey) return;
    if (event.target.closest('#language, #lang')) {
      returnLabel();
      if (history.state) history.replaceState(history.state, '', path(history.state.screen));
      return;
    }
    const link = event.target.closest('a[href]');
    if (!link || link.target || link.hasAttribute('download')) return;
    const dest = new URL(link.href);
    if (dest.origin !== location.origin) return;
    const screen = link.id === 'back' ? 'main' : link.id === 'textExample' ? 'text-parity' :
      names.find(name => dest.pathname.endsWith('/' + name + '.html'));
    if (screen) {
      event.preventDefault();
      go(screen, link);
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
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      if (url.searchParams.get('lang') !== language()) {
        url.searchParams.set('lang', language());
        history.replaceState(route, '', url);
      }
    }
  });
  const initial = fromHash();
  history.replaceState(initial, '', names.includes(initial.screen) ? path(initial.screen) : location.href);
  if (initial.screen !== 'main') enter(initial);
})();
