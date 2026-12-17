'use strict';
/*
 * Adapted from the orthographic renderer in IPUSIRON's HLO Cipher Mill.
 * MIT License
 *
 * Copyright (c) 2026 IPUSIRON
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

// World coordinates: +X right, +Y up, +Z toward a viewer standing at the front.
// All faces use the same depth and picking buffers, including the rotating dots.
function createSignModel(canvas) {
  const ctx = canvas.getContext('2d');
  const tau = Math.PI * 2, rad = Math.PI / 180, sin = Math.sin, cos = Math.cos;
  const parts = [];
  let part;
  function group(y = 0, z = 0, id = 0) {
    part = { y, z, angle: 0, faces: [], points: [], projected: [], id, shown: true };
    parts.push(part);
    return part;
  }
  function paint(rgb, metal = 0) {
    return { r: rgb >> 16 & 255, g: rgb >> 8 & 255, b: rgb & 255, metal };
  }
  function texture(w, h, paintFn) {
    const surface = document.createElement('canvas');
    surface.width = w;
    surface.height = h;
    const brush = surface.getContext('2d', { willReadFrequently: true });
    const mat = { w, h, metal: 0, update(fn) {
        brush.save();
        fn(brush, w, h);
        brush.restore();
        mat.data = new Uint32Array(brush.getImageData(0, 0, w, h).data.buffer);
      } };
    mat.update(paintFn);
    return mat;
  }
  function vertex(p, u, v) {
    const i = part.points.length;
    part.points.push(p);
    part.projected.push([0, 0, 0, u, v]);
    return i;
  }
  function quad(a, b, c, d, mat) {
    const i = vertex(a, 0, 0), j = vertex(b, 1, 0), k = vertex(c, 1, 1), l = vertex(d, 0, 1);
    part.faces.push([i, j, k, mat], [i, k, l, mat]);
  }
  // Box material order is front, right, top, back, left, bottom.
  function box(x, y, z, w, h, d, mat) {
    const a = x - w / 2, b = x + w / 2, c = y + h / 2, e = y - h / 2, f = z + d / 2, g = z - d / 2;
    const m = n => Array.isArray(mat) ? (mat[n] || mat[0]) : mat;
    quad([a, c, f], [b, c, f], [b, e, f], [a, e, f], m(0));
    quad([b, c, f], [b, c, g], [b, e, g], [b, e, f], m(1));
    quad([a, c, g], [b, c, g], [b, c, f], [a, c, f], m(2));
    quad([b, c, g], [a, c, g], [a, e, g], [b, e, g], m(3));
    quad([a, c, g], [a, c, f], [a, e, f], [a, e, g], m(4));
    quad([a, e, f], [b, e, f], [b, e, g], [a, e, g], m(5));
  }
  // Revolve a radius profile along x, y, or z. Profile coordinates run along the axis.
  function lathe(axis, x, y, z, profile, mat, count = 24) {
    const rings = [];
    for (const [offset, r] of profile) {
      const ring = [];
      for (let i = 0; i < count; i++) {
        const t = tau * i / count, a = r * cos(t), b = r * sin(t);
        const p = axis === 0 ? [x + offset, y + a, z + b] : axis === 1 ? [x + a, y + offset, z + b] : [x + a, y + b, z + offset];
        ring.push(vertex(p, 0, 0));
      }
      rings.push(ring);
    }
    for (let j = 1; j < rings.length; j++) {
      const a = rings[j - 1], b = rings[j];
      for (let i = 0; i < count; i++) {
        const k = (i + 1) % count;
        part.faces.push([a[i], b[i], b[k], mat], [a[i], b[k], a[k], mat]);
      }
    }
    for (const ring of [rings[0], rings[rings.length - 1]]) {
      for (let j = 1; j < count - 1; j++)
        part.faces.push([ring[0], ring[j], ring[j + 1], mat]);
    }
  }
  function cylinder(axis, x, y, z, r, h, mat, n) {
    lathe(axis, x, y, z, [[-h / 2, r], [h / 2, r]], mat, n);
  }
  let W, H, frame, pixels, depth, hit, scale;
  const rgb = (r, g, b) => 0xff000000 | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | Math.min(255, r);
  function triangle(a, b, c, mat, id) {
    const ax = a[0], ay = a[1], bx = b[0], by = b[1], cx = c[0], cy = c[1];
    const ux = bx - ax, uy = by - ay, vx = cx - ax, vy = cy - ay;
    const det = ux * vy - uy * vx;
    if (Math.abs(det) < .00001)
      return;
    const z0 = a[2], uz = b[2] - z0, vz = c[2] - z0;
    const dzx = (uz * vy - vz * uy) / det, dzy = (vz * ux - uz * vx) / det;
    // The visible side faces the eye. The light comes from above and left.
    const nz = 1 / Math.sqrt(1 + dzx * dzx + dzy * dzy);
    const light = (.36 * dzx + .68 * dzy + .63) * nz;
    const gloss = mat.metal * Math.pow(Math.max(0, (.20 * dzx + .38 * dzy + .90) * nz), 16);
    const f = .59 + .53 * Math.max(0, light) + .05 * nz;
    const data = mat.data, flat = data ? 0 : rgb(mat.r * f + gloss, mat.g * f + gloss, mat.b * f + gloss);
    const first = Math.max(0, Math.ceil(Math.min(ay, by, cy) - .5));
    const last = Math.min(H, Math.ceil(Math.max(ay, by, cy) - .5));
    let du = 0, dv = 0, eu = 0, ev = 0;
    if (data) {
      du = ((b[3] - a[3]) * vy - (c[3] - a[3]) * uy) / det;
      dv = ((b[4] - a[4]) * vy - (c[4] - a[4]) * uy) / det;
      eu = ((c[3] - a[3]) * ux - (b[3] - a[3]) * vx) / det;
      ev = ((c[4] - a[4]) * ux - (b[4] - a[4]) * vx) / det;
    }
    for (let row = first; row < last; row++) {
      const y = row + .5;
      let p, q;
      const ab = (ay > y) !== (by > y), ac = (ay > y) !== (cy > y);
      if (ab)
        p = ax + (y - ay) * ux / uy;
      if (ac)
        q = ax + (y - ay) * vx / vy;
      if (!ab || !ac) {
        const j = bx + (y - by) * (cx - bx) / (cy - by);
        if (!ab)
          p = j;
        else
          q = j;
      }
      const start = Math.max(0, Math.ceil(Math.min(p, q) - .5));
      const end = Math.min(W, Math.ceil(Math.max(p, q) - .5));
      const yy = y - ay, xx = start + .5 - ax;
      let z = z0 + dzx * xx + dzy * yy;
      let u = a[3] + du * xx + eu * yy, v = a[4] + dv * xx + ev * yy;
      for (let i = row * W + start, e = row * W + end; i < e; i++, z += dzx, u += du, v += dv) {
        if (z <= depth[i])
          continue;
        if (data) {
          const s = Math.min(mat.w - 1, Math.max(0, u * mat.w | 0));
          const t = Math.min(mat.h - 1, Math.max(0, v * mat.h | 0));
          const color = data[t * mat.w + s];
          // Transparent pixels leave the layer below visible.
          if ((color >>> 24) < 128)
            continue;
          pixels[i] = rgb((color & 255) * f, (color >> 8 & 255) * f, (color >> 16 & 255) * f);
        }
        else
          pixels[i] = flat;
        depth[i] = z;
        hit[i] = id;
      }
    }
  }

  function project(yaw, pitch, zoom, moving) {
    const size = canvas.getBoundingClientRect();
    if (!size.width || !size.height)
      return;
    const ratio = Math.min(moving ? 1.2 : 2.5, Math.sqrt((moving ? 280000 : 1780000) / (size.width * size.height)));
    const width = Math.round(size.width * ratio), height = Math.round(size.height * ratio);
    if (W !== width || H !== height) {
      W = canvas.width = width;
      H = canvas.height = height;
      frame = ctx.createImageData(W, H);
      pixels = new Uint32Array(frame.data.buffer);
      depth = new Float32Array(W * H);
      hit = new Uint8Array(W * H);
    }
    pixels.fill(0);
    depth.fill(-1e8);
    hit.fill(0);

    const sy = sin(yaw * rad), cy = cos(yaw * rad), sp = sin(pitch * rad), cp = cos(pitch * rad);
    // Allow a full turn without changing scale as the sign rotates.
    const span = zoom ? 98 : 384, heightLimit = zoom ? 89 : 406;
    scale = Math.min(W / span, H / heightLimit);
    const ox = W / 2, oy = H * .49;
    for (const obj of parts) {
      if (!obj.shown)
        continue;
      const ca = cos(obj.angle), sa = sin(obj.angle), pts = obj.projected;
      for (let j = 0; j < pts.length; j++) {
        const src = obj.points[j], dst = pts[j], x = src[0], y = obj.y + ca * src[1] - sa * src[2], z = obj.z + sa * src[1] + ca * src[2];
        const mid = sy * x + cy * z;
        dst[0] = ox + scale * (cy * x - sy * z);
        dst[1] = oy - scale * (cp * y - sp * mid);
        dst[2] = scale * (sp * y + cp * mid);
      }
      for (let j = 0; j < obj.faces.length; j++) {
        const face = obj.faces[j];
        triangle(pts[face[0]], pts[face[1]], pts[face[2]], face[3], obj.id);
      }
    }
    ctx.putImageData(frame, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.setTransform(scale,0,0,scale,ox,oy);
    const projection = Math.abs(cy), side = Math.abs(sy);
    const floor = zoom ? 30 * cp + Math.abs(sp)*(38*side+16*projection)
      : 180*cp + Math.abs(sp)*(142*side+25*projection);
    ctx.translate(0,floor);
    ctx.scale(zoom ? 22+17*projection : 45+118*projection,zoom ? 5 : 13);
    const shadow = ctx.createRadialGradient(0,0,0,0,0,1);
    shadow.addColorStop(0,'rgba(9,32,27,.36)');
    shadow.addColorStop(1,'rgba(9,32,27,0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  const enamel = paint(0x234a50,7), trim = paint(0x547176,14), shade = paint(0x132b31,3);
  const deep = paint(0x09191c), hole = paint(0x091318), brass = paint(0xcd9648,55);
  const silver = paint(0xa4b2af,59), iron = paint(0x52676e,36), dark = paint(0x243544,6);
  const gold = paint(0xffcf39,5), rim = paint(0xe8ab26,16), edge = paint(0x465962,20);
  const orange = paint(0xff8143,13);
  const pitch = 46;
  const xOf = i => (i % 3 - 1) * pitch;
  const yOf = i => (2 - Math.floor(i / 3)) * pitch;

  // Keep the texture on the metal surface as the camera turns.
  function worn(w,h,seed,bolts=[]) {
    return texture(w*3,h*3,g=>{
      g.scale(3,3);
      paintHousing(g,w,h,seed,bolts);
    });
  }
  const plateStyles = getComputedStyle(canvas);
  const jaFont = plateStyles.getPropertyValue('--plate-ja').trim();
  const enFont = plateStyles.getPropertyValue('--plate-en').trim();
  function nameplate(text,font) {
    const width=169, height=26;
    return texture(width*4,height*4,g=>{
      g.scale(4,4);
      g.fillStyle='#122e37';
      g.fillRect(0,0,width,height);
      g.lineWidth=.75;
      g.strokeStyle='#dbc285';
      g.strokeRect(1.5,1.5,width-3,height-3);
      for(const x of [7,width-7]){
        g.fillStyle='#c8a665';
        g.beginPath();
        g.arc(x,height/2,1.8,0,tau);
        g.fill();
      }
      g.fillStyle='#fff3c4';
      g.font='900 17px '+font;
      g.textAlign='center';
      g.textBaseline='middle';
      const letters=Array.from(text), step=Math.min(126/letters.length,26);
      for(const [i,c] of letters.entries())
        g.fillText(c,width/2+(i-(letters.length-1)/2)*step,height/2+.65,step-1);
    });
  }
  function lettering(text, width, height, face, color, size, border = false, font = 'Arial, Meiryo, sans-serif') {
    return texture(width*4,height*4, g => {
      g.scale(4,4);
      const bg = g.createLinearGradient(0,0,0,height);
      bg.addColorStop(0, face);
      bg.addColorStop(.96,face);
      bg.addColorStop(1,'#0b2228');
      g.fillStyle = bg;
      g.fillRect(0,0,width,height);
      g.fillStyle = g.strokeStyle = color;
      if (border) {g.lineWidth = .65; g.strokeRect(1.5,1.5,width-3,height-3);}
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'bold '+size+'px '+font;
      g.fillText(text,width/2,height/2+.55,width-6);
    });
  }

  function stud(x,y,z,side,mat = silver,r = 3.3) {
    cylinder(2,x,y,z,r+1,1.1,deep,14);
    cylinder(2,x,y,z+side*.8,r,1.6,mat,16);
    box(x,y,z+side*1.7,r*1.4,r*.29,.4,deep);
  }
  function rail(x,y,z,w,h,d,bolts=[]) {
    const face=worn(w,h,3279+17*x+31*y,bolts);
    box(x,y,z,w,h,d,[face,enamel,enamel,face,enamel,enamel]);
    for (const side of [-1,1]) {
      box(x,y+h/2-.7,z+side*d/2,w,1.4,1.2,trim);
      box(x,y-h/2+.7,z+side*d/2,w,1.4,1.2,shade);
    }
  }
  function register(x,y,z,w,h,front,back) {
    box(x,y,z,w,h,1,[front,shade,trim,back,shade,deep]);
  }

  // The central aperture is open on both sides. Each disc clears the frame
  // throughout its half turn. The housing has no solid slab across the axles.
  group();
  rail(0,146,0,294,56,57,[[15,16],[279,16]]);
  rail(0,-146,0,294,56,57,[[15,40],[279,40]]);
  for (const side of [-1,1]) {
    // Recess both inner shoulders so that the angled view keeps all 3 columns visible.
    rail(side*115,0,0,64,236,57);
    box(side*77,0,0,12,236,19,shade);
    for (const face of [-1,1]) {
      box(side*144,0,face*29,2.1,342,1.2,trim);
      box(side*141,0,face*29,1.6,335,1.2,shade);
      box(0,side*169,face*29,285,2,1.2,trim);
      stud(side*132,158,face*29,face);
      stud(side*132,-158,face*29,face);
      if (side === 1 && face === 1) continue; // Front right rail carries the parity rotors.
      for (let k=-4;k<=4;k++) {
        box(side*123,k*6,face*29,17,3.1,1.5,deep);
        box(side*123,k*6-1.6,face*29.7,17,.9,1,trim);
      }
      for (const y of [-91,91]) {
        box(side*120,y,face*29,7,29,1.3,shade);
        for (const e of [-1,1]) stud(side*120,y+e*10,face*30,face,brass,1.7);
      }
    }
    // Narrow removable service panels and louvres on the two ends.
    box(side*148,0,0,3.4,318,45,shade);
    const panel=worn(40,313,1380+side);
    box(side*150,0,0,2,313,40,[enamel,panel,enamel,enamel,panel,enamel]);
    for (const railZ of [-23,23]) box(side*149,0,railZ,3,319,1.5,trim);
    for (const sign of [-1,1]) {
      box(side*151,sign*124,0,3,18,45,iron);
      for (const railZ of [-13,13]) cylinder(0,side*153,sign*124,railZ,3.6,2,brass,12);
      for (let k=0;k<6;k++) {
        const y = sign*(51+9*k);
        box(side*151.2,y,0,1,5.2,28,deep);
        box(side*152,y+2,0,3.2,2.1,29,trim);
      }
    }
    box(side*151.5,0,0,2,62,28,brass);
    const serial = texture(96,224,(g,w,h) => {
      g.fillStyle='#172c32';g.fillRect(0,0,w,h);
      g.textAlign='center';g.fillStyle='#ffda80';g.font='bold 38px Arial';
      ['H','L','O'].forEach((s,i)=>g.fillText(s,w/2,44+i*41));
      g.fillStyle='#f6ead1';g.fillRect(10,143,76,3);g.fillText('138',48,194);
    });
    box(side*153,0,0,1,56,24,[shade,serial,shade,shade,serial,shade]);
    box(side*106,-177,0,44,7,44,deep);
    box(side*106,175,0,34,3,26,trim);
    cylinder(1,side*106,179,0,6,6,iron,14);
    if (side === 1) for (let k=0;k<6;k++) box(81+k*5,-154,29,2.4,12,2,deep);
  }
  for (const sign of [-1,1]) {
    box(0,sign*116,0,142,4,17,shade);
    box(sign*69,0,0,4,232,17,shade);
    for (const side of [-1,1]) {
      box(sign*71,0,side*9,1.7,232,2,trim);
      box(0,sign*117,side*9,142,1.7,2,trim);
    }
  }
  for (let n=0; n<4; n++) {
    box(0,(n-1.5)*pitch,0,138,3.5,16,deep);
  }
  for (const sign of [-1,1]) box(sign*23,0,0,3.5,231,16,deep);
  // A brass strip and engraved legends on each face.
  const logo = lettering('HLO–138',62,20,'#10272c','#fee09a',12,true,enFont);
  const plaquette = lettering('FLIP DOT   •   3 × 5',111,18,'#0c242c','#efd58e',10,true);
  const headerJa = nameplate(stationCaptions.ja,jaFont);
  const headerEn = nameplate(stationCaptions.en,enFont);
  const backJa = nameplate('裏面',jaFont);
  const backEn = nameplate('REVERSE',enFont);
  for (const sign of [-1,1]) {
    box(0,151,sign*30,173,29,2.4,brass);
    box(sign>0?-94:0,-153,sign*30,sign>0?65:114,22,2,brass);
  }
  register(-94,-153,31.5,62,20,logo,shade);
  register(0,-153,-31.5,111,18,shade,plaquette);
  const language = [true,false].map(ja => {
    const g = group();
    register(0,151,32,169,26,ja?headerJa:headerEn,shade);
    register(0,151,-32,169,26,shade,ja?backJa:backEn);
    return g;
  });
  group();
  for (let i=0;i<3;i++) {
    const symbol=lettering('ABC'[i],17,16,'#22494e','#f1eee0',12);
    register(xOf(i),127,29,17,16,symbol,deep);
    register(xOf(i),127,-29,17,16,deep,symbol);
  }
  for (let j=0;j<5;j++) {
    const symbol=lettering(String(j+1),17,16,'#22494e','#f1eee0',12);
    register(-95,yOf(j*3),29,17,16,symbol,deep);
    register(-95,yOf(j*3),-29,17,16,deep,symbol);
  }
  const indicators = [];
  function lamp(x,y,up) {
    group();
    cylinder(2,x,y,29,9.2,2,iron,18);
    cylinder(2,x,y,30,8,2.3,hole,18);
    const sig=group();
    const arrow = texture(84,84,c => {
      c.translate(42,42);
      if (up) c.rotate(Math.PI/2);
      c.fillStyle='#ff8b48';c.beginPath();
      c.moveTo(-39,0);c.lineTo(5,-36);c.lineTo(5,-15);c.lineTo(37,-15);
      c.lineTo(37,15);c.lineTo(5,15);c.lineTo(5,36);c.fill();
    });
    quad([x-8,y+8,31.5],[x+8,y+8,31.5],[x+8,y-8,31.5],[x-8,y-8,31.5],arrow);
    indicators.push(sig);
  }
  for(let j=0;j<5;j++) lamp(95,yOf(j*3),false);
  for(let i=0;i<3;i++) lamp(xOf(i),-128,true);

  // The small rotors are driven by the sender, with no interactive pick ID.
  // The reverse numeral is mounted upside down before the half turn.
  const ivory = paint(0xf6eed7,6), green = paint(0x134b3e,10);
  const numerals = [0,1].map(bit => texture(80,80,c => {
    c.fillStyle = bit ? '#132c33' : '#fff6d5';
    c.font = '900 68px Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(bit),40,43);
  }));
  const checks = Array.from({length:8},(_,i) => {
    const x = i < 5 ? 119 : xOf(i-5), y = i < 5 ? yOf(i*3) : -152;
    group();
    cylinder(2,x,y,29,13,2,brass);
    cylinder(2,x,y,30,12,1.4,hole);
    cylinder(0,x,y,31,1,25,brass,10);
    const rotor = group(y,31);
    cylinder(2,x,0,0,10.8,1.4,brass);
    for (const sign of [1,-1]) {
      const z = sign*1.1, h = sign*10;
      cylinder(2,x,0,sign*.8,10.3,.4,sign>0?green:ivory);
      quad([x-10,h,z],[x+10,h,z],[x+10,-h,z],[x-10,-h,z],numerals[sign>0?0:1]);
    }
    return rotor;
  });

  function dot(x,y,id,count) {
    // The two faces are separate flanges, joined by a slim brass-coloured rim.
    group(y,0,id);
    cylinder(0,x,0,0,1.55,47,brass,14);
    for (const s of [-1,1]) {
      cylinder(0,x+s*20.6,0,0,3.7,3.7,iron,16);
      cylinder(0,x+s*20.2,0,0,2.9,4.8,brass,16);
    }
    const rotor=group(y,0,id);
    cylinder(2,x,0,0,18.8,1.4,silver,count);
    lathe(2,x,0,0,[[.65,18.85],[1.3,18.6],[1.75,17.9]],edge,count);
    cylinder(2,x,0,1.77,17.9,.16,dark,count);
    lathe(2,x,0,0,[[-1.75,17.9],[-1.3,18.6],[-.65,18.85]],rim,count);
    cylinder(2,x,0,-1.77,17.9,.16,gold,count);
    return rotor;
  }
  // A slim circular opening around each rotor leaves the axle in view.
  const mask = texture(184,184, c=>{
    c.fillStyle='#0c191e';
    c.fillRect(0,0,184,184);
    c.beginPath();
    c.arc(92,92,80,0,tau);
    c.lineWidth=3.5;
    c.strokeStyle='#496064';
    c.stroke();
    c.globalCompositeOperation='destination-out';
    c.fill();
    c.fillRect(0,84,184,16);
  });
  for(let i=0;i<15;i++) {
    const x=xOf(i), y=yOf(i);
    group(0,0,i+1);
    for(const z of [-2,2]) quad([x-23,y+23,z],[x+23,y+23,z],[x+23,y-23,z],[x-23,y-23,z],mask);
  }
  const rotors=Array.from({length:15},(_,i)=>dot(xOf(i),yOf(i),i+1,32));
  const corners=group();
  for(const a of [-1,1])for(const b of [-1,1])for(const face of [-1,1]){
    box(16*a,21*b,face*10,12,2,1.8,orange);
    box(21*a,16*b,face*10,2,12,1.8,orange);
  }
  const fixedCorners=corners.points.map(p=>p.slice());
  const whole = parts.slice();
  // Enlarged dot with brackets below the axle, open above and to either side.
  group();
  box(0,-26.5,0,77,4.3,32,enamel);
  box(0,-24.3,0,75,1.3,31,trim);
  for(const sign of [-1,1]){
    box(sign*31,-29,0,10,2,25,deep);
    box(sign*25,-12,0,6,24,11,enamel);
    cylinder(0,sign*25,0,0,5.6,6,enamel,32);
    cylinder(0,sign*28.1,0,0,4.8,1.4,silver,32);
    cylinder(0,sign*29,0,0,3.4,1.8,brass,24);
    cylinder(0,sign*30.3,0,0,1.7,1.2,deep,24);
    box(sign*25,-22,0,10,3,19,enamel);
    for(const side of [-1,1]) {
      cylinder(1,sign*25,-20.2,side*7,1.35,1.3,brass,16);
      stud(sign*25,-11,side*5.6,side,brass,1.15);
    }
    box(sign*34,-23,0,2,1,16,brass);
    box(0,-26,sign*16.2,51,.7,.3,brass);
    box(0,-25.35,sign*16.2,51,.36,.3,trim);
  }
  const single=dot(0,0,0,96);
  const detail=parts.slice(whole.length);
  function draw(view, angles, selected, alerts, ja, moving) {
    for (const p of whole) p.shown=!view.zoom;
    for (const p of detail) p.shown=view.zoom;
    if(view.zoom) single.angle=angles[selected];
    else {
      language[0].shown=ja;
      language[1].shown=!ja;
      indicators.forEach((lamp,i)=>{lamp.shown=alerts[i];});
      rotors.forEach((p,i)=>{p.angle=angles[i];});
      checks.forEach((p,i)=>{p.angle=angles[rotors.length+i];});
      corners.points.forEach((p,i)=>{
        p[0]=fixedCorners[i][0]+xOf(selected);
        p[1]=fixedCorners[i][1]+yOf(selected);
      });
      corners.id=selected+1;
    }
    project(view.yaw,view.pitch,view.zoom,moving);
  }
  function pick(x,y) {
    const size=canvas.getBoundingClientRect();
    const i=Math.floor((x-size.left)*W/size.width);
    const j=Math.floor((y-size.top)*H/size.height);
    if(!hit || i<0 || j<0 || i>=W || j>=H) return -1;
    return hit[j*W+i]-1;
  }
  return {draw,pick};
}
