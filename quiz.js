const mountQuiz = (() => {
  'use strict';
  const commonJS = typeof module !== 'undefined' && module.exports;
  const {digit, flip, compare, line} = commonJS ? require('./core.js') : Parity;
  const coord=i=>"ABC"[i%3]+(Math.floor(i/3)+1);
  const names=(arr,ja)=>arr.map(coord).join(ja?'・':', ');
  const {checks} = commonJS ? require('./erasures.js') : Erasures;
  // Both transmissions can produce the same image and check bits.
  function pair(v){
    const [a,b,i]=v?[2,5,9]:[3,7,13];
    const received=flip(digit(a),[i]);
    const alt=compare(digit(b),received).changed;
    return {a,b,i,received,alt};
  }
  // Counts refer only to the large dots. Keep the transmitted checks fixed.
  function traceFlips(sent,received,changed){
    function trace(axis,index){
      const before=line(sent,axis,index), after=line(received,axis,index);
      return {axis,index,before:before.count,after:after.count,record:before.parity,now:after.parity};
    }
    const rows=[...new Set(changed.map(i=>Math.floor(i/3)))];
    const cols=[...new Set(changed.map(i=>i%3))];
    return [...rows.map(r=>trace('r',r)),...cols.map(c=>trace('c',c))];
  }
  // Each topic has two versions. The first answer is correct before shuffling.
  function task(n,v,ja){
   const t=(j,e)=>ja?j:e;
   const nameList=arr=>names(arr,ja);
   const odd=bit=>bit?t('奇数','odd'):t('偶数','even');
   const data=digit(v?0:8);
   const q={data,record:checks(data),marks:[],arrows:null};
   const set=(topic,title,hint,answers,why)=>Object.assign(q,{topic,title,hint,answers,why});
   const row=r=>[3*r,3*r+1,3*r+2];
   if(n===0){
    const {count,parity,bits,indices}=line(data,v?'c':'r',v?0:1);
    q.marks=indices;
    q.cover=[v?5:1];
    return set(t('パリティ','Parity'),v?
      t('A列の垂直パリティは？','What is the vertical parity of column A?'):
      t('2行目の水平パリティは？','What is the horizontal parity of row 2?'),
     t('枠の中の黄色を数え、'+(v?'下':'右')+'の「–」に入る値を選びます。偶数枚なら0、奇数枚なら1です。','Count the yellow dots in the highlighted '+(v?'column':'row')+'. Choose the hidden bit '+(v?'below':'on the right')+'. Even gives 0, odd gives 1.'),
     [parity,1-parity,t('色だけでは決まらない','Cannot tell from the colors')].map(String),
     t('黄色は'+count+'枚（'+odd(parity)+'）なので、'+(v?'A列の下':'2行目の右')+'に'+parity+'を記録します。',
       'There are '+count+' yellow dots. The count is '+odd(parity)+', so the check bit '+(v?'below column A':'to the right of row 2')+' is '+parity+'.')+
       ' '+bits.join(' ⊕ ')+' = '+parity);
   }
   if(n===1){
    const start=v?'010':'110',end=v?'100':'011';
    const sent=data.slice();
    sent.splice(6,3,...Array.from(start,Number));
    q.data.splice(6,3,...Array.from(end,Number));q.marks=row(2);
    q.record=checks(sent);
    // The column checks and arrows would give away the XOR answer.
    q.cover=[5,6,7];
    q.after=compare(sent,q.data);
    q.solution=t('3行目は送信時の'+start+'から受信時の'+end+'に変わりました。','Row 3 changed from '+start+' to '+end+'.');
    const count=line(sent,'r',2).count;
    const cols=q.after.cols.map(c=>'ABC'[c]).join(t('・',' and '));
    const diff=Array.from(start,(b,i)=>Number(b)^Number(end[i])).join('');
    return set('XOR',t('3行目のどこが変わった？','Which bits in row 3 changed?'),
      t('3行目だけが送信時の'+start+'から受信時の'+end+'に変わりました。左から同じなら0、違えば1として、XOR（⊕）の結果を選びましょう。','Only row 3 changed, from '+start+' to '+end+'. Find the XOR (⊕) from left to right. Use 0 for a match and 1 for a difference.'),
      [diff,'000',end],start+' ⊕ '+end+' = '+diff+t('。結果が1の'+cols+'列で1枚ずつ色が変わり、下に矢印が出ます。3行目の黄色は前も後も'+count+'枚なので、右に矢印は出ません。',
        '. The ones mark columns '+cols+'. Each has one flip and an arrow below it. Row 3 has '+(count===1?'one yellow dot':count+' yellow dots')+' both times, so it has no arrow.'));
   }
   if(n===3){
    const {a,b}=pair(!v);
    const original=digit(a);
    q.marks=compare(original,digit(b)).changed;
    q.data=original.map((bit,i)=>q.marks.includes(i)?null:bit);
    q.record=checks(original);
    const rows=q.record.slice(0,5).join(''),cols=q.record.slice(5).join('');
    return set(t('水平・垂直パリティ','Row and column parity'),
     t('4枚が未着。元の数字は決まる？','Four dots are missing. Can you tell which digit was sent?'),
     t('送ったのは「'+a+'」か「'+b+'」です。「？」以外の11枚と、各行・各列の検査記録は正しく届きました。右と下の小さな板で、両方の候補を確かめましょう。',
       'The sender sent '+a+' or '+b+'. The other 11 dots and all check bits arrived intact. Check each candidate against the small dots on the right and below.'),
     [t('どちらもあり得る','Either is possible'),t('「'+a+'」だけ','Only '+a),t('「'+b+'」だけ','Only '+b)],
     t('「'+a+'」も「'+b+'」も届いた11枚と一致し、行の記録は上から'+rows+'、列の記録は左から'+cols+'です。長方形の四隅を裏返すと、関係する行と列で2枚ずつ変わり、偶奇は変わりません。「？」のうち1枚を再送してもらえば、残りの3枚も決まります。','Both '+a+' and '+b+' match the 11 dots, row checks '+rows+' and column checks '+cols+'. Flipping the four corners changes two dots in each affected row and column, preserving parity. Resending any one of the four missing bits determines the other three.'));
   }
   if(n===2){
    const {indices,parity,count}=line(data,v?'r':'c',v?2:1);
    const bit=data[7],known=indices.filter(i=>i!==7).map(i=>data[i]);
    const arrived=known.filter(Boolean).length;
    q.data[7]=null;q.marks=indices;
    q.restored=bit;
    const source=v?t('3行目の右','the right of row 3'):t('B列の下','the bottom of column B');
    return set(v?t('水平パリティ','Horizontal parity'):t('垂直パリティ','Vertical parity'),
      t('未着のB3は何色？','Which color is missing at B3?'),
      t('B3だけが未着で、ほかの14枚と検査記録は正しく届きました。'+source+'の記録と、枠の中の黄色を比べましょう。',
        'Only B3 is missing. The other 14 dots and all check bits arrived intact. Compare the yellow count in the frame with the check bit at '+source+'.'),
      [bit? t('黄色（1）','Yellow (1)'):t('紺色（0）','Navy (0)'),bit?t('紺色（0）','Navy (0)'):t('黄色（1）','Yellow (1)'),t('復元できない','Cannot recover it')],
      t(source+'の記録は'+parity+'（'+odd(parity)+'）です。枠の中に届いた黄色は'+arrived+'枚です。'+
        (bit?'B3を黄色にすると合計'+count+'枚になり、記録と合います。':'B3を紺色にすると合計'+count+'枚のままで、記録と合います。'),
        'The check bit at '+source+' is '+parity+' ('+odd(parity)+'). The frame already has '+arrived+' yellow dots. '+
        (bit?'A yellow B3 brings the total to '+count+'.':'A navy B3 keeps the total at '+count+'.'))+
        ' '+[parity,...known].join(' ⊕ ')+' = '+bit);
   }
   if(n===4){
    const changed=v?[3,4]:[6,8], received=flip(data,changed);
    q.marks=changed;
    q.after=compare(data,received);
    q.trace=traceFlips(data,received,changed);
    const [rowCheck,left,right]=q.trace;
    const letters=q.after.cols.map(c=>'ABC'[c]).join(t('・',' and '));
    const r=rowCheck.index+1;
    const horizontal=rowCheck.before===rowCheck.after?
      t(r+'行目は黄色と紺色が入れ替わり、黄色は'+rowCheck.after+'枚のままです。',
        'In row '+r+', one yellow dot and one navy dot swap colors. The row still has '+rowCheck.after+' yellow dots.'):
      t(r+'行目の黄色は'+rowCheck.before+'枚から'+rowCheck.after+'枚に減っても、奇数のままです。',
        'The yellow count in row '+r+' drops from '+rowCheck.before+' to '+rowCheck.after+' but stays odd.');
    const vertical=left.before===right.before && left.after===right.after?
      t('A列とC列は、どちらも黄色が'+left.before+'枚から'+left.after+'枚に減りました。下の小さな板は送信時の'+left.record+'（奇数）のままです。今は'+left.now+'（偶数）なので、両方の列に矢印が出ます。',
        'In columns A and C, the yellow count drops from '+left.before+' to '+left.after+'. The small dots below still show the original '+left.record+' (odd). Both columns now give '+left.now+' (even), so both have arrows.'):
      t('A列の黄色は'+left.before+'枚から'+left.after+'枚に、B列は'+right.before+'枚から'+right.after+'枚に変わりました。どちらも下の小さな板に残る送信時の記録と偶奇が違うので、両方の列に矢印が出ます。',
        'The yellow count goes from '+left.before+' to '+left.after+' in column A and from '+right.before+' to '+right.after+' in B. Both columns have arrows because their parity differs from the original checks on the small dots below.');
    return set(t('2枚の反転','Two flipped dots'),t('2枚を裏返すと、どこに矢印が出る？','Which arrows will appear after two flips?'),
     t('枠の2枚（'+nameList(changed)+'）だけを裏返すと、どの行や列で偶奇が変わるか予想してください。',
       'Imagine flipping just the two marked dots, '+nameList(changed)+'. Predict which rows or columns will change parity.'),
     [t(letters+'列だけ','Columns '+letters+' only'),t(r+'行目だけ','Row '+r+' only'),t('矢印は出ない','No arrows')],
     horizontal+t('右に矢印は出ません。',' No arrow appears on the right.')+'\n'+vertical);
   }
   if(n===5){
    const i=v?5:10, triple=v?[0,2,3]:[3,4,9];
    q.data=flip(data,[i]);
    q.arrows=compare(data,q.data);
    const at=coord(i),r=q.arrows.rows[0]+1,c='ABC'[q.arrows.cols[0]];
    return set(t('修理の条件','Before a repair'),
      t(at+'を押す前に何を確かめる？','What should you check before pressing '+at+'?'),
      t(r+'行目と'+c+'列にだけ矢印があります。送った絵は数字とは限りません。検査用の8ビットは正しく届いています。',
        'Only row '+r+' and column '+c+' have arrows. The original could be any pattern. All eight check bits arrived intact.'),
      [t('裏返った板が1枚だけとわかっているか','Do we know that exactly one dot flipped?'),
       t('交点の板が黄色か','Is the dot at the intersection yellow?'),
       t('黄色い板の合計が偶数か','Is the total number of yellow dots even?')],
      t('1枚だけなら、交点の'+at+'を押すと直ります。でも、'+nameList(triple)+'の3枚が裏返った場合も、同じ位置に矢印が出ます。その場合、'+at+'は正しいので、押すと誤りが4枚に増えます。',
        'If exactly one dot flipped, pressing '+at+' fixes it. But flips at '+nameList(triple)+' give the same arrows. Pressing '+at+' then creates a fourth error.'));
   }
   if(n===6){
    const changed=v?[3,4,5]:[0,6,12];
    q.data=flip(data,changed);q.arrows=compare(data,q.data);q.marks=changed;
    return set(t('3枚の反転','Three flipped dots'),t('あと1枚で全矢印を消せる？','Can one more flip clear all arrows?'),
      t(nameList(changed)+'の3枚を裏返しました。次の1枚で何が変わるか考えます。','You flipped '+nameList(changed)+'. Consider what a fourth flip can change.'),
      [t('消せない','No'),t('交点のどれかで消せる','Yes, at one intersection'),t('送った絵を見ないとわからない','I need to see the original')],
      t('矢印は'+(v?'2行目とA・B・C列':'1・3・5行目とA列')+'に出ています。1枚で偶奇が変わるのは1行と1列だけなので、'+(v?'下':'右')+'の3本のうち少なくとも2本が残ります。',
        'Arrows mark '+(v?'row 2 and columns A, B and C':'rows 1, 3 and 5 and column A')+'. One flip changes just one row and one column. At least two of the three '+(v?'column':'row')+' arrows must remain.'));
   }
   if(n===7){
    const changed=v?[4,5,10]:[0,2,12],i=v?11:14;
    q.data=flip(data,changed);q.marks=changed;q.arrows=compare(data,q.data);
    q.fourth=i;
    q.after=compare(data,flip(q.data,[i]));
    return set(t('検査の限界','Limits of parity'),t('4枚違うのに合格するには？','How can four changes pass?'),
      t(nameList(changed)+'が変わりました。矢印を全部消すには、あとどの1枚を裏返しますか？','The changed dots are '+nameList(changed)+'. Which fourth dot would clear all the arrows?'),
      [coord(i),coord(i-1),coord(i-3)],t('交点の'+coord(i)+'を裏返すと長方形の四隅がそろいます。'+(v?'2・4行目とB・C列':'1・5行目とA・C列')+'で2枚ずつ変わり、偶奇は元どおりです。検査に合格しても絵は4枚違います。','Flipping '+coord(i)+' completes the rectangle. Each of '+(v?'rows 2 and 4 and columns B and C':'rows 1 and 5 and columns A and C')+' has two flips. All checks pass even though four dots are wrong.'));
   }
   const {a,b,i,received,alt}=pair(v);
   q.data=received;q.arrows=compare(digit(a),received);
   const at=coord(i);
   q.record=checks(digit(a));
   if(n===8){
     const row=q.arrows.rows[0]+1,col='ABC'[q.arrows.cols[0]];
     const otherRow=alt.find(j=>j%3===i%3),otherCol=alt.find(j=>Math.floor(j/3)===row-1);
     return set(t('受信記録  A','Transmission A'),t('元に戻すにはどの板を裏返す？','Which dot should you flip to restore the sign?'),
      t('反転した板は1枚だけです。検査用の記録は正しく届きました。矢印をたどって場所を選びましょう。','Exactly one dot flipped. All eight check bits arrived intact. Follow the arrows and choose the location.'),
      [at,coord(otherRow),coord(otherCol)],
      t('矢印は'+row+'行目と'+col+'列に出ています。反転が1枚だけなので、両方に含まれる'+at+'に決まります。'+at+'を黄色に戻すと「'+a+'」です。',
        'The arrows mark row '+row+' and column '+col+'. With exactly one flip, the error must be at their intersection, '+at+'. Restoring '+at+' to yellow gives '+a+'.'));
   }
   return set(t('受信記録  B','Transmission B'),t('元の数字は特定できる？','Can you identify the original?'),
   t('別の通信です。検査用の記録は正しく届きました。反転枚数は不明です。送信駅は「'+a+'」か「'+b+'」を送りました。','A separate transmission has intact check bits. The number of flipped dots is unknown. The sender sent '+a+' or '+b+'.'),
   [t('どちらもあり得る','Either is possible'),t('必ず「'+a+'」','It must be '+a),t('必ず「'+b+'」','It must be '+b)],
   t('「'+a+'」の'+at+'だけが反転した場合も、「'+b+'」の'+nameList(alt)+'の3枚が反転した場合も、同じ表示になります。送信時の検査記録も同じなので、矢印だけでは元の数字を選べません。',
     'One flip at '+at+' in '+a+' or three flips at '+nameList(alt)+' in '+b+' give the same display. Both originals also have the same check bits, so the arrows cannot distinguish them.'));
  }

  function shuffledOrder() {
    const order = [0, 1, 2];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  // Answer IDs stay the same when switching languages. Only the display order changes between questions.
  function createQuiz() {
    const numbers = Array.from({length: 10}, (_, i) => i);
    // A retry may omit Q10. Keep the most recent transmission B for the recap.
    let recordVersion = false;
    return {
      queue: numbers.slice(), missed: [], pos: 0, selection: null,
      round: 0, version: false, initialScore: null, order: shuffledOrder(),
      get ended() { return this.pos >= this.queue.length; },
      question(ja, n = this.queue[this.pos]) {
        return n === undefined ? null : task(n, this.version, ja);
      },
      resultBoard(ja) {
        return task(9, recordVersion, ja);
      },
      answer(id) {
        if (this.ended || this.selection !== null || !this.order.includes(id)) return false;
        this.selection = id;
        if (this.queue[this.pos] === 9) recordVersion = this.version;
        if (id !== 0) this.missed.push(this.queue[this.pos]);
        return true;
      },
      next() {
        if (this.ended) {
          // Retry only the missed topics, alternating examples each round.
          this.round = this.missed.length ? this.round + 1 : 0;
          this.queue = this.round ? this.missed : numbers.slice();
          if (!this.round) this.initialScore = null;
          this.missed = [];
          this.pos = 0;
          this.version = !this.version;
        } else {
          if (this.selection === null) return;
          this.pos++;
          if (this.ended && !this.round) this.initialScore = numbers.length - this.missed.length;
        }
        this.selection = null;
        this.order = shuffledOrder();
      }
    };
  }

  // An incomplete line has no measured parity yet. Show its intact record
  // without a mismatch arrow. Mask only the bits being asked for.
  function boardIndicators(q, answered) {
    const compared = answered && q.after ? q.after : q.arrows;
    const record = q.record.slice();
    if (!answered && q.cover) {
      for (const i of q.cover) record[i] = null;
    }
    return {record, rows: compared?.rows ?? [], cols: compared?.cols ?? []};
  }

  if (commonJS) {
    module.exports = {createQuiz, boardIndicators};
    return;
  }

  return openQuiz;

  function openQuiz(lang) {
    const quiz = createQuiz();
    const $=s=>document.getElementById(s);
    const put=(id,v)=>$(id).textContent=v;
    let ja=lang==="ja";
    const t=(j,e)=>ja?j:e;
    const cells=document.querySelector('.dots');
    finishStationFrame($('surface'));
    function make(parent,tag,txt,cls=''){
      const el=document.createElement(tag);el.className=cls;el.textContent=txt;parent.append(el);return el;
    }
    function showBoard(q){
     const marks=boardIndicators(q,quiz.selection!==null);
     cells.replaceChildren();
     q.data.forEach((bit,i)=>{
       const holder=make(cells,'span','',q.marks.includes(i)?'dot changed':'dot');
       const cls=bit===null?'rotor missing':bit?'rotor yellow':'rotor';
       make(holder,'i',bit===null?'?':'',cls);
     });
     Parity.renderChecks(document.querySelector('.rows'),document.querySelector('.cols'),marks.record,marks);
     const descriptions=[
       ...marks.rows.map(i=>t((i+1)+'行目','row '+(i+1))),
       ...marks.cols.map(i=>t('ABC'[i]+'列','column '+'ABC'[i]))
     ];
     const read=bits=>bits.map(bit=>bit??t('非表示','hidden')).join(' ');
     put('caption',q.receipt ?? stationCaptions[t('ja','en')]);
     const labels=q.data.map(v=>v??'?').join('').match(/.../g).join(' ');
     $('sendStation').setAttribute('aria-label',labels+
       t('　行の記録 ',' Row checks ')+read(marks.record.slice(0,5))+
       t('　列の記録 ',' Column checks ')+read(marks.record.slice(5))+
       (q.marks.length?t('　印 ',' Marks ')+names(q.marks,ja):'')+
       (descriptions.length?t('　矢印 ',' Arrows ')+descriptions.join(', '):''));
    }
    function showCounts(trace){
     const table=make($('explain'),'table','','flip-counts');
     table.setAttribute('aria-label',t('反転前後の黄色の枚数とパリティの比較','Yellow counts and check bits before and after the flips'));
     const head=table.createTHead().insertRow();
     for(const label of t(['行・列','黄色の枚数','記録','再計算','矢印'],['Line','Yellow dots','Sent','Now','Arrow'])){
       make(head,'th',label).scope='col';
     }
     const body=table.createTBody();
     for(const {axis,index,before,after,record,now} of trace){
       const row=body.insertRow(), mismatch=record!==now;
       const letter='ABC'[index];
       make(row,'th',axis==='r'?t((index+1)+'行目','Row '+(index+1)):t(letter+'列','Col '+letter)).scope='row';
       make(row,'td',before+' → '+after);
       make(row,'td',String(record));
       make(row,'td',String(now));
       make(row,'td',mismatch?t('あり','Yes'):t('なし','No'));
       row.classList.toggle('diff',mismatch);
     }
    }
    function showPatterns(missing){
     const {a,b}=pair(missing?!quiz.version:quiz.version);
     put('patternTitle',t('「'+a+'」と「'+b+'」の形を見る','See the shapes of '+a+' and '+b));
     $('originals').replaceChildren();
     for(const n of [a,b]){
       const bits=digit(n);
       const card=make($('originals'),'div',String(n));
       const layer=make(card,'div','','mini');
       layer.setAttribute('role','img');
       layer.setAttribute('aria-label',t('上から順に ','Rows from the top ')+bits.join('').match(/.../g).join(', '));
       bits.forEach(val=>make(layer,'i','',val?'on':'off'));
     }
    }
    function compareCards(missing=false){
     const {a,b,received}=pair(missing?!quiz.version:quiz.version);
     $('compare').replaceChildren();
     for (const n of [a,b]){
       const original=digit(n), changes=missing?compare(digit(a),digit(b)).changed:compare(original,received).changed;
       const card=make($('compare'),'div',t('元が「'+n+'」なら','Original '+n));
       const layer=make(card,'div','','mini');layer.setAttribute('aria-hidden','true');
       original.forEach((val,i)=>make(layer,'i','',(val?'on':'off')+(changes.includes(i)?' diff':'')));
       make(card,'span',missing?t('✓ 縦も横も一致','✓ All checks match'):t(changes.length+'枚反転',changes.length===1?'1 flip':'3 flips'))
     }
    }
    function render(focus=false){
     const {ended, queue, missed, pos, selection, round, initialScore, order} = quiz;
     const n=queue[pos], q=quiz.question(ja);
     const answered=selection!==null;
     document.documentElement.lang=ja?'ja':'en';
     $('textExample').hidden=!ended;
     $('textExample').href='index.html?lang='+document.documentElement.lang+'#text-parity';
     put('textExample',t('発展解説　「TRACK 02」を送るには？ →','Next · How can we send “TRACK 02”? →'));
     document.title='HLO Parity Station | '+t('06　確認10問','06　Quiz');
     put('counter',ended?t('結果','Result'):(round?t('復習 ','Retry '):t('問 ','Q '))+(pos+1)+' / '+queue.length);
     $('track').replaceChildren();
     for(const [i,j] of queue.entries())make($('track'),'span','',i>pos?'':i===pos&&!answered?'current':missed.includes(j)?'miss':'right');
     $('answers').replaceChildren();
     $('explain').hidden=!answered||ended;
     $('explain').querySelector('.flip-counts')?.remove();
     $('next').hidden=!answered&&!ended;
     $('compare').hidden=(n!==9&&n!==3)||ended||!answered;
     $('patterns').hidden=ended||answered||(n!==3&&n!==9);
     if($('patterns').hidden)$('patterns').open=false;
     else showPatterns(n===3);
     put('note',t('黄色は1、紺色は0、「？」は未着です。未着のある行や列はまだ検査できません。小さな板は送信時の記録です。右は水平パリティ（行）、下は垂直パリティ（列）です。矢印は、届いた板の偶奇が記録と違う行や列を指します。',
       'Yellow means 1 and navy means 0. A row or column with a missing dot (?) cannot yet be checked. Small dots show the original horizontal checks on the right and vertical checks below. Arrows mark rows or columns whose parity differs from the record.'));
     if(ended){
       const received=quiz.resultBoard(ja);
       received.receipt=t('受信記録 B','RECORD B');
       showBoard(received);
       $('counter').append(t('　初回の正解　','　First attempt　')+initialScore+' / 10');
       put('question',missed.length?t('あと'+missed.length+'問を別の例で確認','Revisit '+missed.length+(missed.length===1?' question':' questions')+' with new examples'):(round?t('復習を終えました','Review complete'):t('全10問に正解しました','All ten answered correctly')));
       put('guide',missed.length?t('復習する内容　','Topics to revisit　')+missed.map(i=>quiz.question(ja,i).topic).filter((s,i,a)=>a.indexOf(s)===i).join(' · '):t('受信記録Bでは、矢印が縦と横に1本ずつ出ています。交点をすぐに直せないのはなぜでしょう。1枚と3枚の例を使って説明してください。','Record B shows one arrow in each direction. Why might flipping the dot at the intersection be a mistake? Explain using the one-flip and three-flip examples.'));
       put('next',missed.length?t('間違えた問題を別の例で解く →','Retry missed topics →'):t('別の例で10問に挑戦 →','Try ten more →'));
     }else{
       if(answered && n===0)q.hint=t('「–」の位置にパリティが出ました。','The hidden parity bit is now visible.');
       if(answered && n===1)q.hint=q.solution;
       if(answered && n===4){
         q.data=flip(q.data,q.marks);
         q.hint=t('枠の2枚を裏返した結果です。右が水平パリティ、下が垂直パリティです。','The two marked dots have flipped. Compare the horizontal checks on the right and the vertical checks below.');
       }
       if(answered && n===2){
         q.data[7]=q.restored;
         q.hint=t('B3を復元しました。3行目もB列も送信時の記録と合います。','B3 is restored. Row 3 and column B both match their check bits.');
       }
       if(answered && n===8){
         q.hint=t('発車標は修理前の状態です。矢印は記録と偶奇が違う行と列を指しています。',
           'The sign still shows the received pattern. The arrows mark the row and column that failed their checks.');
       }
       if(answered && n===7){
         q.marks.push(q.fourth);
         q.data=flip(q.data,[q.fourth]);
         q.receipt=t('正解例','SOLUTION');
         q.hint=t('4枚目の'+coord(q.fourth)+'を裏返した後の発車標です。','The sign shows the result after flipping '+coord(q.fourth)+' as the fourth dot.');
       }
       $('counter').append('　'+q.topic);
       put('question',q.title);
       put('guide',q.hint);
       showBoard(q);
       order.forEach((v,i)=>{
         const el=make($('answers'),'button','');
         el.type='button';
         const icon=answered?(v===0?'✓':selection===v?'×':'·'):'○';
         make(el,'i',icon).setAttribute('aria-hidden','true');
         make(el,'span',q.answers[v]);
         if(answered){el.disabled=true;el.className=v===0?'good':selection===v?'bad':'';}
         el.onclick=()=>{
           if (quiz.answer(v)) render(true);
         };
       });
       if(answered){
         put('outcome',selection===0?t('正解','Correct'):t('正解は「'+q.answers[0]+'」','Answer · '+q.answers[0]));
         $('outcome').className=selection===0?'':'bad';
         put('reason',q.why);
         if(q.trace)showCounts(q.trace);
         if(n===9||n===3)compareCards(n===3);
         put('next',pos+1===queue.length?t('結果を見る →','See results →'):t('次の問題へ →','Next question →'));
       }
     }
     if(focus){
       const target=answered&&!ended?$('explain'):$('question');
       target.focus({preventScroll:true});
       if(ended || !answered){
         const menu = $('modes').offsetWidth ? $('modes') : $('lesson').parentElement;
         if ($('quiz').getBoundingClientRect().top < 0 || $('question').getBoundingClientRect().bottom > innerHeight) {
           menu.scrollIntoView({block:'start'});
         }
       }
       else if($('next').getBoundingClientRect().bottom>innerHeight)$('next').scrollIntoView({block:'nearest'});
     }
    }
    $('next').onclick=()=>{quiz.next();render(true)};

    render();
    return {
      resume(lang) {
        if (ja === (lang === "ja")) return;
        ja = lang === "ja";
        render();
      }
    };
  }
})();
