/* ===========================================================================
   MOTION
   MOTION.md is the language; web/tokens.css holds its words (durations,
   curves, distances). Everything here reads them, so one change to a token
   changes every movement. With Windows' animation effects off, movement
   becomes a quick fade and nothing travels.
   =========================================================================== */
var MO = {
  tok: function(n){ return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); },
  ms: function(n){ var v = MO.tok(n); return v.indexOf("ms") > 0 ? parseFloat(v) : parseFloat(v) * 1000; },
  px: function(n){ return parseFloat(MO.tok(n)) || 0; },
  still: function(){ return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }
};

/* ---- a hand-off: the outgoing state leaves, then the incoming one arrives ----
   dir is +1 for forward, -1 for back; axis "x" or "y". The outgoing element is
   lifted out of the flow for its exit, so the incoming one takes its place
   without anything moving underneath. The incoming one starts when the exit
   is about four fifths done. */
function handoff(out, inn, dir, axis, done){
  axis = axis || "y"; dir = dir || 1;
  var exit = MO.ms("--dur-exit"), enter = MO.ms("--dur-enter");
  var rise = MO.still() ? 0 : MO.px("--rise"), sink = MO.still() ? 0 : MO.px("--sink");
  var T = function(v){ return axis === "x" ? "translate3d(" + v + "px,0,0)" : "translate3d(0," + v + "px,0)"; };
  var two = out && out !== inn;
  if (two){
    out.style.position = "absolute";
    out.style.left = out.offsetLeft + "px"; out.style.top = out.offsetTop + "px";
    out.style.width = out.getBoundingClientRect().width + "px";
    out.style.pointerEvents = "none";
    var a = out.animate([{opacity:1, transform:T(0)}, {opacity:0, transform:T(-dir * sink)}],
                        {duration:exit, easing:MO.tok("--ease-in"), fill:"forwards"});
    a.onfinish = function(){ if (out._gone) out._gone(); else out.style.cssText = ""; a.cancel(); };
  }
  if (!inn){ return; }
  /* the wait is part of the animation, so the whole hand-off runs on one clock */
  inn.animate([{opacity:0, transform:T(dir * rise)}, {opacity:1, transform:T(0)}],
              {duration:enter, delay:two ? exit * parseFloat(MO.tok("--overlap")) : 0,
               easing:MO.tok("--ease-out"), fill:"backwards"})
    .onfinish = function(){ if (done) done(); };
}
/* the same, for a box whose content is replaced in place */
function swapContent(el, html, dir, axis){
  if (!el.firstChild){ el.innerHTML = html; return; }
  var old = document.createElement("div"); old.className = "swap-old";
  while (el.firstChild) old.appendChild(el.firstChild);
  var neu = document.createElement("div"); neu.className = "swap-new"; neu.innerHTML = html;
  el.appendChild(old); el.appendChild(neu);
  old._gone = function(){ if (old.parentNode) old.parentNode.removeChild(old); };
  handoff(old, neu, dir, axis, function(){
    if (!neu.parentNode) return;
    while (neu.firstChild) el.insertBefore(neu.firstChild, neu);
    neu.remove();
  });
  return neu;
}

/* ---- text that changes in place: out, then in, never both ---- */
function swapText(el, text){
  if (!el || el.textContent === text) return;
  if (el._swapping){ el._next = text; return; }
  if (!el.textContent || MO.still()){ el.textContent = text; return; }
  el._swapping = true;
  var q = MO.ms("--dur-state");
  el.animate([{opacity:1}, {opacity:0}], {duration:q, easing:MO.tok("--ease-in")}).onfinish = function(){
    el.textContent = el._next != null ? el._next : text; el._next = null;
    el.animate([{opacity:0, transform:"translate3d(0," + (MO.still() ? 0 : 4) + "px,0)"}, {opacity:1, transform:"none"}],
               {duration:MO.ms("--dur-enter"), easing:MO.tok("--ease-out")}).onfinish = function(){ el._swapping = false; };
  };
}

/* ---- scrolling only when it has to ----
   A box marked data-fit scrolls only when its content is clearly taller than
   it. A box that can tighten (data-fit="snug") takes back a few pixels by
   closing up its rows before it would ever show a scrollbar that moves three
   pixels. Dialogs grow instead; see followHeight. */
var SLACK = 24;
function fitScroll(el){
  var snug = el.dataset.fit === "snug", queued = false;
  var run = function(){
    queued = false;
    if (!el.offsetParent) return;
    el.classList.remove("scrolls", "snug");
    var over = el.scrollHeight - el.clientHeight;
    if (over > 0 && snug && over <= SLACK){ el.classList.add("snug"); over = el.scrollHeight - el.clientHeight; }
    if (over > 1) el.classList.add("scrolls");
  };
  var soon = function(){ if (!queued){ queued = true; requestAnimationFrame(run); } };
  try { new ResizeObserver(soon).observe(el); } catch(e){}
  new MutationObserver(soon).observe(el, {childList:true, subtree:true, characterData:true});
  el._fitScroll = run;
  run();
}
function fitScrolls(root){
  (root || document).querySelectorAll("[data-fit]").forEach(function(el){ if (!el._fitScroll) fitScroll(el); });
}

