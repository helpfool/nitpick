/* ===========================================================================
   NIT - THE RIG
   Everything Nit is made of, with nothing about where he lives: the eye
   geometry, the expressions, the sounds and the voice. The dashboard and the
   download page both draw from this one file.
   Every frame is numbers - four movable corners and four bowable edges per
   eye. Nothing here is an image.
   =========================================================================== */
var robotSound = localStorage.getItem("nit.rsnd") !== "0";
var robotVoice = localStorage.getItem("nit.rvoice") !== "0";
/* two knobs a host can turn: how quickly a pose settles, and how far the eye
   glow spreads - it is drawn in canvas units, so a huge face needs more */
/* k scales how long a pose takes. soft swaps the snappy overshoot for a curve
   that starts and ends at a standstill - for hosts where nothing may jump. */
var RTIME = { k: 1, soft: 0 };
var RGLOW = { blur: 1 };

/* Nit is a device: charcoal body, lit eyes, in both themes. Only the strength
   of his glow changes, so he still reads on a light background. */
var RC = { body:"", edge:"", eye:"", glowIn:"", glowOut:"", glow:1, shadow:"" };
function rTheme(){
  if (!RC) return;                       /* called before this file has run */
  var cs = getComputedStyle(document.documentElement);
  function v(n, d){ var x = cs.getPropertyValue(n).trim(); return x || d; }
  RC.body = v("--robot", RC.body);
  RC.edge = v("--robotEdge", RC.edge);
  RC.eye = v("--robotEye", RC.eye);
  RC.shadow = v("--shadow", RC.shadow);
  RC.glowIn = v("--robotGlowIn", RC.glowIn);
  RC.glowOut = v("--robotGlowOut", RC.glowOut);
  RC.glow = parseFloat(v("--robotGlow", "1")) || 1;
}

function reye(){
  return { x:0, y:0, w:1, h:1, rot:0, r0:0.07, r1:0.07, r2:0.07, r3:0.07,
           c0x:0, c0y:0, c1x:0, c1y:0, c2x:0, c2y:0, c3x:0, c3y:0,
           bT:0, bR:0, bB:0, bL:0, glow:1, alpha:1 };
}
var RDEF = reye(), RKEYS = Object.keys(RDEF);
var rcur = { L:reye(), R:reye() }, rtgt = { L:reye(), R:reye() };
var rtw = { L:{}, R:{} };
RKEYS.forEach(function(k){ rtw.L[k]={from:0,t:9,dur:0.28,last:RDEF[k]}; rtw.R[k]={from:0,t:9,dur:0.28,last:RDEF[k]}; });
var GAZEK = { x:1, y:1, glow:1, alpha:1 }, blinkFast = false;
function easeOutCubic(p){ return 1 - Math.pow(1-p,3); }
function easeOutBack(p){ var c=1.22; return 1 + (c+1)*Math.pow(p-1,3) + c*Math.pow(p-1,2); }
function easeInOutCubic(p){ return p < 0.5 ? 4*p*p*p : 1 - Math.pow(-2*p+2,3)/2; }
function rstep(dt){
  ["L","R"].forEach(function(e){
    for (var i=0;i<RKEYS.length;i++){
      var k=RKEYS[i], T=rtw[e][k], to=rtgt[e][k];
      if (to !== T.last){
        T.from = rcur[e][k]; T.t = 0; T.last = to;
        T.dur = ((k==="h" && blinkFast) ? 0.09 : (GAZEK[k] ? 0.24 : 0.28)) * RTIME.k;
      }
      if (T.t >= T.dur){ rcur[e][k] = to; continue; }
      T.t += dt;
      var p = Math.min(1, T.t/T.dur);
      rcur[e][k] = T.from + (to - T.from) * (RTIME.soft ? easeInOutCubic(p) : (GAZEK[k] ? easeOutCubic(p) : easeOutBack(p)));
    }
  });
}
var RMIR = { c0x:"c1x", c0y:"c1y", c1x:"c0x", c1y:"c0y", c3x:"c2x", c3y:"c2y", c2x:"c3x", c2y:"c3y",
             r0:"r1", r1:"r0", r3:"r2", r2:"r3", bL:"bR", bR:"bL" };
