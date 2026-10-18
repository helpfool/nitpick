/* ===========================================================================
   MOTION
   MOTION.md is the language; web/tokens.css holds its words (durations,
   curves, distances). Everything here reads them, so one change to a token
   changes every movement. With Windows' animation effects off, movement
   becomes a quick fade and nothing travels.
   =========================================================================== */
var MO = {
  /* a cubic-bezier token as a function of 0..1, for motion driven frame by frame */
  curve: function(n){
    var m = MO.tok(n).match(/cubic-bezier\(([^)]+)\)/), p = m ? m[1].split(",").map(parseFloat) : [0.25, 0.1, 0.25, 1];
    var bx = function(t){ return 3 * (1 - t) * (1 - t) * t * p[0] + 3 * (1 - t) * t * t * p[2] + t * t * t; };
    var by = function(t){ return 3 * (1 - t) * (1 - t) * t * p[1] + 3 * (1 - t) * t * t * p[3] + t * t * t; };
    return function(x){
      if (x <= 0) return 0; if (x >= 1) return 1;
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 24; i++){ t = (lo + hi) / 2; if (bx(t) < x) lo = t; else hi = t; }
      return by(t);
    };
  },
  tok: function(n){ return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); },
  ms: function(n){ var v = MO.tok(n); return v.indexOf("ms") > 0 ? parseFloat(v) : parseFloat(v) * 1000; },
  px: function(n){ return parseFloat(MO.tok(n)) || 0; },
  still: function(){ return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }
};

/* ---- a hand-off: the outgoing state leaves, then the incoming one arrives ----
   dir is +1 for forward, -1 for back; axis "x" or "y". The outgoing element is
   lifted out of the flow for its exit, so the incoming one takes its place
   without anything moving underneath. The incoming one starts when the exit
   is about four fifths done.

   Order matters, and it is the whole of this function: the outgoing element
   is pinned exactly where it is first, and only then is the incoming one
   shown (show). Shown first, the incoming one would already be in the layout
   when the outgoing one is measured, and the outgoing one would be pinned
   pushed down, narrowed or rewrapped: content visibly shifting before it
   leaves. After pinning, any drift (a margin that stops collapsing, say) is
   measured and taken back, so it leaves from precisely where it was. */
function freeze(el){
  var ref = el.firstElementChild || el, before = ref.getBoundingClientRect();
  var l = el.offsetLeft, t = el.offsetTop, w = el.offsetWidth, h = el.offsetHeight;
  el.style.position = "absolute"; el.style.left = l + "px"; el.style.top = t + "px";
  el.style.width = w + "px"; el.style.height = h + "px"; el.style.pointerEvents = "none"; el.dataset.frozen = "1";
  var after = ref.getBoundingClientRect();
  el.style.left = (l + before.left - after.left) + "px"; el.style.top = (t + before.top - after.top) + "px";
}
/* quick: a hand-off made several times a minute (a tab, a group), on the short clock */
function handoff(out, inn, dir, axis, done, show, quick){
  axis = axis || "y"; dir = dir || 1;
  /* switched back before it had finished leaving: it stops leaving and stays */
  if (inn && inn.dataset.frozen){
    inn.getAnimations().forEach(function(a){ a.cancel(); });
    delete inn.dataset.frozen; inn.style.cssText = "";
  }
  var exit = MO.ms(quick ? "--dur-quick-exit" : "--dur-exit"), enter = MO.ms(quick ? "--dur-quick" : "--dur-enter");
  var rise = MO.still() ? 0 : MO.px("--rise"), sink = MO.still() ? 0 : MO.px("--sink");
  var T = function(v){ return axis === "x" ? "translate3d(" + v + "px,0,0)" : "translate3d(0," + v + "px,0)"; };
  var two = out && out !== inn;
  if (two){
    freeze(out);
    var a = out.animate([{opacity:1, transform:T(0)}, {opacity:0, transform:T(-dir * sink)}],
                        {duration:exit, easing:MO.tok("--ease-in"), fill:"forwards"});
    a.onfinish = function(){ delete out.dataset.frozen; if (out._gone) out._gone(); else out.style.cssText = ""; a.cancel(); };
  }
  if (show) show();
  if (!inn){ return; }
  /* the wait is part of the animation, so the whole hand-off runs on one clock */
  inn.animate([{opacity:0, transform:T(dir * rise)}, {opacity:1, transform:T(0)}],
              {duration:enter, delay:two ? exit * parseFloat(MO.tok("--overlap")) : 0,
               easing:MO.tok("--ease-out"), fill:"backwards"})
    .onfinish = function(){ if (done) done(); };
}
/* the same, for a box whose content is replaced in place */
function swapContent(el, html, dir, axis, quick){
  if (!el.firstChild){ el.innerHTML = html; return; }
  var old = document.createElement("div"); old.className = "swap-old";
  while (el.firstChild) old.appendChild(el.firstChild);
  el.appendChild(old);
  var neu = document.createElement("div"); neu.className = "swap-new"; neu.innerHTML = html;
  old._gone = function(){ if (old.parentNode) old.parentNode.removeChild(old); };
  handoff(old, neu, dir, axis, function(){
    if (neu.parentNode !== el) return;              /* a newer swap has already taken it */
    while (neu.firstChild) el.insertBefore(neu.firstChild, neu);
    neu.remove();
  }, function(){ el.appendChild(neu); }, quick);
  return neu;
}

