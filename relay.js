function mountRelay(lang) {
  'use strict';
  const $=id=>document.getElementById(id);
  const put=(id,content)=>$(id).textContent=content;
  const source=Parity.digit(2);
  const group=(data,r)=>data.slice(3*r,3*r+3);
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
  let step=0, index=7, packet=null, solved=null, wrongBit=null, frame=0, progress=0;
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
  }
  function board(id,bits,closed,focus,restored){
    const el=$(id), grid=el.querySelector('.grid');
    const name=id==='sendStation'?t('送信駅','SENDER'):t('受信駅','RECEIVER');
    el.querySelector('.plate').textContent=name;
    grid.classList.toggle('closed',closed);
    grid.dataset.seal=t('送信済み','SENT');
    const readout=closed?grid.dataset.seal:bits?.length===15?bits.map(v=>v===null?'?':v).join('').match(/.../g).join(' '):t('受信待ち','Waiting');
    el.setAttribute('aria-label',name+' '+readout);
    Array.from(grid.children).forEach((cell,i)=>{
      const v=closed?undefined:bits?.[i], lamp=cell.firstChild;
      cell.className=focus&&Math.floor(i/3)===Math.floor(index/3)?'stripe':'';
      lamp.className=(v===null?'hole':v===undefined?'idle':v?'on':'off')+(i===index&&restored?' found':'');
      lamp.textContent=v===null?'?':'';
    });
  }
  function equation(row,parity){
    const host=$('bits');host.replaceChildren();
    row.forEach((v,i)=>{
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
  function draw(){
    document.documentElement.lang=ja?'ja':'en';
    $('moreMissing').href = 'recovery.html?lang=' + document.documentElement.lang;
    put('moreMissing',t('4枚が届かなかったら？ →','What if four dots go missing? →'));
    $('toQuiz').href = 'quiz.html?lang=' + document.documentElement.lang;
    put('toQuiz',t('06 確認10問へ →','06 Quiz →'));

    document.title='HLO Parity Station | '+t('届かなかった1ビット','The missing bit');
    put('heading',t('届かなかった1ビットを復元する','Recover one missing bit'));
    put('summary',t('「2番線」の絵を送ります。今度は、届かなかった場所が「？」でわかります。何色の板が入るでしょうか。','Send the sign for platform 2. This time a ? marks the missing dot. Can you recover its color?'));
    const r=Math.floor(index/3), pos='B'+(r+1), n=r+1;
    const traveling=step===1, quiz=step===2, done=step===3;
    board('sendStation',source,quiz||traveling,false,false);
    board('receiveStation',done?solved:quiz?packet.data:[],false,quiz||done,done);
    train();
    put('way',wide.matches? [t('発車待ち','Ready'),t('送信中','Sending'),t(n+'行目の記録　1（奇数）','Row '+n+' check bit · 1 (odd)'),t('復元完了','Restored')][step] : quiz?pos:'');
    put('part',[t('送信','Send'),t('送信中','Sending'),t('受信','Receive'),t('答え合わせ','Verify')][step]);
    put('question',[
      t('「2」の絵と検査用の記録を送ろう','Send the digit and its check bits'),
      t('列車が情報を運んでいます','The train is carrying the data'),
      t(n+'行目の真ん中は何色？','What color belongs in the middle of row '+n+'?'),
      t(pos+'を復元。両駅とも「2番線」です。',pos+' restored. Both signs show platform 2.')
    ][step]);
    put('guide',[
      t('黄色は1、紺色は0です。各行と各列で、黄色が偶数枚なら0、奇数枚なら1を記録します。','Yellow means 1, navy means 0. Each row and column gets a check bit. Even counts of yellow give 0, odd counts give 1.'),
      t('絵は15ビット。検査用に5行と3列の計8ビットが付きます。','The sign has 15 bits. Five row checks and three column checks add eight more.'),
      t(pos+'だけが届きませんでした。送信時の'+n+'行目は黄色が奇数枚。届いた黄色は'+(r===2?'2':'1')+'枚です。','Only '+pos+' is missing. Row '+n+' originally had an odd number of yellow dots. '+(r===2?'Two yellow dots arrived.':'One yellow dot arrived.')),
      t('黄色が'+(r===2?'3':'1')+'枚で、記録どおり奇数です。中央の列（B列）も奇数で一致しました。受信駅は元の絵を見ずに復元できました。','The row has '+(r===2?'three yellow dots':'one yellow dot')+', an odd count as recorded. Column B also checks out. The receiver did not need the original image.')
    ][step]);
    $('formula').hidden=!(quiz||done);$('choices').hidden=!quiz;
    $('action').hidden=quiz;
    $('moreMissing').hidden=!done;
    $('toQuiz').hidden=!done;
    $('action').classList.toggle('repeat', done);
    if(quiz||done){
      const row=group(done?solved:packet.data,r);
      if(wrongBit===null){
        put('line',t(n+'行目　⊕ はXOR（エックスオア）','Row '+n+' · ⊕ means XOR (exclusive OR)'));
        equation(row,packet.record[r]);
      }else{
        // Substitute the guess in the equation only. The receiver still has a gap.
        row[index%3]=wrongBit;
        put('line',t(pos+'に選んだ色で計算（記録は'+packet.record[r]+'）','Your choice for '+pos+' · Check bit '+packet.record[r]));
        equation(row,row.reduce((p,v)=>p^v,0));
      }
    }
    $('zero').querySelector('span').textContent=t('紺色  0','Navy  0');
    $('one').querySelector('span').textContent=t('黄色  1','Yellow  1');
    put('error',wrongBit!==null?t('その色だと黄色が2枚で偶数になります。奇数になる色を選びましょう。','That would make two yellow dots, an even count. Choose a color that gives an odd count.'):'');
    put('action',done?t('別の1枚で試す','Try a different dot'):traveling?t('到着まで進める →','Skip to arrival →'):t('「2」を送る →','Send “2” →'));
    put('detailsTitle',t('パリティの計算と復元できる条件','Parity and the conditions for recovery'));
    put('numbers',t('検査用の8ビット','The eight check bits'));
    const record = packet?.record ?? Erasures.checks(source);
    put('record',t('行 ','Rows ')+record.slice(0,5).join('')+t('　列 ','  Columns ')+record.slice(5).join(''));
    put('calc',done?t(n+'行目の記録と届いた2枚をXORで計算します。','XOR the row check bit and the two known bits. ')+packet.record[r]+' ⊕ '+group(packet.data,r).filter(v=>v!==null).join(' ⊕ ')+' = '+solved[index]+t('。これが'+pos+'の値です。',' gives '+pos+'.'):
      t('黄色の枚数が偶数か奇数かをパリティといいます。各行と各列で、板の値を順にXORで計算すると、上の記録ができます。','Parity tells you whether the count of yellow dots is even or odd. XOR the bits in each row and column to get the eight check bits above.'));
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
    if(!wrong)$('toQuiz').focus({preventScroll:true});
    keepVisible($(wrong?'choices':'moreMissing'));
  }

  $('zero').onclick=()=>answer(0);
  $('one').onclick=()=>answer(1);
  $('action').onclick=()=>{
    if(step===1)return arrive();
    if(step===3)index=index===7?4:7;
    start();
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
