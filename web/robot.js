/* ===========================================================================
   NIT ON THE DASHBOARD
   The rig is in nit-core.js, the words are in nit-say.js. This is where he
   lives. He is always here and always listening: right click anything in the
   product and he explains it. He also says everything the app has to say -
   there is no other kind of message in Nitpick.
   He has a parking space in the bottom-left. Click him to let him out, drag
   him back in to park him. Where you left him is remembered.
   =========================================================================== */
var rcv, rctx, rbox, bubEl, homeEl, orbBox, nitOrbState = null;
var robotIdleOrb = localStorage.getItem("nit.idleorb") !== "0";
var RDPR = Math.min(2.5, window.devicePixelRatio || 1);
var free = false, hot = false, mx = -400, my = -400, lastMoveAt = 0;
var homing = false, glanceUntil = 0, glance = null;
var bubWant = false, bubBy = 0;
var pos = { x:0, y:0, vx:0, vy:0 };


/* A look toward something that just happened. Eyes only: he stays put. */
function robotGlanceAt(rect){
  if (!rect || !rect.width) return;
  glance = { x: rect.left + rect.width/2, y: rect.top + rect.height/2 };
  glanceUntil = Date.now() + 1900;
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
var rLast = performance.now(), spotAt = 0;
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
  rDrawEye(rctx, rcur.L, -(ew/2+gap/2), 0, ew, eh, rfx.L);
  rDrawEye(rctx, rcur.R,  (ew/2+gap/2), 0, ew, eh, rfx.R);
  rctx.restore();
}
function rFrame(now){
  requestAnimationFrame(rFrame);
  var dt = Math.min(0.05, (now-rLast)/1000); rLast = now;
  rIdleStep(dt); rstep(dt);
  clearRfx();
  if (rMotion){ rMotionT += dt; rMotion(rMotionT); }
  if (drag && drag.moved){
    rPlace(drag.px, drag.py);
  } else if (free && !homing){
    /* explaining something: go and stand by it. otherwise: drift after the pointer */
    var soft = !aimRect;
    var t = soft ? followPoint() : deskPoint(), k = soft ? 3.4 : 34, damp = soft ? 4.0 : 9.5;
    pos.vx += ((t.x-pos.x)*k - pos.vx*damp)*dt;
    pos.vy += ((t.y-pos.y)*k - pos.vy*damp)*dt;
    pos.x += pos.vx*dt; pos.y += pos.vy*dt;
    rPlace(pos.x, pos.y);
  }
  rDraw();
  if (!thinking && !talking && !asking && !bubEl.classList.contains("on")) nitOrb("breathing");
  else if (nitOrbState === "breathing") nitOrb(null);
  if (free && now - spotAt > 2500){ spotAt = now; saveSpot(); }   /* where he ended up */
  if (bubWant && !bubEl.classList.contains("on")){
    var d = anchorRect();
    if (Date.now() > bubBy || Math.hypot(pos.x - d.left, pos.y - d.top) < 50) showBubble();
  }
}
function rPlace(x, y){
  var sz = rSize();
  var bx = Math.max(4, Math.min(window.innerWidth-sz-4, x));
  var by = Math.max(4, Math.min(window.innerHeight-sz-4, y));
  pos.x = bx; pos.y = by;
  rbox.style.transform = "translate3d("+bx.toFixed(1)+"px,"+by.toFixed(1)+"px,0)";
  orbPlace(bx, by, sz);
}

/* His orb stands next to him. Parked in his corner it goes above him rather
   than to the right, where it would sit on top of the panel's text. */
function orbPlace(x, y, sz){
  if (!orbBox) return;
  var gap = 12, w = 64, ox, oy;
  if (!free){
    ox = x + sz/2 - w/2; oy = y - gap - w;
  } else {
    ox = (x + sz + gap + w < window.innerWidth) ? x + sz + gap : x - gap - w;
    oy = y + sz/2 - w/2;
  }
  orbBox.style.transform = "translate3d(" +
    Math.max(4, Math.min(window.innerWidth - w - 4, ox)).toFixed(1) + "px," +
    Math.max(4, Math.min(window.innerHeight - w - 4, oy)).toFixed(1) + "px,0)";
}

