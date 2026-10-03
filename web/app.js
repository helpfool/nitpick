/* Storage keys moved from nd. to nit. with the rename. Runs before anything
   reads a setting. Delete this block after the first public release. */
(function(){
  try {
    var old = [], i, k;
    for (i = 0; i < localStorage.length; i++){       /* list first - writing reindexes */
      k = localStorage.key(i);
      if (k && k.indexOf("nd.") === 0) old.push(k);
    }
    for (i = 0; i < old.length; i++){
      k = old[i];
      var nk = "nit." + k.slice(3);
      if (localStorage.getItem(nk) === null) localStorage.setItem(nk, localStorage.getItem(k));
      localStorage.removeItem(k);
    }
  } catch(e){}
})();

/* ============ theme ============ */
/* Dark only for now. The values live in web/tokens.css. */

/* Each kind of alert can be on or off, and make a sound or not, under the
   master switch. Single timeouts start off: on a busy line they fire
   constantly and mean nothing. */
var ALERTKINDS = [
  {id:"down",    name:"A box stops answering", desc:"Three checks in a row got nothing back.", on:1, snd:1},
  {id:"back",    name:"A box answers again",   desc:"It came back after a gap.", on:1, snd:1},
  {id:"timeout", name:"A single missed check", desc:"One check got nothing back. Normal on a busy line, so this starts off.", on:0, snd:0},
  {id:"dns",     name:"Steam's address changes", desc:"Your DNS handed back a different address for Steam, or stopped answering.", on:1, snd:0}
];
function loadAlertPrefs(){
  var saved = null, old = {};
  try { saved = JSON.parse(localStorage.getItem("nit.alerts2") || "null"); } catch(e){}
  try { old = JSON.parse(localStorage.getItem("nit.alerts") || "{}") || {}; } catch(e){}
  var out = {};
  ALERTKINDS.forEach(function(k){
    var s0 = saved && saved[k.id];
    out[k.id] = s0 ? {on:!!s0.on, snd:!!s0.snd}
      : {on: old[k.id] === undefined ? !!k.on : !!old[k.id],
         snd: !!k.snd && old.sound !== false && old.sound !== 0};
  });
  return out;
}
function saveAlertPrefs(){ try { localStorage.setItem("nit.alerts2", JSON.stringify(alertPrefs)); } catch(e){} }
function eventKind(m){
  if (/is down \(3 in a row\)/.test(m)) return "down";
  if (/recovered after/.test(m)) return "back";
  if (/timeout$/.test(m)) return "timeout";
  if (/DNS answer changed|DNS lookup failed|New Steam IP seen/.test(m)) return "dns";
  return "other";
}

var SLOTS = 60, els = {}, order = [], cfg = {}, lastData = null, lastEventId = 0, built = false;
var arrange = false;
var detail = localStorage.getItem("nit.detail") === "1";   /* extra statistics on the cards */
var bell = localStorage.getItem("nit.bell") !== "0";   /* master switch, on unless turned off */
var alertPrefs = loadAlertPrefs();
var pinned = localStorage.getItem("nit.pin") !== "0";   /* open unless collapsed */
var motion = localStorage.getItem("nit.motion") !== "0";
var fontId = localStorage.getItem("nit.font") || "saira";
var editingKey = null, detailKey = null, detailMins = 10, traceTimer = null, audio = null;
var tab = localStorage.getItem("nit.tab") || "dns", toolMode = null, bloat = null;
var uiPaused = false, waitingResume = false, resumeFrom = -1;

function $(id){ return document.getElementById(id); }

/* ============ icons ============
   One set, one style: 24-unit grid, round caps and joins, 1.75 stroke,
   drawn at 18px. Every icon in the product comes from here. */
var ICONPATH = {
  edit:     '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  details:  '<path d="M4 6h16M4 12h16M4 18h10"/>',
  compact:  '<path d="M4 9h16M4 15h16"/>',
  pause:    '<path d="M9 5v14M15 5v14"/>',
  play:     '<path d="M8 5.5v13l10.5-6.5z"/>',
  arrange:  '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
  add:      '<path d="M12 5v14M5 12h14"/>',
  bell:     '<path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6M10.5 20h3"/>',
  bellOff:  '<path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6M10.5 20h3M4 3l16 18"/>',
  sun:      '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/>',
  chevronRight:'<path d="M9 6l6 6-6 6"/>',
  chevronLeft: '<path d="M15 6l-6 6 6 6"/>',
  chevronDown: '<path d="M6 9l6 6 6-6"/>',
  close:    '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  bloat:    '<path d="M3 12h4l3 7 4-14 3 7h4"/>',
  mtu:      '<rect x="3.5" y="7" width="17" height="10" rx="2"/><path d="M8 7v10M12 7v10"/>',
  heat:     '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  conns:    '<path d="M6 9V6a3 3 0 0 1 6 0M9 12v6M4 12h16v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  reset:    '<path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/>',
  power:    '<path d="M12 4v8M7 6a8 8 0 1 0 10 0"/>',
  arrowUp:  '<path d="M12 20V6M6.5 11.5L12 6l5.5 5.5"/>',
  open:     '<path d="M14 4h6v6M20 4l-8.5 8.5M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
  sound:    '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>',
  soundOff: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M16 10l4 4M20 10l-4 4"/>',
  pin:      '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/>'
};
function icon(name, size){
  var n = size || 18;
  return '<svg class="ic" width="' + n + '" height="' + n + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
         'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONPATH[name] + '</svg>';
}
/* fills every <i data-ic> slot in the page, once */
function fillIcons(root){
  (root || document).querySelectorAll("i[data-ic]").forEach(function(el){
    var cls = el.className.replace(/icn/, "").trim();
    el.outerHTML = icon(el.dataset.ic).replace('class="ic"', 'class="ic' + (cls ? " " + cls : "") + '"');
  });
}
var ICON = { edit: icon("edit", 16) };
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function api(path, body){ return fetch(path, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body||{})}).then(function(r){ return r.json(); }); }
function msTxt(v){ return v == null || v < 0 ? "--" : v + "ms"; }
/* The once-a-second repaint rewrites card classes. Anything the drag owns has
   to survive it, or a held card drops back under its neighbours mid-drag. */
var CARDKEEP = ["grabbed", "dragging", "moving", "fl"];
function setCardClass(c, base){
  var keep = "";
  CARDKEEP.forEach(function(k){ if (c.classList.contains(k)) keep += " " + k; });
  c.className = base + keep;
}
function statusKind(s){ return (s==="DOWN"||s==="TIMEOUT") ? "bad" : (s==="HIGH"||s==="UNSTABLE") ? "warn" : "ok"; }
/* ink reads as text, fill paints dots, bars, stripes and backgrounds */
function kindColor(k){ return k==="bad" ? "var(--badInk)" : k==="warn" ? "var(--slowInk)" : "var(--fastInk)"; }
function kindFill(k){ return k==="bad" ? "var(--bad)" : k==="warn" ? "var(--slow)" : "var(--fast)"; }
function kindBg(k){ return k==="bad" ? "var(--badBg)" : k==="warn" ? "var(--slowBg)" : "var(--fastBg)"; }
function cssVar(n){ return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
function colorFor(v, t){
  if (v < 0) return "var(--bad)";
  var base = (t && t.min != null && t.min > 0) ? t.min : Math.max(1, (t ? t.highMs : 300) * 0.3);
  var hi = t ? t.highMs : 300;
  if (v >= hi * 1.35) return "var(--hot)";
  if (v >= hi) return "var(--slow)";
  if (v <= base * 1.4) return "var(--fast)";
  if (v <= base * 2.2) return "var(--slow)";
  return "var(--slow)";
}
function skTable(rows, cols){
  var h = "";
  for (var r = 0; r < rows; r++){
    h += '<div class="skrow">';
    for (var c = 0; c < cols; c++) h += '<div class="sk" style="width:' + (55 + ((r*7+c*13) % 40)) + '%"></div>';
    h += '</div>';
  }
  return h;
}
/* ============ faces ============ */
/* Names only. Every value lives in web/tokens.css.
   steady:false means the face has no tabular-figure feature, so live
   numbers change width as they tick. */
var FONTLIST = [
  {id:"saira",     name:"Saira",     note:"The default. Clear and even.",    steady:true},
  {id:"exo2",      name:"Exo 2",     note:"Squared off, slightly athletic.", steady:true},
  {id:"comfortaa", name:"Comfortaa", note:"Rounded and friendly.",           steady:false},
  {id:"orbitron",  name:"Orbitron",  note:"Wide and technical.",             steady:false}
];
function setFont(id){
  var f = null; FONTLIST.forEach(function(x){ if (x.id === id) f = x; });
  fontId = f ? f.id : "saira";
  localStorage.setItem("nit.font", fontId);
  document.documentElement.dataset.font = fontId;
  document.querySelectorAll(".font").forEach(function(b){ b.className = "font" + (b.dataset.id === fontId ? " on" : ""); });
  Object.keys(els).forEach(function(k){ els[k].lastSample = -1; });
}
/* The switch stays in the header, but there is only the dark theme for now. */
function lightLater(){
  notify("Light mode is coming later.", "info", "For now Nitpick is dark only. Nothing changed.");
}

/* ============ what each target is ============ */
var KNOWN = {
  "192.168.0.1":"Your own router, sitting in your home. If this one fails, the problem is inside your house: the cable, the Wi-Fi, or the router itself.",
  "1.1.1.1":"Cloudflare's free public DNS service. Nothing to do with you personally - it is used as a landmark because it is one of the best-connected addresses on the internet. If you can reach it, the internet works.",
  "8.8.8.8":"Google's free public DNS service. A second landmark alongside Cloudflare, so one company having a bad day cannot fool you.",
  "api.steampowered.com":"Steam's web API - the part of Steam your browser and the store talk to. Tested over TCP 443, the same HTTPS your browser uses.",
  "162.254.195.44":"A Steam Connection Manager. These are the servers your Steam client logs into and stays connected to the whole time you are online. When they are unreachable Steam goes offline, your friends list dies, and online games will not start.",
  "162.254.193.6":"A second Steam Connection Manager. Two of them, so one server being busy does not look like an outage.",
  "9.9.9.9":"Quad9's free public DNS service. A third landmark, on a different network again, so no single operator having a bad day can fool you.",
  "208.67.222.222":"OpenDNS, run by Cisco. Kept as a second path to somewhere distant: if it holds up while the others do not, the fault is on one route rather than on your line."
};
var GROUPWHAT = {
  LOCAL:"Something inside your home network. If this fails, the fault is on your side of the line.",
  INTERNET:"A well-connected landmark out on the wider internet, used to prove whether the internet itself is reachable.",
  STEAM:"A Steam server. If these fail while the internet landmarks are fine, the problem is between you and Steam specifically.",
  DOMESTIC:"A server close to you. Compare it against the distant ones to tell a fault near you from one further down the line.",
  ROUTE:"An alternative path to somewhere distant, kept for comparison against the main one.",
  OTHER:"A target you added yourself."
};
function describeTarget(t){ return KNOWN[t.host] || GROUPWHAT[t.group] || GROUPWHAT.OTHER; }

/* ============ what each event means ============ */
function explainEvent(m){
  if (/is down \(3 in a row\)/.test(m)) return "Three checks in a row got no reply, so this target is now treated as down. This is the point where it stops being noise and becomes a real outage.";
  if (/recovered after/.test(m)) return "It answered again after missing some checks. The number tells you how long the gap was in seconds.";
  if (/timeout$/.test(m)) return "One single check got no reply within 4 seconds. On its own this is normal on a busy line - it only matters when it keeps happening.";
  if (/DNS answer changed/.test(m)) return "The address your DNS gives for Steam changed. Steam does move clients between servers, but it can also mean your DNS switched to a different answer than before.";
  if (/DNS lookup failed/.test(m)) return "Your DNS server did not answer at all. Without DNS nothing can find Steam, no matter how good your connection is.";
  if (/New Steam IP seen/.test(m)) return "A Steam address you had not seen before appeared in a DNS answer. Worth watching if it keeps changing.";
  if (/Now monitoring/.test(m)) return "A new box was added to the dashboard and is being tested from now on.";
  if (/Statistics reset/.test(m)) return "All counters went back to zero. Averages and loss percentages restart from here.";
  if (/paused|resumed/.test(m)) return "Testing was stopped or started again by hand.";
  if (/session started/i.test(m)) return "Your game was detected as running. Everything from here until it closes counts as one session.";
  if (/Session ended/.test(m)) return "The game closed. The numbers in this line summarise how the connection behaved while you played.";
  return "A change in state picked up by the engine.";
}

/* ============ layout / cards ============ */
function layout(n){
  n = n + 1;                                   /* the location card sits among them */
  var g = $("cards"), rows = n <= 4 ? 1 : n <= 12 ? 2 : 3, cols = Math.ceil(n / rows);
  g.style.gridTemplateColumns = "repeat(" + cols + ",minmax(0,1fr))";
  g.style.gridTemplateRows = "repeat(" + rows + ",minmax(0,1fr))";
}
function build(list){
  var wrap = $("cards"); wrap.innerHTML = ""; els = {};
  layout(list.length);
  list.forEach(function(t){
    var c = document.createElement("div");
    c.className = "card"; c.dataset.key = t.key;
    c.innerHTML =
      '<div class="top"><div class="nm"></div><button class="edit" title="Edit this box" aria-label="Edit this box">' + ICON.edit + '</button><div class="badge"><i></i><span>-</span></div></div>' +
      '<div class="sub"><span class="ip copy"></span><span class="tags"><span class="tag grp"></span><span class="tag pr"></span></span></div>' +
      '<div class="readout"><div class="now">--</div><div class="unit">ms</div><div class="trend"></div></div>' +
      '<div class="spark"><div class="strip"></div></div>' +
      '<dl class="stats">' +
        '<div><dt>Average</dt><dd class="avg">-</dd></div><div><dt>Best</dt><dd class="min">-</dd></div>' +
        '<div><dt>95% under</dt><dd class="p95">-</dd></div><div><dt>Varies by</dt><dd class="jit">-</dd></div>' +
        '<div><dt>Lost, 1 min</dt><dd class="loss">-</dd></div><div><dt>Spikes, 10 min</dt><dd class="spk">-</dd></div>' +
      '</dl>';
    c.querySelector(".edit").addEventListener("click", function(ev){ ev.stopPropagation(); openEdit(t.key); });
    c.addEventListener("dragstart", onDragStart); c.addEventListener("dragover", onDragOver);
    c.addEventListener("drop", onDrop); c.addEventListener("dragend", onDragEnd);
    makeSpringy(c, t.key);
    wrap.appendChild(c);
    els[t.key] = { card:c, strip:c.querySelector(".strip"), spark:c.querySelector(".spark"), lastSample:-1, anim:false, peak:0, w:0,
      badge:c.querySelector(".badge"), now:c.querySelector(".now"), trend:c.querySelector(".trend"),
      avg:c.querySelector(".avg"), min:c.querySelector(".min"), p95:c.querySelector(".p95"), jit:c.querySelector(".jit"),
      loss:c.querySelector(".loss"), spk:c.querySelector(".spk"), nm:c.querySelector(".nm"), ip:c.querySelector(".ip"),
      grp:c.querySelector(".grp"), pr:c.querySelector(".pr") };
  });
  ensureLocCard();
  built = true; applyArrange();
}
function ensureLocCard(){
  if ($("loccard")) { paintLocCard(); return; }
  var lc = document.createElement("div");
  lc.id = "loccard"; lc.className = "card loccard empty";
  lc.addEventListener("click", openLoc);
  $("cards").appendChild(lc);
  paintLocCard();
}

/* ---- spring physics: pull a card, it stretches and snaps back with a wobble ---- */
function tf(x, y, lift){
  return "translate3d(" + x.toFixed(2) + "px," + y.toFixed(2) + "px,0) rotateY(" + (x*0.05).toFixed(2) + "deg) rotateX(" + (-y*0.05).toFixed(2) + "deg) scale(" + (1 + lift).toFixed(4) + ")";
}
function makeSpringy(card, key){
  card.addEventListener("pointerdown", function(e){
    if (arrange || !motion || e.button !== 0) return;
    if (e.target.closest && e.target.closest(".edit")) return;
    var sx = e.clientX, sy = e.clientY, moved = false, x = 0, y = 0;
    if (card._raf){ cancelAnimationFrame(card._raf); card._raf = 0; }
    card.style.transition = "none";
    function move(ev){
      var dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!moved){
        if (Math.abs(dx) + Math.abs(dy) < 7) return;
        moved = true; card.classList.add("grabbed");
        try{ card.setPointerCapture(e.pointerId); }catch(err){}
      }
      /* rubber band: the further you pull, the more it resists */
      x = Math.sign(dx) * Math.pow(Math.abs(dx), 0.82) * 0.62;
      y = Math.sign(dy) * Math.pow(Math.abs(dy), 0.82) * 0.62;
      card.style.transform = tf(x, y, Math.min(0.05, (Math.abs(x)+Math.abs(y)) / 900));
    }
    function up(){
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      if (!moved){ card.style.transition = ""; if (!arrange) openDetail(key); return; }
      springBack(card, x, y);
    }
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
  });
  card.addEventListener("click", function(){ if (!motion && !arrange) openDetail(key); });
}
function springBack(card, x, y){
  var vx = 0, vy = 0, k = 0.19, damp = 0.76;
  function step(){
    vx = (vx - k * x) * damp; x += vx;
    vy = (vy - k * y) * damp; y += vy;
    var lift = Math.min(0.05, (Math.abs(x) + Math.abs(y)) / 900);
    card.style.transform = tf(x, y, lift);
    if (Math.abs(x) < 0.3 && Math.abs(y) < 0.3 && Math.abs(vx) < 0.3 && Math.abs(vy) < 0.3){
      card.style.transform = ""; card.style.transition = ""; card.classList.remove("grabbed"); card._raf = 0; return;
    }
    card._raf = requestAnimationFrame(step);
  }
  card._raf = requestAnimationFrame(step);
}

