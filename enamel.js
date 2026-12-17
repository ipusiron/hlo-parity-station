'use strict';

const stationCaptions = Object.freeze({ja: '列車のりば', en: 'PLATFORM'});

// Painted housing in local surface coordinates, with repeatable wear around edges.
function paintHousing(ctx,w,h,seed,bolts=[],front=false) {
  let rand=seed|0;
  const r=()=>((rand=(Math.imul(1664525,rand)+1013904223)>>>0)/4294967296);
  ctx.save();
  const fill=ctx.createLinearGradient(0,0,w*.65,h);
  ['#466660','#345852','#294e4c','#1c4140','#1f4542'].forEach((c,i)=>fill.addColorStop(i/4,c));
  ctx.fillStyle=fill;
  ctx.fillRect(0,0,w,h);
  function blob(x,y,rx,ry,fill){
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,2*Math.PI);
    ctx.fillStyle=fill;ctx.fill();
  }
  function tint(x,y,rx,ry,color){
    ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
    const fade=ctx.createRadialGradient(0,0,.01,0,0,1);
    fade.addColorStop(0,color);fade.addColorStop(1,'rgba(35,25,16,0)');
    ctx.fillStyle=fade;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  for(let i=0;i<70;i++){
    const x=r()*w,y=r()*h,a=3+22*r();
    tint(x,y,a,a*(.6+r()),i%3?'rgba(18,17,12,.09)':'rgba(250,235,185,.08)');
  }
  for(let i=0;i<w*h*.16;i++){
    ctx.fillStyle=r()<.52?'#fdf6de13':'#0f191a35';
    ctx.fillRect(r()*w,r()*h,.22+r()*.8,.23+r()*.73);
  }
  function chip(x,y,a,b,angle=0){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    tint(0,0,a*1.8,b*2.7,'#773316ac');
    const points=[];
    for(let i=0;i<30;i++){
      const t=i*Math.PI/15, len=.57+r()*.58;
      points.push([Math.cos(t)*len*a,Math.sin(t)*len*b]);
    }
    function layer(k,off,c){
      ctx.beginPath();
      for(const [u,v] of points)ctx.lineTo(u*k,v*k+off);
      ctx.closePath();ctx.fillStyle=c;ctx.fill();
    }
    layer(1.08,.55,'#c9bc8caa');layer(1.05,-.22,'#162e2e');
    layer(.92,.02,'#a9a289');layer(.74,-.04,'#5e3929');layer(.56,0,'#934f2c');
    const colors=['#75361e','#bd6e39','#c49659','#52412d','#1f2e25','#aeaa90'];
    for(let i=0;i<a*b*1.35+5;i++){
      const u=(r()-.5)*2.38, v=(r()-.5)*2.6;
      if(u*u+v*v>1.23 && r()<.7)continue;
      blob(u*a,v*b,r()*.76+.15,r()*.48+.14,colors[Math.floor(r()*colors.length)]);
    }
    ctx.restore();
  }
  // A few chips along the lip. No marks are drawn on the moving dots or lamps.
  const long=w>h, W=long?w:h,H=long?h:w;
  ctx.save();
  if(!long){ctx.translate(w,0);ctx.rotate(Math.PI/2);}
  for(let j=0;j<2;j++){
    ctx.save();
    if(j){ctx.translate(W,H);ctx.rotate(Math.PI);}
    for(let i=0;i<7;i++){
      const x=r()*W, a=(r()**2*10+1.2);
      chip(x,.4+r()*(front?6:2.3),a,1+r()*1.9);
    }
    for(let i=0;i<20;i++){
      ctx.fillStyle=r()<.6?'#d3b88d9c':'#201f1dc0';ctx.fillRect(r()*W,r()*3,2+r()*20,.3+r()*.56);
    }
    ctx.restore();
  }
  ctx.restore();
  if(front) {
    for(let j=0;j<2;j++){
      ctx.save();
      if(j){ctx.translate(w,h);ctx.rotate(Math.PI);}
      for(let i=0;i<6;i++)chip(2+r()*5,r()*h,1+r()*7,.9+r()*1.6,Math.PI/2);
      ctx.restore();
    }
    chip(12,10,11,4,-.68);chip(w-11,h-12,12,4.5,-.74);
    chip(7,h*.72,12,2,1.6);
    chip(w-8,h*.23,7,2.7,1.45);
  }
  for(const [x,y] of bolts){
    const a=front?7:4;
    tint(x,y+a*.18,a*2.4,a*2.4,'#793315e0');
    tint(x,y+a*1.3,a*1.3,a*3,'#aa572595');
    const length=1.8*a;
    for(let k=0;k<9;k++){
      const dx=x+(r()-.5)*a*1.5;
      const g=ctx.createLinearGradient(dx,y,dx,y+length*1.6);
      g.addColorStop(0,'#9c4d2385');g.addColorStop(1,'#80452200');
      ctx.fillStyle=g;ctx.fillRect(dx,y,.5+r()*1.7,length*(.85+r()));
    }
    chip(x-a*.55,y+a*.93,a*.7,a*.26,.46);
    chip(x+a*.98,y-a*.4,a*.5,a*.25,1.24);
  }
  ctx.restore();
}

// Paint the frame only on a size change. The lamps and dots stay interactive above it.
function finishStationFrame(surface) {
  const ctx = surface.getContext('2d');
  if (!ctx) return;
  const bolts = [...surface.parentElement.querySelectorAll('.bolt')];
  const observer = new ResizeObserver(() => {
    const frame = surface.getBoundingClientRect();
    if (!frame.width || !frame.height) return;
    // Fixed texture coordinates keep the chipped paint in place on resize.
    const width = 476, height = 472;
    const centers = bolts.map(bolt => {
      const r = bolt.getBoundingClientRect();
      return [(r.left + r.width / 2 - frame.left) * width / frame.width,
              (r.top + r.height / 2 - frame.top) * height / frame.height];
    });
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    paintHousing(ctx, width, height, 13784, centers, true);
  });
  observer.observe(surface);
}