/* composing while he works out what to say, breathing while he just watches */
function nitOrb(state){
  if (!orbBox) return;
  if (state === "breathing" && !robotIdleOrb) state = null;
  if (nitOrbState === state) return;
  nitOrbState = state;
  if (typeof orbSlot === "function") orbSlot(orbBox, state, 64, "nit");
  var sz = rSize();
  orbPlace(pos.x, pos.y, sz);
}
function rSize(){ return rbox.offsetWidth || 48; }
/* far enough off both edges that his glow fades out rather than being cut */
function homePoint(){ return { x:18, y:window.innerHeight - HOMESZ - 18 }; }
var HOMESZ = 48;
function placeHome(){
  HOMESZ = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--rsize")) || 48;
  var h = homePoint();
  homeEl.style.transform = "translate3d("+h.x+"px,"+h.y+"px,0)";
}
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

/* Off the wall he does not chase the pointer. He notices it, looks for a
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

/* ---- parked, or out ---- */
function saveSpot(){
  try { localStorage.setItem("nit.spot", Math.round(pos.x) + "," + Math.round(pos.y)); } catch(e){}
}
function loadSpot(){
  var v = (localStorage.getItem("nit.spot") || "").split(",");
  if (v.length !== 2) return null;
  var x = +v[0], y = +v[1];
  if (isNaN(x) || isNaN(y)) return null;
  return { x:Math.max(4, Math.min(window.innerWidth - 80, x)),
           y:Math.max(4, Math.min(window.innerHeight - 80, y)) };
}
function setDock(on, quiet){
  free = !on;
  localStorage.setItem("nit.dock", on ? "1" : "0");
  rbox.classList.toggle("free", free);
  document.body.classList.toggle("nitout", free);
  setTimeout(rResize, 320);                 /* after the size transition */
  if (on){
    aimRect = null; homing = true;
    dockRobot(); robot("idle", false);
    if (!quiet) rPlaySound("sleepnow");
    setTimeout(function(){ homing = false; }, 480);
  } else {
    robotRelease(); rbox.style.transition = "";
    aimRect = null; pos.vx = 0; pos.vy = 0;
    fol.x = pos.x; fol.y = pos.y; fol.set = true; fol.armed = 0;
    if (!quiet){ rAudio(); rPlaySound("wake"); robot("surprised", false); }
  }
}
/* the dashed square, and whether he was dropped near enough to land in it */
function homeHit(){
  var h = homePoint(), sz = rSize();
  var cx = pos.x + sz/2, cy = pos.y + sz/2;
  return cx > h.x - 46 && cx < h.x + HOMESZ + 46 && cy > h.y - 46 && cy < h.y + HOMESZ + 46;
}

/* ---- what he says ---- */
var OPENERS = ["Oh, that one.","Right, you clicked that.","Bold choice.","Ah yes. That.","Sure, I'll explain.","Buckle up.","Fine. Listen.","You point, I talk. Deal.","Classic.","Of course you'd pick that.","Riveting.","Here we go."];
var REPEATS = ["Again? Alright.","Second time. Taking notes?","We have been here before.","You really like this one.","Deja vu for both of us.","Still fuzzy on this, huh."];
var spokeFor = null, typeTimer = null, talking = false, thinking = false, thinkTimer = null;
var seenCount = {}, aimRect = null, repeatMode = false;

function boxOverlap(a, b, pad){
  pad = pad || 0;
  var w = Math.min(a.right, b.right + pad) - Math.max(a.left, b.left - pad);
  var h = Math.min(a.bottom, b.bottom + pad) - Math.max(a.top, b.top - pad);
  return (w > 0 && h > 0) ? w * h : 0;
}
/* Measured once, before a word of it is on screen, and never again. */
var bubLock = null, blipTimers = [], asking = null;

function measureBubble(){
  bubEl.classList.add("measuring");
  bubEl.classList.remove("wide", "tall");
  bubEl.style.width = ""; bubEl.style.height = "";
  var r = bubEl.getBoundingClientRect();
  if (r.height > window.innerHeight * 0.62){        /* a long one: wider reads shorter */
    bubEl.classList.add("wide");
    r = bubEl.getBoundingClientRect();
  }
  var w = Math.ceil(r.width), h = Math.ceil(r.height);
  var cap = Math.floor(window.innerHeight - 24);
  if (h > cap){ h = cap; bubEl.classList.add("tall"); }
  bubEl.style.width = w + "px"; bubEl.style.height = h + "px";
  bubEl.classList.remove("measuring");
  bubLock = { w: w, h: h };
  return bubLock;
}

/* Anchored to where he settles, not where he happens to be this frame. He may
   still be flying, and the bubble is pinned once and left. */