function barW(e){ return Math.max(2, (e.spark.clientWidth - 2*(SLOTS-1)) / SLOTS); }
function mkBar(v, t, peak, w){ var b = document.createElement("i"); b.style.width = w + "px"; styleBar(b, v, t, peak); return b; }
function styleBar(b, v, t, peak){
  if (v === undefined || v === null){ b.style.height = "4%"; b.style.background = "var(--line2)"; return; }
  if (v < 0){ b.style.height = "100%"; b.style.background = "var(--bad)"; return; }
  b.style.height = Math.max(6, (v/peak)*100) + "%"; b.style.background = colorFor(v, t);
}
function peakOf(h){ var p = 10; for (var i=0;i<h.length;i++) if (h[i] > p) p = h[i]; return p*1.12; }
function fillStrip(e, hist, t){
  var s = e.strip; s.innerHTML = ""; s.style.transition = "none"; s.style.transform = "translateX(0)";
  var w = barW(e), peak = peakOf(hist), off = SLOTS - hist.length;
  for (var i=0;i<SLOTS;i++){ var idx = i - off; s.appendChild(mkBar(idx < 0 ? null : hist[idx], t, peak, w)); }
  e.peak = peak; e.w = w; e.anim = false;
}
function shiftStrip(e, newVals, hist, t){
  var s = e.strip, w = barW(e), gap = 2, k = newVals.length;
  if (e.anim) finishShift(e);
  var peak = peakOf(hist);
  if (Math.abs(peak - e.peak) > 0.01 || Math.abs(w - e.w) > 0.5){
    e.peak = peak; e.w = w;
    var kids = s.children, oldLen = hist.length - k, off = kids.length - oldLen;
    for (var i=0;i<kids.length;i++){ kids[i].style.width = w + "px"; var idx = i - off; if (idx >= 0 && idx < oldLen) styleBar(kids[i], hist[idx], t, peak); }
  }
  for (var j=0;j<k;j++) s.appendChild(mkBar(newVals[j], t, peak, w));
  e.anim = true; e.pendingRemove = k;
  requestAnimationFrame(function(){ s.style.transition = "transform var(--dur-data) var(--ease)"; s.style.transform = "translateX(-" + (k*(w+gap)) + "px)"; });
  var done = function(){ if (e.anim) finishShift(e); s.removeEventListener("transitionend", done); };
  s.addEventListener("transitionend", done); setTimeout(done, 900);
}
function finishShift(e){
  var s = e.strip, k = e.pendingRemove || 0;
  for (var i=0;i<k && s.firstChild;i++) s.removeChild(s.firstChild);
  s.style.transition = "none"; s.style.transform = "translateX(0)"; void s.offsetWidth; e.anim = false; e.pendingRemove = 0;
}


/* ============ updating ============
   The engine asks the download site once, at startup. Everything here just
   reflects what it found. Nothing installs, restarts or nags on its own: Nit
   asks once per launch, and the Settings row is always there either way. */
var UPD = null, updOffered = false, restartOffered = false, notesOffered = false;
var bootAt = Date.now();   /* let the dashboard arrive before he says anything */

function updSay(u){
  if (u.state === "downloading") return "Getting it, " + u.pct + "%";
  if (u.state === "ready") return "Ready to install";
  if (u.state === "checking") return "Asking the site...";
  if (u.state === "error") return u.error || "Could not check.";
  if (u.newer) return "Version " + u.latest + " is out" + (u.size ? ", " + u.size : "");
  if (u.latest) return "You are on the newest version.";
  return "Not checked yet.";
}
function updApi(action){ return api("/update", {action:action}).then(function(r){
  if (r && r.update){ UPD = r.update; paintUpdate(UPD); } return r; }); }

function paintUpdate(u){
  UPD = u;
  var waiting = u.newer && !u.hidden;
  document.body.classList.toggle("hasnew", !!(waiting && u.state !== "downloading"));
  var ev = $("edgeVer"); if (ev) ev.textContent = u.latest ? u.latest : "";
  /* a quiet dot on Settings so there is a reason to open it */
  var sb = document.querySelector('.ri[data-a="settings"]');
  if (sb){
    var dot = sb.querySelector(".newdot");
    if (waiting && !dot){ dot = document.createElement("i"); dot.className = "newdot"; sb.appendChild(dot); }
    else if (!waiting && dot) dot.remove();
  }
  if ($("ovSet").classList.contains("show")) paintVerRow(u);
  if (Date.now() - bootAt < 2500) return;
  if (u.newer && !u.hidden && !updOffered && u.state === "available") offerUpdate(u);
  if (u.state === "ready" && !restartOffered) offerRestart(u);
  if (u.fresh && !notesOffered) offerNotes();
}

function paintVerRow(u){
  var r = $("verRow"); if (!r) return;
  var busy = u.state === "downloading", ready = u.state === "ready";
  var btn = "";
  if (ready) btn = '<button class="btn new" id="vGo">Restart into it</button>';
  else if (busy) btn = "";
  else if (u.newer) btn = '<button class="btn new" id="vGo">Get version ' + esc(u.latest) + '</button>';
  else btn = '<button class="btn" id="vGo">Check again</button>';
  r.innerHTML =
    '<div class="vnums">' +
      '<div><span>YOURS</span><b>' + esc(u.version) + '</b></div>' +
      '<div><span>LATEST</span><b class="' + (u.newer ? "up" : "") + '">' +
        esc(u.latest || "\u2014") + '</b></div>' +
    '</div>' +
    '<div class="vsay">' +
      esc(updSay(u)) +
      (busy ? '<div class="verbar"><i style="width:' + u.pct + '%"></i></div>' : "") + '</div>' + btn;
  var b = $("vGo");
  if (b) b.addEventListener("click", function(){
    if (ready) updApi("apply");
    else if (u.newer) startDownload();
    else updApi("check");
  });
}

function startDownload(){
  updOffered = true;
  updApi("download");
  notifyConfirm("Getting version " + (UPD ? UPD.latest : "") + ".",
                "It downloads in the background. Carry on - nothing restarts until you say so.");
}

/* Nit is the only thing that brings this up. No toast, no banner, no modal. */
function offerUpdate(u){
  updOffered = true;
  nitAsk("Version " + u.latest + " is out. Want it?",
         [{label:"Update now", value:"go", go:true}, {label:"Skip this one", value:"skip"}],
         "You are on " + u.version + ". It is " + (u.size || "a small download") +
         " and it happens in the background - nothing restarts until you say so.")
    .then(function(v){
      if (v === "go") startDownload();
      else if (v === "skip") updApi("skip").then(function(){
        notifyConfirm("Skipped version " + u.latest + ".",
                      "I will not mention it again. The next one after it, I will.");
      });
      /* dismissed rather than answered: leave it, and ask again next launch */
    });
}
function offerRestart(u){
  restartOffered = true;
  nitAsk("Version " + u.latest + " is ready. Restart into it?",
         [{label:"Restart now", value:"go", go:true}, {label:"Later", value:"no"}],
         "It takes a couple of seconds. Nothing you have set up is touched.")
    .then(function(v){ if (v === "go") updApi("apply"); });
}
function offerNotes(){
  notesOffered = true;
  nitAsk("You are on " + UPD.version + " now. Want to see what changed?",
         [{label:"Show me", value:"go", go:true}, {label:"No thanks", value:"no"}])
    .then(function(v){ updApi("seen"); if (v === "go") showNotes(); });
}

function vnum(v){ return String(v || "").split(".").map(function(x){ return parseInt(x, 10) || 0; }); }
function vcmp(a, b){ var x = vnum(a), y = vnum(b); for (var i = 0; i < 3; i++){ if ((x[i]||0) !== (y[i]||0)) return (y[i]||0) - (x[i]||0); } return 0; }
function showNotes(){
  openTool("Release notes", '<div class="sk" style="height:var(--sp-48)"></div>');
  fetch("/notes.json").then(function(r){ return r.json(); }).then(function(d){
    var rel = ((d && d.releases) || []).slice().sort(function(a, b){ return vcmp(a.v, b.v); });
    if (!rel.length) return $("tBody").innerHTML =
      '<p class="fnote">No notes here yet. They arrive with the next version.</p>';
    $("tBody").innerHTML = '<div class="rels">' + rel.map(function(r, i){
      var mine = UPD && r.v === UPD.version;
      return '<section class="rel' + (i === 0 ? " open" : "") + '">' +
        '<button class="relhead" aria-expanded="' + (i === 0 ? "true" : "false") + '">' +
          '<b>' + esc(r.v) + '</b>' + (r.title ? '<span>' + esc(r.title) + '</span>' : '') +
          (mine ? '<em>YOURS</em>' : '') + '<i class="chev">' + icon("chevronDown", 18) + '</i></button>' +
        '<div class="relbody"><div><ul>' + (r.items || []).map(function(x){ return '<li>' + esc(x) + '</li>'; }).join("") + '</ul></div></div>' +
        '</section>';
    }).join("") + '</div>';
    $("tBody").querySelectorAll(".relhead").forEach(function(h){
      h.addEventListener("click", function(){
        var sec = h.parentNode, on = !sec.classList.contains("open");
        sec.classList.toggle("open", on); h.setAttribute("aria-expanded", on ? "true" : "false");
      });
    });
  }).catch(function(){
    $("tBody").innerHTML = '<p class="fnote">The notes could not be loaded.</p>';
  });
}

function render(d){
  lastData = d;
  var key = d.targets.map(function(t){ return t.key; }).join("|");
  cfg = {}; d.targets.forEach(function(t){ cfg[t.key] = t; });
  dropSettled();
  if (!built || key !== order.join("|")){ order = d.targets.map(function(t){ return t.key; }); build(d.targets); }

  if (waitingResume && !d.paused && d.sample > resumeFrom){ waitingResume = false; uiPaused = false; }
  var showPaused = uiPaused || d.paused;

  $("runtime").textContent = runFor(d.runtime);
  $("upd").textContent = new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",second:"2-digit"});
  var lk = d.link || {};
  $("linkTxt").textContent = lk.type ? (lk.type === "Cable" ? "cable" : lk.type + (lk.signal >= 0 ? ", signal " + lk.signal + "%" : "")) : "-";
  $("sessTxt").textContent = d.session && d.session.active && d.session.game ? ("Playing " + d.session.game) : "";
  paintPause(showPaused);
  queueEvents(d.events);
  if (showPaused) return;

  var hk = d.health === "ALL CLEAR" ? "ok" : d.health === "OUTAGE" ? "bad" : "warn";
  $("health").className = "pill " + hk;
  $("healthTxt").textContent = d.health;
  $("diagTxt").textContent = d.diag.text; $("diag").className = "diag " + d.diag.level;

  ensureLocCard();
  watchFrameState(d.frames);
  if (d.update) paintUpdate(d.update);

  d.targets.forEach(function(t){
    var e = els[t.key]; if (!e) return;
    var k = statusKind(t.status);
    setCardClass(e.card, "card s-" + t.status.toLowerCase() + " k-" + k);
    e.nm.textContent = t.name; e.ip.textContent = t.host; e.grp.textContent = t.group;
    e.ip.title = t.host; e.nm.title = t.name;
    e.nm.dataset.lead = "What this box is watching.";
    e.nm.dataset.tip = describeTarget(t);
    e.pr.textContent = t.probe === "tcp" ? ("TCP " + t.port) : "PING";
    e.badge.lastChild.textContent = t.status;
    e.now.textContent = (t.now === null) ? "--" : t.now;
    e.trend.textContent = t.now === null ? "" : (t.now > t.avg*1.25 ? "above normal" : t.now < t.avg*0.75 ? "below normal" : "steady");
    e.avg.textContent = t.min < 0 ? "--" : t.avg + "ms"; e.min.textContent = msTxt(t.min); e.p95.textContent = msTxt(t.p95);
    e.jit.textContent = t.jitter + "ms"; e.loss.textContent = t.loss60 + "%"; e.spk.textContent = t.spikes10;
    e.loss.className = "loss " + (t.loss60 >= 20 ? "bad" : t.loss60 > 0 ? "warn" : "");
    e.spk.className = "spk " + (t.spikes10 >= 10 ? "bad" : t.spikes10 > 0 ? "warn" : "");
    /* t.n counts this card's settled probes; a slow reply settles late but in order */
    var h = t.history;
    if (e.lastSample < 0 || t.n < e.lastSample) fillStrip(e, h, t);
    else {
      var k2 = t.n - e.lastSample;
      if (k2 > 0 && k2 <= 10 && h.length >= k2) shiftStrip(e, h.slice(h.length - k2), h, t);
      else if (k2 > 10) fillStrip(e, h, t);
    }
    e.lastSample = t.n;
  });

  renderTab(d);
  if (detailKey) refreshDetailStats();
  if (toolMode === "What your games are talking to" && d.conns && d.conns.updated) renderConns(d.conns);
  if (bloat && bloat.running) bloatSample(d);
}

/* "01:05:09" from the engine, as a person would say it */
function runFor(hms){
  var p = String(hms || "").split(":").map(Number);
  if (p.length !== 3 || p.some(isNaN)) return hms || "-";
  if (p[0]) return p[0] + "h " + p[1] + "m";
  if (p[1]) return p[1] + "m";
  return p[2] + "s";
}
function iconLabel(btn, label){ btn.title = label; btn.setAttribute("aria-label", label); }
function paintPause(p){
  var btn = $("bPause");
  btn.disabled = !!waitingResume;
  var want = p ? "play" : "pause";
  if (btn.dataset.ic !== want){ btn.dataset.ic = want; btn.innerHTML = icon(want); }
  btn.className = "hicon" + (p ? " warn" : "");
  iconLabel(btn, waitingResume ? "Resuming..." : p ? "Resume testing" : "Pause testing");
  document.body.classList.toggle("paused", !!p);
  if (p && !waitingResume){ $("health").className = "pill info"; $("healthTxt").textContent = "PAUSED"; $("diagTxt").textContent = "Frozen - nothing is being tested right now."; $("diag").className = "diag"; }
}
function clickPause(){
  if (waitingResume) return;
  if (uiPaused){
    waitingResume = true; resumeFrom = lastData ? lastData.sample : 0; paintPause(true);
    api("/control", {action:"resume"}).then(function(){ setTimeout(tick, 250); });
  } else { uiPaused = true; paintPause(true); api("/control", {action:"pause"}); }
}

