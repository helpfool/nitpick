/* ===========================================================================
   NIT ON THE DASHBOARD
   The rig is in nit-core.js. This is where he lives: the bottom-left corner,
   following you with his eyes. He delivers every message the app has to say.
   Click him and he comes off the wall, travels to whatever you point at and
   explains it. Click him again and he goes home.
   =========================================================================== */
var rcv, rctx, rbox, bubEl, RDPR = Math.min(2.5, window.devicePixelRatio || 1);
var free = false, hot = false, mx = -400, my = -400, lastMoveAt = 0;
var homing = false, hlEl = null, glanceUntil = 0, glance = null;
var bubWant = false, bubBy = 0;
var pos = { x:0, y:0, vx:0, vy:0 };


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
    if (Date.now() > bubBy || Math.hypot(pos.x - d.x, pos.y - d.y) < 50) showBubble();
  }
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

/* Four sides of Nit, scored on how much they cover the thing he is talking
   about, how much they cover him, and how far they had to be shoved on
   screen. Runs once per utterance: the bubble does not move while it is read. */
/* Anchored to where he settles, not where he happens to be this frame. He may
   still be flying to his corner, and the bubble is pinned once and left. */
function anchorRect(){
  var p = free ? deskPoint() : homePoint(), sz = rSize();
  return { left:p.x, top:p.y, right:p.x + sz, bottom:p.y + sz, width:sz, height:sz };
}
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

function askRow(choices){
  return '<div class="asks">' + choices.map(function(c, i){
    return '<button type="button" data-i="' + i + '"' + (c.go ? ' class="go"' : '') + '>' +
           String(c.label).replace(/[&<>"]/g, function(x){
             return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[x]; }) + '</button>';
  }).join("") + '</div>';
}

function say(roast, lead, text, mood, choices){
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
    (text ? '<span class="body"></span>' : "") +
    (choices ? askRow(choices) : "") + '<i class="caret"></i>';
  bubEl.querySelector(".roast").textContent = roast || "";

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
      return;
    }
    var wait = wordWait(el.textContent, v, voiced);
    if (i === leadEnd && leadEnd) wait += 260;          /* a beat after the lead */
    typeTimer = setTimeout(step, wait);
  };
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
    var a = { choices: choices, resolve: resolve, settled: false, off: null };
    a.settle = function(v, quiet){
      if (a.settled) return;
      a.settled = true;
      if (a.off) a.off();
      if (asking === a) asking = null;
      if (!quiet) hush();
      resolve(v);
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
  var away = function(ev){ if (!bubEl.contains(ev.target)) a.settle(null); };
  var key = function(ev){ if (ev.key === "Escape") a.settle(null); };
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
  highlight(null); aimRect = null;
  if (typeTimer){ clearTimeout(typeTimer); typeTimer = null; }
  if (thinkTimer){ clearTimeout(thinkTimer); thinkTimer = null; }
  stopBlips();
  if (asking) { var a = asking; asking = null; a.settle(null, true); }
  bubEl.classList.remove("on");
  bubLock = null;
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
  if (!free || asking) return;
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
  thinkTimer = setTimeout(function(){ thinking = false; thinkTimer = null; if (!asking) say(roast, found.lead, found.text); }, 460);
}

/* ---- wiring ---- */
document.addEventListener("mousemove", function(e){
  mx = e.clientX; my = e.clientY; lastMoveAt = Date.now();
  if (asking || !free || !spokeFor) return;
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
  window.addEventListener("resize", function(){ rResize(); if (!free) dockRobot(); placeBubble(); });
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