function anchorRect(){
  var p = (free && aimRect) ? deskPoint() : (free ? {x:pos.x, y:pos.y} : homePoint());
  var sz = rSize();
  return { left:p.x, top:p.y, right:p.x + sz, bottom:p.y + sz, width:sz, height:sz };
}
/* Four sides of Nit, scored on how much they cover the thing he is talking
   about, how much they cover him, and how far they had to be shoved on
   screen. Runs once per utterance: the bubble does not move while it is read. */
function placeBubble(){
  if (!bubLock) return;
  var r = anchorRect();
  var w = bubLock.w, h = bubLock.h;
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
function showBubble(){
  if (bubEl.classList.contains("on")) return;
  bubEl.classList.add("on");
  placeBubble();
}

/* One span per word, all of them in the DOM from the start. Revealing is a
   visibility flip, so the line breaks are the finished ones from frame one. */
function fillWords(el, str){
  var out = [], parts = str.match(/\S+\s*/g) || [];
  el.textContent = "";
  parts.forEach(function(p){
    var w = document.createElement("span");
    w.className = "w"; w.textContent = p;
    el.appendChild(w); out.push(w);
  });
  return out;
}
function moveCaret(el){
  var c = bubEl.querySelector(".caret"); if (!c || !el) return;
  c.style.left = (el.offsetLeft + el.offsetWidth - 2) + "px";
  c.style.top = (el.offsetTop + 3) + "px";
}
/* the reveal is per word; underneath it he still blips once a letter */
function speakWord(plan, from, n, v){
  for (var k = 0; k < n; k++){
    var note = plan[from + k];
    if (!note) continue;
    if (k === 0) vSpeak(note);
    else blipTimers.push(setTimeout(vSpeak.bind(null, note), k * v.rate));
  }
}
function stopBlips(){
  blipTimers.forEach(clearTimeout);
  blipTimers = [];
}
function wordWait(str, v, voiced){
  var base = voiced ? v.rate : 19, t = str.length * base;
  var last = str.replace(/\s+$/, "").slice(-1);
  if (".!?".indexOf(last) >= 0) t += 240;
  else if (last === "," || last === ":") t += 110;
  return Math.max(voiced ? 95 : 80, t);
}

function esc2(s){
  return String(s).replace(/[&<>"]/g, function(x){
    return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[x]; });
}
function askRow(choices){
  return '<div class="asks">' + choices.map(function(c, i){
    return '<button type="button" data-i="' + i + '"' + (c.go ? ' class="go"' : '') + '>' +
           esc2(c.label) + '</button>';
  }).join("") + '</div>';
}

/* ---- the quoted sample ----
   A still copy of the exact thing that was right clicked, shown at the top of
   the bubble. It is a picture of a control, never a control. */
var QPROPS = ["font","fontFamily","fontSize","fontWeight","fontStyle","letterSpacing","lineHeight",
  "color","background","backgroundColor","backgroundImage","backgroundClip","webkitTextFillColor",
  "border","borderRadius","boxShadow","padding","textTransform","textAlign","textDecoration",
  "display","flexDirection","alignItems","justifyContent","gap","whiteSpace","fontVariantNumeric",
  "width","height","minWidth","boxSizing","overflow"];

function deadClone(el){
  var c = el.cloneNode(true);
  var all = [c].concat(Array.prototype.slice.call(c.querySelectorAll("*")));
  all.forEach(function(n){
    n.removeAttribute("id");
    n.removeAttribute("tabindex");
    n.removeAttribute("href");
    Array.prototype.slice.call(n.attributes || []).forEach(function(at){
      if (/^on/i.test(at.name)) n.removeAttribute(at.name);     /* a picture, not a control */
    });
    if ("disabled" in n) n.disabled = true;
    n.setAttribute("aria-hidden", "true");
  });
  /* a cloned canvas is blank: copy the pixels over */
  var from = el.querySelectorAll ? el.querySelectorAll("canvas") : [];
  var to = c.querySelectorAll ? c.querySelectorAll("canvas") : [];
  if (el.tagName === "CANVAS"){ from = [el]; to = [c]; }
  for (var i = 0; i < to.length && i < from.length; i++){
    try {
      to[i].width = from[i].width; to[i].height = from[i].height;
      to[i].getContext("2d").drawImage(from[i], 0, 0);
    } catch(e){}
  }
  return c;
}
/* Rebuild the ancestors as empty shells so contextual CSS still matches, but
   with no box of their own. A table cell keeps its whole row instead. */
function shellUp(el, clone){
  var n = el.parentElement, d = 0, out = clone;
  while (n && d < 6 && n.tagName !== "BODY"){
    var s = document.createElement(n.tagName);
    s.className = n.className || "";
    s.style.display = /^(TABLE|THEAD|TBODY|TR)$/.test(n.tagName) ? "" : "contents";
    s.appendChild(out); out = s;
    if (n.classList && (n.classList.contains("card") || n.classList.contains("mo") ||
        n.classList.contains("panel") || n.tagName === "TABLE")) break;
    n = n.parentElement; d++;
  }
  return out;
}
function quoteOf(el){
  if (!el || !el.getBoundingClientRect) return null;
  if (el.closest && (el.closest("#mbub") || el.closest("#robot") || el.closest("#nithome"))) return null;
  var src = el;
  if (/^(TD|TH)$/.test(el.tagName) && el.parentElement) src = el.parentElement;   /* a cell alone means nothing */
  var r = src.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return null;
  var MAXW = 320, MAXH = 170;
  var k = Math.min(1, MAXW / r.width, MAXH / r.height);
  var clone = deadClone(src);
  var cs = getComputedStyle(src);
  QPROPS.forEach(function(p){ try { clone.style[p] = cs[p]; } catch(e){} });
  clone.style.position = "static"; clone.style.margin = "0"; clone.style.transform = "none";
  clone.style.opacity = "1"; clone.style.animation = "none"; clone.style.transition = "none";
  clone.style.width = r.width + "px"; clone.style.height = r.height + "px";
  clone.style.maxWidth = "none"; clone.style.maxHeight = "none";

  var box = document.createElement("div"); box.className = "quote";
  var pane = document.createElement("div"); pane.className = "qpane";
  pane.style.width = Math.round(r.width * k) + "px";
  pane.style.height = Math.round(r.height * k) + "px";
  var inner = document.createElement("div"); inner.className = "qin";
  inner.style.width = r.width + "px"; inner.style.height = r.height + "px";
  inner.style.transform = "scale(" + k.toFixed(4) + ")";
  inner.appendChild(shellUp(src, clone));
  pane.appendChild(inner);
  box.appendChild(pane);
  var cap = document.createElement("span"); cap.className = "qcap";
  cap.textContent = "you asked about";
  box.insertBefore(cap, pane);
  return box;
}

/* ---- speaking ----
   extra: { quote: element to copy in, art: a drawing key, sticky: stays up } */
function say(roast, lead, text, mood, choices, extra){
  extra = extra || {};
  talking = true;
  stopBlips();
  var full = (lead || "") + (text || "");
  mood = vMoodFor(full, mood);
  var voiced = vOn(), v = vVoice(mood);
  var plan = voiced ? voicePlan(full, v) : null;
  vNow = v;
  robotTalk(mood);
  if (!voiced) rPlaySound("talking");        /* his voice replaces the chime */
  if (typeTimer){ clearTimeout(typeTimer); typeTimer = null; }
  if (thinkTimer){ clearTimeout(thinkTimer); thinkTimer = null; thinking = false; }

  bubEl.className = "mbub talking" + (choices ? " ask" : "");
  bubEl.innerHTML = '<span class="roast"></span>' +
    (lead ? '<span class="lead"></span>' : "") +
    (extra.art && ART[extra.art] ? '<div class="artbox">' + ART[extra.art] + '</div>' : "") +
    (text ? '<span class="body"></span>' : "") +
    (choices ? askRow(choices) : "") + '<i class="caret"></i>';
  bubEl.querySelector(".roast").textContent = roast || "";
  var q = extra.quote ? quoteOf(extra.quote) : null;
  if (q) bubEl.insertBefore(q, bubEl.firstChild);

  var units = [], leadEnd = 0;
  if (lead){ units = fillWords(bubEl.querySelector(".lead"), lead); leadEnd = units.length; }
  if (text) units = units.concat(fillWords(bubEl.querySelector(".body"), text));
  measureBubble();                           /* the finished size, before anything shows */

  bubWant = true; bubBy = Date.now() + 900;
  if (!free || !aimRect) showBubble();

  var i = 0, ci = 0;
  var step = function(){
    var el = units[i], n = el.textContent.length;
    el.classList.add("on");
    if (plan) speakWord(plan, ci, n, v);
    ci += n; i++;
    moveCaret(el);
    if (i >= units.length){
      typeTimer = null;
      bubEl.classList.remove("talking");
      bubEl.classList.add("ready");
      talking = false; rMotion = null;
      robot(mood === "talking" ? (repeatMode ? "skeptical" : "smug") : mood, false);
      if (asking) armAsk();
      else doneTalking();
      return;
    }
    var wait = wordWait(el.textContent, v, voiced);
    if (i === leadEnd && leadEnd) wait += 260;          /* a beat after the lead */
    typeTimer = setTimeout(step, wait);
  };
  nitOrb(null);
  rBusyUntil = Date.now() + 600000;
  typeTimer = setTimeout(step, 40);
}

/* ---- Nit asks ----
   Any part of the app can hand him a question and get the answer back:
     nitAsk("Reset everything?",
            [{label:"Reset", value:true, go:true}, {label:"Cancel", value:false}],
            "Averages and counts all go back to zero.")
       .then(function(v){ ... });
   Resolves with the chosen value, or null if it was dismissed. */
function nitAsk(question, choices, detail, mood){
  return new Promise(function(resolve){
    if (asking) asking.settle(null, true);
    stopRetire(); dropSticky(); live = null;
    var a = { choices: choices, resolve: resolve, settled: false, off: null };
    a.settle = function(v, quiet){
      if (a.settled) return;
      a.settled = true;
      if (a.off) a.off();
      if (asking === a) asking = null;
      if (!quiet) hush();
      resolve(v);
      drain();
    };
    asking = a;
    say("", question, detail || "", mood || "talking", choices);
  });
}
function armAsk(){
  var a = asking; if (!a) return;
  var btns = bubEl.querySelectorAll(".asks button");
  Array.prototype.forEach.call(btns, function(b){
    b.addEventListener("click", function(ev){
      ev.stopPropagation();
      rPlaySound("hover");
      a.settle(a.choices[+b.dataset.i].value);
    });
  });
  var go = bubEl.querySelector(".asks button.go") || btns[0];
  if (go) go.focus();
  /* a right click is a question for him, not a dismissal */
  var away = function(ev){ if (ev.button !== 2 && !bubEl.contains(ev.target)) a.settle(null); };
  /* Escape answers him, and only him: the panel under him stays open */
  var key = function(ev){ if (ev.key === "Escape"){ ev.stopPropagation(); a.settle(null); } };
  setTimeout(function(){                       /* not the click that opened it */
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key, true);
  }, 0);
  a.off = function(){
    document.removeEventListener("pointerdown", away, true);
    document.removeEventListener("keydown", key, true);
  };
}
function hush(){
  talking = false; spokeFor = null; thinking = false; bubWant = false; vNow = null;
  aimRect = null; live = null;
  stopRetire(); dropSticky();
  if (typeTimer){ clearTimeout(typeTimer); typeTimer = null; }
  if (thinkTimer){ clearTimeout(thinkTimer); thinkTimer = null; }
  stopBlips();
  if (asking) { var a = asking; asking = null; a.settle(null, true); }
  bubEl.classList.remove("on");
  bubLock = null;
  rMotion = null; rBusyUntil = 0;
  if (free) robot("idle", false);
}