var RNEG = { c0x:1, c1x:1, c2x:1, c3x:1, rot:1 };
function rmirror(p){ var o={}; Object.keys(p).forEach(function(k){ o[RMIR[k]||k] = RNEG[k] ? -p[k] : p[k]; }); return o; }
function rpose(p, pR){
  var L = p || {}, R = pR || rmirror(L);
  for (var i=0;i<RKEYS.length;i++){
    var k = RKEYS[i];
    rtgt.L[k] = (L[k] !== undefined) ? L[k] : RDEF[k];
    rtgt.R[k] = (R[k] !== undefined) ? R[k] : RDEF[k];
  }
}
function rlerpPt(a,b,t){ return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t]; }
/* Superellipse corner, to match the CSS. 2 is a circle, 4 a squircle. */
var SEN = 4, SESTEP = 12;
function seCorner(c, s, v, e){
  var cx = s[0] + e[0] - v[0], cy = s[1] + e[1] - v[1];
  var ax = s[0] - cx, ay = s[1] - cy, bx = e[0] - cx, by = e[1] - cy;
  var k = 2 / SEN, i, t, u, w;
  for (i = 1; i <= SESTEP; i++){
    t = (i / SESTEP) * (Math.PI / 2);
    u = Math.pow(Math.cos(t), k); w = Math.pow(Math.sin(t), k);
    c.lineTo(cx + ax*u + bx*w, cy + ay*u + by*w);
  }
}
function rEyePath(c,e,w,h){
  var hw=w/2, hh=h/2;
  var P=[[-hw+e.c0x*w,-hh+e.c0y*h],[hw+e.c1x*w,-hh+e.c1y*h],[hw+e.c2x*w,hh+e.c2y*h],[-hw+e.c3x*w,hh+e.c3y*h]];
  var R=[e.r0,e.r1,e.r2,e.r3], B=[e.bT,e.bR,e.bB,e.bL], m=Math.min(w,h)/2;
  var st=[], en=[];
  for (var i=0;i<4;i++){
    var a=P[i], b=P[(i+1)%4], len=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    st.push(rlerpPt(a,b, Math.min(R[i]*m,len*0.46)/len));
    en.push(rlerpPt(a,b, 1-Math.min(R[(i+1)%4]*m,len*0.46)/len));
  }
  var cx=(P[0][0]+P[1][0]+P[2][0]+P[3][0])/4, cy=(P[0][1]+P[1][1]+P[2][1]+P[3][1])/4;
  c.beginPath(); c.moveTo(st[0][0], st[0][1]);
  for (var i=0;i<4;i++){
    var s=st[i], e2=en[i], dx=e2[0]-s[0], dy=e2[1]-s[1], len=Math.hypot(dx,dy)||1;
    var nx=dy/len, ny=-dx/len, mxp=(s[0]+e2[0])/2, myp=(s[1]+e2[1])/2;
    if ((cx-mxp)*nx + (cy-myp)*ny < 0){ nx=-nx; ny=-ny; }
    var amt = B[i]*Math.min(w,h)*2;
    c.quadraticCurveTo(mxp+nx*amt, myp+ny*amt, e2[0], e2[1]);
    seCorner(c, e2, P[(i+1)%4], st[(i+1)%4]);
  }
  c.closePath();
}
/* The same path as SVG. Hosts that draw with markup rather than a canvas get
   identical geometry, so the mark cannot drift. */