/* ============ tabs ============ */
/* one small icon set, one marker, one bar - used by every tab */
function ico(d, n){ return '<svg class="ti" viewBox="0 0 24 24" width="' + (n||14) + '" height="' + (n||14) + '" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
var GLYPH = {
  check:'<path d="M4 12.5l5 5L20 6.5"/>',
  cross:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  bang: '<path d="M12 6.4v7.2M12 17.4v.1"/>',
  dots: '<path d="M5 12h.1M12 12h.1M19 12h.1"/>',
  globe:'<circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4a13 13 0 0 1 0 17.2a13 13 0 0 1 0-17.2z"/>',
  relay:'<path d="M5.5 5.5a9 9 0 0 0 0 13M18.5 5.5a9 9 0 0 1 0 13M8.6 8.6a4.6 4.6 0 0 0 0 6.8M15.4 8.6a4.6 4.6 0 0 1 0 6.8"/><circle cx="12" cy="12" r="1.4"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="9.5" rx="2.2"/><path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7"/>',
  route:'<circle cx="6" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="M8.4 6h5.2a4 4 0 0 1 0 8H9.6a4 4 0 0 0 0 4h6"/>',
  spike:'<path d="M3 17l4-9 3.5 12L14 6l3 8 4-5"/>',
  chip: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 3.6v3.4M14 3.6v3.4M10 17v3.4M14 17v3.4M3.6 10H7M3.6 14H7M17 10h3.4M17 14h3.4"/>',
  wifi: '<path d="M3.4 9.2a13 13 0 0 1 17.2 0M6.6 12.7a8.4 8.4 0 0 1 10.8 0M9.8 16.2a3.8 3.8 0 0 1 4.4 0M12 19.6v.1"/>',
  cable:'<path d="M7 3.5v5M17 3.5v5M4.5 8.5h15v3a5.5 5.5 0 0 1-3.5 5.1V21h-8v-4.4A5.5 5.5 0 0 1 4.5 11.5z"/>',
  frame:'<rect x="3.4" y="5" width="17.2" height="14" rx="2.2"/><path d="M3.4 9.4h17.2M8 5v4.4"/>',
  clock:'<circle cx="12" cy="12" r="8.6"/><path d="M12 7.2V12l3.2 2"/>',
  arrow:'<path d="M9 5.5l6.5 6.5L9 18.5"/>'
};
function mark(level){
  var g = level === "ok" ? GLYPH.check : level === "bad" ? GLYPH.cross : level === "warn" ? GLYPH.bang : GLYPH.dots;
  return '<span class="mark ' + level + '">' + ico(g, 12) + '</span>';
}
function meter(pct, fill, thin){
  return '<div class="meter' + (thin ? " thin" : "") + '"><i style="width:' +
         Math.max(2, Math.min(100, pct)).toFixed(1) + '%;background:' + fill + '"></i></div>';
}
function msFill(ms){ return ms < 0 ? "var(--bad)" : ms < 60 ? "var(--fast)" : ms < 260 ? "var(--slow)" : "var(--bad)"; }
function msInk(ms){ return ms < 0 ? "var(--badInk)" : ms < 60 ? "var(--fastInk)" : ms < 260 ? "var(--slowInk)" : "var(--badInk)"; }
function verdict(level, text){ return '<div class="tverd ' + level + '">' + ico(level === "ok" ? GLYPH.check : level === "bad" ? GLYPH.cross : level === "warn" ? GLYPH.bang : GLYPH.dots, 16) + '<div>' + text + '</div></div>'; }
function thead(glyph, title, sub, right){
  return '<div class="thead">' + ico(glyph, 16) + '<b>' + title + '</b>' +
         (sub ? '<span class="tsub">' + sub + '</span>' : '') +
         (right ? '<div class="tright">' + right + '</div>' : '') + '</div>';
}

/* What each tab would say if you opened it: a level, and how many problems. */
function tabStates(d){
  var st = {}, i;
  function put(id, level, n){ st[id] = {level:level, n:n || 0}; }

  var rr = (d.dnsRace && d.dnsRace.rows) || [], dnsBad = 0;
  rr.forEach(function(r){ if (!r.ok) dnsBad++; });
  if (d.dnsRace && d.dnsRace.disagree) dnsBad++;
  if (!d.dns.current.length) dnsBad++;
  put("dns", !rr.length && !d.dns.current.length ? "idle" : !d.dns.current.length ? "bad"
      : (d.dnsRace && d.dnsRace.disagree) ? "warn" : dnsBad ? "warn" : "ok", dnsBad);

  var rl = d.relays || {}, best = (rl.best || []), dead = 0, top = -1;
  best.forEach(function(r){ if (r.ms < 0) dead++; else if (top < 0 || r.ms < top) top = r.ms; });
  put("relays", !best.length ? "idle" : top < 0 ? "bad" : top < 120 ? "ok" : top < 260 ? "warn" : "bad", dead);

  var bl = (d.blocks && d.blocks.rows) || [], sBad = 0;
  bl.forEach(function(r){ if (r.state !== "ok") sBad++; });
  put("steam", !bl.length ? "idle" : sBad ? "bad" : "ok", sBad);

  var pt = d.path || {}, hops = pt.hops || [], hBad = 0, hWorst = 0;
  hops.forEach(function(h){ if (h.ip !== "*" && h.sent > 4 && h.loss >= 5){ hBad++; if (h.loss > hWorst) hWorst = h.loss; } });
  put("path", !pt.host ? "idle" : pt.status === "discovering" ? "idle" : hWorst >= 10 ? "bad" : hBad ? "warn" : "ok", hBad);

  var spk = 0, spkBad = 0;
  d.targets.forEach(function(t){
    if (t.lossHour >= 2){ spk++; spkBad++; }
    else if (t.spikes10 >= 10) spk++;
  });
  put("spikes", !d.sample ? "idle" : spkBad ? "bad" : spk ? "warn" : "ok", spk);

  var rg = (d.rig && d.rig.checks) || [], rBad = 0, rWarn = 0;
  rg.forEach(function(k){ if (k.state === "bad") rBad++; else if (k.state === "warn") rWarn++; });
  put("rig", !rg.length ? "idle" : rBad ? "bad" : rWarn ? "warn" : "ok", rBad + rWarn);

  var l = d.link || {};
  put("link", !l.type ? "idle" : l.type !== "Wi-Fi" ? "ok" : l.signal < 0 ? "warn" : l.signal < 60 ? "bad" : l.signal < 75 ? "warn" : "ok",
      (l.type === "Wi-Fi" && l.signal >= 0 && l.signal < 75) ? 1 : 0);

  var f = d.frames || {};
  var fLevel = !f.supported || !f.hasTool ? "idle" : f.state === "error" ? "bad"
             : (f.state === "live" || f.state === "stopped") && f.stats
               ? (f.stats.low1 < f.stats.fps * 0.5 ? "bad" : f.stutters > 20 ? "warn" : "ok")
               : "idle";
  put("frames", fLevel, fLevel === "bad" ? 1 : (f.stutters > 20 ? 1 : 0));
  return st;
}

function renderTab(d){
  var st = tabStates(d);
  Array.prototype.forEach.call($("tabs").children, function(b){
    if (!b.dataset.label) b.dataset.label = b.textContent.trim();
    var s2 = st[b.dataset.t] || {level:"idle", n:0};
    b.className = b.dataset.t === tab ? "on" : "";
    b.innerHTML = '<i class="tdot ' + s2.level + '"></i>' + esc(b.dataset.label) +
      (s2.n ? '<em class="tcount' + (s2.level === "bad" ? "" : " warn") + '">' + s2.n + '</em>' : "");
  });
  var b = $("tabbody"), html = "";

  if (tab === "dns"){
    var cur = d.dns.current || [], seen = d.dns.seen || [];
    html = thead(GLYPH.globe, esc(d.dns.host), cur.length ? "resolves to " + cur.length + " address" + (cur.length > 1 ? "es" : "") : "",
      cur.length ? '<div class="chips">' + cur.map(function(ip){ return '<div class="chip mon copy">' + esc(ip) + '</div>'; }).join("") + '</div>'
                 : '<div class="chips"><div class="chip bad">lookup failed</div></div>');
    if (seen.length)
      html += '<div class="srow" style="grid-template-columns:auto 1fr"><span class="scap" style="text-align:left">SEEN</span>' +
              '<div class="chips">' + seen.map(function(o){ return '<div class="chip copy' + (o.monitored ? " mon" : "") + '">' + esc(o.ip) + '</div>'; }).join("") + '</div></div>';
    var rows = (d.dnsRace && d.dnsRace.rows) || [];
    if (!rows.length){
      html += '<div class="row" style="margin:0 0 var(--sp-8);color:var(--mute);font-weight:600">' +
        'Racing five address books against each other</div>' + skTable(4, 3);
    }
    else {
      var slow = 8; rows.forEach(function(r){ if (r.ok && r.ms > slow) slow = r.ms; });
      var norm = function(x){ return (x || "").split(/\s*,\s*/).sort().join(","); };
      var agree = {}; rows.forEach(function(r){ if (r.ok) agree[norm(r.ips)] = (agree[norm(r.ips)] || 0) + 1; });
      var top = ""; Object.keys(agree).forEach(function(k){ if (!top || agree[k] > agree[top]) top = k; });
      html += '<div class="scap" style="text-align:left;margin:var(--sp-8) 0 var(--sp-4)">FIVE ADDRESS BOOKS, RACED</div><div class="rows c-dns">';
      rows.forEach(function(r){
        var odd = r.ok && top && norm(r.ips) !== top;
        var lvl = !r.ok ? "bad" : odd ? "warn" : "ok";
        html += '<div class="srow">' + mark(lvl) +
          '<div class="sname">' + esc(r.name) + (r.server ? '<em>' + esc(r.server) + '</em>' : '') + '</div>' +
          (r.ok ? meter((r.ms / slow) * 100, msFill(r.ms)) : '<div class="smute" style="color:var(--badInk)">no answer</div>') +
          '<div class="sval" style="color:' + (r.ok ? msInk(r.ms) : "var(--badInk)") + '">' + (r.ok ? r.ms + "ms" : "fail") + '</div></div>';
      });
      html += '</div>';
      html += d.dnsRace.disagree
        ? verdict("bad", "They do not agree. One of them is being tampered with, or is out of date. Prefer the one whose addresses you can actually reach.")
        : verdict("ok", "All five agree on the same addresses, so nothing is being tampered with.");
    }
  }

  else if (tab === "relays"){
    var rl = d.relays || {}, best = rl.best || [];
    html = thead(GLYPH.relay, "Valve relay network",
      rl.status === "scanning" ? ("measuring " + rl.scanned + " of " + rl.total + "...") : rl.updated ? ("updated " + esc(rl.updated)) : "",
      '<button class="minibtn" onclick="rescanRelays(this)">Rescan</button>');
    if (rl.status === "scanning" || !best.length){
      html += '<div class="row" style="margin:0 0 var(--sp-8);color:var(--mute);font-weight:600">' +
        'Reaching every Valve waypoint for the first time</div>' + skTable(5, 4);
    }
    else {
      var worst = 20; best.forEach(function(r){ if (r.ms > worst) worst = r.ms; });
      html += '<div class="rows c-relay">';
      best.forEach(function(r, i){
        html += '<div class="srow">' + mark(r.ms < 0 ? "bad" : r.ms < 120 ? "ok" : r.ms < 260 ? "warn" : "bad") +
          '<div class="sname">' + esc(r.desc) + (i === 0 ? '<em>the best route for you</em>' : '') + '</div>' +
          (r.ms < 0 ? '<div class="smute">no answer</div>' : meter((r.ms / worst) * 100, msFill(r.ms))) +
          '<div class="sval" style="color:' + msInk(r.ms) + '">' + (r.ms < 0 ? "--" : r.ms + "ms") + '</div>' +
          '<button class="minibtn" onclick="addRelay(\'' + esc(r.code) + '\',\'' + esc(r.ip) + '\')">monitor</button></div>';
      });
      html += '</div>' + verdict(best[0] && best[0].ms >= 0 && best[0].ms < 120 ? "ok" : "warn",
        "Your game traffic rides this network. The top row is the route Steam should be picking for you - " +
        esc(best[0] ? best[0].desc : "") + " at " + (best[0] && best[0].ms >= 0 ? best[0].ms + "ms" : "no answer") + ".");
    }
  }

  else if (tab === "steam"){
    var bl = d.blocks || {}, rws = bl.rows || [];
    if (!rws.length) html = thead(GLYPH.lock, "Steam services", "asking Steam whether it answers you",
      '') + skTable(4, 3);
    else {
      var okN = 0, slow2 = 1;
      rws.forEach(function(r){ if (r.state === "ok") okN++; if (r.ms > slow2) slow2 = r.ms; });
      html = thead(GLYPH.lock, "Steam services", okN + " of " + rws.length + " answering normally");
      html += '<div class="rows c-steam">';
      rws.forEach(function(r){
        var m = {ok:["answers normally", "ok"], forbidden:["you are being blocked", "bad"],
               filtered:["something returned a block page", "bad"],
               unreachable:["no answer at all", "bad"], error:["it answered with a problem", "warn"]};
        var v = m[r.state] || [r.state, "warn"];
        html += '<div class="srow">' + mark(v[1]) +
          '<div class="sname">' + esc(r.name) + '</div>' +
          '<div class="smute" style="color:' + (v[1] === "ok" ? "var(--mute)" : v[1] === "bad" ? "var(--badInk)" : "var(--slowInk)") + '">' + esc(v[0]) + '</div>' +
          '<div class="sval" style="color:' + (r.ms >= 0 ? msInk(r.ms) : "var(--dim)") + '">' + (r.ms >= 0 ? r.ms + "ms" : "-") + '</div></div>';
      });
      html += '</div>' + verdict(okN === rws.length ? "ok" : "bad", esc(bl.verdict));
    }
  }

  else if (tab === "path"){
    var pp = d.path || {};
    if (!pp.host) html = thead(GLYPH.route, "Live path", "nothing being traced") +
      '<div class="note">Open any card and press "Watch every hop" to follow each router between you and that address. A red hop is where your connection actually breaks.</div>';
    else if (pp.status === "discovering")
      html = thead(GLYPH.route, esc(pp.host), "finding the routers... " + (pp.hops ? pp.hops.length : 0) + " found",
        '') + skTable(4, 4);
    else html = thead(GLYPH.route, esc(pp.host), (pp.hops || []).length + " hops") + renderPath(pp, true);
  }

  else if (tab === "spikes"){
    var worstP = 20;
    d.targets.forEach(function(t){ if (t.p99 > worstP) worstP = t.p99; });
    html = thead(GLYPH.spike, "What you actually feel", "P95, P99 and the spikes the average hides");
    html += '<div class="srow" style="grid-template-columns:16px minmax(80px,1.1fr) minmax(34px,1fr) 44px 44px 46px 48px;border-bottom:var(--bw-1) solid var(--line2)">' +
      '<span></span><span class="scap" style="text-align:left">WHAT</span><span class="scap" style="text-align:left">ITS WORST, AGAINST THE WORST OF ALL</span>' +
      '<span class="scap">95% UNDER</span><span class="scap">99% UNDER</span><span class="scap">SPIKES</span><span class="scap">LOST 1h</span></div>';
    html += '<div class="rows c-spike">';
    d.targets.forEach(function(t){
      var lvl = t.lossHour >= 2 ? "bad" : (t.spikes10 >= 10 || t.p99 > t.highMs) ? "warn" : "ok";
      html += '<div class="srow">' + mark(lvl) +
        '<div class="sname">' + esc(t.name) + '</div>' +
        meter(t.p99 > 0 ? (t.p99 / worstP) * 100 : 2, msFill(t.p99 < 0 ? -1 : t.p99)) +
        '<div class="sval">' + msTxt(t.p95) + '</div>' +
        '<div class="sval" style="color:' + msInk(t.p99 < 0 ? -1 : t.p99) + '">' + msTxt(t.p99) + '</div>' +
        '<div class="sval" style="color:' + (t.spikes10 >= 10 ? "var(--badInk)" : t.spikes10 > 0 ? "var(--slowInk)" : "var(--mute)") + '">' + t.spikes10 + '</div>' +
        '<div class="sval" style="color:' + (t.lossHour >= 2 ? "var(--badInk)" : t.lossHour > 0 ? "var(--slowInk)" : "var(--mute)") + '">' + t.lossHour + '%</div></div>';
    });
    html += '</div>' + verdict("idle", "95% under means 95 out of every 100 replies were faster than that. The other 5 are the ones you feel. A spike is any reply more than twice that box's own normal.");
  }

  else if (tab === "rig"){
    var rg = d.rig || {}, ck = rg.checks || [];
    var bad = 0, warn = 0;
    ck.forEach(function(k){ if (k.state === "bad") bad++; else if (k.state === "warn") warn++; });
    html = thead(GLYPH.chip, "Your PC", rg.updated ? ("checked " + esc(rg.updated)) : "",
      '<button class="minibtn" onclick="rescanRig(this)">Rescan</button>');
    if (!ck.length){
      html += '<div class="row" style="margin:0 0 var(--sp-8);color:var(--mute);font-weight:600">' +
        'Working out what on this PC could be causing stutter</div>' + skTable(5, 3);
    }
    else {
      html += '<div class="tiles">' +
        '<div class="tile"><span>CHECKED</span><b>' + ck.length + '</b><i>things</i></div>' +
        '<div class="tile"><span>PROBLEMS</span><b style="color:' + (bad ? "var(--badInk)" : "var(--mute)") + '">' + bad + '</b><i>need fixing</i></div>' +
        '<div class="tile"><span>WORTH A LOOK</span><b style="color:' + (warn ? "var(--slowInk)" : "var(--mute)") + '">' + warn + '</b><i>not urgent</i></div>' +
        '</div><div class="rows c-rig">';
      ck.forEach(function(k, idx){
        var lvl = k.state === "bad" ? "bad" : k.state === "warn" ? "warn" : "ok";
        var word = k.state === "bad" ? "problem" : k.state === "warn" ? "worth a look" : "fine";
        html += '<div class="srow hot" onclick="openRig(' + idx + ')">' + mark(lvl) +
          '<div class="sname">' + esc(k.name) + '</div>' +
          '<div class="smute">' + esc(k.value) + '</div>' +
          '<div class="sval" style="color:' + (lvl === "ok" ? "var(--dim)" : lvl === "bad" ? "var(--badInk)" : "var(--slowInk)") + '">' + word +
          (k.fix && k.fix.length ? ' ' + ico(GLYPH.arrow, 12) : '') + '</div></div>';
      });
      html += '</div>' + verdict(bad ? "bad" : warn ? "warn" : "ok",
        bad || warn ? "Click any row for the reason and the exact steps. Nothing is changed for you."
                    : "Nothing here is causing stutter. Click any row to see what was checked.");
    }
  }

  else if (tab === "link"){
    var l = d.link || {};
    if (!l.type) html = thead(GLYPH.cable, "This PC's connection", "reading how you are connected",
      '') + skTable(3, 2);
    else {
      var wifi = l.type === "Wi-Fi", sig = l.signal;
      html = thead(wifi ? GLYPH.wifi : GLYPH.cable, esc(l.type), esc(l.name || ""));
      html += '<div class="tiles">' +
        '<div class="tile"><span>TYPE</span><b style="color:' + (wifi ? "var(--slowInk)" : "var(--fastInk)") + '">' + esc(l.type) + '</b><i>' + (wifi ? "radio" : "copper") + '</i></div>' +
        '<div class="tile"><span>LINK SPEED</span><b>' + esc(l.speed || "--") + '</b><i>negotiated</i></div>' +
        (sig >= 0 ? '<div class="tile"><span>SIGNAL</span><b style="color:' + (sig < 60 ? "var(--badInk)" : sig < 75 ? "var(--slowInk)" : "var(--fastInk)") + '">' + sig + '%</b><i>' + esc(l.band || "") + '</i></div>' : '') +
        '</div>';
      if (sig >= 0)
        html += '<div class="srow" style="grid-template-columns:auto 1fr auto"><span class="scap" style="text-align:left">SIGNAL</span>' +
                meter(sig, sig < 60 ? "var(--bad)" : sig < 75 ? "var(--slow)" : "var(--fast)") +
                '<span class="scap">' + (sig < 60 ? "WEAK" : sig < 75 ? "PATCHY" : "STRONG") + '</span></div>';
      html += verdict(wifi ? (sig >= 0 && sig < 75 ? "bad" : "warn") : "ok",
        wifi ? "You are on Wi-Fi. It is the most common cause of random spikes and loss - a cable removes the whole question."
             : "Wired. Good: that rules out Wi-Fi as the cause of spikes.");
    }
  }

  else if (tab === "frames"){
    html = renderFrames(d.frames || {});
  }
  if (b.dataset.k !== html){ b.dataset.k = html; b.innerHTML = html; }
}
/* which router this step is, in words. the address stays as the detail. */
function hopName(h, all){
  if (h.ip === "*") return "This one does not answer";
  if (h.ttl === 1) return "Your own router, in your house";
  if (all.length && h.ttl === all[all.length - 1].ttl) return "The other end";
  if (h.ttl <= 3) return "Your internet provider";
  return "A router on the way";
}
function renderPath(p, compactMode){
  if (!p.hops || !p.hops.length) return '<div class="note">No hops yet.</div>';
  var worst = null;
  p.hops.forEach(function(h){ if (h.ip !== "*" && h.sent > 4 && h.loss >= 5 && !worst) worst = h; });
  var html = '<div class="srow" style="grid-template-columns:22px minmax(80px,1fr) 46px 48px 42px minmax(58px,1.2fr);border-bottom:var(--bw-1) solid var(--line2)">' +
    '<span class="scap" style="text-align:left">STEP</span><span class="scap" style="text-align:left">WHICH ROUTER</span>' +
    '<span class="scap">LAST</span><span class="scap">AVG</span><span class="scap">LOSS</span>' +
    '<span class="scap" style="text-align:left">&nbsp;LAST 40 SECONDS</span></div><div class="rows c-hop">';
  p.hops.forEach(function(h){
    var dead = h.ip === "*";
    var lvl = dead ? "idle" : h.loss >= 10 ? "bad" : h.loss > 0 ? "warn" : "ok";
    var mx2 = 1; (h.hist||[]).forEach(function(x){ if (x > mx2) mx2 = x; });
    var bars = (h.hist||[]).map(function(v){
      if (v < 0) return '<i style="height:100%;background:var(--bad)"></i>';
      return '<i style="height:' + Math.max(8, (v/mx2)*100) + '%;background:' + msFill(v) + '"></i>';
    }).join("");
    html += '<div class="srow"><span class="sval" style="color:' + (worst && worst.ttl === h.ttl ? "var(--badInk)" : "var(--dim)") + ';text-align:left">' + h.ttl + '</span>' +
      '<div class="sname" style="font-weight:' + (dead ? 500 : 600) + ';color:' + (dead ? "var(--dim)" : "inherit") + '">' +
        esc(hopName(h, p.hops)) + (dead ? '' : '<em class="copy">' + esc(h.ip) + '</em>') + '</div>' +
      '<div class="sval" style="color:' + (h.last >= 0 ? msInk(h.last) : "var(--dim)") + '">' + msTxt(h.last) + '</div>' +
      '<div class="sval smute">' + (h.avg ? h.avg + "ms" : "-") + '</div>' +
      '<div class="sval" style="color:' + (lvl === "bad" ? "var(--badInk)" : lvl === "warn" ? "var(--slowInk)" : "var(--mute)") + '">' + (dead ? "-" : h.loss + "%") + '</div>' +
      '<div class="hopbar">' + bars + '</div></div>';
  });
  html += '</div>';
  if (!compactMode){
    var msg, cls;
    if (!worst){ msg = "Every router on the path is answering cleanly. If the game still stutters, the problem is not on this route."; cls = "ok"; }
    else if (worst.ttl <= 1){ msg = "Loss starts at your own router (hop " + worst.ttl + "). That is your Wi-Fi, cable or router - not your ISP."; cls = "bad"; }
    else if (worst.ttl <= 3){ msg = "Loss starts at hop " + worst.ttl + ", inside your ISP's network. Your own equipment is fine - this is one to report to them."; cls = "bad"; }
    else { msg = "Loss starts at hop " + worst.ttl + " (" + worst.ip + "), out on the wider internet. Nothing on your side will fix it; a different route or relay might."; cls = "warn"; }
    html += '<div class="blame ' + cls + '">' + esc(msg) + '</div>';
    html += '<div class="note">Routers often de-prioritise pings aimed at themselves, so loss on a middle hop that does not continue to the hops after it is usually harmless. What matters is loss that carries through to the end.</div>';
  } else {
    html += verdict(worst ? (worst.ttl <= 3 ? "bad" : "warn") : "ok",
      worst ? ("Loss starts at hop " + worst.ttl + (worst.ttl <= 1 ? " - your own router, so inside your house."
              : worst.ttl <= 3 ? " - inside your ISP's network." : " - out on the wider internet."))
            : "Every router on the path is answering cleanly.");
  }
  return html;
}
function rescanRig(btn){ btn.innerHTML = 'checking'; api("/rig", {}); }
function openRig(idx){
  var rg = lastData && lastData.rig ? lastData.rig : null;
  if (!rg || !rg.checks[idx]) return;
  var k = rg.checks[idx];
  var col = kindColor(k.state === "bad" ? "bad" : k.state === "warn" ? "warn" : "ok");
  var steps = (k.fix || []).map(function(line){
    if (!line) return '<div style="height:10px"></div>';
    if (/^(OPTION|Important|Keep one|On a laptop|Aim to|Then let|You will have|If the PC)/.test(line))
      return '<div style="margin:var(--sp-8) 0 var(--sp-4);font-weight:600;color:var(--txt)">' + esc(line) + '</div>';
    return '<div style="margin:var(--sp-4) 0;color:var(--mute);line-height:1.6">' + esc(line) + '</div>';
  }).join("");
  openTool(k.name,
    '<div class="bigstats"><div><span>STATUS</span><b style="color:' + col + '">' + esc(k.value) + '</b></div></div>' +
    '<div class="note" style="margin-top:var(--sp-8)">' + esc(k.why) + '</div>' +
    (steps ? '<div class="sechead" style="margin-top:var(--sp-16)">WHAT TO DO</div>' + steps : '') +
    '<div class="note" style="margin-top:var(--sp-16);color:var(--dim)">This app has not changed anything on your PC and never will. Every step above is yours to do or skip.</div>');
}
function rescanRelays(btn){ btn.innerHTML = 'scanning'; api("/relayscan", {}); }
function addRelay(code, ip){
  var list = currentList();
  list.push({name:"Relay " + code, host:ip, group:"STEAM", highMs:250, probe:"icmp", port:0});
  api("/targets", {targets:list}).then(function(){ notifyConfirm("Watching relay " + code + " now.", "It is on the main screen, tested once a second like the rest."); setTimeout(tick, 1100); });
}

/* ============ events: one at a time, expandable ============ */
var evQ = [], evTimer = null;
function queueEvents(evs){
  if (!evs.length) return;
  var maxId = 0; evs.forEach(function(e){ if (e.id > maxId) maxId = e.id; });
  if (maxId < lastEventId){ lastEventId = 0; $("events").innerHTML = ""; evQ = []; }
  var fresh = evs.filter(function(e){ return e.id > lastEventId; }).sort(function(a,b){ return a.id - b.id; });
  if (!fresh.length) return;
  var first = lastEventId === 0;
  fresh.forEach(function(e){ lastEventId = Math.max(lastEventId, e.id); evQ.push({ev:e, silent:first}); });
  pumpEvents();
}
function pumpEvents(){
  if (evTimer) return;
  var drain = function(){
    if (!evQ.length){ clearInterval(evTimer); evTimer = null; return; }
    addEventRow(evQ.shift());
  };
  drain();
  if (evQ.length) evTimer = setInterval(drain, 420);
}
function addEventRow(item){
  var ev = item.ev, ul = $("events");
  var empty = ul.querySelector(".empty"); if (empty) ul.removeChild(empty);
  var key = findCardFor(ev.m);
  var li = document.createElement("li");
  li.className = "fresh";
  var nm = key && cfg[key] ? cfg[key].name : "";
  li.innerHTML = '<div class="head"><time>' + esc(ev.t) + '</time><span class="msg ' + ev.k + '">' + esc(ev.m) + '</span>' +
    (key ? '<button class="evopen" data-open="' + esc(key) + '" title="Open ' + esc(nm) + '" aria-label="Open ' + esc(nm) + '">' + icon("open", 16) + '</button>' : '') +
    '<span class="chev">' + icon("chevronRight", 16) + '</span></div>' +
    '<div class="body"><div class="inner">' + esc(explainEvent(ev.m)) + '</div></div>';
  li.querySelector(".head").addEventListener("click", function(){ li.classList.toggle("open"); });
  var ob = li.querySelector(".evopen");
  if (ob) ob.addEventListener("click", function(e){ e.stopPropagation(); openDetail(ob.dataset.open); });
  ul.insertBefore(li, ul.firstChild);
  while (ul.children.length > 40) ul.removeChild(ul.lastChild);
  setTimeout(function(){ li.classList.remove("fresh"); }, 500);
  if (!item.silent) announce(ev, key);
}
function findCardFor(msg){
  var hit = null;
  Object.keys(cfg).forEach(function(k){ var n = cfg[k].name; if (n && msg.indexOf(n) === 0 && (!hit || n.length > cfg[hit].name.length)) hit = k; });
  return hit;
}
function flashEl(el, kind){
  if (!el) return;
  var col = kind === "good" ? "var(--fast)" : kind === "bad" ? "var(--bad)" : "var(--mute)";
  el.style.setProperty("--fc", "color-mix(in srgb," + col + " 45%,transparent)");
  el.classList.remove("fl"); void el.offsetWidth; el.classList.add("fl");
  setTimeout(function(){ el.classList.remove("fl"); }, 900);
}
function popEl(el){ if (!el) return; el.classList.remove("fl"); void el.offsetWidth; el.classList.add("fl"); setTimeout(function(){ el.classList.remove("fl"); }, 900); }
function robotReact(ev, el){
  if (!rbox) return;
  if (/is down \(3 in a row\)/.test(ev.m)) { robot("lost"); }
  else if (/recovered after/.test(ev.m))    { robot("back"); }
  else if (/timeout$/.test(ev.m))           { robot("alert"); }
  else if (/DNS answer changed|New Steam IP/.test(ev.m)) { robot("surprised"); }
  else return;
  /* he looks at whatever it happened to - expression, not an alert */
  if (el && typeof robotGlanceAt === "function") robotGlanceAt(el.getBoundingClientRect());
}
/* ---- how many alerts are too many ----
   A bad line produces an event every second or two. Showing all of them is how
   a useful app turns into one you close. The rules, in order:
     1. Down is a state, not news. Once something is known to be down, nothing
        more is said about it until it comes back - no repeats, no timeouts.
     2. After anything is said about one target, that target is quiet for 45s.
        Events arriving inside that window bump a count on the message already
        on screen instead of stacking a new one.
     3. Recovery always speaks, and clears both the memory and the quiet spell.
     4. Three or more different things going down inside 20s is one message
        about the connection, not one message each.
   Cards still flash and every line still lands in the event list. Only the
   alerts are rationed. */
var DOWNMEM = {}, QUIET = {};
var QUIET_MS = 45000, STORM_WIN = 20000, STORM_N = 3, STORM_HOLD = 90000;
var stormAt = [], stormUntil = 0, stormN = 0;

function alertGate(who, kind){
  var now = Date.now();
  if (kind === "back"){                       /* good news is never rationed */
    delete DOWNMEM[who]; delete QUIET[who];
    return "show";
  }
  if (DOWNMEM[who]) return "drop";            /* we already said this one is gone */
  if (kind === "down"){
    DOWNMEM[who] = now;
    stormAt = stormAt.filter(function(t){ return now - t < STORM_WIN; });
    stormAt.push(now);
    QUIET[who] = now + QUIET_MS;
    if (now < stormUntil){ bumpStorm(++stormN); return "drop"; }   /* fold into the one message */
    if (stormAt.length >= STORM_N){ stormUntil = now + STORM_HOLD; stormN = stormAt.length; return "storm"; }
    return "show";                            /* going down always speaks once */
  }
  if (now < (QUIET[who] || 0)){ bumpMsg(who); return "drop"; }
  QUIET[who] = now + QUIET_MS;
  return "show";
}
/* a repeat inside the quiet window becomes a count on what he is already
   saying, rather than a second thing to read */
function bumpMsg(who){ return bumpNotice(who); }
function bumpStorm(n){ bumpMsg("storm"); }

function announce(ev, key){
  var e = (key && els[key]) ? els[key] : null;
  var kind = eventKind(ev.m);
  var alerty = (ev.k === "bad" || ev.k === "good");
  var who = key || (/dns|steam ip/i.test(ev.m) ? "dns" : "app");
  var gate = alerty ? alertGate(who, kind) : "show";
  if (gate === "drop") return;
  /* his face is expression, not an alert, so it happens with alerts switched off */
  robotReact(ev, e ? e.card : (/dns|steam ip/i.test(ev.m) ? $("panelLeft") : $("panelRight")));
  if (!bell) return;                                   /* the master switch */
  var pref = alertPrefs[kind] || {on:true, snd:false};
  if (!pref.on) return;
  var where = "";
  if (e){
    flashEl(e.card, ev.k); popEl(e.badge);
    if (/timeout|down/i.test(ev.m)) popEl(e.loss);
    if (/recovered/i.test(ev.m)) popEl(e.now);
    where = "see " + cfg[key].name;
  } else if (/dns|steam ip/i.test(ev.m)){ flashEl($("panelLeft"), ev.k); where = "see the DNS panel"; }
  else { flashEl($("panelRight"), ev.k); where = "see live events"; }
  if (!alerty) return;
  if (pref.snd) beep(ev.k);
  var msg = ev.m;
  if (gate === "storm"){
    msg = stormN + " connections stopped answering at once";
    where = "your internet dropped, not the games";
    who = "storm";
  }
  showNotice(msg, ev.k, where, who);
  try{ if (window.Notification && Notification.permission === "granted") new Notification("Nitpick", {body:msg, silent:true}); }catch(e2){}
}

/* ============ Nit's messages ============
   There is no toast, no snackbar and no banner in Nitpick. Anything the app
   has to say is handed to Nit and he says it, in his own bubble, one at a
   time. notify() is the only door. */
function notify(msg, kind, sub, group, art){
  if (typeof nitTell !== "function") return;
  nitTell({ lead:msg, text:sub || "", kind:(kind || "info"), group:group, art:art });
}
/* Confirmations of things you did yourself. Never an alert, so never gated. */
function notifyConfirm(msg, sub){ notify(msg, "good", sub); }

function beep(kind){
  if (typeof vDuck === "function") vDuck(600);   /* his voice steps back for an alert */
  try{
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    var t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
    o.type = "sine"; o.connect(g); g.connect(audio.destination);
    var f = kind === "good" ? [660,880] : [440,300];
    o.frequency.setValueAtTime(f[0], t); o.frequency.setValueAtTime(f[1], t+.14);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2, t+.02); g.gain.exponentialRampToValueAtTime(.0001, t+.32);
    o.start(t); o.stop(t+.34);
  }catch(e){}
}
function setBell(on){
  bell = on; localStorage.setItem("nit.bell", on ? "1" : "0");
  $("bAlerts").className = "hicon" + (on ? " on" : " off");
  iconLabel($("bAlerts"), on ? "Alerts are on" : "Alerts are off");
  $("swBell").querySelector(".tgl").classList.toggle("on", on);
  $("alertList").classList.toggle("off", !on);
  if (on){ if (alertPrefs.back.snd) beep("good"); notifyConfirm("Alerts on.", "I will speak up when something drops or comes back. Nothing else will."); }
  else notifyConfirm("Alerts off.", "Nothing will interrupt you. Anything you do yourself is still confirmed.");
  if (on){ try{ if (window.Notification && Notification.permission === "default") Notification.requestPermission(); }catch(e){} }
}