/* ---- everything the app has to say ----
   One queue, one bubble. There is no toast, no banner and no modal anywhere
   in Nitpick: if the app wants to tell you something, Nit tells you. */
var speechQ = [], live = null, retireTimer = null, stickyOff = null;
var HOLD = { good:5200, info:5600, sys:6400, warn:7000, bad:8000 };

function stopRetire(){ if (retireTimer){ clearTimeout(retireTimer); retireTimer = null; } }
function dropSticky(){ if (stickyOff){ stickyOff(); stickyOff = null; } }

/* o: {lead, text, kind, group, art, mood} */
function nitTell(o){
  if (!bubEl) return;
  if (o.group && live && live.group === o.group && bubEl.classList.contains("on")){ nitBump(); return; }
  speechQ.push(o);
  if (speechQ.length > 6) speechQ.splice(0, speechQ.length - 6);
  if (canSpeak()) drain();
}
function canSpeak(){
  if (asking || talking || thinking) return false;
  if (!bubEl.classList.contains("on")) return true;
  if (live && live.sticky) return false;                 /* he is mid-explanation */
  return live ? Date.now() - live.at > 1400 : true;      /* let the last one be read */
}
function drain(){
  if (!speechQ.length || !canSpeak()) return;
  var o = speechQ.shift();
  live = { group:o.group, n:1, at:Date.now(), kind:o.kind || "info", sticky:!!o.sticky };
  stopRetire(); dropSticky();
  robot(o.kind === "bad" ? "alert" : o.kind === "warn" ? "skeptical"
      : o.kind === "good" ? "happy" : o.kind === "sys" ? "scanning" : "talking", false);
  say(o.roast || "", o.lead || "", o.text || "", o.mood || moodFor(o.kind), null,
      {quote:o.quote, art:o.art});
}
function moodFor(k){
  return k === "bad" ? "alert" : k === "warn" ? "skeptical" : k === "good" ? "happy" : "talking";
}
/* something said itself again while it is still on screen: a count, not a repeat */
function nitBump(n){
  if (!live) return;
  live.n = n || (live.n + 1);
  var tag = bubEl.querySelector(".xn");
  if (!tag){
    tag = document.createElement("em"); tag.className = "xn";
    var body = bubEl.querySelector(".body") || bubEl.querySelector(".lead");
    if (body && body.parentNode) body.parentNode.appendChild(tag);
  }
  tag.textContent = "×" + live.n;
  live.at = Date.now();
  armRetire();
}
/* only if that exact thing is what is on screen right now */
function nitBumpIf(group){
  if (!group || !live || live.group !== group || !bubEl.classList.contains("on")) return false;
  nitBump();
  return true;
}
function doneTalking(){
  if (!live) return;
  live.at = Date.now();
  if (live.sticky) armSticky(); else armRetire();
}
function armRetire(){
  stopRetire();
  retireTimer = setTimeout(function(){
    retireTimer = null;
    if (asking) return;
    bubEl.classList.remove("on"); bubLock = null; live = null; bubWant = false;
    rBusyUntil = 0; if (free) robot("idle", false);
    setTimeout(drain, 260);
  }, HOLD[(live && live.kind) || "info"] || 5600);
}
/* an explanation stays until it is dismissed: click away, or Escape */
function armSticky(){
  dropSticky();
  var away = function(ev){ if (ev.button !== 2 && !bubEl.contains(ev.target)){ hush(); setTimeout(drain, 200); } };
  var key = function(ev){ if (ev.key === "Escape"){ ev.stopPropagation(); hush(); setTimeout(drain, 200); } };
  setTimeout(function(){
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key, true);
  }, 0);
  stickyOff = function(){
    document.removeEventListener("pointerdown", away, true);
    document.removeEventListener("keydown", key, true);
  };
}

