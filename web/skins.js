/* ===========================================================================
   SKINS
   A skin is a whole look. Every surface in the product is one of a few roles
   (style.css, "surfaces, by role") and every skin sets every role, so a skin
   reaches the whole product, Glass included. The attribute is on the root
   before the first paint (index.html), and everything a skin draws is CSS, so
   nothing is drawn late or redrawn after it is placed.
   =========================================================================== */
/* Each skin is worn by a character, and the character is all the user sees.
   pic names the picture in assets/skins/; the character's background is the
   file of the same name in assets/skins/backgrounds/, behind the app for
   good. A missing one is simply not there yet: the skin's own shows, and
   dropping the file in is all it takes. Nyx Arai alone can put a game's
   poster in its place. */
var SKINS = [
  {id:"glass",  name:"Iris Valmont",       pic:"iris-valmont",       say:"Frosted crystal windows over a hall of light."},
  {id:"doodle", name:"Lucien Charbonneau", pic:"lucien-charbonneau", say:"Pencil on paper, every line by hand."},
  {id:"slab",   name:"Vera Brandt",        pic:"vera-brandt",        say:"Flat blocks, fat outlines, hard shadows."},
  {id:"neon",   name:"Nyx Arai",           pic:"nyx-arai",           say:"Every edge a lit tube in the dark.", games:true},
  {id:"ink",    name:"Theodore Blackwell", pic:"theodore-blackwell", say:"Brush, wash and empty space."}
];
function skinNow(){ return document.documentElement.dataset.skin || "glass"; }
function skinOf(id){ return SKINS.filter(function(x){ return x.id === id; })[0] || SKINS[0]; }
/* the single-file build carries them inline, as SKINURI */
function skinPic(s){ return (window.SKINURI && SKINURI[s.pic]) || "skins/" + s.pic + ".webp"; }
function skinBg(s){ return (window.SKINURI && SKINURI["backgrounds/" + s.pic]) || "skins/backgrounds/" + s.pic + ".webp"; }
/* which backgrounds are there, found once at start */
var BGOK = {};
SKINS.forEach(function(s){
  var im = new Image();
  im.onload = function(){ BGOK[s.id] = true; if (s.id === skinNow()) setGTheme(gtheme); paintGThemeNone(); paintSkins(); };
  im.onerror = function(){ BGOK[s.id] = false; };
  im.src = skinBg(s);
});
function setSkin(id, quiet){
  if (!SKINS.some(function(s){ return s.id === id; })) id = "glass";
  if (id === skinNow() && !quiet) return;
  try { localStorage.setItem("nit.skin", id); } catch(e){}
  var apply = function(){
    if (id === "glass") delete document.documentElement.dataset.skin; else document.documentElement.dataset.skin = id;
    SKINC = null;
    neonStop();
    setGTheme(gtheme);
    Object.keys(els).forEach(function(k){ els[k].lastSample = -1; paintLine(els[k], 0); });
    if (detailKey) drawDetail(detailKey);
    paintSkins();
    hdrFit();
    winGlass();
    glassBake(); glassMode();
  };
  /* one look turns into the other as a cross-fade, unless nothing may move */
  if (!quiet && document.startViewTransition && !MO.still()) document.startViewTransition(apply);
  else apply();
  if (!quiet) sfx("select");
}

/* ---- Doodle: every outline sketched ----
   rough.js draws each kind of outline once, at load, into a picture the CSS
   lays round any element as its border (border-image): a frame drawn twice
   for boxes and windows, once for controls, a ring for round buttons. The
   corners keep their hand, the sides repeat it, and it is there on the
   element's first frame at whatever size it is. */