function rEyeSvg(e, w, h, ox, oy){
  var d = [], n = function(v){ return Math.round(v * 100) / 100; };
  rEyePath({
    beginPath: function(){ d.length = 0; },
    moveTo: function(x, y){ d.push("M" + n(x + ox) + " " + n(y + oy)); },
    lineTo: function(x, y){ d.push("L" + n(x + ox) + " " + n(y + oy)); },
    quadraticCurveTo: function(a, b, x, y){
      d.push("Q" + n(a + ox) + " " + n(b + oy) + " " + n(x + ox) + " " + n(y + oy)); },
    closePath: function(){ d.push("Z"); }
  }, e, w, h);
  return d.join("");
}
function rDrawEye(rctx, e, cx, cy, bw, bh, o){
  var w=bw*e.w*o.w, h=bh*e.h*o.h, glow=e.glow*o.glow;
  if (w<0.4 || h<0.4) return;
  rctx.save();
  rctx.translate(cx+(e.x+o.x)*bw, cy+(e.y+o.y)*bh);
  rctx.rotate((e.rot+o.rot)*Math.PI/180);
  rctx.globalAlpha = Math.max(0, Math.min(1, e.alpha*o.alpha));
  var sh = Object.assign({}, e); sh.bT += o.bT; sh.bB += o.bB;
  var gk = glow * RC.glow;
  rctx.shadowColor = "rgba("+RC.glowIn+","+(0.9*gk)+")"; rctx.shadowBlur = 16*gk*RGLOW.blur;
  rctx.fillStyle = RC.eye;
  rEyePath(rctx, sh, w, h); rctx.fill();
  rctx.shadowColor = "rgba("+RC.glowOut+","+(0.6*gk)+")"; rctx.shadowBlur = 34*gk*RGLOW.blur;
  rctx.fill(); rctx.shadowBlur = 0;
  rctx.restore();
}
var rfx = {};
function clearRfx(){
  rfx.faceX=0; rfx.faceY=0; rfx.faceRot=0; rfx.faceScale=1;
  rfx.L={x:0,y:0,w:1,h:1,rot:0,glow:1,alpha:1,bT:0,bB:0};
  rfx.R={x:0,y:0,w:1,h:1,rot:0,glow:1,alpha:1,bT:0,bB:0};
}
clearRfx();
function rBoth(fn){ fn(rfx.L); fn(rfx.R); }
var RMOT = {
  shake:   function(t){ rfx.faceX = Math.sin(t*46)*0.9; },
  shiver:  function(t){ rfx.faceX = Math.sin(t*70)*0.5; rfx.faceY = Math.cos(t*63)*0.4; },
  bounce:  function(t){ rfx.faceY = -Math.abs(Math.sin(t*7))*1.4; },
  nod:     function(t){ rfx.faceY = Math.sin(t*7)*1.6; },
  pulse:   function(t){ var g=1+Math.sin(t*9)*0.55; rBoth(function(e){ e.glow=g; }); },
  glitch:  function(t){ if (Math.random()<0.3){ rfx.L.x=(Math.random()-0.5)*0.4; rfx.R.x=rfx.L.x;
                        rfx.L.alpha=Math.random()<0.4?0.25:1; rfx.R.alpha=rfx.L.alpha; } },
  scan:    function(t){ var s=Math.sin(t*3.1); rBoth(function(e){ e.x=s*0.40; }); },
  drift:   function(t){ rBoth(function(e){ e.x=Math.sin(t*0.7)*0.28; e.y=Math.cos(t*0.5)*0.13; }); },
  talk:    function(t){ var m=0.5+Math.sin(t*15)*0.5, n2=0.5+Math.sin(t*15+1.1)*0.5;
                        rfx.L.h=0.88+m*0.22; rfx.L.bB=m*0.16; rfx.R.h=0.88+n2*0.22; rfx.R.bB=n2*0.16; },
  breathe: function(t){ var s=1+Math.sin(t*2.2)*0.05; rBoth(function(e){ e.h=s; }); },
  flicker: function(t){ var f=Math.random()<0.12?0.2:1; rBoth(function(e){ e.glow=f; }); }
};
var SHARP = {r0:0.02,r1:0.02,r2:0.02,r3:0.02}, SOFT = {r0:0.42,r1:0.42,r2:0.42,r3:0.42};
/* the expressions the product actually needs */
var RX = {
  idle:        { p:{} },
  greet:       { p:{bT:-0.24,c0y:-0.14,c1y:-0.14,h:1.12}, ms:420 },
  hover:       { p:{bT:-0.20,c0y:-0.12,c1y:-0.12,h:1.10,glow:1.4} },
  happy:       { p:{h:0.78,bB:0.40,r0:0.30,r1:0.30}, m:"bounce", ms:1600 },
  thinking:    { p:{x:-0.32,y:-0.24,h:0.86,bT:-0.10,c0y:-0.10}, pr:{x:-0.32,y:-0.24,h:0.72,bT:0.26,c0y:0.12} },
  talking:     { p:{h:0.95}, m:"talk" },
  smug:        { p:{h:0.50,bT:0.22,bB:0.30,r0:0.30,r1:0.30}, ms:1500 },
  skeptical:   { p:{h:0.42,bT:0.28,bB:0.18}, pr:{h:1.08,bT:-0.08,c0y:-0.08}, ms:1600 },
  bored:       { p:{h:0.52,bT:0.34,c0y:0.14,c1y:0.06,glow:0.75}, pr:{h:0.58,bT:0.26,c1y:0.10}, m:"drift" },
  alert:       { p:{w:1.14,h:1.20,bT:-0.12,glow:1.8}, m:"pulse", ms:1800 },
  angry:       { p:{c1y:0.34,bT:0.10,r1:0.01,r0:0.24,h:0.90,glow:1.2}, m:"shake", ms:1800 },
  lost:        { p:{h:0.35,bT:0.32,y:0.10,glow:0.25}, m:"flicker", ms:2200 },
  back:        { p:{h:1.12,bB:0.16,glow:1.7}, m:"pulse", ms:1800 },
  sleep:       { p:{h:0.14,bB:0.40,glow:0.35}, m:"breathe" },
  scanning:    { p:Object.assign({h:0.30},SOFT), m:"scan" },
  surprised:   { p:{w:1.18,h:1.30,bT:-0.14,bB:-0.14,glow:1.4}, ms:1200 }
};
/* struck glass, one voice per expression */
var RSCALE=[130.81,155.56,174.61,196.00,233.08,261.63,311.13,349.23,392.00,466.16,
            523.25,622.25,698.46,783.99,932.33,1046.50,1244.51];
