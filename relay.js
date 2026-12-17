// The first two examples share a sign. Then vary the parity and the reading direction.
function relayExamples() {
  return [
    [2, 7, 'r'], [2, 4, 'r'], [4, 0, 'r'], [0, 10, 'r'], [1, 6, 'c'], [9, 5, 'c']
  ].map(([digit, index, axis]) => {
    const row = Math.floor(index / 3), col = index % 3;
    const source = Parity.digit(digit);
    const column = axis === 'c';
    const {indices} = Parity.line(source, axis, column ? col : row);
    return {digit, index, source, row, col, pos: 'ABC'[col] + (row + 1),
      column, indices, check: column ? 5 + col : row};
  });
}

function mountRelay(lang) {
  'use strict';
  const $=id=>document.getElementById(id);
  const put=(id,content)=>$(id).textContent=content;
  const examples = relayExamples();
  let current = 0;
  const picker = $('example');
  examples.forEach((_, i) => picker.add(new Option('', String(i + 1))));
  function transmit(bits, hole) {
    const data = bits.slice();
    data[hole] = null;
    return { data, record: Erasures.checks(bits) };
  }

  // Use the same row and column checks as the experiment with multiple missing bits.
  function recover({data, record}) {
    const {candidates, steps} = Erasures.solve(data, record);
    if (steps.length !== 1 || candidates.length !== 1) throw Error('Expected one recoverable missing bit');
    return { value: steps[0].value, result: candidates[0] };
  }

  let ja=lang==='ja';
  const t=(jp,en)=>ja?jp:en;
  let step=0, packet=null, solved=null, wrongBit=null, frame=0, progress=0;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const wide=matchMedia('(min-width:38rem)');
  for(const device of document.querySelectorAll('.sign')){
    const grid=device.querySelector('.grid');
    finishStationFrame(device.querySelector('canvas'));
    for(let i=0;i<15;i++){
      const cell=document.createElement('span');
      cell.append(document.createElement('i'));
      grid.append(cell);
    }
    for (const strip of device.querySelectorAll('.rows, .cols')) {
      const count = strip.classList.contains('rows') ? 5 : 3;
      for(let i=0;i<count;i++){
        const lamp=document.createElement('i');
        lamp.className='mark';
        strip.append(lamp);
      }
    }
  }
  function showRecord(id,values,active){
    const host=$(id);
    host.setAttribute('aria-label',values.join(' '));
    host.replaceChildren();
    values.forEach((bit,i)=>{
      const digit=document.createElement('b');
      digit.textContent=bit;
      if(i===active)digit.className='activeCheck';
      host.append(digit);
    });
  }
  function board(id,bits,closed,focus,restored){
    const {index,indices,row,col}=examples[current];
    const el=$(id), grid=el.querySelector('.grid');
    const name=id==='sendStation'?t('送信駅','SENDER'):t('受信駅','RECEIVER');
    el.querySelector('.plate').textContent=name;
    grid.classList.toggle('closed',closed);
    grid.dataset.seal=t('送信済み','SENT');
    const readout=closed?grid.dataset.seal:bits?.length===15?bits.map(v=>v===null?'?':v).join('').match(/.../g).join(' '):t('受信待ち','Waiting');
    // Only a complete packet with one missing dot needs a pair of arrows.
    const missing=bits.length===15 && bits[index]===null;
    const arrows=missing?t('　矢印は'+label(row)+'と'+label(5+col),' Arrows at '+label(row)+' and '+label(5+col)):'';
    el.setAttribute('aria-label',name+' '+readout+arrows);
    el.querySelectorAll('.mark').forEach((lamp,i)=>{
      lamp.classList.toggle('lit',missing && (i===row || i===5+col));
    });
    Array.from(grid.children).forEach((cell,i)=>{
      const v=closed?undefined:bits?.[i], lamp=cell.firstChild;
      cell.className=focus&&indices.includes(i)?'stripe':'';
      lamp.className=(v===null?'hole':v===undefined?'idle':v?'on':'off')+(i===index&&restored?' found':'');
      lamp.textContent=v===null?'?':'';
    });
  }
  function equation(values,parity){
    const host=$('bits');host.replaceChildren();
    host.classList.toggle('vertical',values.length===5);
    values.forEach((v,i)=>{
      if(i)host.append(' ⊕ ');
      const badge=document.createElement('b');
      badge.textContent = v === null ? '?' : String(v);
      badge.dataset.v = badge.textContent;
      host.append(badge);
    });
    const result=document.createElement('strong');
    result.textContent='= '+parity+t(parity?'（奇数）':'（偶数）',parity?' (odd)':' (even)');
    host.append(result);
  }
  function train(){
    const x=wide.matches?248+progress*230:58+progress*653;
    $('train').setAttribute('transform','translate('+x+' 0)');
  }
  function label(line) {
    return line<5 ? t((line+1)+'行目','Row '+(line+1)) : t('ABC'[line-5]+'列','Column '+'ABC'[line-5]);
  }
  function parityName(bit) {
    return bit ? t('奇数','odd') : t('偶数','even');
  }
  function draw(){
    document.documentElement.lang=ja?'ja':'en';
    $('moreMissing').href = 'recovery.html?lang=' + document.documentElement.lang;
    put('moreMissing',t('4枚が届かなかったら？ →','What if four dots go missing? →'));
    $('toQuiz').href = 'quiz.html?lang=' + document.documentElement.lang;
    put('toQuiz',t('06 確認10問へ →','06 Quiz →'));

    document.title='HLO Parity Station | '+t('届かなかった1ビット','The missing bit');
    put('heading',t('届かなかった1ビットを復元する','Recover one missing bit'));
    put('summary',t('受信駅の矢印は「？」の行と列を指します。黄色が偶数枚ならパリティは0、奇数枚なら1です。',
      'Arrows point to the row and column of the missing dot. Parity is 0 for an even number of yellow dots and 1 for an odd number.'));
    const {digit,source,pos,column,indices,check,row,col,index}=examples[current];
    const traveling=step===1, quiz=step===2, done=step===3;
    const record=packet?.record ?? Erasures.checks(source);
    const target=record[check], line=label(check), parity=parityName(target);
    const sentenceLine=line.replace(/^[A-Z]/,letter=>letter.toLowerCase());
    const number=(current+1)+' / '+examples.length;
    put('exampleLabel',t('例を選ぶ','Example'));
    examples.forEach((ex,i)=>{
      const text=(i+1)+'　'+ex.pos+t('を'+label(ex.check)+'で復元',' · '+label(ex.check));
      if(picker.options[i].text!==text)picker.options[i].text=text;
    });
    picker.selectedIndex=current;
    picker.disabled=traveling;
    board('sendStation',source,quiz||traveling,false,false);
    board('receiveStation',done?solved:quiz?packet.data:[],false,quiz||done,done);
    put('recordLabel',t('送信時の記録','Sent parity'));
    put('rowTitle',t('行','Rows'));
    put('colTitle',t('列','Columns'));
    const active=quiz||done?check:-1;
    showRecord('rowRecord',record.slice(0,5),active);
    showRecord('colRecord',record.slice(5),active-5);
    train();
    const checkLabel=line+t('の記録　',' · ')+target+t('（'+parity+'）',' ('+parity+')');
    put('way',wide.matches?[t('発車待ち','Ready'),t('送信中','Sending'),checkLabel,t('復元完了','Restored')][step]:quiz?pos:'');
    put('part',t('例 ','Example ')+number+'　'+[t('送信','Send'),t('送信中','Sending'),t('受信','Receive'),t('答え合わせ','Verify')][step]);
    put('question',[
      t('「'+digit+'」の絵とパリティを送ろう','Send the digit '+digit+' and its parity bits'),
      t('列車が情報を運んでいます','The train is carrying the data'),
      t(line+'の「？」は何色？','Which color is missing in '+sentenceLine+'?'),
      t(pos+'を復元。両駅とも「'+digit+'」です。',pos+' restored. Both signs show '+digit+'.')
    ][step]);
    put('error','');
    const known=packet ? indices.map(i=>packet.data[i]).filter(v=>v!==null) : [];
    if(!quiz&&!done){
      put('guide',traveling?
        t('絵は15ビット。検査用に5行と3列の計8ビットが付きます。','The sign has 15 bits. Five row checks and three column checks add eight more.'):
        t('黄色は1、紺色は0です。1枚だけ届かないので、受信駅で「？」の色を当ててください。',
          'Yellow means 1 and navy means 0. One dot will go missing. Find its color at the receiving station.'));
    }else{
      const count=known.reduce((sum,v)=>sum+v,0);
      const values=indices.map(i=>done?solved[i]:packet.data[i]);
      const other=column?row:5+col;
      if(done){
        const total=count+solved[index];
        put('guide',t(line+'の黄色は'+total+'枚で'+parity+'です。'+label(other)+'のパリティも'+record[other]+'で、送信時の記録と一致します。',
          line+' now has '+total+' yellow '+(total===1?'dot':'dots')+' ('+parity+'). '+label(other)+' also matches its check bit of '+record[other]+'.'));
      }else{
        put('guide',t(pos+'が未着です。'+line+'の記録は'+target+'なので、送信時の黄色は'+parity+'枚でした。届いた黄色は'+count+'枚です。',
          pos+' is missing. The check bit for '+sentenceLine+' is '+target+', so it had an '+parity+' number of yellow dots. '+count+' yellow '+(count===1?'dot arrived.':'dots arrived.')));
      }
      if(wrongBit===null){
        put('line',line+t('　⊕ はXOR（エックスオア）',' · ⊕ means XOR (exclusive OR)'));
        equation(values,target);
      }else{
        // Substitute the guess in the equation only. The receiver still has a gap.
        values[values.indexOf(null)]=wrongBit;
        const result=values.reduce((p,v)=>p^v,0);
        put('line',t(pos+'に選んだ色で計算（記録は'+target+'）','Your choice for '+pos+' · Check bit '+target));
        equation(values,result);
        put('error',t('その色だと黄色が'+(count+wrongBit)+'枚で'+parityName(result)+'になります。'+parity+'になる色を選びましょう。',
          'That gives an '+parityName(result)+' count. Choose the color that makes it '+parity+'.'));
      }
    }
    $('formula').hidden=!(quiz||done);$('choices').hidden=!quiz;
    $('action').hidden=quiz;
    $('moreMissing').hidden=!done;
    $('toQuiz').hidden=!done;
    const last=current===examples.length-1;
    $('action').classList.toggle('secondary',done&&last);
    $('toQuiz').classList.toggle('primary',last);
    $('zero').querySelector('span').textContent=t('紺色  0','Navy  0');
    $('one').querySelector('span').textContent=t('黄色  1','Yellow  1');
    const next=last?t('例1をもう一度送る','Send example 1 again'):t('次の例を送る','Send next example');
    put('action',done?next+' →':traveling?t('到着まで進める →','Skip to arrival →'):t('「'+digit+'」を送る →','Send “'+digit+'” →'));
    put('detailsTitle',t('パリティの計算と復元できる条件','Parity and the conditions for recovery'));
    put('numbers',t('検査用の8ビット','The eight check bits'));
    put('calc',done?t(line+'の記録と届いた'+(indices.length-1)+'枚の値をXORで計算します。','XOR the check bit for '+sentenceLine+' with the '+(indices.length-1)+' known bits. ')+
      target+' ⊕ '+known.join(' ⊕ ')+' = '+solved[index]+t('。これが'+pos+'の値です。',' gives '+pos+'.'):
      t('行の記録は1行目から5行目、列の記録はA列からC列の順に並びます。未着が1枚なら、矢印が指す行と列のどちらの記録からも色を復元できます。',
        'Read the row bits in order from 1 to 5 and the column bits from A to C. With only one dot missing, either indicated line is enough to recover its color.'));
    put('xorTip',t('普通の足し算では1＋1＝2です。XOR（⊕）は、1が偶数個なら0、奇数個なら1になります。1 ⊕ 1 ＝ 0で、そこにもう1個加えると0 ⊕ 1 ＝ 1です。','Ordinary addition gives 1 + 1 = 2. XOR (⊕) gives 0 for an even count of ones and 1 for an odd count. So 1 ⊕ 1 = 0, and one more 1 gives 0 ⊕ 1 = 1.'));
    put('condition',t('「？」と紺色の0の違い','A missing bit and a zero'));
    put('difference',t('「？」は値が届かず、場所だけがわかる状態です。紺色は0が届いた状態です。今回はほかの14枚と検査用の8ビットが正しく届くと仮定します。色が反転した場合には「？」が付かず、誤りの位置を探す必要があります。','A question mark locates a missing bit. Its value is unknown. Navy means a zero arrived. We assume the other 14 dots and all eight check bits arrived intact. If a bit flips, there is no question mark. You also need to locate the error.'));
  }
  function keepVisible(target){
    const bottom = target.getBoundingClientRect().bottom;
    if(bottom > innerHeight - 12) window.scrollBy(0,bottom - innerHeight + 12);
  }
  function arrive(){
    cancelAnimationFrame(frame);
    const keep=document.activeElement===$('action');
    const lesson=$('transfer').getBoundingClientRect();
    progress=1;step=2;draw();
    if(keep)$('zero').focus({preventScroll:true});
    if(lesson.top < innerHeight && lesson.bottom > 0)keepVisible($('choices'));
  }
  function start(){
    const {source,index}=examples[current];
    wrongBit=null;solved=null;packet=transmit(source,index);step=1;progress=0;
    if(reduce.matches){arrive();return}
    draw();
    runTrain(0);
  }
  let elapsed=0;
  function runTrain(offset){
    const begin=performance.now()-offset;
    elapsed=offset;
    function move(now){
      if(step!==1)return;
      elapsed=Math.max(0,now-begin);
      const t=Math.min(1,elapsed/2200);
      progress=t*t*(3-2*t);train();
      board('receiveStation',packet.data.slice(0,Math.floor(15*t)),false,false,false);
      if(t===1||reduce.matches)arrive();
      else frame=requestAnimationFrame(move);
    }
    frame=requestAnimationFrame(move);
  }
  function answer(v){
    if(step!==2)return;
    const {value,result}=recover(packet);
    const wrong=v!==value;
    wrongBit=wrong?v:null;
    if(!wrong){solved=result;step=3}
    draw();
    if(!wrong)$(current===examples.length-1?'toQuiz':'action').focus({preventScroll:true});
    keepVisible($(wrong?'choices':'moreMissing'));
  }

  $('zero').onclick=()=>answer(0);
  $('one').onclick=()=>answer(1);
  $('action').onclick=()=>{
    if(step===1)return arrive();
    if(step===3)current=(current+1)%examples.length;
    start();
  };
  picker.onchange=()=>{
    if(step===1)return;
    current=picker.selectedIndex;
    step=0;progress=0;packet=null;solved=null;wrongBit=null;
    draw();
  };
  const panel = $('sendStation');
  wide.addEventListener('change', () => { if(panel.isConnected) draw(); });
  draw();
  return {
    pause() { cancelAnimationFrame(frame); },
    resume(lang) {
      ja=lang==='ja';
      if (step === 1) cancelAnimationFrame(frame);
      draw();
      if(step===1)runTrain(elapsed);
    }
  };
}