var DOODLEINK = "#1a1612";   /* raw-ok: Doodle's ink, the same as its --txt */
function roughPic(size, draw){
  var NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
  svg.setAttribute("xmlns", NS); svg.setAttribute("width", size); svg.setAttribute("height", size);
  svg.setAttribute("viewBox", "0 0 " + size + " " + size);
  draw(rough.svg(svg), svg);
  return 'url("data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(svg)) + '")';
}
(function(){
  if (!window.rough) return;
  var root = document.documentElement.style;
  try {
    root.setProperty("--rough-twice", roughPic(96, function(rc, svg){
      svg.appendChild(rc.rectangle(6, 6, 84, 84, {stroke:DOODLEINK, strokeWidth:1.5, roughness:1.6, bowing:1.4, seed:11}));
      svg.appendChild(rc.rectangle(6, 6, 84, 84, {stroke:DOODLEINK, strokeWidth:1.1, roughness:2.2, bowing:1.4, seed:40}));
    }));
    root.setProperty("--rough-once", roughPic(48, function(rc, svg){
      svg.appendChild(rc.rectangle(4, 4, 40, 40, {stroke:DOODLEINK, strokeWidth:1.4, roughness:1.9, bowing:1.6, seed:18}));
    }));
    root.setProperty("--rough-ring", roughPic(48, function(rc, svg){
      svg.appendChild(rc.circle(24, 24, 40, {stroke:DOODLEINK, strokeWidth:1.3, roughness:1.9, bowing:1.5, seed:25}));
    }));
  } catch(e){}
})();

/* ---- Neon: a sign that misbehaves ----
   Now and then, at no fixed time, one thing somewhere on screen acts up the
   way a real tube does: a word stutters, a letter drops out and comes back,
   a box's edge buzzes, an icon blinks. One at a time, never the same twice
   running. */