/* ============ arrange ============ */
var dragEl = null;
function applyArrange(){
  document.body.classList.toggle("arrange", arrange);
  $("bArrange").className = "hicon" + (arrange ? " on" : "");
  iconLabel($("bArrange"), arrange ? "Save this layout" : "Rearrange the cards");
  Object.keys(els).forEach(function(k){ els[k].card.draggable = arrange; });
}
function snapshot(){ var m = {}; document.querySelectorAll(".card").forEach(function(c){ m[c.dataset.key] = c.getBoundingClientRect(); }); return m; }
function playMove(before){
  document.querySelectorAll(".card").forEach(function(c){
    var b = before[c.dataset.key]; if (!b) return;
    var a = c.getBoundingClientRect(), dx = b.left - a.left, dy = b.top - a.top;
    if (!dx && !dy) return;
    c.classList.add("moving"); c.style.transition = "none";
    c.style.transform = "translate(" + dx + "px," + dy + "px)";
    requestAnimationFrame(function(){
      c.style.transition = "transform var(--dur-move) var(--ease)"; c.style.transform = "";
      setTimeout(function(){ c.style.transition = ""; c.classList.remove("moving"); }, 260);
    });
  });
}
function onDragStart(ev){
  if (!arrange){ ev.preventDefault(); return; }
  dragEl = this; ev.dataTransfer.effectAllowed = "move";
  try{ ev.dataTransfer.setData("text/plain", this.dataset.key); }catch(e){}
  setTimeout(function(){ if (dragEl) dragEl.classList.add("dragging"); }, 0);
}
function onDragOver(ev){
  if (!arrange || !dragEl || dragEl === this) return;
  ev.preventDefault();
  if (this.classList.contains("moving")) return;
  var before = snapshot(), r = this.getBoundingClientRect();
  if ((ev.clientX - r.left) < r.width/2) this.parentNode.insertBefore(dragEl, this);
  else this.parentNode.insertBefore(dragEl, this.nextSibling);
  playMove(before);
}
function onDrop(ev){ ev.preventDefault(); }
function onDragEnd(){
  if (dragEl){
    var c = dragEl; c.classList.remove("dragging");
    c.style.transition = "transform var(--dur-data) var(--ease)"; c.style.transform = "scale(1.04)";
    setTimeout(function(){ c.style.transform = ""; setTimeout(function(){ c.style.transition = ""; }, 860); }, 240);
  }
  dragEl = null;
}
function currentList(){ return order.map(function(k){ return cfg[k]; }).filter(Boolean).map(function(t){ return {name:t.name, host:t.host, group:t.group, highMs:t.highMs, probe:t.probe, port:t.port}; }); }
function saveOrder(){
  var keys = Array.prototype.map.call($("cards").querySelectorAll(".card"), function(c){ return c.dataset.key; });
  order = keys;
  return api("/targets", {targets: keys.map(function(k){ return cfg[k]; }).filter(Boolean).map(function(t){ return {name:t.name, host:t.host, group:t.group, highMs:t.highMs, probe:t.probe, port:t.port}; })})
    .then(function(){ notifyConfirm("Layout saved.", "The boxes come back in this order next time."); });
}