/* ---- a container follows the height of what is inside it ----
   Content that grows or shrinks never makes its panel jump: the panel eases
   from its old height to the new one. */
function followHeight(box, inner, cap){
  var last = -1, anim = null;
  var fit = function(instant){
    if (!box.offsetParent){ last = -1; return; }      /* hidden: measure again when shown */
    /* layout sizes, never getBoundingClientRect: a dialog is measured while it
       is still scaling in, and a scaled box measures short */
    var want = inner.offsetHeight + (box._extra ? box._extra() : 0);
    if (cap){
      /* a few pixels over the cap: grow past it while the window has room */
      var c = cap();
      if (want > c && want - c <= SLACK) c = Math.min(want, window.innerHeight - 2 * MO.px("--sp-16"));
      want = Math.min(want, c);
    }
    want = Math.round(want);
    if (last < 0 || instant || MO.still()){ box.style.height = want + "px"; last = want; return; }
    if (Math.abs(want - last) < 1) return;
    var from = box.offsetHeight;
    if (anim) anim.cancel();
    box.style.height = want + "px";
    anim = box.animate([{height:from + "px"}, {height:want + "px"}],
                       {duration:MO.ms("--dur-expand"), easing:MO.tok("--ease")});
    last = want;
  };
  try { new ResizeObserver(function(){ fit(false); }).observe(inner); } catch(e){}
  /* content swapped while hidden or mid-open is not always a resize: look again */
  var queued = false;
  new MutationObserver(function(){
    if (queued) return; queued = true;
    requestAnimationFrame(function(){ queued = false; fit(false); });
  }).observe(inner, {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:["class","style"]});
  window.addEventListener("resize", function(){ fit(true); });
  box._fit = fit;
  return fit;
}

/* ---- a travelling indicator: the selected item's background moves to the
   next one instead of vanishing here and appearing there ---- */
function indicator(row, sel){
  var ind = document.createElement("i"); ind.className = "ind"; ind.setAttribute("aria-hidden", "true");
  row.insertBefore(ind, row.firstChild);
  row.classList.add("has-ind");
  var placed = false;
  var put = function(){
    var on = row.querySelector(sel);
    if (!on || !on.offsetWidth){ ind.style.opacity = "0"; return; }
    ind.style.opacity = "1";
    var t = "translate3d(" + on.offsetLeft + "px," + on.offsetTop + "px,0)";
    if (!placed || MO.still()){ ind.style.transition = "none"; }
    ind.style.transform = t; ind.style.width = on.offsetWidth + "px"; ind.style.height = on.offsetHeight + "px";
    if (!placed){ void ind.offsetWidth; ind.style.transition = ""; placed = true; }
  };
  try { new ResizeObserver(put).observe(row); } catch(e){}
  new MutationObserver(put).observe(row, {subtree:true, attributes:true, attributeFilter:["class"]});
  put();
  return put;
}

/* ---- the keyboard focus ring travels between targets ---- */
(function focusRing(){
  var ring = document.createElement("i"); ring.className = "focusring"; ring.setAttribute("aria-hidden", "true");
  document.addEventListener("DOMContentLoaded", function(){ document.body.appendChild(ring); });
  if (document.body) document.body.appendChild(ring);
  var cur = null, shown = false;
  function place(){
    if (!cur || !document.contains(cur)){ ring.classList.remove("on"); shown = false; return; }
    var r = cur.getBoundingClientRect(), off = MO.px("--bw-2") * 2;
    if (!r.width){ ring.classList.remove("on"); return; }
    if (!shown){ ring.style.transition = "none"; }
    ring.style.transform = "translate3d(" + (r.left - off) + "px," + (r.top - off) + "px,0)";
    ring.style.width = (r.width + off * 2) + "px"; ring.style.height = (r.height + off * 2) + "px";
    ring.style.borderRadius = "calc(" + getComputedStyle(cur).borderTopLeftRadius + " + " + off + "px)";
    if (!shown){ void ring.offsetWidth; ring.style.transition = ""; shown = true; }
    ring.classList.add("on");
  }
  document.addEventListener("focusin", function(e){
    var el = e.target;
    var vis = false; try { vis = el.matches(":focus-visible"); } catch(err){}
    if (!vis){ cur = null; ring.classList.remove("on"); shown = false; return; }
    cur = el; document.body.classList.add("ringed"); place();
  });
  document.addEventListener("focusout", function(){ setTimeout(function(){ if (!document.activeElement || document.activeElement === document.body){ cur = null; ring.classList.remove("on"); shown = false; } }, 0); });
  document.addEventListener("pointerdown", function(){ cur = null; ring.classList.remove("on"); shown = false; }, true);
  window.addEventListener("scroll", place, true);
  window.addEventListener("resize", place);
})();