var NEONTEXT = [".nm", ".now", ".panel h3", ".pill", ".mo h2 .ttl", ".sechead", ".rail .rt b", ".brandmini span", ".diag", ".pname", ".hslab"];
var NEONBOX = ["#cards > .card", ".panel", ".hicon", ".btn", ".pcol", ".tag", ".badge"];
var NEONLETTER = [".nm", ".panel h3", ".mo h2 .ttl", ".sechead", ".rail .rt b", ".pname"];
var neonTimer = 0, neonAnim = null, neonLast = null;
function neonSeen(el){
  if (!el || !el.offsetWidth || el.closest(".skprev")) return false;
  var r = el.getBoundingClientRect();
  return r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth && getComputedStyle(el).visibility !== "hidden";
}
function neonPool(sels){
  var out = [];
  sels.forEach(function(q){ document.querySelectorAll(q).forEach(function(el){ if (el !== neonLast && neonSeen(el)) out.push(el); }); });
  /* the top window, when one is open, is where the eye is: only it, then */
  var top = document.querySelector(".ov.show:not(.leaving) > .mo, .card.open");
  return top ? out.filter(function(el){ return top.contains(el); }) : out;
}
function pick(a){ return a[Math.floor(Math.random() * a.length)]; }
/* a run of on and off at uneven moments: never the same twice */
function stutter(lo, steps){
  var t = [], k = [{opacity:1}];
  for (var i = 0; i < steps; i++) t.push(0.05 + Math.random() * 0.85);
  t.sort();
  t.forEach(function(o, i){ k.push({opacity:i % 2 ? 1 : lo + Math.random() * 0.35, offset:o, easing:"steps(1,end)"}); });
  k.push({opacity:1});
  return k;
}
function neonText(el){
  return el.animate(stutter(0.12, 3 + Math.floor(Math.random() * 5)), {duration:420 + Math.random() * 700});
}
function neonBox(el){
  /* the tube's glow and its edge go dark and come back, buzzing, while what is in the box stays lit */
  var cs = getComputedStyle(el), on = {boxShadow:cs.boxShadow, borderColor:cs.borderColor}, off = {boxShadow:"none", borderColor:"transparent"};
  var k = [on], n = 4 + Math.floor(Math.random() * 7), t = [];
  for (var i = 0; i < n; i++) t.push(0.04 + Math.random() * 0.9);
  t.sort();
  t.forEach(function(o, i){ var f = Object.assign({}, i % 2 ? on : off); f.offset = o; f.easing = "steps(1,end)"; k.push(f); });
  k.push(on);
  return el.animate(k, {duration:300 + Math.random() * 600});
}
function neonLetter(el){
  /* one letter of a word goes out, flickers, and comes back */
  var walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), nodes = [], n;
  while ((n = walk.nextNode())) if (/\S/.test(n.nodeValue)) nodes.push(n);
  if (!nodes.length) return neonText(el);
  var node = pick(nodes), at = [], i;
  for (i = 0; i < node.nodeValue.length; i++) if (/\S/.test(node.nodeValue[i])) at.push(i);
  i = pick(at);
  var tail = node.splitText(i); tail.splitText(1);
  var s = document.createElement("span"); s.className = "nletter";
  tail.parentNode.replaceChild(s, tail); s.appendChild(tail);
  var a = s.animate(stutter(0, 4 + Math.floor(Math.random() * 4)).map(function(f){ if (f.opacity < 1) f.opacity = Math.random() * 0.15; return f; }),
                    {duration:900 + Math.random() * 1400});
  var back = function(){ if (!s.parentNode) return; var p = s.parentNode; p.replaceChild(s.firstChild || document.createTextNode(""), s); p.normalize(); };
  a.onfinish = a.oncancel = back; a._undo = back;
  return a;
}
function neonFire(){
  if (skinNow() !== "neon" || MO.still() || document.hidden || sizing || document.body.classList.contains("winidle") || neonAnim || performance.now() < neonWakeUntil) return;
  /* the watches act up most: half of every fault is one of them */
  var kind = Math.random(), el, a = null;
  if (kind < 0.5){ el = pick(neonPool(["#cards > .card"])) || pick(neonPool(NEONBOX)); if (el) a = neonBox(el); }
  else if (kind < 0.62){ el = pick(neonPool(NEONBOX)); if (el) a = neonBox(el); }
  else if (kind < 0.8){ el = pick(neonPool(NEONLETTER)); if (el) a = neonLetter(el); }
  else { el = pick(neonPool(NEONTEXT.concat(["svg.ic"]))); if (el) a = neonText(el); }
  if (!a) return;
  neonLast = el; neonAnim = a;
  a.addEventListener("finish", function(){ if (neonAnim === a) neonAnim = null; });
  a.addEventListener("cancel", function(){ if (neonAnim === a) neonAnim = null; });
}
function neonLoop(){
  clearTimeout(neonTimer);
  neonTimer = setTimeout(function(){ neonFire(); neonLoop(); }, 300 + Math.random() * Math.random() * 1500);
}
/* left Neon: whatever is acting up stops at once */
function neonStop(){
  var a = neonAnim; neonAnim = null;
  if (a){ a.cancel(); if (a._undo) a._undo(); }
  document.querySelectorAll(".nletter").forEach(function(s){ var p = s.parentNode; p.replaceChild(s.firstChild || document.createTextNode(""), s); p.normalize(); });
}
neonLoop();
/* The buzz: a tube is lit for most of its round and stutters near the end of
   it, its numbers every 3.4s and its headings every 4.6s, cards out of step.
   Only the stutter is played, when it is due, so nothing runs in between. */
var BUZZ = [
  {q:':root[data-skin="neon"] .now, [data-skinprev="neon"] .skp', ms:3400, still:true},
  {q:':root[data-skin="neon"] :is(.mo h2 .ttl, .panel h3, .nm, .sechead, .abname, .spval b)', ms:4600}
];
var BUZZAT = 0.88, BUZZLEN = 0.082, buzzSeen = new WeakMap();
/* the stutter between 88% and 96.2% of the round, each step held until the next */
var BUZZK = [[0, 1], [0.8, .2], [1.6, 1], [2.6, .35], [3.2, 1], [7, 1], [7.5, .25], [8.2, 1]].map(function(f){ return {opacity:f[1], offset:f[0] / 8.2, easing:"steps(1,end)"}; });
function buzzTick(){
  if (document.hidden || sizing || document.body.classList.contains("winidle")) return;
  var now = performance.now(), still = MO.still();
  BUZZ.forEach(function(g){
    if (still && g.still) return;
    document.querySelectorAll(g.q).forEach(function(el){
      var P = g.ms, d = 0;
      if (el.matches("#cards > .card:nth-child(2n) .nm")) P = 3900;
      if (el.matches("#cards > .card:nth-child(3n+2) :is(.now, .nm)")) d = 1700;
      else if (el.matches("#cards > .card:nth-child(3n) :is(.now, .nm)")) d = 3100;
      var s = buzzSeen.get(el);
      if (!s){ s = {t0:now - d, next:0}; buzzSeen.set(el, s); }
      if (s.next > now) return;
      var wait = BUZZAT * P - (now - s.t0) % P; if (wait < 0) wait += P;
      if (wait > 1100) return;
      s.next = now + wait + 1;
      setTimeout(function(){ if (el.isConnected && el.matches(g.q)) el.animate(BUZZK, {duration:BUZZLEN * P}); }, wait);
    });
  });
}
setInterval(buzzTick, 1000);
/* a window closes: the wall comes back out of the dark, and a few of its
   tubes, never the same ones twice running, stutter on the way. The ambient
   misbehaving waits until they have settled */
