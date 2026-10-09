/* ===========================================================================
   SKINS
   A skin is a whole look. Glass is the product as it is, frosted windows and
   game posters; every other skin is a set of properties on the root that the
   components read (style.css, "skins") and brings its own background, so the
   game themes belong to Glass alone. Doodle is drawn by hand: rough.js goes
   round every frame, button and window, twice, the way a pen does.
   =========================================================================== */
var SKINS = [
  {id:"glass",  name:"Glass",  say:"Frosted windows over your game's poster."},
  {id:"chrome", name:"Chrome", say:"Brushed metal, bevelled and engraved."},
  {id:"doodle", name:"Doodle", say:"Ink on paper, every line by hand."},
  {id:"slab",   name:"Slab",   say:"Flat blocks, fat outlines, hard shadows."},
  {id:"neon",   name:"Neon",   say:"Every edge a lit glass tube."},
  {id:"ink",    name:"Ink",    say:"Brush, wash and empty space."}
];
function skinNow(){ return document.documentElement.dataset.skin || "glass"; }
function skinName(id){ var s = SKINS.filter(function(x){ return x.id === id; })[0]; return s ? s.name : "Glass"; }
function setSkin(id, quiet){
  if (!SKINS.some(function(s){ return s.id === id; })) id = "glass";
  if (id === skinNow() && !quiet) return;
  try { localStorage.setItem("nit.skin", id); } catch(e){}
  var apply = function(){
    if (id === "glass") delete document.documentElement.dataset.skin; else document.documentElement.dataset.skin = id;
    SKINC = null;
    setGTheme(gtheme);
    if (id !== "doodle") document.querySelectorAll(".rough-ov:not(.tileov)").forEach(function(o){ o.remove(); });
    Object.keys(els).forEach(function(k){ els[k].lastSample = -1; paintLine(els[k], 0); });
    if (detailKey) drawDetail(detailKey);
    paintSkins();
    doodleTick();
  };
  /* one look turns into the other as a cross-fade, unless nothing may move */
  if (!quiet && document.startViewTransition && !MO.still()) document.startViewTransition(apply);
  else apply();
  if (!quiet) sfx("select");
}

/* ---- Doodle: every outline sketched ---- */
var ROUGHSEED = 11;
function roughOv(el, draw){
  var w = el.offsetWidth, h = el.offsetHeight;
  if (w < 4 || h < 4){ if (el._rov){ el._rov.remove(); el._rov = null; } return; }
  if (el._rov && el._rov.parentNode === el && el._rovW === w && el._rovH === h) return;
  if (el._rov) el._rov.remove();
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "rough-ov" + (el.closest(".skprev") ? " tileov" : ""));
  svg.setAttribute("width", w); svg.setAttribute("height", h); svg.setAttribute("viewBox", "0 0 " + w + " " + h);
  svg.setAttribute("aria-hidden", "true");
  svg.style.width = w + "px"; svg.style.height = h + "px";
  el.appendChild(svg);
  el._rov = svg; el._rovW = w; el._rovH = h;
  el._rseed = el._rseed || (ROUGHSEED += 7);
  draw(rough.svg(svg), svg, w, h, el._rseed, cssVar("--txt"));
}
function frameTwice(rc, svg, w, h, seed, ink){
  var pen = {stroke:ink, strokeWidth:1.5, roughness:1.6, bowing:1.4, seed:seed};
  svg.appendChild(rc.rectangle(1.5, 1.5, w - 3, h - 3, pen));
  svg.appendChild(rc.rectangle(1.5, 1.5, w - 3, h - 3, {stroke:ink, strokeWidth:1.1, roughness:2.2, bowing:1.4, seed:seed + 29}));
}
function frameOnce(rc, svg, w, h, seed, ink){
  svg.appendChild(rc.rectangle(1.5, 1.5, w - 3, h - 3, {stroke:ink, strokeWidth:1.4, roughness:1.9, bowing:1.6, seed:seed}));
}
function ringOnce(rc, svg, w, h, seed, ink){
  svg.appendChild(rc.circle(w / 2, h / 2, Math.max(6, Math.min(w, h) - 4), {stroke:ink, strokeWidth:1.3, roughness:1.9, bowing:1.5, seed:seed}));
}
var ROUGHSETS = [
  ["#cards > .card, .card.open, .panel, .rail", frameTwice],
  [".sheet.on", frameTwice],
  [".btn, .pill, .minibtn, .tb", frameOnce],
  [".hicon, .mo .x", ringOnce]
];
function doodleTick(){
  if (!window.rough) return;
  document.querySelectorAll('[data-skinprev="doodle"] .skcard').forEach(function(c){ roughOv(c, frameTwice); });
  if (skinNow() !== "doodle") return;
  ROUGHSETS.forEach(function(set){
    document.querySelectorAll(set[0]).forEach(function(el){ roughOv(el, set[1]); });
  });
}
setInterval(doodleTick, 500);
window.addEventListener("resize", function(){ setTimeout(doodleTick, 120); });

/* ---- Appearance: the skins themselves, then the chosen one's own settings ---- */
var SKLINE = "M0 30 L8 26 L16 29 L24 20 L32 24 L40 14 L48 22 L56 18 L64 25 L72 12 L80 19 L88 16 L96 22";
function skinTile(s){
  var mini = function(cls, name, ms){
    return '<span class="skcard' + cls + '"><b class="skn">' + name + '</b><i class="skp">' + ms + '</i>' +
      '<svg class="skl" viewBox="0 0 96 40" preserveAspectRatio="none" aria-hidden="true"><path class="ska" d="' + SKLINE + ' L96 40 L0 40 Z"/>' +
      '<path class="sku" d="' + SKLINE + '"/><path class="skw" d="' + SKLINE + '"/></svg></span>';
  };
  return '<button class="sktile" data-skin="' + s.id + '" role="radio" aria-checked="false">' +
    '<span class="skprev" data-theme="dark" data-font="saira" data-skinprev="' + s.id + '">' +
      mini("", "Steam", "24") + mini(s.id === "neon" || s.id === "ink" ? " bad" : " warn", "Discord", "96") + '</span>' +
    '<b>' + esc(s.name) + '</b><small>' + esc(s.say) + '</small></button>';
}
function paintSkins(){
  var list = $("skinList"); if (!list) return;
  if (!list.firstChild){
    list.innerHTML = SKINS.map(skinTile).join("");
    list.querySelectorAll(".sktile").forEach(function(b){ b.addEventListener("click", function(){ setSkin(b.dataset.skin); }); });
  }
  var now = skinNow();
  list.querySelectorAll(".sktile").forEach(function(b){
    var on = b.dataset.skin === now;
    b.classList.toggle("on", on); b.setAttribute("aria-checked", on ? "true" : "false");
  });
  /* the game posters are Glass's own setting; under another skin it says why they are not here */
  var glass = now === "glass";
  $("skOptHead").textContent = glass ? "GLASS: GAME POSTER" : skinName(now).toUpperCase() + ": ITS OWN SETTINGS";
  $("gthemeList").hidden = !glass;
  $("skNone").hidden = glass;
  $("skNoneTxt").textContent = skinName(now) + " brings its own background, so it has no game poster: the game themes belong to Glass. " +
    skinName(now) + " has no settings of its own yet." + (gtheme ? " The poster you picked comes back when you return to Glass." : "");
}
$("skToGlass").addEventListener("click", function(){ setSkin("glass"); });
(function(){
  var k = "glass";
  try { k = localStorage.getItem("nit.skin") || "glass"; } catch(e){}
  setSkin(k, true);
})();
