/* ===========================================================================
   SKINS
   A skin is a whole look. Every surface in the product is one of a few roles
   (style.css, "surfaces, by role") and every skin sets every role, so a skin
   reaches the whole product, Glass included. The attribute is on the root
   before the first paint (index.html), and everything a skin draws is CSS, so
   nothing is drawn late or redrawn after it is placed. Glass is frosted glass
   over your game's poster; every other skin brings its own background, so the
   game themes belong to Glass alone.
   =========================================================================== */
/* Each skin is worn by a character, and the character is all the user sees.
   pic names the picture in assets/skins/, bg the background in
   assets/skins/backgrounds/: drop a file in, name it here, and that is all.
   A character with no bg keeps the skin's own. */
var SKINS = [
  {id:"glass",  name:"Iris Valmont",       pic:"iris-valmont",       bg:"iris-valmont", bgsay:"A hall of crystal and violet light.", say:"Frosted crystal windows over a hall of light."},
  {id:"doodle", name:"Lucien Charbonneau", pic:"lucien-charbonneau", bg:"",             say:"Pencil on paper, every line by hand."},
  {id:"slab",   name:"Vera Brandt",        pic:"vera-brandt",        bg:"",             say:"Flat blocks, fat outlines, hard shadows."},
  {id:"neon",   name:"Nyx Arai",           pic:"nyx-arai",           bg:"",             say:"Every edge a lit tube in the dark."},
  {id:"ink",    name:"Theodore Blackwell", pic:"theodore-blackwell", bg:"",             say:"Brush, wash and empty space."}
];
function skinNow(){ return document.documentElement.dataset.skin || "glass"; }
function skinOf(id){ return SKINS.filter(function(x){ return x.id === id; })[0] || SKINS[0]; }
function skinName(id){ return skinOf(id).name; }
/* the single-file build carries them inline, as SKINURI */
function skinPic(s){ return (window.SKINURI && SKINURI[s.pic]) || "skins/" + s.pic + ".webp"; }
function skinBg(s){ return !s.bg ? "" : (window.SKINURI && SKINURI["backgrounds/" + s.bg]) || "skins/backgrounds/" + s.bg + ".webp"; }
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
  if (skinNow() !== "neon" || MO.still() || document.hidden || neonAnim || performance.now() < neonWakeUntil) return;
  var kind = Math.random(), el, a = null;
  if (kind < 0.34){ el = pick(neonPool(NEONBOX)); if (el) a = neonBox(el); }
  else if (kind < 0.62){ el = pick(neonPool(NEONLETTER)); if (el) a = neonLetter(el); }
  else { el = pick(neonPool(NEONTEXT.concat(["svg.ic"]))); if (el) a = neonText(el); }
  if (!a) return;
  neonLast = el; neonAnim = a;
  a.addEventListener("finish", function(){ if (neonAnim === a) neonAnim = null; });
  a.addEventListener("cancel", function(){ if (neonAnim === a) neonAnim = null; });
}
function neonLoop(){
  clearTimeout(neonTimer);
  neonTimer = setTimeout(function(){ neonFire(); neonLoop(); }, 1600 + Math.random() * Math.random() * 5200);
}
/* left Neon: whatever is acting up stops at once */
function neonStop(){
  var a = neonAnim; neonAnim = null;
  if (a){ a.cancel(); if (a._undo) a._undo(); }
  document.querySelectorAll(".nletter").forEach(function(s){ var p = s.parentNode; p.replaceChild(s.firstChild || document.createTextNode(""), s); p.normalize(); });
}
neonLoop();
/* a window closes: the tubes it switched off come back on, and a few of
   them, never the same ones twice running, stutter on the way. The ambient
   misbehaving waits until they have settled */