/* ---- text that changes in place: out, then in, never both ---- */
/* for text the person changed by doing something; text the measurement
   changes is just set (MOTION.md: never animated) */
function swapText(el, text){
  if (!el || el.textContent === text) return;
  if (el._swapping){ el._next = text; return; }
  if (!el.textContent || MO.still()){ el.textContent = text; return; }
  el._swapping = true;
  el.animate([{opacity:1}, {opacity:0}], {duration:MO.ms("--dur-quick-exit"), easing:MO.tok("--ease-in")}).onfinish = function(){
    el.textContent = el._next != null ? el._next : text; el._next = null;
    el.animate([{opacity:0, transform:"translate3d(0," + (MO.still() ? 0 : 4) + "px,0)"}, {opacity:1, transform:"none"}],
               {duration:MO.ms("--dur-quick"), easing:MO.tok("--ease-out")}).onfinish = function(){ el._swapping = false; };
  };
}

/* ---- scrolling only when it has to ----
   A box marked data-fit scrolls only when its content is taller than it,
   and never touches the box while it is being scrolled. Dialogs grow
   instead; see followHeight. */
var SLACK = 24;
/* no scrollbar anywhere: an end fades while there is more past it */
function fadeEdges(el, on){
  var f = MO.px("--fade"), more = on !== false && el.scrollHeight - el.clientHeight > 1;
  el.classList.toggle("faded", more);
  el.style.setProperty("--ft", more && el.scrollTop > 1 ? f + "px" : "0px");
  el.style.setProperty("--fb", more && el.scrollTop + el.clientHeight < el.scrollHeight - 1 ? f + "px" : "0px");
}
/* everything else that scrolls, wherever and whenever it is made */
var FADES = ".termbody,.sppane,.wscroll,.wframe,.mbub.tall,.mlist,.typed";
function scrollFades(){
  document.addEventListener("scroll", function(e){ if (e.target.matches && e.target.matches(FADES)) fadeEdges(e.target); }, true);
  var t = 0, all = function(){ t = 0; document.querySelectorAll(FADES).forEach(function(el){ fadeEdges(el); }); };
  var soon = function(){ if (!t) t = setTimeout(all, 150); };
  new MutationObserver(soon).observe(document.body, {childList:true, subtree:true});
  window.addEventListener("resize", soon);
  soon();
}
function fitScroll(el){
  var queued = false;
  var edges = function(){ fadeEdges(el, el.classList.contains("scrolls")); };
  var run = function(){
    queued = false;
    if (!el.offsetParent) return;
    /* content on its way out is not content: look again once it has gone */
    if (el.querySelector("[data-frozen]")){ setTimeout(soon, MO.ms("--dur-exit")); return; }
    var over = el.scrollHeight - el.clientHeight;
    if (el.classList.contains("scrolls") !== (over > 1)) el.classList.toggle("scrolls", over > 1);
    edges();
  };
  el.addEventListener("scroll", edges, {passive:true});
  var soon = function(){ if (!queued){ queued = true; requestAnimationFrame(run); } };
  /* content that grows by a transition changes no attribute as it grows:
     watch what is inside for size as well, and look again when it settles */
  var ro = null;
  try {
    ro = new ResizeObserver(soon); ro.observe(el);
    Array.prototype.forEach.call(el.children, function(c){ ro.observe(c); });
  } catch(e){}
  el.addEventListener("transitionrun", soon, true);
  el.addEventListener("transitionend", soon, true);
  new MutationObserver(function(list){
    if (ro && list.some(function(m){ return m.type === "childList" && m.target === el; }))
      Array.prototype.forEach.call(el.children, function(c){ ro.observe(c); });
    soon();
  }).observe(el, {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:["class", "data-frozen"]});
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
    if (box.classList.contains("fixedh")){ last = -1; return; }   /* it keeps the height it was given */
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
    /* the same curve the window reshapes on, so a box never clips what is still leaving it */
    anim = box.animate([{height:from + "px"}, {height:want + "px"}],
                       {duration:MO.ms("--dur-open"), easing:MO.tok("--ease-open")});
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
/* put(true) places it at once, with no travel: for a row just shown. follow:
   it goes to whatever the pointer is on, so a click lands where it already is */
function indicator(row, sel, follow){
  var ind = document.createElement("i"); ind.className = "ind"; ind.setAttribute("aria-hidden", "true");
  row.insertBefore(ind, row.firstChild);
  row.classList.add("has-ind");
  var placed = false, over = null;
  if (follow){
    row.addEventListener("pointerover", function(ev){ var b = ev.target.closest && ev.target.closest("button"); if (b && b.parentNode === row && b !== over){ over = b; put(); } });
    row.addEventListener("pointerleave", function(){ if (over){ over = null; put(); } });
  }
  var put = function(now){
    var on = over || row.querySelector(sel);
    if (!on || !on.offsetWidth){ ind.style.opacity = "0"; return; }
    ind.style.opacity = "1";
    var t = "translate3d(" + on.offsetLeft + "px," + on.offsetTop + "px,0)";
    var jump = !placed || now === true || MO.still();
    if (jump){ ind.style.transition = "none"; }
    ind.style.transform = t; ind.style.width = on.offsetWidth + "px"; ind.style.height = on.offsetHeight + "px";
    if (jump){ void ind.offsetWidth; ind.style.transition = ""; placed = true; }
  };
  /* every item is watched for its size too: a tab that grows, say a count
     appearing in it, moves the ones after it, and the surface goes with them */
  var ro = null;
  var watch = function(){ if (!ro) return; ro.disconnect(); ro.observe(row); Array.prototype.forEach.call(row.children, function(c){ if (c !== ind) ro.observe(c); }); };
  try { ro = new ResizeObserver(put); } catch(e){}
  watch();
  new MutationObserver(function(list){
    if (list.some(function(m){ return m.type === "childList" && m.target === row; })) watch();
    put();
  }).observe(row, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:["class", "hidden"]});
  put();
  return put;
}

