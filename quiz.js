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
  // Each topic has two versions. The first answer is correct before shuffling.
  function task(n,v,ja){
   const t=(j,e)=>ja?j:e;
   const nameList=arr=>names(arr,ja);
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
     t(bits.join(' ⊕ ')+' ＝ '+parity+'。黄色は'+count+'枚です。偶数なら0、奇数なら1を記録します。',bits.join(' ⊕ ')+' = '+parity+'. There are '+count+' yellow dots. Record 0 for even and 1 for odd.'));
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
    q.solution=t('送信時の'+start+'と受信時の'+end+'を比べると、値が変わった列に矢印が出ます。','Compare the sent row '+start+' with the received row '+end+'. Arrows point to the columns that changed.');
    const diff=Array.from(start,(b,i)=>Number(b)^Number(end[i])).join('');
    return set('XOR',t('3行目のどこが変わった？','Which bits in row 3 changed?'),
      t('送信時は'+start+'、受信時は'+end+'です。XOR（⊕）は、同じ位置の値が一致すれば0、違えば1です。列の記録と矢印は解答後に表示します。','Sent '+start+', received '+end+'. XOR (⊕) gives 0 for matching bits and 1 for different bits. Column checks and arrows appear after you answer.'),
      [diff,'000',end],t('XORは違う位置だけが1になります。'+diff+'の1が変わった位置です。行全体の偶奇は変わりません。','Only positions that differ give 1. The ones in '+diff+' mark the changes. Row parity stays the same.'));
   }
   if(n===3){
    const {a,b}=pair(!v);
    const original=digit(a);
    q.marks=compare(original,digit(b)).changed;
    q.data=original.map((bit,i)=>q.marks.includes(i)?null:bit);
    q.record=checks(original);
    const rows=q.record.slice(0,5).join(''),cols=q.record.slice(5).join('');
    return set(t('水平・垂直パリティ','Row and column parity'),
     t('4枚が未着。元の数字は決まる？','Four dots are missing. Which digit was sent?'),
     t('送ったのは「'+a+'」か「'+b+'」です。「？」以外の11枚と、各行・各列の検査記録は正しく届きました。右と下の小さな板で、両方の候補を確かめましょう。',
       'The sender sent '+a+' or '+b+'. The other 11 dots and all check bits arrived intact. Check each candidate against the small dots on the right and below.'),
     [t('どちらもあり得る','Either is possible'),t('「'+a+'」だけ','Only '+a),t('「'+b+'」だけ','Only '+b)],
     t('「'+a+'」も「'+b+'」も行は'+rows+'、列は'+cols+'で、届いた11枚とも一致します。四隅が変わっても、各行と各列の偶奇は同じです。1枚を再送してもらえば残りも決まります。','Both '+a+' and '+b+' match the 11 dots, row checks '+rows+' and column checks '+cols+'. Flipping the four corners keeps every parity bit unchanged. Resending one missing bit resolves the rest.'));
   }
   if(n===2){
    const {indices,parity,count}=line(data,v?'r':'c',v?2:1);
    const bit=data[7],known=indices.filter(i=>i!==7).map(i=>data[i]);
    q.data[7]=null;q.marks=indices;
    q.restored=bit;
    const source=v?t('3行目の右','the right of row 3'):t('B列の下','the bottom of column B');
    return set(v?t('水平パリティ','Horizontal parity'):t('垂直パリティ','Vertical parity'),
      t('未着のB3は何色？','Which color is missing at B3?'),
      t(source+'の小さな板と、枠の中に届いた'+known.length+'枚を見ましょう。黄色が偶数枚なら0、奇数枚なら1です。','Use the check bit at '+source+' and the '+known.length+' known dots in the frame. Even gives 0, odd gives 1.'),
      [bit? t('黄色（1）','Yellow (1)'):t('紺色（0）','Navy (0)'),bit?t('紺色（0）','Navy (0)'):t('黄色（1）','Yellow (1)'),t('復元できない','Cannot recover it')],
      t(source+'の記録は'+parity+'（'+(parity?'奇数':'偶数')+'）です。黄色が合計'+count+'枚なら記録と合います。','The check bit at '+source+' is '+parity+' ('+(parity?'odd':'even')+'). You need '+count+' yellow dots. ')+
      t('記録と届いた'+known.length+'枚の値で計算すると、','XOR the check bit with the '+known.length+' known bits. ')+[parity,...known].join(' ⊕ ')+' = '+bit+t('です。','.'));
   }
   if(n===4){
    const changed=v?[3,4]:[6,8], letters=changed.map(i=>coord(i)[0]).join(t('・',' and '));
    const r=v?2:3;
    q.marks=changed;q.after=compare(data,flip(data,changed));
    return set(t('2枚の反転','Two flipped dots'),t('2枚を裏返すと、どこに矢印が出る？','Which arrows will appear after two flips?'),
     t('枠の2枚（'+nameList(changed)+'）だけを裏返します。水平パリティ（行）と垂直パリティ（列）のうち、記録と合わなくなるのはどれですか？','Flip the two marked dots, '+nameList(changed)+'. Which horizontal (row) or vertical (column) checks will fail?'),
     [t(letters+'列だけ','Columns '+letters+' only'),t(r+'行目だけ','Row '+r+' only'),t('矢印は出ない','No arrows')],
     t('同じ行で2枚変わるので、行の偶奇は変わりません。'+letters+'列はそれぞれ1枚ずつ変わります。','Two changes in the row cancel. Columns '+letters+' each change once.'));
   }
   if(n===5){
    const i=v?5:10, triple=v?[0,2,3]:[3,4,9];
    q.data=flip(data,[i]);
    q.arrows=compare(data,q.data);
    const at=coord(i),r=q.arrows.rows[0]+1,c='ABC'[q.arrows.cols[0]];
    return set(t('修理の条件','Before a repair'),
      t(at+'を押す前に何を確かめる？','What should you check before pressing '+at+'?'),
      t(r+'行目と'+c+'列にだけ矢印があります。検査用の8ビットは正しく届いています。',
        'Only row '+r+' and column '+c+' have arrows. All eight check bits arrived intact.'),
      [t('裏返った板が1枚だけとわかっているか','Do we know that exactly one dot flipped?'),
       t('交点の板が黄色か','Is the dot at the intersection yellow?'),
       t('黄色い板の合計が偶数か','Is the total number of yellow dots even?')],
      t('1枚だけなら、交点の'+at+'を押すと直ります。でも、'+nameList(triple)+'の3枚が裏返った場合も、同じ位置に矢印が出ます。そのとき'+at+'を押すと、誤りが4枚に増えます。',
        'If exactly one dot flipped, pressing '+at+' fixes it. But flips at '+nameList(triple)+' give the same arrows. Pressing '+at+' then creates a fourth error.'));
   }
   if(n===6){
    const changed=v?[3,4,5]:[0,6,12];
    q.data=flip(data,changed);q.arrows=compare(data,q.data);q.marks=changed;
    return set(t('3枚の反転','Three flipped dots'),t('あと1枚で全矢印を消せる？','Can one more flip clear all arrows?'),
      t(nameList(changed)+'の3枚を裏返しました。次の1枚で何が変わるか考えます。','You flipped '+nameList(changed)+'. Consider what a fourth flip can change.'),
      [t('消せない','No'),t('交点のどれかで消せる','Yes, at one intersection'),t('送った絵を見ないとわからない','I need to see the original')],
      t('1枚で変わるのは1行と1列です。'+(v?'3列':'3行')+'に矢印があるため、少なくとも2本残ります。','One flip affects one row and one column. At least two of the three '+(v?'column':'row')+' arrows must remain.'));
   }
   if(n===7){
    const changed=v?[4,5,10]:[0,2,12],i=v?11:14;
    q.data=flip(data,changed);q.marks=changed;q.arrows=compare(data,q.data);
    q.fourth=i;
    q.after=compare(data,flip(q.data,[i]));
    return set(t('検査の限界','Limits of parity'),t('4枚違うのに合格するには？','How can four changes pass?'),
      t(nameList(changed)+'が変わりました。次の1枚で、偶奇のずれを示す矢印を全部消しましょう。','The changed dots are '+nameList(changed)+'. Flip one more to clear all arrows marking parity mismatches.'),
      [coord(i),coord(i-1),coord(i-3)],t('正解例では'+coord(i)+'を裏返して矢印が消えました。長方形の四隅がそろい、各行と各列で0枚か2枚ずつ変わるためです。','The sign shows the solution. Flipping '+coord(i)+' clears the arrows. The four corners form a rectangle, so each row and column changes in zero or two places.'));
   }
   const {a,b,i,received,alt}=pair(v);
   q.data=received;q.arrows=compare(digit(a),received);
   const at=coord(i);
   q.record=checks(digit(a));
   if(n===8)return set(t('受信記録  A','Transmission A'),t('交点の'+at+'を直してよい？','Should you flip '+at+'?'),
   t('今回は必ず1枚だけ反転しています。検査用の記録は正しく届きました。','Exactly one dot flipped. All eight check bits arrived intact.'),
   [t('直せる。1枚だけとわかっている','Yes. Exactly one dot flipped.'),t('直せない。元の絵が必要','No. I need the original.'),t('直す必要はない。検査に合格した','No need. It passed.')],
   t('1枚という条件から誤りは'+at+'に決まります。直すと「'+a+'」です。矢印だけから枚数まではわかりません。','The one-error guarantee pins the error to '+at+'. Repairing it gives '+a+'. The arrows alone cannot tell you the count.'));
   return set(t('受信記録  B','Transmission B'),t('元の数字は特定できる？','Can you identify the original?'),
   t('別の通信です。検査用の記録は正しく届きました。反転枚数は不明です。送信駅は「'+a+'」か「'+b+'」を送りました。','A separate transmission has intact check bits. The number of flipped dots is unknown. The sender sent '+a+' or '+b+'.'),
   [t('どちらもあり得る','Either is possible'),t('必ず「'+a+'」','It must be '+a),t('必ず「'+b+'」','It must be '+b)],
   t('「'+a+'」の'+at+'だけ、または「'+b+'」の'+nameList(alt)+'が反転すると、同じ表示になります。'+at+'を押せば矢印は消えますが、元の数字に戻る保証はありません。','A flip at '+at+' in '+a+' or three flips at '+nameList(alt)+' in '+b+' produce the same display. Flipping '+at+' clears the arrows, but may give the wrong digit.'));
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
    return {
      queue: numbers.slice(), missed: [], pos: 0, selection: null,
      round: 0, version: false, initialScore: null, order: shuffledOrder(),
      get ended() { return this.pos >= this.queue.length; },
      question(ja, n = this.queue[this.pos]) {
        return n === undefined ? null : task(n, this.version, ja);
      },
      answer(id) {
        if (this.ended || this.selection !== null || !this.order.includes(id)) return false;
        this.selection = id;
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
     const {ended, queue, missed, pos, selection, round, version, initialScore, order} = quiz;
     const n=queue[pos], q=quiz.question(ja);
     const answered=selection!==null;
     document.documentElement.lang=ja?'ja':'en';
     $('textExample').hidden=!ended;
     $('textExample').href='index.html?lang='+document.documentElement.lang+'#text-parity';
     put('textExample',t('発展解説　「TRACK 02」を送るには？ →','Next · How can we send “TRACK 02”? →'));
     document.title='HLO Parity Station | '+t('06　確認10問','06　Quiz');
     put('counter',ended?t('結果','Result'):(round?t('復習 ','Retry '):t('問 ','Q '))+(pos+1)+' / '+queue.length);
     $('track').replaceChildren();
     for(const [i,j] of queue.entries())make($('track'),'span','',i>pos?'':i===pos&&!answered?'current':missed.includes(j)?'miss':'right');
     $('answers').replaceChildren();
     $('explain').hidden=!answered||ended;
     $('next').hidden=!answered&&!ended;
     $('compare').hidden=(n!==9&&n!==3)||ended||!answered;
     $('patterns').hidden=ended||answered||(n!==3&&n!==9);
     if($('patterns').hidden)$('patterns').open=false;
     else showPatterns(n===3);
     put('note',t('黄色は1、紺色は0、「？」は未着です。小さな板は送信時の記録です。右は水平パリティ（行）、下は垂直パリティ（列）です。矢印は、届いた板の偶奇が記録と違う行や列を指します。',
       'Yellow means 1, navy means 0 and ? marks a missing dot. Small dots show the original horizontal checks on the right and vertical checks below. Arrows mark rows or columns whose parity differs from the record.'));
     if(ended){
       const data=digit(pair(version).a);
       showBoard({data,record:checks(data),receipt:stationCaptions[t('ja','en')],marks:[]});
       $('counter').append(t('　初回の正解　','　First attempt　')+initialScore+' / 10');
       put('question',missed.length?t('あと'+missed.length+'問を別の例で確認','Revisit '+missed.length+' with new examples'):(round?t('復習を終えました','Review complete'):t('全10問に正解しました','All ten answered correctly')));
       put('guide',missed.length?t('復習する内容　','Topics to revisit　')+missed.map(i=>quiz.question(ja,i).topic).filter((s,i,a)=>a.indexOf(s)===i).join(' · '):t('最後に、矢印が縦と横に1本ずつ出ても、すぐに直せないのはなぜか。1枚と3枚の例を使って、自分の言葉で説明してください。','Why can a repair go wrong even if there is only one arrow in each direction? Explain in your own words, using the one-flip and three-flip examples.'));
       put('next',missed.length?t('間違えた問題を別の例で解く →','Retry missed topics →'):t('別の例で10問に挑戦 →','Try ten more →'));
     }else{
       if(answered && n===0)q.hint=t('「–」の位置にパリティが出ました。','The hidden parity bit is now visible.');
       if(answered && n===1)q.hint=q.solution;
       if(answered && n===4){
         q.data=flip(q.data,q.marks);
         q.hint=t('枠の2枚を裏返した後の発車標です。','The sign shows the result of flipping both marked dots.');
       }
       if(answered && n===2){
         q.data[7]=q.restored;
         q.hint=t('B3を復元しました。3行目もB列も送信時の記録と合います。','B3 is restored. Row 3 and column B both match their check bits.');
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
         if(n===9||n===3)compareCards(n===3);
         put('next',pos+1===queue.length?t('結果を見る →','See results →'):t('次の問題へ →','Next question →'));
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