var NEONWAKE = ["#cards > .card", ".panel", "header .hicon", "header .hsplit", ".rail", "header .pill"];
var neonWakeUntil = 0, neonWasModal = false;
function neonWake(){
  var pool = [];
  NEONWAKE.forEach(function(q){ document.querySelectorAll(q).forEach(function(el){ if (neonSeen(el)) pool.push(el); }); });
  var n = Math.min(pool.length, 2 + Math.floor(Math.random() * 3)), longest = 0;
  for (var i = 0; i < n; i++){
    var el = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], k = [{filter:"brightness(.13) saturate(.3)"}], t = [];
    var steps = 3 + Math.floor(Math.random() * 5), delay = Math.random() * 260, dur = 380 + Math.random() * 520;
    for (var j = 0; j < steps; j++) t.push(0.08 + Math.random() * 0.8);
    t.sort().forEach(function(o, j){ k.push({filter:j % 2 ? "brightness(.13) saturate(.3)" : "none", offset:o, easing:"steps(1,end)"}); });
    k.push({filter:"none"});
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

/* ---- Appearance: the characters, then what the chosen one can change ----
   Picking a character only selects it: a confirmation shows its look, and
   only confirming puts it on. */
var SKLINE = "M0 30 L8 26 L16 29 L24 20 L32 24 L40 14 L48 22 L56 18 L64 25 L72 12 L80 19 L88 16 L96 22";
var skPending = "";
function skMini(id){
  var mini = function(cls, name, ms){
    return '<span class="skcard' + cls + '"><b class="skn">' + name + '</b><i class="skp">' + ms + '</i>' +
      '<svg class="skl" viewBox="0 0 96 40" preserveAspectRatio="none" aria-hidden="true"><path class="ska" d="' + SKLINE + ' L96 40 L0 40 Z"/>' +
      '<path class="sku" d="' + SKLINE + '"/><path class="skw" d="' + SKLINE + '"/></svg></span>';
  };
  return mini("", "Steam", "24") + mini(id === "neon" || id === "ink" ? " bad" : " warn", "Discord", "96");
}
function skinTile(s){
  return '<button class="sktile" data-skin="' + s.id + '" role="radio" aria-checked="false">' +
    '<span class="skprev skfig" data-theme="dark" data-skinprev="' + s.id + '"' + (s.bg ? ' style="--skbgimg:url(&quot;' + skinBg(s) + '&quot;)"' : '') + '>' +
      '<img class="skpic" src="' + skinPic(s) + '" alt="" decoding="async" draggable="false"><i class="sknow">Now</i></span>' +
    '<b>' + esc(s.name) + '</b><small>' + esc(s.say) + '</small></button>';
}
function askSkin(id){
  skPending = id === skinNow() ? "" : id;
  var s = skinOf(id), box = $("skAsk");
  if (skPending){
    var p = $("skAskPrev");
    p.dataset.skinprev = s.id;
    p.style.setProperty("--skbgimg", s.bg ? 'url("' + skinBg(s) + '")' : "none");
    p.innerHTML = '<img class="skpic" src="' + skinPic(s) + '" alt="" decoding="async" draggable="false"><span class="skminis">' + skMini(s.id) + '</span>';
    $("skAskName").textContent = s.name;
    $("skAskSay").textContent = s.say + " Every window, button and chart takes on this look.";
    $("skAskYes").textContent = "Switch to " + s.name;
    $("skAskNo").textContent = "Keep " + skinName(skinNow());
  }
  box.hidden = !skPending;
  box.parentNode.classList.toggle("asking", !!skPending);
  paintSkins();
  if (skPending) sfx("select");
}
function paintSkins(){
  var list = $("skinList"); if (!list) return;
  if (!list.firstChild){
    list.innerHTML = SKINS.map(skinTile).join("");
    list.querySelectorAll(".sktile").forEach(function(b){ b.addEventListener("click", function(){ askSkin(b.dataset.skin); }); });
  }
  var now = skinNow(), me = skinOf(now);
  list.querySelectorAll(".sktile").forEach(function(b){
    var on = b.dataset.skin === now;
    b.classList.toggle("on", on); b.classList.toggle("pick", b.dataset.skin === skPending);
    b.setAttribute("aria-checked", on ? "true" : "false");
  });
  /* the game posters belong to the one character who can show them */
  var glass = now === "glass";
  $("skOptHead").textContent = me.name.toUpperCase() + ": BACKGROUND";
  $("gthemeList").hidden = !glass;
  $("skNone").hidden = glass;
  $("skNoneTxt").textContent = me.name + (me.bg ? " brings a background of their own" : "'s look brings its own background") + ", so there is no game poster here: posters belong to " +
    skinName("glass") + "." + (gtheme ? " The poster you picked comes back with " + skinName("glass") + "." : "");
  $("skToGlass").textContent = "Pick " + skinName("glass");
  paintGThemeNone();
}
/* with no game poster picked, the first tile is the character's own background */
function paintGThemeNone(){
  var b = document.querySelector('.gtheme[data-id=""]'), s = skinOf("glass"), bg = skinBg(s); if (!b) return;
  b.querySelector("b").textContent = bg ? s.name + "'s own" : "None";
  b.querySelector("small").textContent = bg ? s.bgsay || "Comes with " + s.name + "." : "Just Nitpick.";
  b.querySelector(".gtswatch").style.setProperty("--poster", bg ? 'url("' + bg + '")' : "none");
}
$("skAskYes").addEventListener("click", function(){ var id = skPending; askSkin(skinNow()); if (id) setSkin(id); });
$("skAskNo").addEventListener("click", function(){ askSkin(skinNow()); });
$("skToGlass").addEventListener("click", function(){ askSkin("glass"); });
(function(){
  var k = "glass";
  try { k = localStorage.getItem("nit.skin") || "glass"; } catch(e){}
  setSkin(k, true);
})();