/* ---- the keyboard focus ring travels between targets ----
   It follows its target, not the moment it was focused: a field focused as
   its dialog slides and scales in is still moving, so the ring re-measures
   every frame while the target moves and settles to a slow check once it is
   still. A click hides it, and the next frame asks again whether what has
   focus should show it, since clicking a field that already has focus never
   says so with a focus event. */
(function focusRing(){
  var ring = document.createElement("i"); ring.className = "focusring"; ring.setAttribute("aria-hidden", "true");
  document.addEventListener("DOMContentLoaded", function(){ document.body.appendChild(ring); });
  if (document.body) document.body.appendChild(ring);
  var cur = null, shown = false, last = "", calm = 0, timer = 0, frame = 0, placedFor = null;
  function hide(){ cur = null; placedFor = null; ring.classList.remove("on"); shown = false; last = ""; cancelAnimationFrame(frame); clearTimeout(timer); }
  function place(){
    if (!cur || !document.contains(cur)){ hide(); return; }
    var r = cur.getBoundingClientRect(), off = MO.px("--bw-2") * 2;
    if (!r.width){ ring.classList.remove("on"); return; }
    var key = [r.left, r.top, r.width, r.height].map(function(v){ return v.toFixed(1); }).join(",");
    if (key !== last){
      /* a new target: travel to it. The same target moving: stick to it exactly */
      ring.style.transition = shown && placedFor && placedFor !== cur ? "" : "opacity var(--dur-state) var(--ease)";
      ring.style.transform = "translate3d(" + (r.left - off) + "px," + (r.top - off) + "px,0)";
      ring.style.width = (r.width + off * 2) + "px"; ring.style.height = (r.height + off * 2) + "px";
      ring.style.borderRadius = "calc(" + getComputedStyle(cur).borderTopLeftRadius + " + " + off + "px)";
      shown = true; placedFor = cur; last = key; calm = 0;
    } else calm++;
    ring.classList.add("on");
  }
  function follow(){
    cancelAnimationFrame(frame); clearTimeout(timer);
    if (!cur) return;
    place();
    if (calm < 30) frame = requestAnimationFrame(follow);
    else timer = setTimeout(follow, 250);
  }
  function show(el){ cur = el; calm = 1; document.body.classList.add("ringed"); place(); follow(); }
  /* a text field shows focus with its own edge, so the ring stays away from it */
  function visible(el){ try { return el.matches(":focus-visible") && !el.matches("input:not([type]),input[type=text],input[type=number]"); } catch(e){ return false; } }
  document.addEventListener("focusin", function(e){ if (visible(e.target)) show(e.target); else hide(); });
  document.addEventListener("focusout", function(){ setTimeout(function(){ if (!document.activeElement || document.activeElement === document.body) hide(); }, 0); });
  document.addEventListener("pointerdown", function(){
    hide();
    requestAnimationFrame(function(){ var a = document.activeElement; if (a && a !== document.body && visible(a)) show(a); });
  }, true);
  window.addEventListener("scroll", function(){ if (cur){ calm = 0; follow(); } }, true);
  window.addEventListener("resize", function(){ if (cur){ calm = 0; follow(); } });
})();