/* ============ edit ============ */
function groupOptions(sel, current){
  var groups = ["LOCAL","INTERNET","STEAM","DOMESTIC","ROUTE","OTHER"];
  Object.keys(cfg).forEach(function(k){ if (groups.indexOf(cfg[k].group) < 0) groups.push(cfg[k].group); });
  sel.innerHTML = ""; groups.forEach(function(g){ var o = document.createElement("option"); o.value = g; o.textContent = g; sel.appendChild(o); });
  sel.value = current && groups.indexOf(current) >= 0 ? current : "OTHER";
}
function syncProbe(){ $("portLabel").className = $("eProbe").value === "tcp" ? "" : "off"; }
function openEdit(key){
  editingKey = key; var t = key ? cfg[key] : null;
  $("eTitle").textContent = t ? "Edit target" : "Add target";
  $("eName").value = t ? t.name : ""; $("eHost").value = t ? t.host : ""; $("eHigh").value = t ? t.highMs : 300;
  $("eProbe").value = t ? t.probe : "icmp"; $("ePort").value = t && t.port ? t.port : 443;
  groupOptions($("eGroup"), t ? t.group : "OTHER");
  $("eDelete").style.display = t ? "" : "none";
  syncProbe(); showPanel("ovEdit"); setTimeout(function(){ $("eName").focus(); }, 50);
}
function closeEdit(){ hidePanel("ovEdit"); editingKey = null; }
function saveEdit(){
  var name = $("eName").value.trim(), host = $("eHost").value.trim(), group = $("eGroup").value;
  var hi = parseInt($("eHigh").value,10) || 300, probe = $("eProbe").value, port = parseInt($("ePort").value,10) || 443;
  if (!host){ $("eHost").focus(); return; }
  if (!name) name = host;
  var list = boardList(), item = {name:name, host:host, group:group, highMs:hi, probe:probe, port:(probe === "tcp" ? port : 0)};
  if (editingKey){ var i = list.findIndex(function(t){ return (t.host + "|" + t.probe + "|" + t.port) === editingKey; }); if (i >= 0) list[i] = item; else list.push(item); }
  else list.push(item);
  api("/targets", {targets:list}).then(function(){ closeEdit(); notifyConfirm(editingKey ? "Box updated." : "Box added.", "Testing starts within a second."); setTimeout(tick, 1100); });
}
function deleteEdit(){
  if (!editingKey) return;
  var list = boardList().filter(function(t){ return tkey(t.host, t.probe, t.port) !== editingKey; });
  api("/targets", {targets:list}).then(function(){
    closeEdit(); notifyConfirm("Box removed.", "Its history goes with it. Nothing else is touched.");
    if (!list.length){ els = {}; order = []; cfg = {}; built = false; }
    setTimeout(tick, 1100);
  });
}

/* ============ catalogue: add target ============ */
var addPane = "search", browseCat = null;

function netinfo(){ return (lastData && lastData.netinfo) || {gateway:"", resolvers:[], isp:"", ready:false}; }
function sdrList(){ var r = lastData && lastData.relays; return (r && r.best) || []; }

/* Targets added since the last poll. Without this, two quick adds would each
   send a list built before the other landed, and the first would be lost. */
var pendingAdds = [];
function tkey(host, probe, port){ return host + "|" + probe + "|" + (probe === "tcp" ? port : 0); }
function dropSettled(){
  pendingAdds = pendingAdds.filter(function(t){ return !cfg[tkey(t.host, t.probe, t.port)]; });
}
function boardList(){
  var list = currentList(), seen = {};
  list.forEach(function(t){ seen[tkey(t.host, t.probe, t.port)] = 1; });
  pendingAdds.forEach(function(t){ if (!seen[tkey(t.host, t.probe, t.port)]) list.push(t); });
  return list;
}
function watching(host, probe, port){
  var k = tkey(host, probe, port);
  if (cfg[k]) return true;
  return pendingAdds.some(function(t){ return tkey(t.host, t.probe, t.port) === k; });
}

function dynHost(item){
  var n = netinfo();
  if (item.dyn === "gateway") return n.gateway || "";
  if (item.dyn === "isp") return n.isp || "";
  if (item.dyn === "resolver") return (n.resolvers && n.resolvers[0]) || "";
  return item.host || "";
}
/* Region or relay choices for an entry, when it genuinely has more than one address. */
function itemOptions(item){
  if (item.regions) return item.regions;
  if (item.dyn === "sdr") return sdrList().slice(0, 12).map(function(r){
    return {name: r.desc || r.code, host: r.ip, ms: r.ms};
  });
  return [];
}
function itemReady(item){
  if (item.regions || item.dyn === "sdr") return itemOptions(item).length > 0;
  return !!dynHost(item);
}
function itemWhyNot(item){
  if (item.dyn === "sdr") return "Valve's relay list is still being measured.";
  if (item.dyn === "gateway") return "No router found yet.";
  if (item.dyn === "isp") return "Still tracing the first hop outside your house.";
  if (item.dyn === "resolver") return "No resolver found yet.";
  return "No address available.";
}

function addTarget(name, host, group, highMs, probe, port){
  if (!host) return Promise.resolve(false);
  if (watching(host, probe, port)){ notify(name + " is already on the board.", "info", "It is one of the boxes on the main screen."); return Promise.resolve(false); }
  var item = {name:name, host:host, group:group, highMs:highMs, probe:probe, port:(probe === "tcp" ? port : 0)};
  var list = boardList();
  list.push(item);
  pendingAdds.push(item);
  return api("/targets", {targets:list}).then(function(){
    notifyConfirm("Added " + name + ".", "It is on the main screen now."); setTimeout(tick, 900); return true;
  });
}
function addCatalogItem(item, opt){
  var host = opt ? opt.host : dynHost(item);
  var name = opt ? (item.name + " - " + opt.name) : item.name;
  return addTarget(name, host, item.group, item.highMs, item.probe, item.port);
}

/* one row in any of the three panes */
function itemRow(item, catName){
  var opts = itemOptions(item), ready = itemReady(item);
  var host = opts.length ? "" : dynHost(item);
  var on = !opts.length && host && watching(host, item.probe, item.port);
  var sub = opts.length ? (opts.length + " to choose from")
          : host ? (host + (item.probe === "tcp" ? "  ·  TCP " + item.port : "  ·  ping"))
          : itemWhyNot(item);
  var h = '<div class="arow' + (ready ? "" : " off") + '">' +
    '<div class="atext"><div class="an">' + esc(item.name) +
      (catName ? '<em class="acat">' + esc(catName) + '</em>' : '') + '</div>' +
      '<div class="ah">' + esc(sub) + '</div>' +
      (item.note ? '<div class="anote">' + esc(item.note) + '</div>' : '') + '</div>';
  if (opts.length){
    h += '<div class="aopts">';
    opts.forEach(function(o, i){
      var got = watching(o.host, item.probe, item.port);
      h += '<button class="achip' + (got ? " got" : "") + '" data-opt="' + i + '">' + esc(o.name) +
           (o.ms != null && o.ms >= 0 ? '<em>' + o.ms + 'ms</em>' : '') + '</button>';
    });
    h += '</div>';
  } else {
    h += '<button class="aadd' + (on ? " got" : "") + '"' + (ready ? "" : " disabled") + '>' +
         (on ? "On the board" : "Add") + '</button>';
  }
  return h + '</div>';
}
function wireRows(box, pairs){
  Array.prototype.forEach.call(box.querySelectorAll(".arow"), function(row, i){
    var item = pairs[i]; if (!item) return;
    var one = row.querySelector(".aadd");
    if (one) one.addEventListener("click", function(){ addCatalogItem(item, null).then(function(ok){ if (ok) refreshAdd(); }); });
    Array.prototype.forEach.call(row.querySelectorAll(".achip"), function(b){
      b.addEventListener("click", function(){
        var o = itemOptions(item)[parseInt(b.dataset.opt, 10)];
        if (o) addCatalogItem(item, o).then(function(ok){ if (ok) refreshAdd(); });
      });
    });
  });
}

function renderSearch(){
  var q = $("aQ").value.trim().toLowerCase(), box = $("aResults"), hits = [];
  CATALOG.forEach(function(c){
    c.items.forEach(function(it){
      var hay = (it.name + " " + c.name + " " + (it.host || "") + " " + (it.note || "")).toLowerCase();
      if (!q || hay.indexOf(q) >= 0) hits.push({item:it, cat:c.name});
    });
  });
  if (!hits.length){
    box.innerHTML = '<div class="aempty">Nothing matches that. Try the <b>Paste an address</b> tab - anything you can name, Nitpick can watch.</div>';
    return;
  }
  box.innerHTML = hits.slice(0, 40).map(function(h){ return itemRow(h.item, h.cat); }).join("");
  wireRows(box, hits.slice(0, 40).map(function(h){ return h.item; }));
}
function renderBrowse(){
  var cats = $("aCats");
  cats.innerHTML = CATALOG.map(function(c){
    return '<button class="acatb' + (c.id === browseCat ? " on" : "") + '" data-c="' + c.id + '">' +
           esc(c.name) + '<em>' + c.items.length + '</em></button>';
  }).join("");
  Array.prototype.forEach.call(cats.querySelectorAll(".acatb"), function(b){
    b.addEventListener("click", function(){ browseCat = b.dataset.c; renderBrowse(); });
  });
  var c = null; CATALOG.forEach(function(x){ if (x.id === browseCat) c = x; });
  var box = $("aBrowse");
  if (!c){ box.innerHTML = '<div class="aempty">Pick a category above.</div>'; return; }
  box.innerHTML = (c.hint ? '<div class="ahint">' + esc(c.hint) + '</div>' : '') +
                  c.items.map(function(it){ return itemRow(it, null); }).join("");
  wireRows(box, c.items);
}
function refreshAdd(){
  if (addPane === "search") renderSearch();
  else if (addPane === "browse") renderBrowse();
}
function setAddPane(p){
  addPane = p;
  Array.prototype.forEach.call($("aTabs").querySelectorAll("button"), function(b){ b.className = b.dataset.p === p ? "on" : ""; });
  ["search","paste","browse"].forEach(function(x){ $("ap" + x.charAt(0).toUpperCase() + x.slice(1)).className = "apane" + (x === p ? " on" : ""); });
  refreshAdd();
  if (p === "search") setTimeout(function(){ $("aQ").focus(); }, 40);
}
function openAdd(){
  if (!browseCat) browseCat = CATALOG[0].id;
  $("aQ").value = ""; $("aHost").value = ""; $("aName").value = "";
  groupOptions($("aGroup"), "OTHER");
  showPanel("ovAdd");
  setAddPane("search");
}
function closeAdd(){ hidePanel("ovAdd"); }

/* ============ location card ============ */
var loc = null;
try { loc = JSON.parse(localStorage.getItem("nit.loc") || "null"); } catch(e){ loc = null; }

function regionById(id){ var r = null; REGIONS.forEach(function(x){ if (x.id === id) r = x; }); return r; }
function nearestRegion(lat, lon){
  var best = REGIONS[0], bd = 1e9;
  REGIONS.forEach(function(r){
    var dy = (r.lat - lat), dx = (r.lon - lon) * Math.cos(lat * Math.PI / 180);
    var d = dy*dy + dx*dx;
    if (d < bd){ bd = d; best = r; }
  });
  return best;
}
function saveLoc(v){ loc = v; try { localStorage.setItem("nit.loc", JSON.stringify(v)); } catch(e){} paintLocCard(); }

/* What to offer for a region: measured relays first, then verified regional hosts. */
function locSuggestions(){
  if (!loc) return [];
  var picks = REGION_PICKS[loc.region] || {}, out = [];
  sdrList().slice(0, 4).forEach(function(r){
    out.push({name:"Steam relay - " + (r.desc || r.code), host:r.ip, group:"GAME", highMs:120,
              probe:"icmp", port:0, ms:r.ms,
              note:"Measured as one of your fastest Valve relays. CS2 and Dota play through these."});
  });
  var tw = picks.twitch || [];
  tw.forEach(function(h){
    var city = "";
    TWITCH_INGEST.forEach(function(t){ if (t.host === h) city = t.name; });
    out.push({name:"Twitch ingest - " + (city || h), host:h, group:"STREAM", highMs:200, probe:"tcp", port:1935,
              note:"The closest Twitch ingest for " + loc.name + "."});
  });
  if (picks.bnet) out.push({name:"Battle.net - " + loc.name, host:picks.bnet, group:"PLATFORM", highMs:300,
                            probe:"tcp", port:443, note:"Blizzard's server for your part of the world."});
  /* fastest DNS, by what the race actually measured */
  var race = (lastData && lastData.dnsRace && lastData.dnsRace.rows) || [];
  var dns = [];
  CATALOG.forEach(function(c){ if (c.id === "dns") c.items.forEach(function(it){
    var host = dynHost(it); if (!host) return;
    var ms = null;
    race.forEach(function(r){ if (r.server === host && r.ok) ms = r.ms; });
    dns.push({name:it.name, host:host, group:"DNS", highMs:it.highMs, probe:"icmp", port:0, ms:ms, note:it.note});
  }); });
  dns.sort(function(a, b){ return (a.ms == null ? 9999 : a.ms) - (b.ms == null ? 9999 : b.ms); });
  return out.concat(dns.slice(0, 3));
}

function paintLocCard(){
  var c = $("loccard"); if (!c) return;
  if (!loc){
    setCardClass(c, "card loccard empty");
    c.innerHTML = '<div class="locmid"><div class="locicon">' + icon("pin", 24) + '</div>' +
      '<div class="loctitle">Local servers</div>' +
      '<div class="locsub">Add the game relays and DNS closest to you.</div>' +
      '<div class="loccta">Set this up</div></div>';
    return;
  }
  var sug = locSuggestions(), added = 0;
  sug.forEach(function(s){ if (watching(s.host, s.probe, s.port)) added++; });
  setCardClass(c, "card loccard");
  c.innerHTML = '<div class="top"><div class="nm">Local servers</div><div class="badge"><i></i><span>NEARBY</span></div></div>' +
    '<div class="sub"><span class="ip">' + esc(loc.name) + '</span><b class="grp">' + sug.length + ' SUGGESTED</b></div>' +
    '<div class="locrows">' + sug.slice(0, 5).map(function(s){
      var on = watching(s.host, s.probe, s.port);
      return '<div class="locrow' + (on ? " on" : "") + '"><span>' + esc(s.name) + '</span>' +
             '<em>' + (s.ms != null && s.ms >= 0 ? s.ms + "ms" : (on ? "added" : "")) + '</em></div>';
    }).join("") + '</div>' +
    '<div class="loccta small">' + (added >= sug.length && sug.length ? "All added - open to review" : "Open the list") + '</div>';
}

function renderRegionPicker(){
  var box = $("lRegions");
  box.innerHTML = REGIONS.map(function(r){
    return '<button class="lreg' + (loc && loc.region === r.id ? " on" : "") + '" data-r="' + r.id + '">' + esc(r.name) + '</button>';
  }).join("");
  Array.prototype.forEach.call(box.querySelectorAll(".lreg"), function(b){
    b.addEventListener("click", function(){
      var r = regionById(b.dataset.r);
      saveLoc({region:r.id, name:r.name, how:"picked"});
      showLocStep("sug");
    });
  });
}
function renderLocList(){
  var sug = locSuggestions(), box = $("lList");
  $("lWhere").textContent = loc ? loc.name : "";
  if (!sug.length){ box.innerHTML = '<div class="aempty">Still measuring. Give it a few seconds and open this again.</div>'; return; }
  box.innerHTML = sug.map(function(s){
    var on = watching(s.host, s.probe, s.port);
    return '<div class="arow"><div class="atext"><div class="an">' + esc(s.name) +
      (s.ms != null && s.ms >= 0 ? '<em class="acat">' + s.ms + 'ms</em>' : '') + '</div>' +
      '<div class="ah">' + esc(s.host + (s.probe === "tcp" ? "  ·  TCP " + s.port : "  ·  ping")) + '</div>' +
      (s.note ? '<div class="anote">' + esc(s.note) + '</div>' : '') + '</div>' +
      '<button class="aadd' + (on ? " got" : "") + '">' + (on ? "On the board" : "Add") + '</button></div>';
  }).join("");
  Array.prototype.forEach.call(box.querySelectorAll(".arow"), function(row, i){
    var s = sug[i];
    row.querySelector(".aadd").addEventListener("click", function(){
      addTarget(s.name, s.host, s.group, s.highMs, s.probe, s.port).then(function(ok){ if (ok){ renderLocList(); paintLocCard(); } });
    });
  });
}
function showLocStep(step){
  $("lAsk").style.display = step === "ask" ? "" : "none";
  $("lPick").style.display = step === "pick" ? "" : "none";
  $("lSug").style.display = step === "sug" ? "" : "none";
  $("lTitle").textContent = step === "sug" ? "Servers near you" : "Local servers";
  if (step === "pick") renderRegionPicker();
  if (step === "sug") renderLocList();
}
function openLoc(){
  showPanel("ovLoc");
  if (loc) showLocStep("sug");
  else if (localStorage.getItem("nit.locdenied") === "1") showLocStep("pick");
  else showLocStep("ask");
}
function closeLoc(){ hidePanel("ovLoc"); }
function askLocation(){
  if (!navigator.geolocation){ showLocStep("pick"); return; }
  $("lAllow").disabled = true; $("lAllow").textContent = "Waiting for your browser...";
  navigator.geolocation.getCurrentPosition(function(p){
    $("lAllow").disabled = false; $("lAllow").textContent = "Use my location";
    var r = nearestRegion(p.coords.latitude, p.coords.longitude);
    saveLoc({region:r.id, name:r.name, how:"gps"});
    showLocStep("sug");
  }, function(){
    $("lAllow").disabled = false; $("lAllow").textContent = "Use my location";
    try { localStorage.setItem("nit.locdenied", "1"); } catch(e){}
    showLocStep("pick");
  }, {timeout:9000, maximumAge:600000});
}