/* ---- right click: what is this? ---- */
function ownEl(el){
  return el.closest && (el.closest("#robot") || el.closest("#mbub") || el.closest("#nithome"));
}
function ownText(el){
  for (var n = el.firstChild; n; n = n.nextSibling)
    if (n.nodeType === 3 && n.data.trim()) return true;
  return false;
}
function unseen(el){
  var s = getComputedStyle(el);
  if (s.visibility === "hidden" || s.display === "none") return true;
  if (parseFloat(s.opacity) < 0.06) return true;
  var r = el.getBoundingClientRect();
  return r.width < 2 || r.height < 2;
}
/* real things that carry no paint of their own, so the test below would
   otherwise walk straight past them */
var KEEP = "#robot,.strip,.spark,.track,.stats,.tabs,.seg,.asks,.evts,.nm,.trend,.readout,.sub,.form,.actions,.row";
/* a layer with nothing of its own: no ink, no fill, no edge. A wrapper. */
function blankLayer(el){
  if (/^(CANVAS|SVG|IMG|INPUT|SELECT|TEXTAREA|BUTTON|A|TD|TH|LI)$/.test(el.tagName)) return false;
  try { if (el.matches(KEEP)) return false; } catch(e){}
  if (ownText(el)) return false;
  var s = getComputedStyle(el);
  if (s.backgroundImage && s.backgroundImage !== "none") return false;
  var bg = s.backgroundColor || "";
  if (bg && !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(bg) && !/, *0\)$/.test(bg)) return false;
  if (s.boxShadow && s.boxShadow !== "none") return false;
  if ((parseFloat(s.borderTopWidth) || 0) + (parseFloat(s.borderLeftWidth) || 0) +
      (parseFloat(s.borderRightWidth) || 0) + (parseFloat(s.borderBottomWidth) || 0) > 0) return false;
  return true;
}
var MEANS = '[data-tip]:not([data-tip=""]),button,a,input,select,textarea,th,td,tr,li,canvas,svg,img,label,' +
  ".card,.badge,.pill,.now,.unit,.trend,.strip,.spark,.stats,.track,.panel,.mo,.rel,.verrow," +
  ".sw2,.seg,.tabs,.opt,.theme,.note,.fnote,.nm,.ip,.grp,.tag,.sechead,.clearrow,.diag,.meta," +
  ".ri,.hicon,.brand,.brandmini,.rail,.evts,h1,h2,h3,h4,b,em,small,time,span";