var NEONWAKE = ["#cards > .card", ".panel", "header .hicon", "header .hsplit", ".rail", "header .pill"];
var neonWakeUntil = 0, neonWasModal = false;
function neonWake(){
  var pool = [];
  NEONWAKE.forEach(function(q){ document.querySelectorAll(q).forEach(function(el){ if (neonSeen(el)) pool.push(el); }); });
  var n = Math.min(pool.length, 2 + Math.floor(Math.random() * 3)), longest = 0;
  for (var i = 0; i < n; i++){
    var el = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], k = [{opacity:.15}], t = [];
    var steps = 3 + Math.floor(Math.random() * 5), delay = Math.random() * 260, dur = 380 + Math.random() * 520;
    for (var j = 0; j < steps; j++) t.push(0.08 + Math.random() * 0.8);
    t.sort().forEach(function(o, j){ k.push({opacity:j % 2 ? .15 : 1, offset:o, easing:"steps(1,end)"}); });
    k.push({opacity:1});
    el.animate(k, {duration:dur, delay:delay});
    longest = Math.max(longest, delay + dur);
  }
  neonWakeUntil = performance.now() + longest + 1200;
}
try {
  new MutationObserver(function(){
    var m = document.body.classList.contains("modal");
    if (m === neonWasModal) return;
    neonWasModal = m;
    if (m){ neonStop(); return; }
    if (skinNow() === "neon" && !MO.still() && !document.hidden) neonWake();
  }).observe(document.body, {attributes:true, attributeFilter:["class"]});
} catch(e){}

/* ---- Appearance: the characters, then what the chosen one changes ----
   Each character stands whole, head to foot, at full strength. The one worn
   now stands on its own lit ground and says so; one picked stands on dashed
   ground. Under them, the look of whichever is chosen, drawn in it: two
   watches over its background, and the controls it restyles. Picking only
   chooses; the one button at the bottom right puts it on. */