var RSND = {
  greet:{n:[13,15],sp:0.05,len:0.08,vol:0.7,cut:8000},
  hover:{n:[12],sp:0,len:0.05,vol:0.35,cut:7000},
  wake:{n:[8,12,15],sp:0.07,len:0.3,vol:0.85,cut:7500},
  sleepnow:{n:[8,6,4],sp:0.16,len:0.5,vol:0.5,cut:1600},
  thinking:{n:[8,10],sp:0.16,len:0.35,vol:0.55,cut:4000},
  talking:{n:[10,11],sp:0.08,len:0.14,vol:0.4,cut:5000},
  smug:{n:[9,11],sp:0.11,len:0.3,vol:0.6,cut:5000},
  skeptical:{n:[7,8],sp:0.12,len:0.22,vol:0.6,cut:3000,det:-5},
  happy:{n:[10,12,14],sp:0.07,len:0.4,vol:0.8,cut:7000},
  alert:{n:[13,13],sp:0.13,len:0.15,vol:0.8,cut:8200},
  angry:{n:[2,1],sp:0.05,len:0.3,vol:0.95,cut:1200,body:true},
  lost:{n:[8,5,2],sp:0.13,len:0.6,vol:0.7,cut:1300,body:true,det:-16},
  back:{n:[5,10,14],sp:0.08,len:0.45,vol:0.85,cut:7200},
  blink:{n:[12],sp:0,len:0.02,vol:0.25,cut:7000}
};
var RAC=null, RMASTER=null, RVERB=null;
function rAudio(){
  if (!RAC){ RAC = new (window.AudioContext||window.webkitAudioContext)();
    RMASTER = RAC.createGain(); RMASTER.gain.value = 0.42; RMASTER.connect(RAC.destination); }
  if (RAC.state === "suspended") RAC.resume();
  return RAC;
}
function rVerb(){
  if (RVERB) return RVERB;
  var c=rAudio(), len=Math.floor(c.sampleRate*1.4), buf=c.createBuffer(2,len,c.sampleRate);
  for (var ch=0;ch<2;ch++){ var d=buf.getChannelData(ch);
    for (var i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6); }
  var cv2=c.createConvolver(); cv2.buffer=buf;
  var g=c.createGain(); g.gain.value=0.3; cv2.connect(g); g.connect(RMASTER);
  RVERB=cv2; return RVERB;
}
function rTone(o){
  var c=rAudio(), t0=c.currentTime+(o.delay||0);
  var osc=c.createOscillator(), g=c.createGain(), f=c.createBiquadFilter();
  osc.type="sine"; osc.frequency.setValueAtTime(o.f,t0);
  f.type="lowpass"; f.frequency.setValueAtTime(o.cut||4200,t0);
  g.gain.setValueAtTime(0.0001,t0);
  g.gain.exponentialRampToValueAtTime(o.gain||0.16,t0+(o.atk||0.006));
  g.gain.exponentialRampToValueAtTime(0.0001,t0+(o.dur||0.4));
  osc.connect(f); f.connect(g); g.connect(RMASTER); g.connect(rVerb());
  osc.start(t0); osc.stop(t0+(o.dur||0.4)+0.05);
}
function rPlaySound(key){
  if (!robotSound) return;
  var s = RSND[key]; if (!s) return;
  if (typeof talking !== "undefined" && talking && key !== "blink" && key !== "hover") vDuck(420);
  try {
    var tail = 0.34 + (s.len||0.2)*1.5, det = s.det||0;
    s.n.forEach(function(step,k){
      var f = RSCALE[Math.max(0,Math.min(RSCALE.length-1,step))] * Math.pow(2,det/1200);
      rTone({ f:f, dur:tail, gain:0.17*(s.vol||1), cut:s.cut||5200, delay:k*(s.sp===undefined?0.07:s.sp) });
      rTone({ f:f*2.01, dur:tail*0.55, gain:0.055*(s.vol||1), cut:(s.cut||5200)*1.2, delay:k*(s.sp===undefined?0.07:s.sp) });
      if (s.body) rTone({ f:f*0.5, dur:tail*0.8, gain:0.09*(s.vol||1), cut:1200, delay:k*(s.sp===undefined?0.07:s.sp) });
    });
  } catch(e){}
}
/* ---- his voice ------------------------------------------------------------
   One blip per spoken letter. No recordings: a tone, a pitch envelope across
   the sentence, and a filter. VBASE is who he is - small, round and soft.
   VMOOD bends that per expression, which is what stops him sounding like a
   tone generator: he sounds the way he looks. */
