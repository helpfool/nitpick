/* ===========================================================================
   THE DOWNLOAD PAGE
   Nit's face, full screen, watching whoever turned up. The rig - eye geometry,
   expressions, sounds, voice - is nit-core.js, shared with the dashboard. This
   file is only the room he is standing in.

   Two rules run through all of it. Everything the visitor does gets a reaction,
   and every reaction is a target that something eases toward. Nothing is ever
   assigned straight to the screen.
   =========================================================================== */

var cv = document.getElementById("face"), ctx = cv.getContext("2d");
var DPR = Math.min(1.5, window.devicePixelRatio || 1);
var W = 0, H = 0, S = 0;
var root = document.documentElement, body = document.body;

function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
function lerp(a, b, t){ return a + (b - a) * t; }
/* frame-rate independent easing: the same journey whatever the frame rate */
function ease(cur, to, rate, dt){ return cur + (to - cur) * (1 - Math.exp(-rate * dt)); }
function smooth(p){ return p * p * (3 - 2 * p); }

function resize(){
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = Math.min(W * (W < 700 ? 0.78 : 0.54), H * 0.62);
  RGLOW.blur = S / 260;                 /* the glow grows with the face */
}

/* ---------------------------------------------------------------- energy ---
   One number, 0 calm to 1 agitated, built from how fast and how erratically
   the pointer moves. It rises faster than it falls, because that is how
   agitation works, and it feeds everything below. */
var E = { v: 0, speed: 0, wob: 0, kick: 0 };
var lastPt = null, lastHead = null;

