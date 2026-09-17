/* ===========================================================================
   NIT, THE ROBOT
   Lives in the bottom-left corner. At rest he stays put and follows you with
   his eyes only. He delivers every message the app has to say. Click him and
   he comes off the wall, travels to whatever you point at and explains it.
   Click him again and he goes home.
   Every frame is drawn from numbers - four movable corners and four bowable
   edges per eye. Nothing here is an image.
   =========================================================================== */
var rcv, rctx, rbox, bubEl, RDPR = Math.min(2.5, window.devicePixelRatio || 1);
var free = false, hot = false, mx = -400, my = -400, lastMoveAt = 0;
var homing = false, hlEl = null, glanceUntil = 0, glance = null;
var bubWant = false, bubBy = 0;
var pos = { x:0, y:0, vx:0, vy:0 };
var robotSound = localStorage.getItem("nit.rsnd") !== "0";
var robotVoice = localStorage.getItem("nit.rvoice") !== "0";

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
function rstep(dt){
  ["L","R"].forEach(function(e){
    for (var i=0;i<RKEYS.length;i++){
      var k=RKEYS[i], T=rtw[e][k], to=rtgt[e][k];
      if (to !== T.last){
        T.from = rcur[e][k]; T.t = 0; T.last = to;
        T.dur = (k==="h" && blinkFast) ? 0.09 : (GAZEK[k] ? 0.24 : 0.28);
      }
      if (T.t >= T.dur){ rcur[e][k] = to; continue; }
      T.t += dt;
      var p = Math.min(1, T.t/T.dur);
      rcur[e][k] = T.from + (to - T.from) * (GAZEK[k] ? easeOutCubic(p) : easeOutBack(p));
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
function rDrawEye(e, cx, cy, bw, bh, o){
  var w=bw*e.w*o.w, h=bh*e.h*o.h, glow=e.glow*o.glow;
  if (w<0.4 || h<0.4) return;
  rctx.save();
  rctx.translate(cx+(e.x+o.x)*bw, cy+(e.y+o.y)*bh);
  rctx.rotate((e.rot+o.rot)*Math.PI/180);
  rctx.globalAlpha = Math.max(0, Math.min(1, e.alpha*o.alpha));
  var sh = Object.assign({}, e); sh.bT += o.bT; sh.bB += o.bB;
  var gk = glow * RC.glow;
  rctx.shadowColor = "rgba("+RC.glowIn+","+(0.9*gk)+")"; rctx.shadowBlur = 16*gk;
  rctx.fillStyle = RC.eye;
  rEyePath(rctx, sh, w, h); rctx.fill();
  rctx.shadowColor = "rgba("+RC.glowOut+","+(0.6*gk)+")"; rctx.shadowBlur = 34*gk;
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
  if (talking && key !== "blink" && key !== "hover") vDuck(420);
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
  if (repeatMode) return "skeptical";
  var t = (text || "").replace(/\s+$/, ""), last = t.charAt(t.length - 1);
  if (last === "?") return "thinking";
  if (last === "!") return "surprised";
  if (JUNK.indexOf(text) >= 0) return "bored";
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

/* A look toward something that just happened. Eyes only: he stays home. */
function robotGlanceAt(rect){
  if (!rect || !rect.width) return;
  glance = { x: rect.left + rect.width/2, y: rect.top + rect.height/2 };
  glanceUntil = Date.now() + 1900;
}
/* A message has just gone up beside him, so he looks at what he handed over. */
function robotSpeaks(kind){
  if (!rbox || free) return;
  var box = document.getElementById("nmsgs");
  if (box) robotGlanceAt(box.getBoundingClientRect());
  robot(kind === "bad" ? "alert" : kind === "warn" ? "skeptical"
      : kind === "good" ? "happy" : kind === "sys" ? "scanning" : "talking", false);
}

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
function rIdleStep(dt){
  rBreath += dt;
  rBlinkIn -= dt;
  if (rBlinkIn <= 0){ rBlinkIn = 2.4 + Math.random()*4.2; rBlink(Math.random()<0.16); }
  /* an expression can be playing and he can still be looking at the cause */
  var glancing = glance && Date.now() < glanceUntil;
  if (!glancing && (Date.now() < rBusyUntil || rHold)) return;
  rIdleT += dt;
  var r = rbox.getBoundingClientRect();
  var ex = r.left + r.width/2, ey = r.top + r.height/2;
  var px = glancing ? glance.x : mx, py = glancing ? glance.y : my;
  var dx = px - ex, dy = py - ey;
  var far = Math.hypot(dx, dy);
  var gx = 0.5, gy = 0.5;
  if (far > 4 && (glancing || Date.now() - lastMoveAt < 6000)){
    gx = 0.5 + Math.max(-0.5, Math.min(0.5, dx / 900));
    gy = 0.5 + Math.max(-0.5, Math.min(0.5, dy / 700));
    rIdleT = 0;
  } else {
    rSacIn -= dt;
    if (rSacIn <= 0){ rSacIn = 1.2+Math.random()*2.8; rIdle.x=(Math.random()-0.5)*0.5; rIdle.y=(Math.random()-0.5)*0.3; }
    gx = 0.5 + rIdle.x; gy = 0.5 + rIdle.y;
  }
  rtgt.L.x = (gx-0.5)*0.8; rtgt.R.x = rtgt.L.x;
  rtgt.L.y = (gy-0.5)*0.55 + Math.sin(rBreath*1.5)*0.02; rtgt.R.y = rtgt.L.y;
  if (rIdleT > 14 && !free){ robotHold("bored"); }
}

/* the frame */
var rLast = performance.now();
var rW = 0, rH = 0;
var RPAD = 40;
function rResize(){
  var r = rcv.getBoundingClientRect();                 /* the canvas, not the box */
  if (r.width < 1 || r.height < 1) return;
  RPAD = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--rpad")) || 40;
  if (Math.abs(r.width - rW) < 0.5 && Math.abs(r.height - rH) < 0.5) return;
  rW = r.width; rH = r.height;
  rcv.width = Math.round(rW*RDPR); rcv.height = Math.round(rH*RDPR);
  rctx.setTransform(RDPR,0,0,RDPR,0,0);
}
function rDraw(){
  rResize();
  var W2 = rW, H2 = rH;
  if (!W2 || !H2) return;
  rctx.clearRect(0,0,W2,H2);
  var S = Math.max(8, Math.min(W2,H2) - RPAD*2), panel = S*0.92;   /* the visible box, not the bitmap */
  rctx.save();
  rctx.translate(W2/2 + rfx.faceX*S*0.03, H2/2 + rfx.faceY*S*0.03);
  rctx.rotate(rfx.faceRot*Math.PI/180);
  rctx.scale(rfx.faceScale, rfx.faceScale);
  rctx.fillStyle = RC.body;
  rctx.shadowColor = RC.shadow; rctx.shadowBlur = 26; rctx.shadowOffsetY = 8;
  var head = reye(); head.r0=head.r1=head.r2=head.r3 = 0.58;   /* squircles read tighter */
  rEyePath(rctx, head, panel, panel); rctx.fill();
  rctx.shadowBlur = 0; rctx.shadowOffsetY = 0;
  rctx.strokeStyle = RC.edge; rctx.lineWidth = 1; rctx.stroke();
  var ew = panel*0.245, eh = panel*0.30, gap = panel*0.15;
  rDrawEye(rcur.L, -(ew/2+gap/2), 0, ew, eh, rfx.L);
  rDrawEye(rcur.R,  (ew/2+gap/2), 0, ew, eh, rfx.R);
  rctx.restore();
}
function rFrame(now){
  requestAnimationFrame(rFrame);
  var dt = Math.min(0.05, (now-rLast)/1000); rLast = now;
  rIdleStep(dt); rstep(dt);
  clearRfx();
  if (rMotion){ rMotionT += dt; rMotion(rMotionT); }
  if (free && !homing){
    /* explaining something: go and stand by it. otherwise: drift after the pointer */
    var soft = !aimRect;
    var t = soft ? followPoint() : deskPoint(), k = soft ? 3.4 : 34, damp = soft ? 4.0 : 9.5;
    pos.vx += ((t.x-pos.x)*k - pos.vx*damp)*dt;
    pos.vy += ((t.y-pos.y)*k - pos.vy*damp)*dt;
    pos.x += pos.vx*dt; pos.y += pos.vy*dt;
    var sz = rSize();
    var bx = Math.max(4, Math.min(window.innerWidth-sz-4, pos.x));
    var by = Math.max(4, Math.min(window.innerHeight-sz-4, pos.y));
    rbox.style.transform = "translate3d("+bx.toFixed(1)+"px,"+by.toFixed(1)+"px,0)";
  }
  rDraw();
  if (bubWant && !bubEl.classList.contains("on")){
    var d = deskPoint();
    if (Date.now() > bubBy || Math.hypot(pos.x - d.x, pos.y - d.y) < 50) bubEl.classList.add("on");
  }
  placeBubble();
}
function rSize(){ return rbox.offsetWidth || 48; }
/* far enough off both edges that his glow fades out rather than being cut */
function homePoint(){ return { x:18, y:window.innerHeight - rSize() - 18 }; }
function dockRobot(){
  rbox.style.transition = "transform .42s cubic-bezier(.16,1.1,.3,1)";
  var h = homePoint();
  rbox.style.transform = "translate3d("+h.x+"px,"+h.y+"px,0)";
  pos.x = h.x; pos.y = h.y; pos.vx = 0; pos.vy = 0;
  setTimeout(function(){ rbox.style.transition = ""; }, 460);
}
/* Where he should stand to explain aimRect: beside it, never over it. */
function deskPoint(){
  var sz = rSize(), gap = 15, m = 6, W = window.innerWidth, H = window.innerHeight;
  if (!aimRect) return homePoint();
  var r = aimRect, cy = r.top + r.height/2 - sz/2, cx = r.left + r.width/2 - sz/2;
  var cands = [ {x:r.left - gap - sz, y:cy}, {x:r.right + gap, y:cy},
                {x:cx, y:r.bottom + gap},    {x:cx, y:r.top - gap - sz} ];
  for (var i=0;i<cands.length;i++){
    var c = cands[i];
    if (c.x >= m && c.y >= m && c.x + sz <= W - m && c.y + sz <= H - m) return c;
  }
  /* nothing fits outright: take the roomiest side and clamp into view */
  var room = [r.left, W - r.right, H - r.bottom, r.top];
  var pick = room.indexOf(Math.max.apply(null, room)), c2 = cands[pick];
  return { x: Math.max(m, Math.min(W - m - sz, c2.x)), y: Math.max(m, Math.min(H - m - sz, c2.y)) };
}

/* At rest in Ask Nit he does not chase the pointer. He notices it, looks for a
   beat, then drifts over, and keeps his distance once he is there. */
var fol = {x:0, y:0, armed:0, set:false};
var FOL_FAR = 135, FOL_WAIT = 700, FOL_GAP = 78, FOL_CREEP = 0.012;
function followPoint(){
  var sz = rSize(), m = 10, W = window.innerWidth, H = window.innerHeight, now = Date.now();
  if (!fol.set){ fol.x = pos.x; fol.y = pos.y; fol.set = true; }
  if (mx < 0 || my < 0) return { x: fol.x, y: fol.y };       /* pointer not seen yet */
  /* below and right of the pointer, flipped when there is no room, never under it */
  var wx = mx + FOL_GAP - sz/2, wy = my + FOL_GAP - sz/2;
  if (wx + sz > W - m) wx = mx - FOL_GAP - sz/2;
  if (wy + sz > H - m) wy = my - FOL_GAP - sz/2;
  wx = Math.max(m, Math.min(W - sz - m, wx));
  wy = Math.max(m, Math.min(H - sz - m, wy));
  if (Math.hypot(wx - fol.x, wy - fol.y) > FOL_FAR){
    /* the pointer has genuinely gone somewhere: look at it first, then follow */
    if (!fol.armed) fol.armed = now + FOL_WAIT + Math.random() * 500;
    else if (now > fol.armed){ fol.x = wx; fol.y = wy; fol.armed = 0; }
  } else {
    fol.armed = 0;
    fol.x += (wx - fol.x) * FOL_CREEP;        /* always drifting, never arriving */
    fol.y += (wy - fol.y) * FOL_CREEP;
  }
  return { x: fol.x, y: fol.y };
}

/* ---- becoming alive ---- */
function highlight(el){
  if (hlEl === el) return;
  if (hlEl) hlEl.removeAttribute("data-nit");
  hlEl = (el && el.setAttribute && el.tagName !== "BODY" && el.tagName !== "HTML") ? el : null;
  if (hlEl) hlEl.setAttribute("data-nit", "1");
}
function setAskNit(on){
  free = on;
  localStorage.setItem("nit.asknit", on ? "1" : "0");
  rbox.classList.toggle("free", on);
  document.body.classList.toggle("asknit", on);
  homing = false;
  setTimeout(rResize, 320);                 /* after the size transition */
  if (on){
    rAudio(); robotRelease(); rbox.style.transition = "";
    aimRect = null; pos.vx = 0; pos.vy = 0; fol.set = false; fol.armed = 0;
    rPlaySound("wake"); robot("surprised", false);
    setTimeout(function(){
      say("Right. I'm up.", "Point at anything and I will explain it.", "Anything at all. Borders. Gaps. I have no standards. Click me again when you want me back in the corner.", "happy");
      spokeFor = "hello";
    }, 420);
  } else {
    /* everything clears, then he walks home rather than jumping */
    hush(); robotRelease(); highlight(null); aimRect = null;
    rPlaySound("sleepnow");
    homing = true;
    dockRobot(); robot("idle", false);
    setTimeout(function(){ homing = false; }, 480);
  }
}

/* ---- what he says ---- */
var OPENERS = ["Oh, that one.","Right, you clicked that.","Bold choice.","Ah yes. That.","Sure, I'll explain.","Buckle up.","Fine. Listen.","You point, I talk. Deal.","Classic.","Of course you'd hover that.","Riveting.","Here we go."];
var REPEATS = ["Again? Alright.","Second time. Taking notes?","We have been here before.","You really like this one.","Deja vu for both of us.","Still fuzzy on this, huh."];
var IDLES = ["Point at something. I don't do small talk.","I could be doing literally nothing else. Oh wait.","Hover a thing. Any thing.","I'm not judging. I am, a bit.","Still here. Still small.","This is my whole job, by the way."];
var spokeFor = null, typeTimer = null, talking = false, thinking = false, thinkTimer = null;
var seenCount = {}, aimRect = null, repeatMode = false;

function boxOverlap(a, b, pad){
  pad = pad || 0;
  var w = Math.min(a.right, b.right + pad) - Math.max(a.left, b.left - pad);
  var h = Math.min(a.bottom, b.bottom + pad) - Math.max(a.top, b.top - pad);
  return (w > 0 && h > 0) ? w * h : 0;
}
/* Four sides of Nit, scored on how much they cover the thing he is talking
   about, how much they cover him, and how far they had to be shoved on
   screen. The tail then goes on whichever edge of the bubble faces him. */
function placeBubble(){
  if (!bubEl.classList.contains("on")) return;
  var r = rbox.getBoundingClientRect();
  var w = bubEl.offsetWidth, h = bubEl.offsetHeight;
  var W = window.innerWidth, H = window.innerHeight, m = 10, gap = 13;
  var rx = r.left + r.width/2, ry = r.top + r.height/2;
  var places = [
    {tail:"bottom", left:rx - w/2,      top:r.top - gap - h},
    {tail:"top",    left:rx - w/2,      top:r.bottom + gap},
    {tail:"left",   left:r.right + gap, top:ry - h/2},
    {tail:"right",  left:r.left - gap - w, top:ry - h/2}
  ];
  var best = null;
  places.forEach(function(p){
    var left = Math.max(m, Math.min(W - m - w, p.left));
    var top  = Math.max(m, Math.min(H - m - h, p.top));
    var box = {left:left, top:top, right:left + w, bottom:top + h};
    var score = Math.abs(p.left - left) + Math.abs(p.top - top) + boxOverlap(box, r, 0) * 0.05
              + (aimRect && boxOverlap(box, aimRect, 8) ? 1e6 + boxOverlap(box, aimRect, 8) : 0);
    if (!best || score < best.score) best = {left:left, top:top, tail:p.tail, score:score};
  });
  bubEl.className = bubEl.className.replace(/\bt-\w+/g, "").trim() + " t-" + best.tail;
  if (best.tail === "top" || best.tail === "bottom")
    bubEl.style.setProperty("--tx", Math.max(14, Math.min(w - 26, rx - best.left - 6)) + "px");
  else
    bubEl.style.setProperty("--ty", Math.max(14, Math.min(h - 26, ry - best.top - 6)) + "px");
  bubEl.style.left = best.left + "px"; bubEl.style.top = best.top + "px";
}
function say(roast, lead, text, mood){
  talking = true;
  var full = (lead || "") + (text || "");
  mood = vMoodFor(full, mood);
  var voiced = vOn(), v = vVoice(mood);
  var plan = voiced ? voicePlan(full, v) : null;
  vNow = v;
  robotTalk(mood);
  if (!voiced) rPlaySound("talking");        /* his voice replaces the chime */
  if (typeTimer) clearTimeout(typeTimer);
  bubEl.innerHTML = '<span class="roast"></span><span class="lead"></span><span class="body"></span><span class="caret"></span>';
  bubEl.querySelector(".roast").textContent = roast || "";
  bubWant = true; bubBy = Date.now() + 900;
  if (!free || !aimRect) bubEl.classList.add("on");
  var leadEl = bubEl.querySelector(".lead"), body = bubEl.querySelector(".body");
  var car = bubEl.querySelector(".caret");
  var L = (lead || "").length, i = 0, jump = voiced ? 1 : 2;
  var step = function(){
    i += jump;
    /* the lead fills first, then the detail under it - one continuous type */
    if (i <= L){ leadEl.textContent = lead.slice(0, i); leadEl.appendChild(car); }
    else {
      leadEl.textContent = lead || "";
      body.textContent = text.slice(0, i - L);
      body.appendChild(car);
    }
    if (plan) vSpeak(plan[i - 1]);
    placeBubble();
    if (i >= full.length){
      typeTimer = null;
      car.style.display = "none";
      talking = false; rMotion = null;
      robot(mood === "talking" ? (repeatMode ? "skeptical" : "smug") : mood, false);
      return;
    }
    var ch = full.charAt(i-1), wait = voiced ? v.rate : 17;
    if (i === L && L) wait = 300;                                  /* a beat after the lead */
    else if (ch === "." || ch === "!" || ch === "?") wait = 260;
    else if (ch === ",") wait = 130;
    else if (voiced){
      if (i > full.length - 3) wait *= v.tail;                     /* easing off at the end */
      else if (v.hesitate && i % v.hesitate === 0) wait *= 1.8;    /* he is thinking */
    }
    typeTimer = setTimeout(step, wait);
  };
  rBusyUntil = Date.now() + 600000;
  typeTimer = setTimeout(step, 40);
}
function hush(){
  talking = false; spokeFor = null; thinking = false; bubWant = false; vNow = null;
  highlight(null); aimRect = null;
  if (typeTimer){ clearTimeout(typeTimer); typeTimer = null; }
  if (thinkTimer){ clearTimeout(thinkTimer); thinkTimer = null; }
  bubEl.classList.remove("on");
  rMotion = null; rBusyUntil = 0;
  if (free) robot("idle", false);
}
var WORDBOOK = [
  [/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/, "That is an IP address.", "Four numbers that point at exactly one machine on the internet. Like a postal address, except the post office is made of light."],
  [/^AVG$/i, "Average.", "Every ping added up and divided by how many there were. Comforting, and slightly a lie, because it hides the bad moments."],
  [/^MIN$/i, "Its personal best.", "The fastest reply this one has ever given you. It will not repeat it."],
  [/^MAX$/i, "Its worst ever moment.", "The slowest reply on record. One awful second, remembered forever. Relatable."],
  [/^P95$/i, "95 out of 100 were faster than this.", "The other 5 are the ones that got you killed."],
  [/^P99$/i, "99 out of 100 were faster than this.", "This is the number that ruins boss fights."],
  [/^JITTER$/i, "How much your ping jumps about.", "A steady 200 beats a ping bouncing between 50 and 200. Games hate surprises far more than they hate slow."],
  [/^LOSS/i, "Tests that got no answer at all.", "Not slow. Just gone, as if you never asked. Above about 2% you will feel it in game."],
  [/^SPIKES/i, "Sudden jumps, in the last 10 minutes.", "Every time the ping more than doubled out of nowhere. This is the number that matches what you actually feel."],
  [/^TIMEOUTS?$/i, "Tests that ran out of patience.", "We asked, waited nearly a second, got nothing, and gave up."],
  [/^PING$/i, "The plain ping test.", "Send a tiny message, time how long the echo takes to come back. The oldest trick on the internet, still the best one."],
  [/^TCP/i, "A real connection, not just a ping.", "Instead of an echo, this opens an actual connection and times it. Slower to do, but it proves the door really opens rather than that someone is home."],
  [/^ONLINE$/i, "Answering normally.", "Replying at a speed that is normal for this particular one. Nothing to see here."],
  [/^HIGH$/i, "Answering, but slowly.", "Still replying, just slower than the limit you set for it. Not broken. Sluggish."],
  [/^UNSTABLE$/i, "Answering, and losing tests.", "Replying, but one test in twenty is vanishing. The worst kind: it looks fine and plays terribly."],
  [/^TIMEOUT$/i, "This one test got no reply.", "A single miss. Could be nothing. Could be the start of something."],
  [/^DOWN$/i, "Three misses in a row. It is gone.", "It is not being shy any more. Something between you and it has stopped working."],
  [/^LOCAL$/i, "Things inside your own home.", "If these break, no internet company on earth is to blame. It is your router, your cable or your Wi-Fi."],
  [/^INTERNET$/i, "Landmarks out on the internet.", "Famous, extremely well connected addresses, used as proof that the internet itself is working."],
  [/^STEAM$/i, "Valve's own servers.", "If these fail while the landmarks are fine, the problem is specifically between you and Steam."],
  [/^DOMESTIC$/i, "A server close to you.", "The tell-tale for trouble on the long path out rather than at home."],
  [/^ROUTE$/i, "A second way to somewhere distant.", "Kept purely so there is something to compare the first one against."],
  [/^DNS$/i, "The internet's address book.", "It turns names like steampowered.com into numbers your PC can actually reach. When it lies to you, everything else works perfectly and nothing loads."],
  [/^runtime$/i, "How long this has been running.", "Longer is better. The averages only start meaning something after a while."],
  [/^samples$/i, "How many rounds of tests have run.", "Roughly one a second, since you started. Yes, that many."],
  [/^updated$/i, "When these numbers last moved.", "If it stops climbing, the engine died and I will be very smug about it."],
  [/^link$/i, "How your PC is connected.", "Wi-Fi or a cable, and how fast the connection settled on. Wi-Fi is the single most common cause of random lag."],
  [/^steady$/i, "Close to its own normal.", "Boring. Boring is the entire goal here."],
  [/above avg/i, "Slower than its own normal.", "More than a quarter above what this one usually does. Mildly suspicious."],
  [/below avg/i, "Faster than its own normal.", "Enjoy it. It will not last."],
  [/^ms$/i, "Milliseconds.", "One thousandth of a second. You react in about 250 of them, so yes, a 300 ping is genuinely slower than you are."]
];
var JUNK = [
  "That is a border. It separates things. That is the entire job.",
  "You hovered a gap. There is nothing here. I checked.",
  "This is decorative. It has no feelings and no function.",
  "Congratulations, you found empty space. It costs nothing and does nothing.",
  "A line. Purely cosmetic. Do not think about it too hard.",
  "Nothing here. You are just moving a mouse around now.",
  "That is background. It is the thing the other things sit on.",
  "You are hovering pixels that have no opinion whatsoever."
];
function wordAtPoint(x, y){
  var r = null;
  try {
    if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(x, y);
    else if (document.caretPositionFromPoint){
      var p = document.caretPositionFromPoint(x, y);
      if (p){ r = document.createRange(); r.setStart(p.offsetNode, p.offset); }
    }
  } catch(e){ return null; }
  if (!r || !r.startContainer || r.startContainer.nodeType !== 3) return null;
  var t = r.startContainer.data || "", i = r.startOffset;
  if (!t.trim()) return null;
  var ok = /[A-Za-z0-9%.:#\/-]/;
  var a = i, b = i;
  while (a > 0 && ok.test(t[a-1])) a--;
  while (b < t.length && ok.test(t[b])) b++;
  var w = t.slice(a, b).trim();
  return w.length ? w : null;
}
function nitExplain(el, x, y){
  if (!el) return null;
  var tipEl = el.closest ? el.closest("[data-tip]") : null;
  if (tipEl) return { key: tipEl, lead: tipEl.dataset.lead || "", text: tipEl.dataset.tip, el: tipEl };

  /* the exact word under the cursor - hover any number, label or address */
  var w = wordAtPoint(x, y);
  if (w){
    for (var i = 0; i < WORDBOOK.length; i++){
      if (WORDBOOK[i][0].test(w)) return { key: "w:" + w.toLowerCase(), lead: WORDBOOK[i][1], text: WORDBOOK[i][2], el: el };
    }
    if (/^\d+ms$/i.test(w)) return { key: "w:ms", el: el, lead: "Milliseconds.", text: "One thousandth of a second. Under 60 is excellent, 60 to 150 is fine, past 250 you start losing fights you should have won." };
    if (/^\d+(\.\d+)?%$/.test(w)) return { key: "w:pct", el: el, lead: "A percentage.", text: "Usually the share of tests that failed. With lost tests, anything above about 2% is the difference between playing and suffering." };
    if (/^\d{2}:\d{2}:\d{2}$/.test(w)) return { key: "w:clock", el: el, lead: "A time, on your own clock.", text: "Useful for matching a lag moment to the exact second it happened." };
    if (/steampowered|steamcommunity|steamstatic/i.test(w)) return { key: "w:steamhost", el: el, lead: "A Steam address.", text: "A name rather than numbers, so your PC has to look it up before it can reach anything." };
  }

  /* nearest meaningful container */
  var node = el, depth = 0;
  while (node && node.classList && depth < 5){
    var cl = node.classList;
    if (cl.contains("strip") || cl.contains("spark")) return { key: "c:spark", el: node, lead: "One bar for every second.", text: "Newest on the right, oldest on the left. Tall means slow, red means nothing came back at all. A heartbeat monitor for your connection." };
    if (cl.contains("fill") || cl.contains("track")) return { key: "c:track", el: node, lead: "How close this is to counting as slow.", text: "A full bar means it has reached the limit you set for it." };
    if (cl.contains("badge")) return { key: "c:badge", el: node, lead: "The verdict for this one box.", text: "Blue is fine, amber is slow or unsteady, red means it stopped answering." };
    if (cl.contains("now")) return { key: "c:now", el: node, lead: "The ping right now.", text: "Updated every single second. This is the number you feel in game." };
    if (cl.contains("stats")) return { key: "c:stats", el: node, lead: "The numbers for this one box.", text: "Averages, best and worst, how much it jumps, and how much it loses, all since you started." };
    if (cl.contains("evts")) return { key: "c:evts", el: node, lead: "Everything that changed.", text: "Newest at the top. Click any line and I will tell you what it means." };
    if (cl.contains("card")) return { key: "c:card", el: node, lead: "One box, one address.", text: "Tested once a second, forever. That is genuinely the whole idea behind this app." };
    if (cl.contains("panel")) return { key: "c:panel", el: node, lead: "A panel.", text: "It holds things. Occasionally the things are useful." };
    if (cl.contains("rail")) return { key: "c:rail", el: node, lead: "The sidebar.", text: "It opens when you get close and closes when you leave. Click the top button if you want it to stay open." };
    node = node.parentElement; depth++;
  }
  if (!el.tagName || el.tagName === "BODY" || el.tagName === "HTML") return null;
  var j = JUNK[Math.floor(Math.random() * JUNK.length)];
  return { key: "junk", el: el, lead: j[0], text: j[1] };
}
function nitTick(){
  if (!free) return;
  var quiet = Date.now() - lastMoveAt;
  if (quiet < 340) return;
  var el = document.elementFromPoint(mx, my);
  var found = nitExplain(el, mx, my);
  if (!found){
    if (quiet > 9000 && !talking && !bubEl.classList.contains("on")){
      say("", "", IDLES[Math.floor(Math.random()*IDLES.length)], "bored"); spokeFor = "idle";
    }
    return;
  }
  if (found.key === spokeFor) return;
  spokeFor = found.key;
  var id = found.text.slice(0,24);
  seenCount[id] = (seenCount[id]||0)+1;
  repeatMode = seenCount[id] > 1;
  var roast = repeatMode ? REPEATS[Math.floor(Math.random()*REPEATS.length)] : OPENERS[Math.floor(Math.random()*OPENERS.length)];
  aimRect = null; highlight(found.el || null);
  try { if (hlEl) aimRect = hlEl.getBoundingClientRect(); } catch(e){}
  thinking = true;
  robot("thinking", false); rPlaySound("thinking");
  if (thinkTimer) clearTimeout(thinkTimer);
  thinkTimer = setTimeout(function(){ thinking = false; thinkTimer = null; say(roast, found.lead, found.text); }, 460);
}

/* ---- wiring ---- */
document.addEventListener("mousemove", function(e){
  mx = e.clientX; my = e.clientY; lastMoveAt = Date.now();
  if (!free || !spokeFor) return;
  if (spokeFor === "idle" || spokeFor === "hello"){ hush(); return; }
  var f = nitExplain(document.elementFromPoint(mx,my), mx, my);
  if (!f || f.key !== spokeFor) hush();
});
setInterval(nitTick, 180);

function initRobot(){
  rbox = $("robot"); rcv = $("rcv"); rctx = rcv.getContext("2d"); bubEl = $("mbub");
  rTheme();
  rResize(); dockRobot();
  rbox.addEventListener("mouseenter", function(){
    if (free) return;
    hot = true; rbox.classList.add("hot"); robotHold("hover"); rPlaySound("hover");
  });
  rbox.addEventListener("mouseleave", function(){
    hot = false; rbox.classList.remove("hot"); if (!free) robotRelease();
  });
  rbox.addEventListener("click", function(){ rAudio(); setAskNit(!free); });
  window.addEventListener("resize", function(){ rResize(); if (!free) dockRobot(); });
  try { new ResizeObserver(function(){ rResize(); }).observe(rbox); } catch(e){}
  requestAnimationFrame(rFrame);
  setTimeout(function(){ robot("greet"); }, 900);
  if (localStorage.getItem("nit.asknit") === "1") setTimeout(function(){ setAskNit(true); }, 1600);
}


/* Boot. Lives here so it runs after everything above is defined. */
initRobot();

/* ---- heartbeat ----
   The engine stays up for as long as this page keeps asking for data, and
   is told directly when the window goes away. */
var PAGEID = Math.random().toString(36).slice(2) + Date.now().toString(36);
function beacon(path, extra){
  var body = JSON.stringify(Object.assign({id:PAGEID}, extra || {}));
  try { if (navigator.sendBeacon && navigator.sendBeacon(path, new Blob([body], {type:"application/json"}))) return; } catch(e){}
  try { fetch(path, {method:"POST", headers:{"Content-Type":"application/json"}, body:body, keepalive:true}); } catch(e2){}
}
function tick(){
  fetch("/data.json?id=" + PAGEID + "&t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); })
    .then(function(d){ document.body.classList.remove("offline"); engineOffline(false); render(d); })
    .catch(function(){ document.body.classList.add("offline"); engineOffline(true); $("healthTxt").textContent = "ENGINE NOT RESPONDING"; });
}
window.addEventListener("pagehide", function(){ beacon("/bye"); });
document.addEventListener("visibilitychange", function(){
  beacon("/away", {hidden: document.hidden});
  if (!document.hidden) tick();          /* fresh numbers the moment you come back */
});
setInterval(tick, 1000); tick();
setInterval(function(){ if (detailKey) loadHistory(); }, 5000);
setInterval(pathPoll, 1000);