/* ============ clearing the board ============ */
function clearAllTargets(){
  pendingAdds = [];
  api("/targets", {targets:[]}).then(function(){
    els = {}; order = []; cfg = {}; built = false;
    nitAsk("Board cleared. Want to put something on it?",
           [{label:"Show me the list", value:true, go:true}, {label:"Later", value:false}],
           "There is nothing being watched now. The list knows the addresses for most games and services, so you do not have to.")
      .then(function(yes){ if (yes) openAdd(); });
    setTimeout(tick, 900);
  });
}

/* ============ frametime ============ */
var framesAsked = false, lastFrameState = "";

function watchFrameState(f){
  if (!f) return;
  if (lastFrameState === "live" && f.state === "stopped" && f.total > 200){
    nitAsk((f.game || "That session") + " finished. Want the report?",
           [{label:"Show me", value:true, go:true}, {label:"Not now", value:false}],
           "How many frames it drew, how steady they were, and every stutter, for the whole session.")
      .then(function(yes){ if (yes) openReport(); });
  }
  lastFrameState = f.state;
}

function ftSpark(pts, med){
  if (!pts || !pts.length) return '<div class="note">Waiting for the first frames...</div>';
  var hi = Math.max(med * 3, 20);
  pts.forEach(function(v){ if (v > hi) hi = v; });
  var bars = pts.map(function(v){
    var h = Math.max(2, Math.min(100, v / hi * 100));
    var c = v > med * 2 ? "var(--bad)" : v > med * 1.35 ? "var(--slow)" : "var(--fast)";
    return '<i style="height:' + h.toFixed(1) + '%;background:' + c + '"></i>';
  }).join("");
  var line = med > 0 ? '<u style="bottom:' + Math.min(98, med / hi * 100).toFixed(1) + '%"></u>' : "";
  return '<div class="ftgraph">' + bars + line +
         '<em class="ftmax">' + hi.toFixed(0) + 'ms</em><em class="ftmin">0</em></div>';
}

function renderFrames(f){
  /* not Windows - say so plainly and stop */
  if (!f.supported){
    return '<div class="ftcard"><div class="ftcardh">Frametimes are Windows only</div>' +
      '<p class="note">' + esc(f.why || "") + '</p>' +
      '<p class="note">Everything else in Nitpick works here as normal. The network half of the ' +
      'picture is complete on this machine - it is only the frame-by-frame half that needs Windows.</p></div>';
  }
  if (!f.hasTool){
    return '<div class="ftcard"><div class="ftcardh">The measuring tool is missing</div>' +
      '<p class="note">Frametimes are read using Intel PresentMon, which should be bundled in ' +
      '<code>tools/presentmon</code>. It is not there. Put <code>PresentMon-&lt;version&gt;-x64.exe</code> ' +
      'in that folder and this tab will start working.</p></div>';
  }

  var st = f.stats, head = "";

  /* idle - offer to start */
  if (f.state === "idle" || f.state === "error"){
    var games = f.games || [];
    head = '<div class="row" style="margin:0 0 var(--sp-8)">' +
      '<button class="minibtn" onclick="askFrames()">Measure frametimes</button>' +
      '<span style="color:var(--dim);font-weight:600">' +
      (games.length ? esc(games[0].name) + " is running" : "No game detected - it will watch whatever starts") +
      '</span>' +
      (framesExplained() ? '<button class="whylink" onclick="showFramesPanel(false)">Why does this need permission?</button>' : '') +
      '</div>';
    if (f.error) head += '<div class="verdict" style="color:var(--bad)">' + esc(f.error) + '</div>';
    return head +
      '<p class="note">This watches every frame your game draws and tells you whether your PC or your ' +
      'connection is what you are feeling. It needs administrator rights for one reason' +
      (framesExplained() ? ', explained above.' : ', which it will explain before it does anything.') +
      '</p>' +
      (games.length > 1 ? '<div class="note">Also running: ' +
        esc(games.slice(1).map(function(g){ return g.name; }).join(", ")) + '</div>' : "");
  }

  if (f.state === "starting"){
    return '<div class="note">Waiting for Windows to grant administrator rights. If you see a prompt, ' +
           'that is the one. Nothing is measured until you say yes.</div>';
  }

  /* live or finished */
  var live = f.state === "live";
  head = '<div class="row" style="margin:0 0 var(--sp-8)">' +
    '<b>' + esc(f.game || f.exe || "Capturing") + '</b>' +
    '<span class="tag pr">' + (live ? "LIVE" : "FINISHED") + '</span>' +
    '<span style="color:var(--dim);font-weight:600">' + f.seconds + 's, ' + f.total + ' frames</span>' +
    (live ? '<button class="minibtn" style="margin-left:auto" onclick="stopFrames()">Stop</button>'
          : '<button class="minibtn" style="margin-left:auto" onclick="openReport()">Session report</button>') +
    '</div>';

  if (!st) return head + '<div class="note">Waiting for the first frames...</div>';

  var lowCol = st.low1 < st.fps * 0.5 ? "var(--badInk)" : st.low1 < st.fps * 0.7 ? "var(--slowInk)" : "var(--fastInk)";
  var boundTxt = f.bound === "cpu" ? "CPU bound" : f.bound === "gpu" ? "GPU bound" : "Shared";
  var boundCol = f.bound === "cpu" ? "var(--slowInk)" : f.bound === "gpu" ? "var(--fastInk)" : "var(--mute)";
  var boundBar = f.bound === "cpu" ? "var(--slow)" : f.bound === "gpu" ? "var(--fast)" : "var(--ctl)";

  return head +
    '<div class="ftnow"><b>' + st.ft.toFixed(1) + '</b><span>ms this frame</span>' +
    '<em>' + st.ftAvg.toFixed(1) + 'ms average over the last ' + st.window + ' frames</em></div>' +
    ftSpark(st.graph, st.ftMedian) +

    '<div class="ftrow">' +
      '<div class="ftstat"><span>AVERAGE</span><b>' + st.fps + '</b><i>fps</i></div>' +
      '<div class="ftstat"><span>1% LOW</span><b style="color:' + lowCol + '">' + st.low1 + '</b><i>fps</i></div>' +
      '<div class="ftstat"><span>0.1% LOW</span><b style="color:' + lowCol + '">' + st.low01 + '</b><i>fps</i></div>' +
      '<div class="ftstat"><span>DROPPED</span><b>' + f.dropped + '</b><i>frames</i></div>' +
      '<div class="ftstat"><span>STUTTERS</span><b style="color:' + (f.stutters > 20 ? "var(--slowInk)" : "var(--mute)") + '">' + f.stutters + '</b><i>&gt;2x median</i></div>' +
    '</div>' +
    '<div class="note">The average is the number everyone quotes and it hides the problem. The lows are ' +
    'the slowest 1 percent and 0.1 percent of your frames - those are the ones you actually feel as a ' +
    'stutter. A big gap between the average and the lows means the game is uneven even when the average ' +
    'looks fine.</div>' +

    (st.gpuBusy >= 0 ?
      '<div class="ftbound">' +
        '<div class="ftbar"><span>FRAME</span><div class="ftbt"><i style="width:100%;background:var(--ctl)"></i></div><b>' + st.ftAvg.toFixed(1) + 'ms</b></div>' +
        '<div class="ftbar"><span>GPU BUSY</span><div class="ftbt"><i style="width:' + Math.min(100, f.gpuShare) + '%;background:' + boundBar + '"></i></div><b>' + st.gpuBusy.toFixed(1) + 'ms</b></div>' +
        '<div class="ftverd" style="color:' + boundCol + '">' + boundTxt + ' &middot; GPU busy for ' + f.gpuShare + '% of each frame</div>' +
      '</div>' +
      '<div class="note">GPU Busy is how long the graphics card actually works on a frame. The rest of ' +
      'the frame is your processor. If the two bars nearly match, the graphics card is the limit. If GPU ' +
      'Busy sits well short, the graphics card is waiting and your processor is the limit.</div>'
    : '') +

    (f.verdict && f.verdict.text ? '<div class="verdict ftfinal">' + esc(f.verdict.text) + '</div>' : "");
}

/* The full explanation is a gate the first time and a link from then on. */
function framesExplained(){ try { return localStorage.getItem("nit.framesok") === "1"; } catch(e){ return false; } }
function showFramesPanel(asGate){
  $("ovFrames").classList.toggle("info", !asGate);
  $("fTitle").textContent = asGate ? "Before it starts" : "Why this needs permission";
  showPanel("ovFrames");
}
function askFrames(){
  framesAsked = true;
  if (framesExplained()) startFrames();       /* Windows' own prompt is still the real gate */
  else showFramesPanel(true);
}
function confirmFrames(){
  try { localStorage.setItem("nit.framesok", "1"); } catch(e){}
  hidePanel("ovFrames");
  startFrames();
}
function startFrames(){
  var g = (lastData && lastData.frames && lastData.frames.games) || [];
  api("/frames", {action:"start", exe: g.length ? g[0].exe : ""}).then(function(){ setTimeout(tick, 600); });
}
function stopFrames(){ api("/frames", {action:"stop"}).then(function(){ setTimeout(tick, 600); }); }

function openReport(){
  openTool("Session report", '<div class="row" style="color:var(--mute);font-weight:600">' +
    'Putting the session report together</div>');
  fetch("/report.json").then(function(r){ return r.json(); }).then(function(rp){
    if (!rp || !rp.stats){ notify("Nothing captured yet.", "info", "Start a session from the FRAMETIME tab while a game is running, and the report fills itself in."); return; }
    var st = rp.stats;
    $("rpTitle").textContent = rp.game ? rp.game + " - session report" : "Session report";
    $("rpBody").innerHTML =
      '<div class="ftrow" style="margin-bottom:var(--sp-8)">' +
        '<div class="ftstat"><span>PLAYED</span><b>' + (rp.seconds >= 90 ? Math.round(rp.seconds / 60) : rp.seconds) + '</b><i>' + (rp.seconds >= 90 ? "minutes" : "seconds") + '</i></div>' +
        '<div class="ftstat"><span>AVERAGE</span><b>' + st.fps + '</b><i>fps</i></div>' +
        '<div class="ftstat"><span>1% LOW</span><b>' + st.low1 + '</b><i>fps</i></div>' +
        '<div class="ftstat"><span>0.1% LOW</span><b>' + st.low01 + '</b><i>fps</i></div>' +
        '<div class="ftstat"><span>STUTTERS</span><b>' + rp.stutters + '</b><i>frames</i></div>' +
        '<div class="ftstat"><span>DROPPED</span><b>' + rp.dropped + '</b><i>frames</i></div>' +
      '</div>' +
      '<div class="sechead">YOUR PC</div><div class="verdict">' + esc(rp.verdict.text) + '</div>' +
      '<div class="sechead">YOUR CONNECTION</div><div class="verdict">' +
        esc(rp.net.text.charAt(0).toUpperCase() + rp.net.text.slice(1)) + ' during the same period.</div>' +
      '<div class="sechead">WHICH ONE WAS IT</div><div class="verdict ftfinal">' + esc(rp.blame) + '</div>';
    showPanel("ovReport");
  });
}

/* ============ detail ============ */
function openDetail(key){
  detailKey = key; detailMins = 10;
  document.querySelectorAll("#ovDetail .seg button").forEach(function(b){ b.className = b.dataset.mins === "10" ? "on" : ""; });
  $("dTraceOut").style.display = "none"; $("dTraceOut").textContent = "";
  $("dTrace").textContent = "Traceroute"; $("dTrace").disabled = false;
  if (traceTimer){ clearInterval(traceTimer); traceTimer = null; }
  showPanel("ovDetail"); refreshDetailStats(); loadHistory();
}
function closeDetail(){ hidePanel("ovDetail"); detailKey = null; if (traceTimer){ clearInterval(traceTimer); traceTimer = null; } }
function refreshDetailStats(){
  var t = cfg[detailKey]; if (!t) return;
  var k = statusKind(t.status);
  $("dTitle").textContent = t.name; $("dHost").textContent = t.host + (t.probe === "tcp" ? " (TCP " + t.port + ")" : ""); $("dGroup").textContent = t.group;
  $("dWhat").textContent = describeTarget(t);
  var b = $("dBadge"); b.innerHTML = '<i></i><span>' + esc(t.status) + '</span>'; b.style.color = kindColor(k); b.style.background = kindBg(k);
  $("dStats").innerHTML = [["NOW", msTxt(t.now)],["AVG", t.avg + "ms"],["MIN", msTxt(t.min)],["MAX", msTxt(t.max)],["P95", msTxt(t.p95)],["P99", msTxt(t.p99)],["JITTER", t.jitter + "ms"],["SPIKES/10m", t.spikes10],["LOSS 60s", t.loss60 + "%"],["LOSS 1h", t.lossHour + "%"],["TIMEOUTS", t.timeouts]]
    .map(function(p){ return "<div><span>" + p[0] + "</span><b>" + p[1] + "</b></div>"; }).join("");
}
function loadHistory(){
  var key = detailKey, mins = detailMins;
  fetch("/history.json?key=" + encodeURIComponent(key) + "&mins=" + mins + "&t=" + Date.now(), {cache:"no-store"})
    .then(function(r){ return r.json(); })
    .then(function(h){ if (detailKey !== key) return; drawChart(h.values || [], cfg[key], mins); }).catch(function(){});
}
function drawChart(vals, t, mins){
  var hi = t ? t.highMs : 300;
  var cv = $("dChart"), dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W*dpr; cv.height = H*dpr; var g = cv.getContext("2d"); g.scale(dpr,dpr); g.clearRect(0,0,W,H);
  var pad = {l:44,r:14,t:14,b:22}, iw = W-pad.l-pad.r, ih = H-pad.t-pad.b;
  var peak = hi; for (var i=0;i<vals.length;i++) if (vals[i] > peak) peak = vals[i]; peak *= 1.1;
  var n = mins*60, off = n - vals.length;
  var xs = function(i){ return pad.l + ((i+off)/(n-1))*iw; }, ys = function(v){ return pad.t + ih - (v/peak)*ih; };
  var cLine = cssVar("--line2"), cDim = cssVar("--dim"), cMid = cssVar("--mid"), cSlow = cssVar("--slow"), cBad = cssVar("--bad");
  g.strokeStyle = cLine; g.fillStyle = cDim; g.font = "600 10px system-ui, sans-serif"; g.textAlign = "right";
  for (var s=0;s<=4;s++){ var v = peak*s/4, y = ys(v); g.beginPath(); g.moveTo(pad.l,y); g.lineTo(W-pad.r,y); g.stroke(); g.fillText(Math.round(v)+"ms", pad.l-6, y+3); }
  g.strokeStyle = cSlow; g.globalAlpha = .55; g.setLineDash([4,4]); g.beginPath(); g.moveTo(pad.l, ys(hi)); g.lineTo(W-pad.r, ys(hi)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  g.textAlign = "left"; g.fillText("-"+mins+" min", pad.l, H-6); g.textAlign = "right"; g.fillText("now", W-pad.r, H-6);
  if (!vals.length){ g.textAlign = "center"; g.fillText("no data yet", W/2, H/2); return; }
  g.fillStyle = cBad; g.globalAlpha = .4;
  for (var i2=0;i2<vals.length;i2++) if (vals[i2] < 0) g.fillRect(xs(i2)-.5, pad.t, Math.max(1, iw/n), ih);
  g.globalAlpha = 1;
  g.beginPath(); var started = false, lastX = xs(0);
  for (var i3=0;i3<vals.length;i3++){ if (vals[i3] < 0) continue; var x = xs(i3), y = ys(vals[i3]); lastX = x; if (!started){ g.moveTo(x,y); started = true; } else g.lineTo(x,y); }
  if (!started) return;
  g.strokeStyle = cMid; g.lineWidth = 1.6; g.lineJoin = "round"; g.stroke();
  g.lineTo(lastX, pad.t+ih); g.lineTo(xs(0), pad.t+ih); g.closePath();
  g.globalAlpha = .22; g.fillStyle = cMid; g.fill(); g.globalAlpha = 1;
}
function runTrace(){
  var t = cfg[detailKey]; if (!t) return;
  var host = t.host;
  $("dTrace").disabled = true; $("dTrace").innerHTML = 'Tracing';
  $("dTraceOut").style.display = ""; $("dTraceOut").textContent = "Starting traceroute to " + host + " ...";
  api("/trace", {host:host}).then(function(){
    if (traceTimer) clearInterval(traceTimer);
    traceTimer = setInterval(function(){
      fetch("/trace.json?host=" + encodeURIComponent(host) + "&t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(x){
        $("dTraceOut").textContent = x.text || "(waiting for output...)";
        $("dTraceOut").scrollTop = $("dTraceOut").scrollHeight;
        if (!x.running){ clearInterval(traceTimer); traceTimer = null; $("dTrace").disabled = false; $("dTrace").textContent = "Run again"; }
      }).catch(function(){});
    }, 1000);
  });
}

