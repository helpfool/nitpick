/* ===========================================================================
   THE BUSY ORB
   thinking-orbs draws the animation; this puts it on the page. One clock for
   every orb, so they stay in phase and cost one animation frame between them.

   Two ways in:
     markup   <i class="orb" data-orb="searching" data-size="48"></i>
              found on its own as soon as it lands in the page
     by hand  orbAttach(el, "composing", 64)  /  orbDetach(el)

   Any size: the library's 64 tuning draws anything from 40 up, its 20
   tuning anything smaller.

   An orb means something is happening. It never means something is wrong, so
   it is always drawn in the library's neutral ink, never a status colour.
   =========================================================================== */
var ORBS = [], orbRAF = 0, ORBSEEN = {}, ORB_WAIT = 350;   /* nothing shorter earns an orb */
/* Nit's composing beat is a fixed 380ms, so the general wait would leave it
   blinking. It is a deliberate pause, not work that might finish instantly. */
var ORB_GATE = { composing: 120 };
var orbStill = matchMedia("(prefers-reduced-motion: reduce)");

/* Dark is whatever the nearest data-theme says, so the sun and moon switch
   moves the orbs with everything else. */
function orbDark(el){
  var n = el.closest && el.closest("[data-theme]");
  return !n || n.dataset.theme !== "light";
}

/* Breathing is the one that runs while nothing is happening, so it is held
   right down: PERSONA.md says nothing moves unless something changed. */
var ORB_RATE = { breathing: 0.28 };

function orbAttach(el, state, size){
  if (!el || !window.THINKING_ORBS) return null;
  size = Math.max(16, Math.round(+size || 64));
  var o = el._orb;
  if (o){ o.state = state; o.rate = ORB_RATE[state] || 1; return o; }
  var cv = document.createElement("canvas");
  var dpr = Math.min(2, window.devicePixelRatio || 1);       /* the library caps at 2 */
  cv.width = Math.round(size * dpr); cv.height = Math.round(size * dpr);
  cv.style.width = size + "px"; cv.style.height = size + "px";
  cv.setAttribute("role", "img");
  cv.setAttribute("aria-label", state === "breathing" ? "waiting" : state + "…");
  el.appendChild(cv);
  o = el._orb = { el: el, cv: cv, ctx: cv.getContext("2d"), size: size, dpr: dpr,
                  state: state, rate: ORB_RATE[state] || 1, on: true, key: "" };
  try {
    o.io = new IntersectionObserver(function(es){ o.on = es[0].isIntersecting; });
    o.io.observe(el);
  } catch (e){ o.on = true; }
  ORBS.push(o);
  orbRun();
  return o;
}

/* Turn one slot on or off. state null means the work is over: the orb goes
   at once, and it never appeared at all if the work was quicker than the wait. */
function orbSlot(el, state, size, key){
  if (!el) return;
  if (!state){
    if (el._orb) orbDetach(el);
    if (key){ delete ORBSEEN[key]; delete ORBSEEN[key + "!"]; }
    return;
  }
  var now = performance.now();
  if (key){ if (!ORBSEEN[key]) ORBSEEN[key] = now; ORBSEEN[key + "!"] = now; }
  var o = orbAttach(el, state, size);
  if (o && key) o.key = key;
}

function orbDetach(el){
  var o = el && el._orb; if (!o) return;
  if (o.io) o.io.disconnect();
  if (o.cv.parentNode) o.cv.parentNode.removeChild(o.cv);
  ORBS.splice(ORBS.indexOf(o), 1);
  el._orb = null;
}

/* Attaches every orb the markup asked for, and takes away any that went. The
   key survives a re-render, so the wait is counted from the first time the
   work appeared rather than from the last repaint. */
function orbScan(root){
  var now = performance.now();
  (root || document).querySelectorAll("[data-orb]").forEach(function(el){
    var state = el.dataset.orb, size = +el.dataset.size || 64;
    var key = el.dataset.orbKey || (state + ":" + size + ":" + (el.parentNode ? el.parentNode.className : ""));
    if (!ORBSEEN[key]) ORBSEEN[key] = now;
    ORBSEEN[key + "!"] = now;                        /* last seen, for pruning */
    var o = orbAttach(el, state, size);
    if (o) o.key = key;
  });
  Object.keys(ORBSEEN).forEach(function(k){
    if (k.slice(-1) === "!" && now - ORBSEEN[k] > 2000){ delete ORBSEEN[k]; delete ORBSEEN[k.slice(0, -1)]; }
  });
  orbPrune();
}
/* A re-render throws the old markup away; the orbs that were in it go too. */
function orbPrune(){
  for (var i = ORBS.length - 1; i >= 0; i--){
    if (!ORBS[i].cv.isConnected){
      if (ORBS[i].io) ORBS[i].io.disconnect();
      ORBS[i].el._orb = null;
      ORBS.splice(i, 1);
    }
  }
}

function orbRun(){
  if (orbRAF || !ORBS.length || document.hidden) return;
  orbRAF = requestAnimationFrame(orbFrame);
}
function orbFrame(now){
  orbRAF = 0;
  orbPrune();                                      /* so the loop can stop when the last one goes */
  var TO = window.THINKING_ORBS, t = now / 1000, still = orbStill.matches, gated = false;
  for (var i = 0; i < ORBS.length; i++){
    var o = ORBS[i];
    if (!o.on) continue;
    /* the wait: until the work has lasted long enough, nothing is drawn */
    if (o.key && now - ORBSEEN[o.key] < (ORB_GATE[o.state] || ORB_WAIT)){
      o.cv.style.opacity = "0"; gated = true; continue;      /* its first frame is still owed */
    }
    o.cv.style.opacity = "1";
    if (still && o.painted) continue;                /* one frame, then stop */
    var r = TO.resolvePreset(o.state, o.size >= 40 ? 64 : 20);
    var ctx = o.ctx;
    ctx.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
    ctx.clearRect(0, 0, o.size, o.size);
    TO.MODE_DRAWS[r.mode](ctx, o.size, (still ? 1.7 : t * o.rate) * r.speed, orbDark(o.el), r.opts);
    o.painted = true;
  }
  /* reduced motion stops after one frame each, but has to come back while any
     orb is still behind its wait and has not had that frame yet */
  if (!still || gated) orbRun();
}
/* orbs written into the page anywhere are found and started as they land */
var orbQueued = false;
new MutationObserver(function(){
  if (orbQueued) return; orbQueued = true;
  requestAnimationFrame(function(){ orbQueued = false; orbScan(document); });
}).observe(document.documentElement, {childList:true, subtree:true});
document.addEventListener("visibilitychange", function(){
  if (document.hidden){ if (orbRAF) cancelAnimationFrame(orbRAF); orbRAF = 0; } else orbRun();
});
try { orbStill.addEventListener("change", function(){ ORBS.forEach(function(o){ o.painted = false; }); orbRun(); }); } catch (e){}
