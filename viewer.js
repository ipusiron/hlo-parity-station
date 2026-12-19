'use strict';

// The viewer reads the current experiment. It never owns a second copy of its history.
function installSignViewer({t,coord,snapshot,flip,undo}) {
  const $ = id => document.getElementById(id);
  const put = (id,text) => { $(id).textContent = text; };
  const modal = $('viewer'), scene = $('scene'), picker = $('position');
  const presets = { front:[0,0], angle:[29,12], side:[90,0], back:[180,0] };
  const buttons = [...modal.querySelectorAll('[data-view]')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const view = {yaw:29, pitch:12, zoom:false};
  const wrap = angle => (angle % 360 + 360) % 360;
  const clamp = pitch => Math.max(-60, Math.min(60, pitch));
  let model, selected, drag, frame, transition, target, arrows, language, recordLabel;
  for (let i = 0; i < 15; i++) picker.add(new Option(coord(i),String(i)));

  function moveTo(yaw,pitch) {
    view.yaw = wrap(yaw);
    view.pitch = clamp(pitch);
    describeView();
    redraw();
  }
  function preset(name) { moveTo(...presets[name]); }

  function describeView() {
    const {yaw,pitch,zoom} = view;
    const a = Math.round(yaw) % 360, b = Math.round(pitch);
    put('degrees', a + '° / ' + (b > 0 ? '+' : '') + b + '°');
    for (const btn of buttons) {
      const [x,y] = presets[btn.dataset.view];
      const active = a === x && b === y;
      if (btn.ariaPressed !== String(active)) btn.setAttribute('aria-pressed',String(active));
    }
    const side = Math.abs(a-90)<15 || Math.abs(a-270)<15;
    const reverse = a > 90 && a < 270;
    let explanation;
    if (zoom) {
      explanation = t('板は左右を結ぶ軸のまわりを半回転します。片面が黄色、もう片面が紺色です。斜めから見ると、表と裏が入れ替わる様子がわかります。',
        'The dot makes half a turn around its horizontal axle. One face is yellow and the other is navy. Choose Angle to watch them trade places.');
    } else if (side) {
      explanation = t('真横からは外枠が板を隠します。「1枚を拡大」で、板の厚みと回転軸を見てみましょう。',
        'The case hides the dots from the side. Select “One dot” to see the edge and the axle.');
    } else if (reverse) {
      explanation = t('背面では左からC・B・A列の順です。見える色は正面と逆です。見る向きを変えても、データは変わりません。',
        'From the back, the columns run C, B, A. Each dot shows the opposite color. Turning the sign leaves the data unchanged.');
    } else {
      explanation = t('オレンジの枠が選んだ板です。大きな板を押して選べます。背面に回して色と列の並びを見比べましょう。',
        'The orange corners mark the selected dot. Select a large dot, then compare the colors and column order from the back.');
    }
    if ($('viewHelp').textContent !== explanation) put('viewHelp',explanation);
    scene.setAttribute('aria-label', t('発車標の立体模型。','Station sign model. ') + coord(selected) +
      t('を選択。水平',' selected. Horizontal ') + a + '°' + t('、上下',', vertical ') + b + '°' + (zoom ? '' : recordLabel));
  }

  function showValues(animate = false) {
    const state = snapshot();
    const next = [...state.bits, ...state.record].map(bit => bit * Math.PI);
    recordLabel = t('。正面の行の検査ビット ', '. Row checks on the front ') + state.record.slice(0,5).join(' ') +
      t('。列の検査ビット ', '. Column checks ') + state.record.slice(5).join(' ');
    const old = target;
    target = next;
    transition = animate && !reduce.matches && old
      ? {start:performance.now(), from:currentAngles(performance.now(),old)} : null;
    arrows = Array.from({length:8}, (_,i) => !state.edit &&
      (i < 5 ? state.check.rows.includes(i) : state.check.cols.includes(i - 5)));
    language = state.ja;
    const value = state.bits[selected];
    function showFace(id,bit) {
      $(id).classList.toggle('yellow',bit === 1);
      put(id,bit + ' · ' + (bit ? t('黄色','Yellow') : t('紺色','Navy')));
    }
    showFace('frontBit',value);
    showFace('backBit',1-value);
    picker.value = String(selected);
    put('flip3d', t(coord(selected)+'を裏返す','Flip '+coord(selected)));
    put('part', view.zoom ? t('全体に戻る','Full sign') : t('1枚を拡大','One dot'));
    $('undo3d').disabled = state.history.length === 0;
    const mismatch = state.mode === 0 && !state.check.same;
    const summary = !state.edit && !mismatch && !state.success && state.check.changed.length > 0 ?
      t('　元の絵と違う板は'+state.check.changed.length+'枚です。',' Dots changed: '+state.check.changed.length+'.') : '';
    const result = (state.edit || state.check.pass ? state.note : t('正面の矢印　','Front arrows at ') + state.mismatch) + summary;
    if ($('feedback3d').textContent !== result) put('feedback3d',result);
    $('feedback3d').classList.toggle('neutral', state.mode === 2 && !state.success);
    $('feedback3d').classList.toggle('danger', state.mode !== 2 && !state.edit && !state.check.same && !state.success);
    put('frontLabel', t('正面のデータ','Front bit'));
    put('backLabel', t('裏面の色','Reverse face'));
    // A reverse face is a physical color, never a second logical bit.
    put('backBit',value ? t('紺色','Navy') : t('黄色','Yellow'));
    const row = Math.floor(selected/3), col = selected%3;
    const rowBit = state.record[row], colBit = state.record[5+col];
    const pair = t((row+1)+'行目は'+rowBit+'、'+'ABC'[col]+'列は'+colBit+'です。',
      'The check bit is '+rowBit+' for row '+(row+1)+' and '+colBit+' for column '+'ABC'[col]+'. ');
    put('modelNote', state.edit ?
      t('作図中は正面の小さな板に検査ビットが出ます。', 'The small dots preview the check bits. ') + pair +
      t('絵を変えると検査ビットも変わり、送信すると固定されます。',
        'The check bits update as you draw. Sending locks them in place.') :
      t('右の小さな板は水平パリティ、下は垂直パリティの記録です。',
        'The small dots store horizontal parity on the right and vertical parity below. ') + pair +
      t('今の偶奇が記録と違う行と列に矢印が点きます。', 'Arrows light up where parity differs.'));
    describeView();
    redraw();
  }
  function currentAngles(now, end = target) {
    if (!transition || reduce.matches) { transition = null; return end; }
    const elapsed = Math.min(1, Math.max(0,(now - transition.start) / (view.zoom ? 980 : 620)));
    if (elapsed >= 1) { transition = null; return end; }
    const progress = (1 - Math.cos(Math.PI * elapsed))/2;
    return end.map((angle,i) => transition.from[i] + (angle-transition.from[i])*progress);
  }
  function paint(now) {
    frame = null;
    if (!modal.open) return;
    const angles = currentAngles(now);
    model.draw(view,angles,selected,arrows,language,!!transition || !!drag?.moved);
    if (transition) redraw();
  }
  function redraw() {
    if (modal.open && frame == null) frame = requestAnimationFrame(paint);
  }
  function open() {
    const {mode,check} = snapshot();
    selected = mode === 0 ? 7 : mode === 3 ? 11 : check.crossing ?? (mode === 2 ? 3 : 7);
    view.zoom = false;
    [view.yaw,view.pitch] = presets.angle;
    put('modelTitle',t('発車標を立体で見る','Explore the sign in 3D'));
    put('close3d',t('閉じる ×','Close ×'));
    put('rotateHelp', t('ドラッグか矢印キーで回転。全体表示では大きな板を押して選べます。','Drag or use the arrow keys to rotate. Tap a large dot on the full sign to select it.'));
    put('posLabel',t('選ぶ板','Dot'));
    put('undo3d',t('1手戻す','Undo'));
    const labels = t(['正面','斜め','右側面','背面'],['Front','Angle','Side','Back']);
    buttons.forEach((button,i) => {button.textContent = labels[i];});
    model ??= createSignModel(scene);
    modal.showModal();
    modal.scrollTop = 0;
    showValues();
  }
  $('view3d').addEventListener('click',open);
  $('close3d').addEventListener('click',() => modal.close());
  modal.addEventListener('close',() => {
    if (modal.open) return;
    cancelAnimationFrame(frame);
    frame = transition = drag = target = null;
    if (modal.isConnected) $('view3d').focus({preventScroll:true});
  });
  for (const btn of buttons) btn.addEventListener('click',()=>preset(btn.dataset.view));
  picker.addEventListener('change', () => {
    const index = Number(picker.value);
    if (!Number.isInteger(index) || index<0 || index>14) return;
    selected = index;
    showValues();
  });
  $('part').addEventListener('click',() => {
    view.zoom = !view.zoom;
    showValues();
  });
  $('flip3d').addEventListener('click',() => {flip(selected);showValues(true);});
  $('undo3d').addEventListener('click',() => {
    undo();
    showValues(true);
    if ($('undo3d').disabled) $('flip3d').focus({preventScroll:true});
  });
  scene.addEventListener('keydown',e => {
    const delta = {ArrowLeft:-12,ArrowRight:12,ArrowUp:8,ArrowDown:-8}[e.key];
    if (!delta) return;
    e.preventDefault();
    const horizontal = Math.abs(delta)===12;
    moveTo(view.yaw+(horizontal?delta:0),view.pitch+(horizontal?0:delta));
  });
  scene.addEventListener('pointerdown',e => {
    if (drag || !e.isPrimary || e.button!==0) return;
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,yaw:view.yaw,pitch:view.pitch,moved:false};
    scene.setPointerCapture(e.pointerId);
  });
  function point(e) {
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy)<5) return;
    drag.moved=true;
    moveTo(drag.yaw-dx*245/scene.clientWidth,drag.pitch+dy*140/scene.clientHeight);
  }
  scene.addEventListener('pointermove',e => {
    if (drag?.id === e.pointerId) point(e);
  });
  function endDrag(e) {
    if (drag?.id!==e.pointerId) return;
    if (e.type==='pointerup') {
      point(e);
      if (!drag.moved && !view.zoom) {
        const index = model.pick(e.clientX,e.clientY);
        if (index>=0) {selected=index;showValues();}
      }
    }
    drag=null;
    redraw();
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) scene.addEventListener(type,endDrag);
  new ResizeObserver(redraw).observe(scene);
}