function meaningful(el){
  try { return el.matches(MEANS) && !blankLayer(el); } catch(e){ return false; }
}
/* The thing the user can actually see under the pointer, not the sheet of
   glass on top of it and not the wrapper it happens to sit in. */
function nitTarget(x, y){
  var stack = [];
  try { stack = document.elementsFromPoint(x, y) || []; } catch(e){}
  var solid = null, any = null;
  for (var i = 0; i < stack.length; i++){
    var e = stack[i];
    if (!e.tagName || e.tagName === "HTML" || e.tagName === "BODY") continue;
    if (ownEl(e) && e.id !== "robot" && e.id !== "nithome") continue;
    if (unseen(e)) continue;
    if (!any) any = e;
    if (blankLayer(e)) continue;               /* transparent layer, spacer, wrapper */
    solid = e; break;
  }
  var el = solid || any;
  if (!el) return null;
  var n = el, d = 0;
  while (n && d < 6 && !meaningful(n)){ n = n.parentElement; d++; }
  return (n && n.tagName && n.tagName !== "BODY" && n.tagName !== "HTML") ? n : el;
}

function depthOf(el){ var d = 0; while (el){ d++; el = el.parentElement; } return d; }
/* the deepest NITMAP selector that contains the pointer wins */
function mapMatch(el){
  var best = null;
  for (var i = 0; i < NITMAP.length; i++){
    var hit = null;
    try { hit = el.closest(NITMAP[i][0]); } catch(e){}
    if (!hit) continue;
    var d = depthOf(hit);
    if (!best || d > best.d) best = { d:d, el:hit, row:NITMAP[i] };
  }
  return best;
}
function wordAtPoint(x, y, owner){
  var r = null;
  try {
    if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(x, y);
    else if (document.caretPositionFromPoint){
      var p = document.caretPositionFromPoint(x, y);
      if (p){ r = document.createRange(); r.setStart(p.offsetNode, p.offset); }
    }
  } catch(e){ return null; }
  if (!r || !r.startContainer || r.startContainer.nodeType !== 3) return null;
  /* a point in open space snaps to the nearest text. Only take the word if
     the pointer is genuinely on the line it came from. */
  if (owner && !owner.contains(r.startContainer)) return null;
  var host = r.startContainer.parentElement;
  if (host){
    var hb = host.getBoundingClientRect();
    if (x < hb.left - 4 || x > hb.right + 4 || y < hb.top - 4 || y > hb.bottom + 4) return null;
  }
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
  var w = wordAtPoint(x, y, el);
  if (w){
    var t = tokenExplain(w, el);                 /* a number or an address beats its box */
    if (t) return t;
  }
  var tipEl = null;
  try { tipEl = el.closest('[data-tip]:not([data-tip=""])'); } catch(e){}
  var m = mapMatch(el);
  if (tipEl && (!m || m.el.contains(tipEl)))
    return { key:tipEl, lead:tipEl.dataset.lead || "", text:tipEl.dataset.tip, el:tipEl, art:tipEl.dataset.art };
  if (m) return { key:"m:" + m.row[0], lead:m.row[1], text:m.row[2], el:m.el, art:m.row[3] };
  if (w) for (var i = 0; i < WORDBOOK.length; i++)
    if (WORDBOOK[i][0].test(w))
      return { key:"w:" + w.toLowerCase(), lead:WORDBOOK[i][1], text:WORDBOOK[i][2], el:el, art:WORDBOOK[i][3] };
  var j = JUNK[Math.floor(Math.random() * JUNK.length)];
  return { key:"junk", el:el, lead:j[0], text:j[1], mood:"bored" };
}