/* ============ every check behind a card ============
   The raw probes the numbers are built from, newest first, so a number that
   looks wrong can be traced back to exactly what was sent and what came back. */
var RAWTITLE = "Every check";
function openRaw(){
  var t = cfg[detailKey]; if (!t) return;
  rawKey = t.key; rawSeen = "";
  openTool(RAWTITLE, '<p class="fnote">Getting the checks for ' + esc(t.name) + '...</p>');
  rawPoll();
}
var rawKey = null, rawSeen = "";
function rawPoll(){
  if (toolMode !== RAWTITLE || !rawKey) return;
  fetch("/raw.json?key=" + encodeURIComponent(rawKey) + "&t=" + Date.now(), {cache:"no-store"})
    .then(function(r){ return r.json(); }).then(function(x){
      if (toolMode !== RAWTITLE) return;
      var t = cfg[rawKey] || {}, rows = x.rows || [];
      var stamp = (rows[0] ? rows[0].t : "") + "|" + x.waiting;
      if (stamp === rawSeen) return;
      rawSeen = stamp;
      var lost = 0; rows.forEach(function(r){ if (r.ms < 0) lost++; });
      var secs = Math.round((x.lostMs || 4000) / 1000);
      var html = '<p class="fnote">' + esc(t.name) + ' is checked once a second at <b class="copy">' + esc(x.address || t.host) + '</b>' +
        (t.host && x.address && t.host !== x.address ? ' (' + esc(t.host) + ')' : '') +
        (t.probe === "tcp" ? ', by opening a connection to it' : ', by pinging it') +
        '. Each check waits up to ' + secs + ' seconds for an answer. Only a check that gets nothing back in that time counts as lost - a slow answer counts as slow.</p>' +
        '<p class="fnote dim">Down means three checks in a row got nothing back. Slow means the last three answers were all over ' + esc(t.highMs) + 'ms. ' +
        'Unstable means at least one in twenty of the last minute of checks were lost.' +
        (x.waiting > 1 ? ' ' + (x.waiting - 1) + ' check' + (x.waiting > 2 ? "s are" : " is") + ' still waiting for an answer right now.' : '') + '</p>' +
        '<p class="fnote dim">The last ' + rows.length + ' checks, newest first. ' + lost + ' lost.</p>' +
        '<table class="t raw copy"><tr><th>SENT AT</th><th class="n">ANSWER</th><th>WHAT HAPPENED</th></tr>' +
        rows.map(function(r){
          return '<tr class="' + (r.ms < 0 ? "lost" : "") + '"><td>' + esc(r.t) + '</td><td class="n">' +
            (r.ms < 0 ? "--" : r.ms + "ms") + '</td><td>' + esc(r.how) + '</td></tr>';
        }).join("") + '</table>';
      $("tBody").innerHTML = html;
    }).catch(function(){});
}

/* ============ settings pages ============ */
var setPageId = "alerts";
var SETORDER = ["alerts", "look", "nit", "boxes", "about"];
function setPage(id){
  if (id === setPageId) return;
  var pages = $("setPages"), out = pages.querySelector('.setpage[data-page="' + setPageId + '"]'),
      inn = pages.querySelector('.setpage[data-page="' + id + '"]');
  if (!inn) return;
  var dir = SETORDER.indexOf(id) > SETORDER.indexOf(setPageId) ? 1 : -1;
  setPageId = id;
  $("setNav").querySelectorAll("button").forEach(function(b){ b.classList.toggle("on", b.dataset.page === id); });
  out.classList.remove("on"); inn.classList.add("on"); pages.scrollTop = 0;
}
function buildAlerts(){
  var al = $("alertList");
  al.innerHTML = '<div class="ahead"><span></span><span>TELL ME</span><span>SOUND</span></div>' +
    ALERTKINDS.map(function(k){
      var p = alertPrefs[k.id];
      return '<div class="akind' + (p.on ? "" : " quiet") + '" data-k="' + k.id + '">' +
        '<div class="atx"><b>' + esc(k.name) + '</b><small>' + esc(k.desc) + '</small></div>' +
        '<button class="tgl' + (p.on ? " on" : "") + '" role="switch" aria-checked="' + (p.on ? "true" : "false") + '" aria-label="Tell me: ' + esc(k.name.toLowerCase()) + '"><i class="tg"></i></button>' +
        '<button class="snd' + (p.snd ? " on" : "") + '" aria-pressed="' + (p.snd ? "true" : "false") + '" title="' + (p.snd ? "With a sound" : "Silent") + '" aria-label="Sound: ' + esc(k.name.toLowerCase()) + '"' + (p.on ? "" : " disabled") + '>' + icon(p.snd ? "sound" : "soundOff") + '</button>' +
      '</div>';
    }).join("");
  al.classList.toggle("off", !bell);
  al.querySelectorAll(".akind").forEach(function(row){
    var id = row.dataset.k;
    row.querySelector(".tgl").addEventListener("click", function(){
      alertPrefs[id].on = !alertPrefs[id].on; saveAlertPrefs(); buildAlerts();
    });
    row.querySelector(".snd").addEventListener("click", function(){
      alertPrefs[id].snd = !alertPrefs[id].snd; saveAlertPrefs(); buildAlerts();
      if (alertPrefs[id].snd) beep(id === "back" ? "good" : "bad");
    });
  });
}

/* ============ the alert notice ============
   One line at the top of the window. It slides in, stays a few seconds and
   leaves on its own; it never waits to be closed. The same thing again
   while it is up adds a count instead of a second line. */
var NOTICE_MS = 4600, noticeTimer = null, noticeWho = null, noticeN = 1;
function showNotice(msg, kind, sub, who){
  var n = $("notice");
  if (noticeTimer) clearTimeout(noticeTimer);
  noticeWho = who || null; noticeN = 1;
  n.className = "notice k-" + (kind === "good" ? "ok" : kind === "bad" ? "bad" : "info");
  n.innerHTML = '<i class="dot"></i><b>' + esc(msg) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '<em class="xn"></em>';
  void n.offsetWidth;
  n.classList.add("on");
  noticeTimer = setTimeout(hideNotice, NOTICE_MS);
}
function hideNotice(){ $("notice").classList.remove("on"); noticeWho = null; noticeTimer = null; }
function bumpNotice(who){
  var n = $("notice");
  if (!who || who !== noticeWho || !n.classList.contains("on")) return false;
  noticeN++;
  n.querySelector(".xn").textContent = "\u00d7" + noticeN;
  clearTimeout(noticeTimer); noticeTimer = setTimeout(hideNotice, NOTICE_MS);
  return true;
}

/* ============ tools ============ */
/* ---- layered panels ----
   Opening one on top of another remembers what was underneath, so closing the
   top one goes back to it instead of dumping you on the dashboard. */
var panels = [];
var PANELNAME = { ovSet:"Settings", ovFrames:"Frametimes", ovReport:"Session report",
                  ovAdd:"Add something to watch", ovEdit:"Edit", ovLoc:"Local servers" };
function panelLabel(id){
  if (id === "ovTool") return $("tTitle").textContent || "back";
  if (id === "ovDetail") return $("dTitle") ? $("dTitle").textContent : "the box";
  return PANELNAME[id] || "back";
}
function showPanel(id){
  var i = panels.indexOf(id);
  if (i >= 0) panels.length = i;              /* reopening one we are already inside */
  var under = panels[panels.length - 1];
  if (under) $(under).classList.remove("show");
  panels.push(id);
  $(id).classList.add("show");
  paintBack();
}
function hidePanel(id){
  var i = panels.indexOf(id);
  $(id).classList.remove("show");
  if (i < 0) return paintBack();
  panels.splice(i, 1);
  var under = panels[panels.length - 1];
  if (under) $(under).classList.add("show");
  paintBack();
}
function topPanel(){ return panels[panels.length - 1] || ""; }
function paintBack(){
  document.querySelectorAll(".mo .goback").forEach(function(b){ b.remove(); });
  document.querySelectorAll(".mo h2.layered").forEach(function(h){ h.classList.remove("layered"); });
  if (panels.length < 2) return;
  var top = panels[panels.length - 1], under = panels[panels.length - 2];
  var h = $(top) && $(top).querySelector(".mo h2");
  if (!h) return;
  var t = h.querySelector(".ttl");
  var b = document.createElement("button");
  b.className = "goback"; b.type = "button";
  b.title = "Back to " + panelLabel(under);
  b.setAttribute("aria-label", b.title);
  b.innerHTML = icon("chevronLeft", 20);
  b.addEventListener("click", function(){ closeTopPanel(); });
  h.insertBefore(b, h.firstChild);
  if (t) t.dataset.from = panelLabel(under);
  h.classList.add("layered");
}
/* every dialog: a fixed title row and one scrolling body inside the
   rounded edge, so the scrollbar never runs past the corners */
function shapeModals(){
  document.querySelectorAll(".mo").forEach(function(mo){
    if (mo.querySelector(":scope > .mb") || mo.classList.contains("set")) return;
    var mb = document.createElement("div"); mb.className = "mb";
    Array.prototype.slice.call(mo.children).forEach(function(c){ if (c.tagName !== "H2") mb.appendChild(c); });
    mo.appendChild(mb);
  });
  document.querySelectorAll(".mo .x").forEach(function(x){ x.innerHTML = icon("close", 18); });
}
/* one step back, whatever is on top */
function closeTopPanel(){
  var id = topPanel(); if (!id) return;
  if (id === "ovTool") return closeTool();
  if (id === "ovDetail") return closeDetail();
  if (id === "ovEdit") return closeEdit();
  if (id === "ovAdd") return closeAdd();
  if (id === "ovLoc") return closeLoc();
  hidePanel(id);
}

function openTool(title, html){ toolMode = title; $("tTitle").textContent = title; $("tBody").innerHTML = html; showPanel("ovTool"); }
function closeTool(){
  hidePanel("ovTool");
  if (toolMode === "Live path") api("/path", {host:"stop"});
  toolMode = null; if (bloat) bloat.running = false; bloat = null;
}
function openPath(){
  var t = cfg[detailKey]; if (!t) return;
  var host = t.host;
  openTool("Live path", '<div class="row" style="margin:0 0 var(--sp-8);color:var(--mute);font-weight:600">Finding the routers between you and ' + esc(host) + '</div>' + skTable(6, 4));
  api("/path", {host:host});
}
function pathPoll(){
  if (toolMode !== "Live path") return;
  fetch("/path.json?t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(p){
    if (toolMode !== "Live path") return;
    if (p.status === "discovering") $("tBody").innerHTML = '<div class="row" style="margin:0 0 var(--sp-8);color:var(--mute);font-weight:600">Finding the routers to ' + esc(p.host) + '... ' + (p.hops ? p.hops.length : 0) + ' found</div>' + skTable(6, 4);
    else $("tBody").innerHTML = renderPath(p, false);
  }).catch(function(){});
}
function openMtu(){
  var t = cfg[detailKey] || (lastData && lastData.targets.length ? lastData.targets[0] : null);
  if (!t) return;
  var host = t.host;
  openTool("Path MTU",
    '<div class="row" style="margin:0 0 var(--sp-16);color:var(--mute);font-weight:600">Testing packet sizes to ' + esc(host) + '</div>' +
    '<div class="bigstats"><div><span>PATH MTU</span><div class="sk" style="width:110px;height:34px;margin-top:var(--sp-4)"></div></div></div>' +
    '<div class="skline" style="margin-top:var(--sp-16)"><div class="sk" style="width:88%"></div></div><div class="skline"><div class="sk" style="width:64%"></div></div>');
  api("/mtu", {host:host});
  var poll = setInterval(function(){
    if (toolMode !== "Path MTU"){ clearInterval(poll); return; }
    fetch("/mtu.json?t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(m){
      if (toolMode !== "Path MTU" || m.status !== "done") return;
      clearInterval(poll);
      var col = m.value >= 1500 ? "var(--fastInk)" : m.value > 0 ? "var(--slowInk)" : "var(--badInk)";
      $("tBody").innerHTML = '<div class="bigstats"><div><span>PATH MTU</span><b class="big" style="color:' + col + '">' + (m.value || "--") + '</b></div>' +
        '<div><span>TESTED AGAINST</span><b class="copy">' + esc(m.host) + '</b></div></div><div class="note">' + esc(m.text) + '</div>';
    }).catch(function(){});
  }, 700);
}
var connFilter = "games";       /* games and game services, or everything */

function openConns(){
  openTool("What your games are talking to",
    '<div class="row" style="margin:0 0 var(--sp-8);color:var(--mute);font-weight:600">Looking at what is connected right now</div>' + skTable(5, 4));
  if (lastData && lastData.conns) lastData.conns.updated = "";
  api("/conns", {});
}
function setConnFilter(f){ connFilter = f; if (lastData && lastData.conns) renderConns(lastData.conns); }