var SKLINE = "M0 30 L8 26 L16 29 L24 20 L32 24 L40 14 L48 22 L56 18 L64 25 L72 12 L80 19 L88 16 L96 22";
var skPending = "", skHover = "";
function skCard(cls, name, ms, word){
  return '<span class="skcard' + cls + '"><span class="skct"><b class="skn">' + name + '</b><i class="skp">' + ms + '<em>ms</em></i></span>' +
    '<span class="skcs"><span class="badge"><i></i><span>' + word + '</span></span><span class="tag">Ping</span></span>' +
    '<svg class="skl" viewBox="0 0 96 40" preserveAspectRatio="none" aria-hidden="true"><path class="ska" d="' + SKLINE + ' L96 40 L0 40 Z"/>' +
    '<path class="sku" d="' + SKLINE + '"/><path class="skw" d="' + SKLINE + '"/></svg></span>';
}
/* the chosen look, drawn in itself: two watches, then the controls it restyles */
function skStage(id){
  var s = skinOf(id), bg = BGOK[id] ? skinBg(s) : "";
  return '<span class="skprev skstageprev" data-skinprev="' + id + '" data-theme="dark" data-font="saira"' + (bg ? ' style="--skbg:url(&quot;' + bg + '&quot;)"' : '') + '>' +
    '<span class="skcards">' + skCard("", "Steam", "24", "Online") + skCard(id === "neon" || id === "ink" ? " bad" : " warn", "Discord", "96", id === "neon" || id === "ink" ? "Down" : "Slow") + '</span>' +
    '<span class="skctl"><span class="skpvrow"><span class="btn primary">Add A Watch</span><span class="btn">Edit</span></span>' +
    '<span class="skpvrow"><span class="sw2 on"><span class="tg"></span><span>Alerts On</span></span></span>' +
    '<span class="skpvrow"><span class="hicon">' + icon("pause") + '</span><span class="hicon">' + icon("syncZoom") + '</span><span class="hicon">' + icon("settings") + '</span></span></span>' +
    '</span>';
}
function skinTile(s){
  return '<button class="sktile" data-skin="' + s.id + '" role="radio" aria-checked="false">' +
    '<span class="skfig"><img class="skpic" src="' + skinPic(s) + '" alt="" decoding="async" draggable="false"></span>' +
    '<span class="skname"><b>' + esc(s.name) + '</b><em class="skstate"></em></span><small>' + esc(s.say) + '</small></button>';
}
function askSkin(id){
  var was = skPending;
  skPending = id === skinNow() ? "" : id;
  paintSkins();
  if (skPending && skPending !== was) sfx("select");
}
function paintSkins(){
  var list = $("skinList"); if (!list) return;
  if (!list.firstChild){
    list.innerHTML = SKINS.map(skinTile).join("");
    list.querySelectorAll(".sktile").forEach(function(b){
      b.addEventListener("click", function(){ askSkin(b.dataset.skin); });
      /* the look under them follows the pointer, so looks can be compared before one is picked */
      b.addEventListener("pointerenter", function(){ skHover = b.dataset.skin; paintSkins(); });
    });
    list.addEventListener("pointerleave", function(){ skHover = ""; paintSkins(); });
  }
  var now = skinNow(), me = skinOf(now), show = skHover || skPending || now;
  list.querySelectorAll(".sktile").forEach(function(b){
    var on = b.dataset.skin === now, pick = b.dataset.skin === skPending;
    b.classList.toggle("on", on); b.classList.toggle("pick", pick);
    b.setAttribute("aria-checked", on ? "true" : "false");
    b.querySelector(".skstate").textContent = on ? "Wearing Now" : pick ? "Picked" : "";
  });
  var stage = $("skStage");
  var key = show + (BGOK[show] ? "+" : "");
  if (stage.dataset.id !== key){ stage.dataset.id = key; stage.innerHTML = skStage(show); }
  $("skShowHead").textContent = "How " + skinOf(show).name + " Looks";
  var go = $("skGo");
  go.textContent = "Switch To " + skinOf(skPending || now).name;
  go.classList.toggle("off", !skPending); go.disabled = !skPending;
  /* the game posters belong to the one character who can show them */
  $("skOptHead").hidden = $("gthemeList").hidden = !me.games || !!skPending;
  $("skOptHead").textContent = me.name + ": Background";
  paintGThemeNone();
}
/* the first tile is the character's own background, the one a game poster replaces */
function paintGThemeNone(){
  var b = document.querySelector('.gtheme[data-id=""]'), s = skinOf("neon"), bg = BGOK[s.id] ? skinBg(s) : ""; if (!b) return;
  b.querySelector("b").textContent = s.name + "'s own";
  b.querySelector("small").textContent = bg ? "Comes with " + s.name + "." : "The dark this look brings.";
  b.querySelector(".gtswatch").style.setProperty("--poster", bg ? 'url("' + bg + '")' : "none");
}
$("skGo").addEventListener("click", function(){ var id = skPending; if (!id) return; skPending = ""; setSkin(id); });
(function(){
  var k = "glass";
  try { k = localStorage.getItem("nit.skin") || "glass"; } catch(e){}
  setSkin(k, true);
})();