function askAbout(x, y){
  mx = x; my = y; lastMoveAt = Date.now();
  if (asking) return;                 /* he asked you something: answer that first */
  var el = nitTarget(x, y);
  var found = nitExplain(el, x, y);
  if (!found) return;
  stopRetire(); dropSticky(); stopBlips();
  if (typeTimer){ clearTimeout(typeTimer); typeTimer = null; }
  if (thinkTimer){ clearTimeout(thinkTimer); thinkTimer = null; }
  bubEl.classList.remove("on"); bubLock = null;

  spokeFor = found.key;
  var id = String(found.text).slice(0, 24);
  seenCount[id] = (seenCount[id] || 0) + 1;
  repeatMode = seenCount[id] > 1;
  var roast = found.key === "junk" ? "" :
    (repeatMode ? REPEATS[Math.floor(Math.random()*REPEATS.length)]
                : OPENERS[Math.floor(Math.random()*OPENERS.length)]);
  aimRect = null;
  try { if (found.el && found.el.getBoundingClientRect) aimRect = found.el.getBoundingClientRect(); } catch(e){}
  live = { group:null, n:1, at:Date.now(), kind:"info", sticky:true };
  thinking = true;
  robot("thinking", false); rPlaySound("thinking");
  nitOrb("composing");
  thinkTimer = setTimeout(function(){
    thinking = false; thinkTimer = null;
    if (asking) return;
    say(roast, found.lead, found.text, found.mood, null, {quote:found.el, art:found.art, sticky:true});
  }, 380);
}