/* ---- a menu that grows out of its control ----
   The control's own box opens into the menu, downward from the control, or
   centred on it where there is no room below. A dropdown's value chosen is
   the control's at once and the menu fades where it is; anything else closes
   the box back to the control's outline. The box is one surface whose
   outline is animated; the options sit still beneath it, clipped to it. */
var openMenu = null;
function morphMenu(trigger, opts, onPick, cls){
  if (openMenu) openMenu.close(null);
  var r = trigger.getBoundingClientRect(), cs = getComputedStyle(trigger);
  var surf = document.createElement("div"); surf.className = "mmenu" + (cls ? " " + cls : "");
  var list = document.createElement("div"); list.className = "mlist" + (cls ? " " + cls : ""); list.setAttribute("role", "listbox");
  list.innerHTML = opts.map(function(o, i){
    return '<button type="button" role="option" class="mopt' + (o.on ? " on" : "") + '" data-i="' + i + '" aria-selected="' + (o.on ? "true" : "false") + '">' + o.html + '</button>';
  }).join("");
  document.body.appendChild(surf); document.body.appendChild(list);
  var edge = MO.px("--sp-8");
  var W = Math.max(r.width, list.offsetWidth), H = list.offsetHeight;
  var anchor = list.querySelector(".mopt.on") || list.querySelector(".mopt");
  /* it opens downward from the control; with no room below it centres on the control */
  var top = r.bottom + MO.px("--sp-4");
  if (top + H > window.innerHeight - edge) top = r.top + r.height / 2 - H / 2;
  top = Math.max(edge, Math.min(top, window.innerHeight - edge - H));
  if (H > window.innerHeight - edge * 2){ top = edge; H = window.innerHeight - edge * 2; list.classList.add("scrolls"); }
  var left = Math.min(Math.max(edge, r.left), window.innerWidth - W - edge);
  var rect = {l:left, t:top, w:W, h:H};
  [surf, list].forEach(function(el){ el.style.left = left + "px"; el.style.top = top + "px"; el.style.width = W + "px"; el.style.height = H + "px"; });
  var ms = getComputedStyle(surf);
  var shut = {left:r.left + "px", top:r.top + "px", width:r.width + "px", height:r.height + "px",
              backgroundColor:cs.backgroundColor, borderColor:cs.borderTopColor, borderRadius:cs.borderTopLeftRadius};
  var wide = {left:left + "px", top:top + "px", width:W + "px", height:H + "px",
              backgroundColor:ms.backgroundColor, borderColor:ms.borderTopColor, borderRadius:ms.borderTopLeftRadius};
  var still = MO.still(), clip = 0, R = ms.borderTopLeftRadius;
  var follow = function(){
    var b = surf.getBoundingClientRect();
    list.style.clipPath = "inset(" + Math.max(0, b.top - rect.t) + "px " + Math.max(0, rect.l + rect.w - b.right) + "px " +
      Math.max(0, rect.t + rect.h - b.bottom) + "px " + Math.max(0, b.left - rect.l) + "px round " + R + ")";
    clip = requestAnimationFrame(follow);
  };
  var anim = function(frames, opt, after){
    cancelAnimationFrame(clip); follow();
    var a = surf.animate(frames, opt);
    a.onfinish = function(){ cancelAnimationFrame(clip); after(); };
    return a;
  };
  trigger.classList.add("menuon");
  if (anchor){ try { anchor.focus({preventScroll:true}); } catch(e){} if (list.classList.contains("scrolls")) anchor.scrollIntoView({block:"nearest"}); }
  if (still){ list.animate([{opacity:0}, {opacity:1}], {duration:MO.ms("--dur-state")}); }
  /* the box fades over the control at the start and off it at the end, so
     what is only on the control (its chevron) crossfades rather than cuts */
  var faded = function(k, o){ var c = {}; for (var p in k) c[p] = k[p]; c.opacity = o; return c; };
  if (!still) anim([faded(shut, 0), {opacity:1, offset:.3}, faded(wide, 1)], {duration:MO.ms("--dur-quick"), easing:MO.tok("--ease-out")}, function(){ list.style.clipPath = ""; });
  var done = false;
  var close = function(pick){
    if (done) return; done = true; openMenu = null;
    document.removeEventListener("pointerdown", away, true);
    document.removeEventListener("keydown", key, true);
    /* a dropdown's value, chosen: it is the field's at once and the menu fades where it is. Nothing slides */
    if (pick != null && cls === "selmenu"){
      cancelAnimationFrame(clip); surf.getAnimations().forEach(function(x){ x.cancel(); }); list.style.clipPath = "";
      trigger.classList.remove("menuon");
      if (onPick) onPick(opts[pick].value);
      var fade = {duration:MO.ms("--dur-quick-exit"), easing:MO.tok("--ease-in"), fill:"forwards"};
      surf.animate([{opacity:1}, {opacity:0}], fade);
      list.animate([{opacity:1}, {opacity:0}], fade).onfinish = function(){ surf.remove(); list.remove(); };
      return;
    }
    var o2 = {duration:MO.ms("--dur-quick"), easing:MO.tok("--ease"), fill:"forwards"};
    var chosen = pick != null ? list.querySelector('.mopt[data-i="' + pick + '"]') : null;
    list.querySelectorAll(".mopt").forEach(function(b){
      if (b !== chosen) b.animate([{opacity:1}, {opacity:0}], {duration:MO.ms("--dur-exit") * .6, easing:MO.tok("--ease-in"), fill:"forwards"});
    });
    /* the choice is simply the control's new value: the menu closing is the only motion */
    if (chosen) chosen.animate([{opacity:1}, {opacity:0}], {duration:MO.ms("--dur-exit") * .6, easing:MO.tok("--ease-in"), fill:"forwards"});
    var end = function(){
      trigger.classList.remove("menuon");
      if (pick != null && onPick) onPick(opts[pick].value);
      surf.remove(); list.remove();
    };
    if (still){ list.animate([{opacity:1}, {opacity:0}], o2).onfinish = end; surf.remove(); }
    else anim([faded(wide, 1), {opacity:1, offset:.7}, faded(shut, 0)], o2, end);
  };
  var away = function(ev){
    if (list.contains(ev.target)) return;
    if (ev.target === trigger || trigger.contains(ev.target)){ ev.preventDefault(); ev.stopPropagation(); }
    close(null);
  };
  var key = function(ev){
    var items = Array.prototype.slice.call(list.querySelectorAll(".mopt")), i = items.indexOf(document.activeElement);
    if (ev.key === "Escape"){ ev.stopPropagation(); ev.preventDefault(); close(null); trigger.focus(); }
    else if (ev.key === "ArrowDown"){ ev.preventDefault(); (items[i + 1] || items[0]).focus(); }
    else if (ev.key === "ArrowUp"){ ev.preventDefault(); (items[i - 1] || items[items.length - 1]).focus(); }
    else if (ev.key === "Tab"){ close(null); }
  };
  list.addEventListener("click", function(ev){ var b = ev.target.closest(".mopt"); if (b) close(+b.dataset.i); });
  setTimeout(function(){
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key, true);
  }, 0);
  openMenu = {close:close, el:list};
  return openMenu;
}