function trackPointer(x, y){
  var now = performance.now();
  if (lastPt){
    var dt = Math.max(8, now - lastPt.t) / 1000;
    var dx = x - lastPt.x, dy = y - lastPt.y, d = Math.hypot(dx, dy);
    E.speed = E.speed + (d / dt - E.speed) * 0.3;
    if (d > 2){
      var h = Math.atan2(dy, dx);
      if (lastHead !== null){
        var turn = Math.abs(((h - lastHead + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        E.wob = E.wob + (turn / Math.PI - E.wob) * 0.2;
      }
      lastHead = h;
    }
  }
  lastPt = { x: x, y: y, t: now };
}

var lastE = -1;
function stepEnergy(dt){
  E.speed *= Math.pow(0.08, dt);         /* a still pointer is a calm pointer */
  E.wob *= Math.pow(0.45, dt);
  E.kick *= Math.pow(0.30, dt);
  var raw = clamp(E.speed / 1500, 0, 1) * 0.68 + E.wob * 0.32 + E.kick;
  E.v = ease(E.v, clamp(raw, 0, 1), raw > E.v ? 1.7 : 0.40, dt);

  RTIME.k = lerp(1.35, 0.55, E.v);       /* poses settle slowly, or sharply */
  if (Math.abs(E.v - lastE) > 0.004){    /* only touch the DOM when it matters */
    root.style.setProperty("--e", E.v.toFixed(3));
    lastE = E.v;
  }
}

/* ------------------------------------------------------------------ gaze ---
   A spring, never a jump. When he is left alone the target drifts away from
   the pointer on its own slow path. */
var gz = { x: 0, y: 0, vx: 0, vy: 0 };
var px = -9999, py = -9999, lastInput = 0, awake = 1;
var lookAt = null, lookUntil = 0;

function aimFor(now){
  var ax = 0, ay = 0;
  if (lookAt){                            /* told to look at something */
    ax = clamp((lookAt.x - W / 2) / (W * 0.42), -1, 1);
    ay = clamp((lookAt.y - H / 2) / (H * 0.40), -1, 1);
  } else if (px > -9000){
    ax = clamp((px - W / 2) / (W * 0.42), -1, 1);
    ay = clamp((py - H / 2) / (H * 0.40), -1, 1);
  }
  var t = now / 1000;                     /* the wander, for when he gives up on you */
  var dx = Math.sin(t * 0.31) * 0.62 + Math.sin(t * 0.13) * 0.3;
  var dy = Math.cos(t * 0.24) * 0.34 + Math.sin(t * 0.09) * 0.14;
  return { x: lerp(ax, dx, 1 - awake), y: lerp(ay, dy, 1 - awake) };
}

/* ------------------------------------------------------------------ face ---
   The product's own expressions wherever one fits, plus the few this page
   needs that the dashboard has never had a use for. */
var FACE = {
  annoyed:    { p: { h: 0.50, bT: 0.26, c1y: 0.20, r1: 0.05, r0: 0.26, glow: 0.92 } },
  attentive:  { p: { h: 0.90, bT: -0.04, glow: 1.18 } },
  suspicious: RX.skeptical,
  bored:      RX.bored,
  happy:      RX.happy,
  surprised:  RX.surprised,
  smug:       RX.smug,
  alert:      RX.alert,
  sleepy:     RX.sleep,
  talking:    RX.talking,
  pleased:    { p: { h: 0.84, bB: 0.30, r0: 0.30, r1: 0.30, glow: 1.3 } }
};
var curFace = "annoyed", mot = null, motT = 0, motAmp = 0, motWant = 0, motUntil = 0;

function face(name, ms){
  var f = FACE[name] || RX[name]; if (!f) return;
  curFace = name;
  rpose(f.p, f.pr);
  setMotion(f.m ? RMOT[f.m] : null, ms);
}
function motion(name, ms){            /* a motion over whatever face is on */
  setMotion(RMOT[name] || null, ms || 1000);
}
/* a motion is never cut off: the old one is allowed to fade back to neutral */
function setMotion(m, ms){
  if (m){
    if (m !== mot){ mot = m; motT = 0; motAmp = 0; }
    motWant = 1;
    motUntil = ms ? performance.now() + ms : 0;
  } else {
    motWant = 0; motUntil = 0;
  }
}
/* pulls the motion's whole contribution back toward neutral, so it fades in
   and out instead of starting and stopping mid-swing */
function motAmplitude(a){
  rfx.faceX *= a; rfx.faceY *= a; rfx.faceRot *= a;
  rfx.faceScale = 1 + (rfx.faceScale - 1) * a;
  var s, e, i, K = ["x", "y", "rot", "bT", "bB"], M = ["w", "h", "glow", "alpha"];
  for (s = 0; s < 2; s++){
    e = s ? rfx.R : rfx.L;
    for (i = 0; i < K.length; i++) e[K[i]] *= a;
    for (i = 0; i < M.length; i++) e[M[i]] = 1 + (e[M[i]] - 1) * a;
  }
}

/* --------------------------------------------------------------- overlays ---
   Each one is an envelope between 0 and 1. Nothing is ever on or off. */
var sq = 0, sqWant = 0;                       /* eyes squeezed shut */
var spinT = -1, yawnT = -1, brPhase = 0;
var blinkT = -1, blinkDbl = false;
/* a lid on a sine-squared curve: it leaves and arrives at a standstill */
function blink(dbl){
  if (blinkT >= 0 && blinkT < 0.12) return;
  blinkT = 0; blinkDbl = !!dbl;
  rPlaySound("blink");
}

function overlays(now, dt){
  if (blinkT >= 0){
    blinkT += dt;
    var span = blinkDbl ? 0.56 : 0.28;
    var q = blinkT / span;
    if (q >= 1) blinkT = -1;
    else {
      var lid = Math.pow(Math.sin(q * Math.PI * (blinkDbl ? 2 : 1)), 2);
      rfx.L.h *= 1 - 0.94 * lid; rfx.R.h *= 1 - 0.94 * lid;
      rfx.L.glow *= 1 - 0.35 * lid; rfx.R.glow *= 1 - 0.35 * lid;
    }
  }
  sq = ease(sq, sqWant, 9, dt);
  if (sq > 0.002){
    var k = 1 - 0.95 * sq;
    rfx.L.h *= k; rfx.R.h *= k;
    rfx.L.bT += sq * 0.16; rfx.R.bT += sq * 0.16;
    rfx.L.glow *= 1 - 0.45 * sq; rfx.R.glow *= 1 - 0.45 * sq;
  }
  if (spinT >= 0){                            /* middle click: eyes roll round */
    spinT += dt;
    var p = spinT / 2.0;
    if (p >= 1){ spinT = -1; }
    else {
      var env = Math.sin(smooth(p) * Math.PI);           /* in and out, no edges */
      var a = smooth(p) * Math.PI * 4;
      rfx.L.rot += env * smooth(p) * 720; rfx.R.rot += env * smooth(p) * 720;
      rfx.L.x += Math.cos(a) * 0.22 * env; rfx.R.x += Math.cos(a) * 0.22 * env;
      rfx.L.y += Math.sin(a) * 0.20 * env; rfx.R.y += Math.sin(a) * 0.20 * env;
      rfx.L.glow *= 1 + env * 0.5; rfx.R.glow *= 1 + env * 0.5;
    }
  }
  if (yawnT >= 0){                            /* squeeze, stretch, settle */
    yawnT += dt;
    var q = yawnT / 2.1;
    if (q >= 1){ yawnT = -1; }
    else {
      var close = Math.sin(clamp(q / 0.42, 0, 1) * Math.PI) * (q < 0.42 ? 1 : 0);
      var open = q >= 0.38 ? Math.sin(clamp((q - 0.38) / 0.62, 0, 1) * Math.PI) : 0;
      rfx.L.h *= 1 - 0.80 * close + 0.42 * open;
      rfx.R.h *= 1 - 0.80 * close + 0.42 * open;
      rfx.L.w *= 1 + 0.10 * open; rfx.R.w *= 1 + 0.10 * open;
      rfx.faceY += (close * 1.4 - open * 1.0);
      rfx.faceScale *= 1 + open * 0.02;
    }
  }
  /* energy shows in how wide he is holding his eyes and how hot they burn */
  var wide = lerp(0.90, 1.14, E.v), hot = lerp(0.92, 1.28, E.v);
  rfx.L.h *= wide; rfx.R.h *= wide;
  rfx.L.glow *= hot; rfx.R.glow *= hot;
  brPhase += dt * lerp(1.4, 3.2, E.v);        /* and in how fast he breathes */
  var bs = 1 + Math.sin(brPhase) * lerp(0.030, 0.012, E.v);
  rfx.faceScale *= bs;
}

/* ------------------------------------------------------------- behaviour ---
   Left alone he loses interest, looks away, and eventually yawns. Anything at
   all brings him back. */
var HOVER = { seq: 0, t: 0 }, lastYawn = 0;
function behave(now, dt){
  var quiet = (now - lastInput) / 1000;

  if (HOVER.seq){
    HOVER.t += dt;
    if (HOVER.seq === 1 && HOVER.t > 0.8){ HOVER.seq = 2; HOVER.t = 0; lookAt = null; }
    else if (HOVER.seq === 2 && HOVER.t > 0.55){ HOVER.seq = 3; HOVER.t = 0; motion("nod", 1000); }
    else if (HOVER.seq === 3 && HOVER.t > 1.1){ HOVER.seq = 4; HOVER.t = 0; }
  }

  awake = ease(awake, quiet > 6 ? 0 : 1, quiet > 6 ? 0.5 : 2.6, dt);

  if (!talkingNow && !HOVER.seq){
    if (quiet > 13 && yawnT < 0 && now - lastYawn > 19000){ yawnT = 0; lastYawn = now; face("sleepy"); }
    else if (quiet > 6 && curFace !== "bored" && curFace !== "sleepy") face("bored");
    else if (quiet < 6 && (curFace === "bored" || curFace === "sleepy")) face(defaultFace());
  }
  if (motUntil && now > motUntil) motWant = 0;
  motAmp = ease(motAmp, motWant, motWant ? 5 : 3.2, dt);
  if (motAmp < 0.004 && !motWant){ mot = null; motUntil = 0; }
  if (lookUntil && now > lookUntil){ lookAt = null; lookUntil = 0; }
}
function defaultFace(){ return party ? "pleased" : "annoyed"; }

/* ------------------------------------------------------------------ talk ---
   His own voice, from the rig, at a speed that follows the room's energy. */
var talkingNow = false, sayTimer = null;
var cap = document.getElementById("cap");
function speak(text, mood){
  rAudio();
  var v = vVoice(mood || "talking");
  var plan = voicePlan(text, v), rate = v.rate * lerp(1.25, 0.72, E.v);
  vNow = v; talkingNow = true;
  face(mood || "talking");
  setMotion(RMOT.talk, 0);
  cap.textContent = text; cap.classList.add("on");
  var i = 0;
  clearTimeout(sayTimer);
  var step = function(){
    if (i >= plan.length){
      sayTimer = null; talkingNow = false; motWant = 0;
      face(defaultFace());
      setTimeout(function(){ if (!talkingNow) cap.classList.remove("on"); }, 2600);
      return;
    }
    vSpeak(plan[i]);
    var ch = text.charAt(i); i++;
    sayTimer = setTimeout(step, ".!?".indexOf(ch) >= 0 ? 260 : ch === "," ? 130 : rate);
  };
  step();
}
function keyBlip(ch){
  var v = vVoice(party ? "happy" : "skeptical");
  vNow = v;
  var semis = ((ch.charCodeAt(0) * 7) % 17) - 8;
  var f = v.base * Math.pow(2, semis / 12);
  vSpeak({ f: f, cut: Math.max(400, f * v.cut), gain: v.gain });
}

/* ----------------------------------------------------------------- input ---
   Everything routes through here, and everything bumps the energy a little. */
function poke(k){ lastInput = performance.now(); E.kick = Math.min(0.55, E.kick + (k || 0.1)); }

window.addEventListener("pointermove", function(ev){
  px = ev.clientX; py = ev.clientY;
  trackPointer(px, py);
  lastInput = performance.now();
  if (curFace === "bored" || curFace === "sleepy") face(defaultFace());
}, { passive: true });

window.addEventListener("pointerdown", function(ev){
  rAudio(); poke(0.18);
  if (ev.button === 0){ sqWant = 1; }
}, { passive: true });
window.addEventListener("pointerup", function(){ sqWant = 0; poke(0.1); }, { passive: true });
window.addEventListener("pointercancel", function(){ sqWant = 0; });

window.addEventListener("click", function(){
  poke(0.14);
  blink(false);
});
window.addEventListener("dblclick", function(){
  poke(0.22);
  blink(true);
});
window.addEventListener("contextmenu", function(ev){
  ev.preventDefault(); poke(0.25);
  face("suspicious", 2000);
  setTimeout(function(){ if (curFace === "suspicious") face(defaultFace()); }, 2100);
});
window.addEventListener("auxclick", function(ev){
  if (ev.button !== 1) return;
  ev.preventDefault(); poke(0.4);
  if (spinT < 0) spinT = 0;
  rPlaySound("scanning");
});

var dl = document.getElementById("dl");
dl.addEventListener("pointerenter", function(){
  poke(0.12);
  var r = dl.getBoundingClientRect();
  lookAt = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  lookUntil = performance.now() + 900;
  HOVER.seq = 1; HOVER.t = 0;
  face("attentive");
  rPlaySound("hover");
});
dl.addEventListener("pointerleave", function(){
  HOVER.seq = 0; lookAt = null; lookUntil = 0;
  if (!talkingNow) face(defaultFace());
});

/* ---- keyboard, and the two things worth finding ---- */
var typed = "", KON = "ArrowUp,ArrowUp,ArrowDown,ArrowDown,ArrowLeft,ArrowRight,ArrowLeft,ArrowRight,b,a";
var konBuf = [], party = false;
window.addEventListener("keydown", function(ev){
  rAudio(); poke(0.16);
  konBuf.push(ev.key.length === 1 ? ev.key.toLowerCase() : ev.key);
  if (konBuf.length > 10) konBuf.shift();
  if (konBuf.join(",") === KON){ konBuf = []; goParty(); return; }

  if (ev.key.length === 1 && /[a-z0-9]/i.test(ev.key)){
    typed = (typed + ev.key.toLowerCase()).slice(-8);
    if (!talkingNow) keyBlip(ev.key);
    if (typed.slice(-3) === "nit"){ typed = ""; sayName(); return; }
  }
  if (talkingNow) return;
  face(ev.key === "Escape" ? "suspicious" : "surprised", 700);
  setTimeout(function(){ if (!talkingNow && !HOVER.seq) face(defaultFace()); }, 750);
});

function sayName(){
  speak("That is my name. You typed it. I am not impressed, but I noticed.", "smug");
}
function goParty(){
  if (party) return;
  party = true;
  body.classList.add("party");
  speak("Oh, you are one of those. Fine. Have the colours.", "happy");
  setTimeout(function(){ motion("bounce", 2600); }, 400);
}
/* party colours: one slow hue sweep, about half a minute round */
function hueTriple(h, s, l){
  var a = s * Math.min(l, 1 - l);
  function f(n){
    var k = (n + h * 12) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(Math.min(k - 3, 9 - k), 1))));
  }
  return f(0) + "," + f(8) + "," + f(4);
}