function renderConns(c){
  if (toolMode !== "What your games are talking to") return;
  var rows = c.rows || [];
  var show = connFilter === "all" ? rows : rows.filter(function(r){ return !r.system; });
  var hidden = rows.length - (connFilter === "all" ? rows.length : show.length);

  var html = '<p class="fnote">Every program on your PC that is currently connected to something ' +
    'out on the internet, and what it is connected to. If a game feels bad, this tells you whether ' +
    'it is talking to anything at all, and to whom.</p>' +
    '<div class="seg connseg">' +
      '<button class="' + (connFilter === "games" ? "on" : "") + '" data-f="games">Games and game services</button>' +
      '<button class="' + (connFilter === "all" ? "on" : "") + '" data-f="all">Everything on this PC</button>' +
    '</div>';

  if (!show.length){
    html += '<div class="note">' + (rows.length
      ? "Nothing here but Windows and your browser. Start a game, then open this again."
      : "Nothing is connected out right now. Start a game, then open this again.") + '</div>';
  } else {
    html += '<table class="t conns"><tr><th>PROGRAM</th><th>TALKING TO</th>' +
            '<th>WHAT KIND OF CONNECTION</th><th class="act">WATCH IT</th></tr>';
    show.forEach(function(r){
      var who = r.who || (r.host ? r.host : "Not sure who this is");
      var sub = r.who && r.host ? r.ip + " \u00b7 " + r.host : r.ip;
      html += '<tr>' +
        '<td><b>' + esc(r.app) + '</b>' + (r.system ? '<em>part of Windows or your browser</em>' : '') + '</td>' +
        '<td><b>' + esc(who) + '</b><em class="copy">' + esc(sub) + '</em></td>' +
        '<td><b>' + esc(r.what) + '</b><em>on ' + r.port + '</em></td>' +
        '<td class="act"><button class="minibtn" data-ip="' + esc(r.ip) + '" data-port="' + r.port + '">Watch this</button></td>' +
        '</tr>';
    });
    html += '</table>';
  }
  html += '<div class="note"><b>Watch this</b> adds that address to the boxes on the main screen, ' +
    'so its ping is tested every second alongside everything else.</div>';
  if (hidden > 0) html += '<div class="note">' + hidden + ' connection' + (hidden === 1 ? "" : "s") +
    ' from Windows and your browser ' + (hidden === 1 ? "is" : "are") + ' hidden. Switch to Everything on this PC to see them.</div>';
  if (c.udp && c.udp.length) html += '<div class="note">Your games are also using ' + c.udp.length +
    ' direct connections that Windows does not name (' + c.udp.slice(0,10).join(", ") + '). ' +
    'Those are normal for multiplayer, and there is nothing to do about them.</div>';
  html += '<div class="note">Windows only names the far end of some connections. A lot of multiplayer ' +
    'traffic goes through Valve\'s relays instead, so the other players do not appear here - ' +
    'watch the relay with the lowest ping in STEAM RELAYS for that.</div>';

  $("tBody").innerHTML = html;
  $("tBody").querySelectorAll(".connseg button").forEach(function(b){
    b.addEventListener("click", function(){ setConnFilter(b.dataset.f); });
  });
  $("tBody").querySelectorAll(".conns .act button").forEach(function(b){
    b.addEventListener("click", function(){ addConn(b.dataset.ip, +b.dataset.port); });
  });
}
function addConn(ip, port){
  var list = currentList();
  list.push({name:ip, host:ip, group:"STEAM", highMs:300, probe:"tcp", port:port});
  api("/targets", {targets:list}).then(function(){ closeTool(); notifyConfirm("Watching " + ip + " now.", "It is on the main screen, tested once a second alongside everything else."); setTimeout(tick, 1100); });
}
function openHeat(){
  var sk = '<div class="heat">';
  for (var r = 0; r < 8; r++) sk += '<div class="heatrow"><div class="sk" style="height:11px"></div><div class="sk" style="height:15px"></div></div>';
  sk += '</div>';
  openTool("24-hour heatmap", '<div class="row" style="margin:0 0 var(--sp-8);color:var(--mute);font-weight:600">Building the last 24 hours</div>' + sk);
  fetch("/heatmap.json?t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(h){
    if (toolMode !== "24-hour heatmap") return;
    var html = '<div class="row" style="margin:0 0 var(--sp-8)"><div class="note">fast &rarr; slow &rarr; lost, in this theme\'s colours &middot; dark = no data yet</div></div><div class="heat">';
    h.rows.forEach(function(r){
      html += '<div class="heatrow"><div class="lbl">' + esc(r.name) + '</div><div class="cells">';
      for (var i=0;i<24;i++){
        var c = r.hours[i], bg = "var(--line2)", tt = "no data";
        if (c && c.n > 0){
          if (c.loss >= 5) bg = "var(--bad)";
          else if (c.avg >= r.high) bg = "var(--hot)";
          else if (c.avg >= r.high*0.5) bg = "var(--slow)";
          else bg = "var(--fast)";
          tt = c.avg + "ms, " + c.loss + "% loss";
        }
        html += '<i style="background:' + bg + '" title="' + i + ':00 - ' + tt + '"></i>';
      }
      html += '</div></div>';
    });
    html += '</div><div class="heatax"><div></div><div class="cells">';
    for (var i2=0;i2<24;i2++) html += '<div>' + (i2 % 3 === 0 ? i2 : "") + '</div>';
    html += '</div></div><div class="note">Hours are local time and fill in as the engine runs. Look for a column that is bad on every row - that is a time of day when your whole line degrades, which is worth showing your ISP.</div>';
    $("tBody").innerHTML = html;
  }).catch(function(){});
}
function openBloat(){
  openTool("Bufferbloat test",
    '<div class="note">This fills your connection for about 20 seconds while watching what happens to your ping. If latency climbs a lot under load, that is bufferbloat - exactly what happens when something downloads while you play.</div>' +
    '<div class="row"><button class="btn primary" id="bbStart">Start test</button><div id="bbPhase" style="color:var(--mute);font-weight:600"></div></div>' +
    '<div class="row"><div class="bar2"><i id="bbBar"></i></div></div><div id="bbOut"></div>');
  $("bbStart").addEventListener("click", startBloat);
}
function startBloat(){
  var t = null;
  (lastData ? lastData.targets : []).forEach(function(x){ if (!t && x.group === "INTERNET" && x.probe === "icmp") t = x; });
  if (!t) (lastData ? lastData.targets : []).forEach(function(x){ if (!t && x.group !== "LOCAL") t = x; });
  if (!t){ $("bbOut").innerHTML = '<div class="note">Need at least one internet target.</div>'; return; }
  bloat = { key:t.key, phase:"idle", idle:[], down:[], up:[], running:true, t0:Date.now() };
  $("bbStart").disabled = true;
  $("bbPhase").innerHTML = 'Measuring your ping while the line is quiet';
  $("bbOut").innerHTML = '<div class="skline"><div class="sk" style="width:70px;height:46px"></div><div class="sk" style="width:60%;height:46px"></div></div>';
  setTimeout(function(){ if (bloat) bloatDownload(); }, 6000);
}
function bloatSample(d){
  var t = null; d.targets.forEach(function(x){ if (x.key === bloat.key) t = x; });
  if (!t || t.now === null) return;
  if (bloat.phase === "idle") bloat.idle.push(t.now);
  else if (bloat.phase === "down") bloat.down.push(t.now);
  else if (bloat.phase === "up") bloat.up.push(t.now);
  $("bbBar").style.width = Math.min(100, ((Date.now() - bloat.t0) / 26000) * 100) + "%";
}
function bloatDownload(){
  bloat.phase = "down"; $("bbPhase").innerHTML = 'Downloading at full speed, watching what it does to your ping';
  var ctl = new AbortController();
  fetch("https://speed.cloudflare.com/__down?bytes=200000000", {signal:ctl.signal, cache:"no-store"})
    .then(function(r){ var rd = r.body.getReader(); function pump(){ return rd.read().then(function(x){ if (!x.done && bloat && bloat.phase === "down") return pump(); }); } return pump(); })
    .catch(function(){});
  setTimeout(function(){ if (bloat){ try{ ctl.abort(); }catch(e){} bloatUpload(); } }, 10000);
}
function bloatUpload(){
  bloat.phase = "up"; $("bbPhase").innerHTML = 'Uploading at full speed, watching what it does to your ping';
  var blob = new Uint8Array(8*1024*1024), ctl = new AbortController(), stop = false;
  function push(){ if (stop || !bloat) return; fetch("https://speed.cloudflare.com/__up", {method:"POST", body:blob, signal:ctl.signal, cache:"no-store"}).then(function(){ if (!stop) push(); }).catch(function(){}); }
  push();
  setTimeout(function(){ stop = true; try{ ctl.abort(); }catch(e){} if (bloat) bloatFinish(); }, 10000);
}
function med(a){ if (!a.length) return 0; var b = a.slice().sort(function(x,y){ return x-y; }); return b[Math.floor(b.length/2)]; }
function bloatFinish(){
  bloat.phase = "done"; bloat.running = false;
  $("bbPhase").textContent = "done"; $("bbBar").style.width = "100%";
  var base = med(bloat.idle), dn = med(bloat.down), up = med(bloat.up);
  var riseD = Math.max(0, dn - base), riseU = Math.max(0, up - base), rise = Math.max(riseD, riseU);
  var grade = rise < 5 ? "A+" : rise < 30 ? "A" : rise < 60 ? "B" : rise < 200 ? "C" : rise < 400 ? "D" : "F";
  var col = rise < 30 ? "var(--fastInk)" : rise < 200 ? "var(--slowInk)" : "var(--badInk)";
  var msg = rise < 30 ? "Your connection holds its latency under load. Background downloads will not wreck your game."
    : rise < 60 ? "Mild bufferbloat. You would notice it only if something big is downloading."
    : rise < 200 ? "Real bufferbloat. A download or upload while you play will cause visible lag. Turn on QoS / Smart Queue in your router and cap it slightly below your real speed."
    : "Severe bufferbloat. Any background traffic will make the game unplayable. QoS / SQM in the router is the fix - cap download and upload to about 90% of your measured speed.";
  $("bbOut").innerHTML =
    '<div class="bbrow"><div class="bbgrade" style="color:' + col + '">' + grade + '</div>' +
    '<div class="bigstats"><div><span>IDLE PING</span><b>' + base + 'ms</b></div>' +
    '<div><span>WHILE DOWNLOADING</span><b style="color:' + (riseD > 60 ? "var(--badInk)" : "var(--fastInk)") + '">' + dn + 'ms (+' + riseD + ')</b></div>' +
    '<div><span>WHILE UPLOADING</span><b style="color:' + (riseU > 60 ? "var(--badInk)" : "var(--fastInk)") + '">' + up + 'ms (+' + riseU + ')</b></div></div></div>' +
    '<div class="note">' + msg + '</div>';
  $("bbStart").disabled = false; $("bbStart").textContent = "Run again";
}

/* ============ stopping ============ */
/* Nit asks this one himself, rather than a dialog appearing over the app. */
function askReset(){
  nitAsk("Start every number again from zero?",
         [{label:"Reset", value:true, go:true}, {label:"Leave it", value:false}],
         "Averages, percentiles, loss and timeout counts all go back to zero. The boxes themselves are untouched.")
    .then(function(yes){
      if (!yes) return;
      api("/control", {action:"reset"}).then(function(){
        Object.keys(els).forEach(function(k){ els[k].lastSample = -1; });
        notifyConfirm("Every number is back to zero.", "The averages start meaning something again after a minute or two."); setTimeout(tick, 1100);
      });
    });
}

var quitting = false;
function askQuit(){
  openTool("Stop Nitpick",
    '<p class="fnote">This stops the background engine and closes this window. ' +
    'Nothing keeps running afterwards.</p>' +
    '<div class="actions"><button class="btn danger" id="qYes">Stop Nitpick</button>' +
    '<button class="btn" id="qNo">Cancel</button></div>');
  $("qYes").addEventListener("click", doQuit);
  $("qNo").addEventListener("click", closeTool);
}
function doQuit(){
  quitting = true;
  $("tBody").innerHTML = '<p class="fnote">Stopping...</p>';
  api("/control", {action:"quit"}).catch(function(){});
  /* The engine launched this window and holds its process handle, so it closes
     it from that side. This only shows if it could not - an ordinary browser
     tab we never owned. */
  setTimeout(function(){
    document.body.innerHTML = '<div style="display:flex;height:100vh;align-items:center;' +
      'justify-content:center;color:var(--dim);font-weight:600">Engine stopped. ' +
      'You can close this window.</div>';
  }, 2500);
}

/* ============ settings ============ */
function buildSettings(){
  var fl = $("fontList"); fl.innerHTML = "";
  FONTLIST.forEach(function(f){
    var b = document.createElement("button");
    b.className = "font" + (f.id === fontId ? " on" : ""); b.dataset.id = f.id;
    b.innerHTML = '<span class="fname" data-font="' + f.id + '">' + esc(f.name) + '</span>' +
      '<small>' + esc(f.note) + '</small>' +
      (f.steady ? '' : '<em class="fwarn">Numbers jump about as they change</em>');
    b.addEventListener("click", function(){ setFont(f.id); });
    fl.appendChild(b);
  });
  buildAlerts();
  $("swRobotSound").className = "sw2" + (robotSound ? " on" : "");
  $("swRobotVoice").className = "sw2" + (robotVoice ? " on" : "");
  $("swMotion").className = "sw2" + (motion ? " on" : "");
  $("swBell").querySelector(".tgl").classList.toggle("on", bell);
}

/* ============ wiring ============ */
var wasOffline = false;
function engineOffline(off){
  if (quitting || off === wasOffline) return;
  wasOffline = off;
  notify(off ? "The engine stopped answering." : "The engine is back.", "sys",
         off ? "Nothing is being measured until it comes back. Nothing you have set up is lost."
             : "Measuring again from here. The gap in the graphs is the outage, not your connection.");
}
$("bTheme").addEventListener("click", lightLater);
$("bPause").addEventListener("click", clickPause);
$("bAlerts").addEventListener("click", function(){ setBell(!bell); });
$("bArrange").addEventListener("click", function(){ arrange = !arrange; applyArrange(); if (!arrange) saveOrder(); else notify("Drag the cards into the order you want.", "info", "Press the same button again to save it."); });
$("bAdd").addEventListener("click", openAdd);
function paintPin(){
  /* the chevron points the way the sidebar will go when you click it */
  $("bPin").innerHTML = icon(pinned ? "chevronLeft" : "chevronRight");
  iconLabel($("bPin"), pinned ? "Collapse the sidebar" : "Keep the sidebar open");
}
$("bPin").addEventListener("click", function(){
  pinned = !pinned; localStorage.setItem("nit.pin", pinned ? "1" : "0");
  document.body.classList.toggle("pinned", pinned);
  paintPin();
  Object.keys(els).forEach(function(k){ els[k].lastSample = -1; });
});
$("rail").addEventListener("click", function(ev){
  var btn = ev.target.closest ? ev.target.closest("[data-a]") : null; if (!btn) return;
  var a = btn.dataset.a;
  if (a === "bloat") openBloat();
  else if (a === "mtu") openMtu();
  else if (a === "heat") openHeat();
  else if (a === "conns") openConns();
  else if (a === "settings"){ buildSettings(); if (UPD) paintVerRow(UPD); showPanel("ovSet"); }
  else if (a === "reset") askReset();
  else if (a === "quit") askQuit();
});
$("swRobotSound").addEventListener("click", function(){
  robotSound = !robotSound; localStorage.setItem("nit.rsnd", robotSound ? "1" : "0");
  $("swRobotSound").className = "sw2" + (robotSound ? " on" : "");
  if (robotSound){ rAudio(); rPlaySound("greet"); }
});
$("swRobotVoice").addEventListener("click", function(){
  robotVoice = !robotVoice; localStorage.setItem("nit.rvoice", robotVoice ? "1" : "0");
  $("swRobotVoice").className = "sw2" + (robotVoice ? " on" : "");
  if (robotVoice && robotSound) vDemo("Oh good, you turned me on!", "happy");
});
$("swMotion").addEventListener("click", function(){ motion = !motion; localStorage.setItem("nit.motion", motion ? "1" : "0"); document.body.classList.toggle("nomotion", !motion); $("swMotion").className = "sw2" + (motion ? " on" : ""); });
$("swBell").querySelector(".tgl").addEventListener("click", function(){ setBell(!bell); });
function setDetail(on){
  detail = on;
  try { localStorage.setItem("nit.detail", on ? "1" : "0"); } catch(e){}
  document.body.classList.toggle("detail", on);
  var b = $("bDetail");
  b.innerHTML = icon(on ? "compact" : "details");
  b.className = "hicon" + (on ? " on" : "");
  iconLabel(b, on ? "Show only the ping on each card" : "Show more on each card");
}
$("bDetail").addEventListener("click", function(){ setDetail(!detail); });
$("sNotes").addEventListener("click", function(){ showNotes(); });   /* layers over Settings */
$("bEdgeUp").addEventListener("click", function(){
  if (!UPD) return;
  if (UPD.state === "ready") updApi("apply");
  else if (UPD.newer) startDownload();
});
$("sClose").addEventListener("click", function(){ hidePanel("ovSet"); });
$("setNav").addEventListener("click", function(ev){
  var b = ev.target.closest ? ev.target.closest("button[data-page]") : null;
  if (b) setPage(b.dataset.page);
});
$("sTry").addEventListener("click", function(){
  showNotice("Example: Steam relay is down (3 in a row)", "bad", "this is what an alert looks like", "example");
  if (alertPrefs.down.snd) beep("bad");
});
$("ovSet").addEventListener("click", function(ev){ if (ev.target === this) hidePanel("ovSet"); });
$("tabs").addEventListener("click", function(ev){
  var t = ev.target.dataset ? ev.target.dataset.t : null; if (!t) return;
  tab = t; localStorage.setItem("nit.tab", t); if (lastData){ $("tabbody").dataset.k = ""; renderTab(lastData); }
});
$("dClose").addEventListener("click", closeDetail); $("eClose").addEventListener("click", closeEdit); $("eCancel").addEventListener("click", closeEdit);
$("eSave").addEventListener("click", saveEdit); $("eDelete").addEventListener("click", deleteEdit);
$("dRaw").addEventListener("click", openRaw);
$("dTrace").addEventListener("click", runTrace); $("dPath").addEventListener("click", openPath); $("dMtu").addEventListener("click", openMtu);
$("tClose").addEventListener("click", closeTool);
$("ovDetail").addEventListener("click", function(ev){ if (ev.target === this) closeDetail(); });
$("ovEdit").addEventListener("click", function(ev){ if (ev.target === this) closeEdit(); });
$("aClose").addEventListener("click", closeAdd);
$("ovAdd").addEventListener("click", function(ev){ if (ev.target === this) closeAdd(); });
Array.prototype.forEach.call($("aTabs").querySelectorAll("button"), function(b){
  b.addEventListener("click", function(){ setAddPane(b.dataset.p); });
});
$("aQ").addEventListener("input", renderSearch);
$("aProbe").addEventListener("change", function(){ $("aPortLabel").className = $("aProbe").value === "tcp" ? "" : "off"; });
$("aPasteAdd").addEventListener("click", function(){
  var host = $("aHost").value.trim(); if (!host){ $("aHost").focus(); return; }
  var probe = $("aProbe").value;
  addTarget($("aName").value.trim() || host, host, $("aGroup").value,
            parseInt($("aHigh").value, 10) || 300, probe, parseInt($("aPort").value, 10) || 443)
    .then(function(ok){ if (ok){ $("aHost").value = ""; $("aName").value = ""; } });
});
$("lClose").addEventListener("click", closeLoc);
$("ovLoc").addEventListener("click", function(ev){ if (ev.target === this) closeLoc(); });
$("lAllow").addEventListener("click", askLocation);
$("lManual").addEventListener("click", function(){ showLocStep("pick"); });
$("lChange").addEventListener("click", function(){ showLocStep("pick"); });
$("fClose").addEventListener("click", function(){ hidePanel("ovFrames"); });
$("fNo").addEventListener("click", function(){ hidePanel("ovFrames"); });
$("fOk").addEventListener("click", function(){ hidePanel("ovFrames"); });
$("fGo").addEventListener("click", confirmFrames);
$("ovFrames").addEventListener("click", function(ev){ if (ev.target === this) hidePanel("ovFrames"); });
$("rpClose").addEventListener("click", function(){ hidePanel("ovReport"); });
$("ovReport").addEventListener("click", function(ev){ if (ev.target === this) hidePanel("ovReport"); });
$("sClear").addEventListener("click", function(){
  if ($("sClear").dataset.sure !== "1"){ $("sClear").dataset.sure = "1"; $("sClear").textContent = "Sure? Click again"; return; }
  $("sClear").dataset.sure = ""; $("sClear").textContent = "Clear the board";
  hidePanel("ovSet"); clearAllTargets();
});
$("ovTool").addEventListener("click", function(ev){ if (ev.target === this) closeTool(); });
document.querySelectorAll("#ovDetail .seg button").forEach(function(b){ b.addEventListener("click", function(){ document.querySelectorAll("#ovDetail .seg button").forEach(function(x){ x.className = ""; }); b.className = "on"; detailMins = parseInt(b.dataset.mins,10); loadHistory(); }); });
$("eProbe").addEventListener("change", syncProbe);
document.addEventListener("keydown", function(ev){
  if (ev.key === "Escape") closeTopPanel();      /* one step back, not everything */
  if (ev.key === "Enter" && $("ovEdit").classList.contains("show")) saveEdit();
});
window.addEventListener("resize", function(){ Object.keys(els).forEach(function(k){ els[k].lastSample = -1; }); if (riveOk && riveInst){ try{ riveInst.resizeDrawingSurfaceToCanvas(); }catch(e){} } });

fillIcons(); shapeModals();
document.documentElement.dataset.theme = "dark";
try { localStorage.removeItem("nit.theme"); localStorage.removeItem("nit.down"); localStorage.removeItem("nit.idleorb"); } catch(e){}
setFont(fontId);
setDetail(detail);
document.body.classList.toggle("pinned", pinned);
document.body.classList.toggle("nomotion", !motion);
paintPin();
$("bAlerts").className = "hicon" + (bell ? " on" : " off");
iconLabel($("bAlerts"), bell ? "Alerts are on" : "Alerts are off");
setInterval(rawPoll, 1000);