var VBASE = {
  base:560,        /* centre of his register, Hz - small creature, not machine */
  wave:"triangle", /* round and soft; only odd harmonics, and few of them */
  vowel:5.0,       /* semitones up on a vowel */
  cons:-2.0,       /* and down on a consonant */
  drift:-2.2,      /* pitch sags this far across a sentence */
  jitter:0.7,      /* deterministic wobble, semitones */
  fall:-4.5,       /* extra fall into a full stop */
  rise:7.0,        /* extra rise into a question mark */
  bounce:0,        /* alternate letters skip up and down by this much */
  glide:0.95,      /* each blip slides down to this much of its own pitch */
  blip:0.032,      /* seconds - short, so it reads as a syllable not a note */
  atk:0.004,       /* soft enough that there is no click */
  rel:0.038,
  cut:4.2,         /* lowpass, at this multiple of the pitch */
  q:2.2,           /* barely resonant; more than this and he turns nasal */
  gain:0.05,
  sub:0.22,        /* a touch of octave-down body */
  rate:30,         /* ms per letter */
  hesitate:0,      /* every Nth letter gets an extra beat */
  onset:2.0,       /* he starts this far low and lifts in, like drawing breath */
  onsetLen:3,
  tail:1.9,        /* the last few letters take this much longer */
  vary:0.8         /* small transpose per sentence, from the sentence itself */
};
/* Each expression, as a set of differences from VBASE. */
var VMOOD = {
  talking:   {},
  happy:     {mul:1.12, vowel:7.0, drift:0.6,  jitter:1.0, bounce:1.5, blip:0.030, cut:5.2, rate:26},
  angry:     {mul:0.72, vowel:2.5, cons:-1.5,  drift:-1.0, jitter:0.35, blip:0.026, wave:"sawtooth",
              cut:2.6, q:6, rate:22, gain:0.058, glide:0.88},
  bored:     {mul:0.82, vowel:1.5, cons:-1.0,  drift:-1.2, jitter:0.25, blip:0.042, wave:"sine",
              cut:2.0, rate:44, gain:0.042, onset:0.8},
  skeptical: {mul:0.95, vowel:0.8, cons:-0.8,  drift:-0.3, jitter:0.2,  blip:0.020, wave:"square",
              cut:3.4, rel:0.018, rate:30, glide:0.99},
  surprised: {mul:1.30, vowel:6.0, drift:1.5,  jitter:1.2, blip:0.022, cut:6.0, rate:20, tail:1.2},
  thinking:  {mul:0.94, vowel:3.5, cons:-2.5,  drift:-1.0, jitter:0.9,  blip:0.038, wave:"sine",
              cut:2.8, rate:52, hesitate:4},
  smug:      {mul:1.06, vowel:4.0, cons:-1.8,  drift:-4.0, jitter:0.5,  blip:0.036, cut:3.8, rate:33},
  alert:     {mul:1.18, vowel:5.5, cons:-1.0,  drift:0.4,  jitter:0.5,  blip:0.024, wave:"square",
              cut:5.5, rate:22},
  lost:      {mul:0.70, vowel:2.0, cons:-2.0,  drift:-4.0, jitter:0.45, blip:0.046, wave:"sine",
              cut:1.8, rate:48, gain:0.04, onset:0.6},
  back:      {mul:1.08, vowel:6.0, drift:2.4,  jitter:0.8, blip:0.040, cut:3.6, rate:34}
};
var VCACHE = {};
function vVoice(mood){
  if (VCACHE[mood]) return VCACHE[mood];
  var m = VMOOD[mood] || VMOOD.talking, v = {}, k;
  for (k in VBASE) v[k] = VBASE[k];
  for (k in m) if (k !== "mul") v[k] = m[k];
  v.base = VBASE.base * (m.mul || 1);
  VCACHE[mood] = v;
  return v;
}
var VOWELS = "aeiouy";