/* ---- wiring ---- */
document.addEventListener("mousemove", function(e){
  mx = e.clientX; my = e.clientY; lastMoveAt = Date.now();
});
/* Right click explains nothing for now; askAbout() and its words stay for
   later. Text fields and copyable text keep the system menu, for copy. */
document.addEventListener("contextmenu", function(e){
  if (e.target.closest && e.target.closest("input,textarea,.copy")) return;
  e.preventDefault();
});

var drag = null;
function initRobot(){
  rbox = $("robot"); rcv = $("rcv"); rctx = rcv.getContext("2d");
  bubEl = $("mbub"); homeEl = $("nithome"); orbBox = $("nitorb");
  rTheme();
  placeHome(); rResize(); dockRobot();
  setDock(localStorage.getItem("nit.dock") !== "0", true);
  if (free){                                  /* back where he was left */
    var spot = loadSpot() || { x:pos.x, y:pos.y };
    pos.x = spot.x; pos.y = spot.y; fol.x = spot.x; fol.y = spot.y; fol.set = true;
    setTimeout(function(){ rPlace(pos.x, pos.y); }, 60);
  }

  rbox.addEventListener("mouseenter", function(){
    if (free) return;
    hot = true; rbox.classList.add("hot"); robotHold("hover"); rPlaySound("hover");
  });
  rbox.addEventListener("mouseleave", function(){
    hot = false; rbox.classList.remove("hot"); if (!free) robotRelease();
  });
  /* click releases him, drag moves him, dropping him in the square parks him */
  rbox.addEventListener("pointerdown", function(e){
    if (e.button !== 0) return;
    drag = { sx:e.clientX, sy:e.clientY, ox:pos.x, oy:pos.y, px:pos.x, py:pos.y, moved:false, id:e.pointerId };
    try { rbox.setPointerCapture(e.pointerId); } catch(err){}
  });
  rbox.addEventListener("pointermove", function(e){
    if (!drag) return;
    var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved){
      if (Math.abs(dx) + Math.abs(dy) < 6) return;
      drag.moved = true; rbox.style.transition = ""; rbox.classList.add("held");
      homing = false; robotHold("surprised");
    }
    drag.px = drag.ox + dx; drag.py = drag.oy + dy;
    homeEl.classList.toggle("near", homeHit());
  });
  rbox.addEventListener("pointerup", function(e){
    if (!drag) return;
    var moved = drag.moved;
    drag = null;
    rbox.classList.remove("held");
    homeEl.classList.remove("near");
    robotRelease();
    try { rbox.releasePointerCapture(e.pointerId); } catch(err){}
    if (!moved){ rAudio(); setDock(free); saveSpot(); return; }   /* a click, not a drag */
    if (homeHit()) setDock(true);
    else { if (!free) setDock(false); fol.x = pos.x; fol.y = pos.y; fol.set = true; fol.armed = 0; }
    saveSpot();
  });
  rbox.addEventListener("lostpointercapture", function(){
    if (drag){ drag = null; rbox.classList.remove("held"); homeEl.classList.remove("near"); }
  });

  window.addEventListener("resize", function(){
    rResize(); placeHome();
    if (!free) dockRobot();
    placeBubble();
  });
  try { new ResizeObserver(function(){ rResize(); }).observe(rbox); } catch(e){}
  requestAnimationFrame(rFrame);
  setTimeout(function(){ robot("greet"); }, 900);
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