/* ---- tooltips: ours, never the system's ----
   A title becomes data-tt the moment it is set, so the system never shows
   its own. Ours arrives after a short rest, and at once for the next thing
   while one is up or has only just gone. */
var TIPWAIT = 250, TIPCHAIN = 500;
function tips(){
  var tip = document.createElement("div"); tip.className = "tip"; tip.setAttribute("role", "tooltip");
  document.body.appendChild(tip);
  var cur = null, t = 0, gone = -1e9;
  var take = function(el){
    var v = el.getAttribute("title"); if (v === null) return;
    if (v) el.dataset.tt = v; else delete el.dataset.tt;
    el.removeAttribute("title");
    if (el === cur && tip.classList.contains("on")) tip.textContent = v;
  };
  document.querySelectorAll("[title]").forEach(take);
  new MutationObserver(function(list){
    list.forEach(function(m){
      if (m.type === "attributes"){ take(m.target); return; }
      m.addedNodes.forEach(function(n){ if (n.nodeType === 1){ take(n); n.querySelectorAll("[title]").forEach(take); } });
    });
  }).observe(document.documentElement, {attributes:true, attributeFilter:["title"], childList:true, subtree:true});
  /* under it, or over it when there is no room below; never past the window's edge */
  var place = function(el){
    var r = el.getBoundingClientRect(), g = MO.px("--sp-8"), w = tip.offsetWidth, h = tip.offsetHeight;
    var x = Math.max(g, Math.min(innerWidth - w - g, r.left + r.width / 2 - w / 2)), y = r.bottom + g;
    if (y + h > innerHeight - g) y = Math.max(g, r.top - g - h);
    tip.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
  };
  var hide = function(){
    clearTimeout(t);
    if (tip.classList.contains("on")) gone = performance.now();
    tip.classList.remove("on"); cur = null;
  };
  document.addEventListener("pointerover", function(ev){
    var el = ev.target.closest ? ev.target.closest("[data-tt]") : null;
    if (el === cur) return;
    var chain = tip.classList.contains("on") || performance.now() - gone < TIPCHAIN;
    hide();
    if (!el) return;
    cur = el;
    var show = function(){
      if (cur !== el || !el.isConnected || !el.dataset.tt) return;
      tip.textContent = el.dataset.tt; place(el); tip.classList.add("on");
    };
    if (chain) show(); else t = setTimeout(show, TIPWAIT);
  });
  document.addEventListener("pointerdown", hide, true);
  document.addEventListener("scroll", hide, true);
  window.addEventListener("blur", hide);
}