window.addEventListener("resize", resize);
window.addEventListener("blur", function(){ sqWant = 0; });

/* ----------------------------------------------------------------- frame ---*/
var last = performance.now(), baseEye = "", baseIn = "", baseOut = "";
function draw(){
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2 + rfx.faceX * S * 0.02, H / 2 + rfx.faceY * S * 0.02);
  ctx.rotate(rfx.faceRot * Math.PI / 180);
  ctx.scale(rfx.faceScale, rfx.faceScale);
  var head = reye(); head.r0 = head.r1 = head.r2 = head.r3 = 0.58;
  ctx.fillStyle = RC.body;
  rEyePath(ctx, head, S, S); ctx.fill();
  ctx.strokeStyle = RC.edge; ctx.lineWidth = 1.5; ctx.stroke();
  var ew = S * 0.245, eh = S * 0.30, gap = S * 0.15;
  rDrawEye(ctx, rcur.L, -(ew / 2 + gap / 2), 0, ew, eh, rfx.L);
  rDrawEye(ctx, rcur.R, (ew / 2 + gap / 2), 0, ew, eh, rfx.R);
  ctx.restore();
}
function frame(now){
  requestAnimationFrame(frame);
  var dt = Math.min(0.05, (now - last) / 1000); last = now;

  stepEnergy(dt);
  behave(now, dt);
  rstep(dt);
  clearRfx();
  if (mot){ motT += dt; mot(motT); motAmplitude(motAmp); }

  var a = aimFor(now);                        /* the gaze spring */
  var gk = lerp(7, 19, E.v), gd = lerp(5.2, 8.6, E.v);
  gz.vx += ((a.x - gz.x) * gk - gz.vx * gd) * dt;
  gz.vy += ((a.y - gz.y) * gk - gz.vy * gd) * dt;
  gz.x += gz.vx * dt; gz.y += gz.vy * dt;
  rfx.L.x += gz.x * 0.30; rfx.R.x += gz.x * 0.30;
  rfx.L.y += gz.y * 0.20; rfx.R.y += gz.y * 0.20;

  overlays(now, dt);

  if (party){
    var h = (now * 0.00004) % 1;
    RC.eye = "hsl(" + Math.round(h * 360) + ",92%,90%)";
    RC.glowIn = hueTriple(h, 0.9, 0.76);
    RC.glowOut = hueTriple((h + 0.12) % 1, 0.95, 0.6);
  } else if (baseEye){ RC.eye = baseEye; RC.glowIn = baseIn; RC.glowOut = baseOut; }

  draw();
}

/* ------------------------------------------------------------------ boot ---*/
rTheme();
RTIME.soft = 1;                                /* here, nothing is allowed to snap */
baseEye = RC.eye; baseIn = RC.glowIn; baseOut = RC.glowOut;
resize();
face("annoyed");
rstep(3);                                      /* start already squinting */
requestAnimationFrame(frame);
requestAnimationFrame(function(){ body.classList.add("in"); });
(function autoBlink(){                          /* more often the more wound up he is */
  setTimeout(function(){
    if (!sqWant) blink(Math.random() < 0.13);
    autoBlink();
  }, lerp(5200, 2000, E.v) * (0.7 + Math.random() * 0.6));
})();