/* Seeded from the text, so the same sentence sounds the same every time. */
function vSeed(str){
  var h = 1779033703 ^ str.length;
  for (var i = 0; i < str.length; i++){
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function(){
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
function vKind(ch){
  var c = ch.toLowerCase();
  if (VOWELS.indexOf(c) >= 0) return 1;
  if ((c >= "a" && c <= "z") || (c >= "0" && c <= "9")) return 2;
  return 0;                                   /* spaces and punctuation are silent */
}

/* The whole utterance worked out up front: one entry per character, null where
   nothing is spoken. Pure, so it can be compared or rendered offline. */
function voicePlan(text, v){
  v = v || vVoice("talking");
  var rnd = vSeed(text), plan = [], parts = [], i, start = 0;
  for (i = 0; i < text.length; i++)
    if (".!?".indexOf(text.charAt(i)) >= 0){ parts.push({a:start, b:i, mark:text.charAt(i)}); start = i + 1; }
  if (start < text.length) parts.push({a:start, b:text.length - 1, mark:""});
  parts.forEach(function(s){
    /* every sentence sits a fraction differently, decided by its own words */
    s.tone = (vSeed(text.slice(s.a, s.b + 1))() - 0.5) * 2 * v.vary;
    s.said = 0;
  });
  var seg = 0;
  for (i = 0; i < text.length; i++){
    var r = rnd();                            /* drawn for every character, spoken or not */
    while (seg < parts.length - 1 && i > parts[seg].b) seg++;
    var kind = vKind(text.charAt(i));
    if (!kind){ plan.push(null); continue; }
    var s = parts[seg] || {a:0, b:text.length - 1, mark:"", tone:0, said:0};
    var span = Math.max(1, s.b - s.a);
    var p = Math.min(1, Math.max(0, (i - s.a) / span));
    var semis = (kind === 1 ? v.vowel : v.cons) + (r - 0.5) * 2 * v.jitter + s.tone;
    var tail = Math.max(0, (p - 0.7) / 0.3);  /* the last third carries the sentence's shape */
    if (s.mark === "?") semis += v.drift * p * (1 - tail) + v.rise * tail;   /* a question does not sag */
    else semis += v.drift * p + (s.mark ? v.fall * tail : 0);
    if (s.said < v.onsetLen) semis -= v.onset * (1 - s.said / v.onsetLen);   /* lifting in */
    if (v.bounce) semis += (s.said % 2 ? -v.bounce : v.bounce);
    s.said++;
    var f = v.base * Math.pow(2, semis / 12);
    plan.push({ f:f, cut:Math.max(400, f * v.cut), gain:v.gain * (kind === 1 ? 1 : 0.78) });
  }
  return plan;
}

/* The chain. Live playback and an offline render run the same code. */
function vNode(ctx, dest, n, when, v){
  v = v || vVoice("talking");
  var osc = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  osc.type = v.wave;
  osc.frequency.setValueAtTime(n.f, when);
  osc.frequency.exponentialRampToValueAtTime(n.f * v.glide, when + v.blip);
  f.type = "lowpass"; f.Q.value = v.q; f.frequency.setValueAtTime(n.cut, when);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(n.gain, when + v.atk);
  g.gain.exponentialRampToValueAtTime(0.0001, when + v.blip + v.rel);
  osc.connect(f); f.connect(g); g.connect(dest);
  osc.start(when); osc.stop(when + v.blip + v.rel + 0.02);
  if (v.sub){
    var o2 = ctx.createOscillator(), g2 = ctx.createGain();
    o2.type = "sine"; o2.frequency.setValueAtTime(n.f / 2, when);
    g2.gain.setValueAtTime(0.0001, when);
    g2.gain.exponentialRampToValueAtTime(n.gain * v.sub, when + v.atk);
    g2.gain.exponentialRampToValueAtTime(0.0001, when + v.blip + v.rel);
    o2.connect(g2); g2.connect(dest);
    o2.start(when); o2.stop(when + v.blip + v.rel + 0.02);
  }
}

/* His voice has its own bus, so a notification can duck it instead of
   talking over the top of it. */
var RVOICE = null;
function vBus(){
  rAudio();
  if (!RVOICE){ RVOICE = RAC.createGain(); RVOICE.gain.value = 1; RVOICE.connect(RMASTER); }
  return RVOICE;
}
function vDuck(ms){
  if (!RVOICE || !RAC) return;
  var t = RAC.currentTime, back = t + (ms || 420) / 1000;
  try {
    RVOICE.gain.cancelScheduledValues(t);
    RVOICE.gain.setValueAtTime(RVOICE.gain.value, t);
    RVOICE.gain.linearRampToValueAtTime(0.2, t + 0.05);
    RVOICE.gain.linearRampToValueAtTime(1, back);
  } catch(e){}
}
function vOn(){ return robotSound && robotVoice; }
var vNow = null;                              /* the voice of the sentence in progress */
function vSpeak(n){
  if (!n || !vOn()) return;
  try { vNode(RAC, vBus(), n, RAC.currentTime, vNow || vVoice("talking")); } catch(e){}
}

/* What he sounds like depends on what he is feeling about this sentence. */
function vMoodFor(text, forced){
  if (forced && VMOOD[forced]) return forced;
  if (typeof repeatMode !== "undefined" && repeatMode) return "skeptical";
  var t = (text || "").replace(/\s+$/, ""), last = t.charAt(t.length - 1);
  if (last === "?") return "thinking";
  if (last === "!") return "surprised";
  if (typeof JUNK !== "undefined" && JUNK.indexOf(text) >= 0) return "bored";
  return vSeed(t)() < 0.3 ? "smug" : "talking";
}

/* A sample, so turning the voice on tells you what you just turned on. */
function vDemo(text, mood){
  if (!vOn()) return;
  try {
    var v = vVoice(mood || "happy"), plan = voicePlan(text, v);
    var t = rAudio().currentTime + 0.06, i, ch;
    for (i = 0; i < plan.length; i++){
      if (plan[i]) vNode(RAC, vBus(), plan[i], t, v);
      ch = text.charAt(i);
      t += ".!?".indexOf(ch) >= 0 ? 0.26 : ch === "," ? 0.13 : v.rate / 1000;
    }
  } catch(e){}
}

/* expression playback */
var rMotion=null, rMotionT=0, rBusyUntil=0, rHold=null;
function robot(name, sound){
  var x = RX[name]; if (!x) return;
  rpose(x.p, x.pr);
  rMotion = x.m ? RMOT[x.m] : null; rMotionT = 0;
  rBusyUntil = Date.now() + (x.ms || 1600);
  if (sound !== false) rPlaySound(RSND[name] ? name : null);
}
/* The mood's face, with the talking mouth over the top of it, so he looks
   the way he sounds for the whole sentence. */
function robotTalk(mood){
  var x = RX[mood] || RX.talking;
  rpose(x.p, x.pr);
  rMotion = RMOT.talk; rMotionT = 0;
}
function robotHold(name){ rHold = name; robot(name); }
function robotRelease(){ rHold = null; rBusyUntil = 0; }

/* idle life: saccades, blinks, boredom */
var rBlinkIn = 2.6, rSacIn = 1.5, rIdle = {x:0,y:0}, rBreath = 0, rIdleT = 0;
var rBlinkTimer = null;
function rBlink(dbl){
  var sL=rtgt.L.h, sR=rtgt.R.h; blinkFast = true;
  rtgt.L.h = 0.05; rtgt.R.h = 0.05;
  rPlaySound("blink");
  clearTimeout(rBlinkTimer);
  rBlinkTimer = setTimeout(function(){
    rtgt.L.h = sL; rtgt.R.h = sR;
    setTimeout(function(){ blinkFast = false; }, 30);
    if (dbl) setTimeout(function(){ rBlink(false); }, 150);
  }, 95);
}
