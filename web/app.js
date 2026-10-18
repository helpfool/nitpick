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

/* Each kind of alert has two switches of its own: whether it shows at the top
   of the window, and whether it makes a sound. Either works without the
   other. Single timeouts start off: on a busy line they fire constantly and
   mean nothing. Mute, in the header, silences every sound at once. */
var ALERTKINDS = [
  {id:"down",    name:"A Watch Stops Answering", desc:"Three checks in a row got nothing back.", on:1, snd:1},
  {id:"back",    name:"A Watch Answers Again",   desc:"It came back after a gap.", on:1, snd:1},
  {id:"timeout", name:"A Single Missed Check", desc:"One check got nothing back. Normal on a busy line, so this starts off.", on:0, snd:0},
  {id:"dns",     name:"Steam's Address Changes", desc:"Your DNS handed back a different address for Steam, or stopped answering.", on:1, snd:0}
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
  /* the old master switch, turned off: every kind starts off the screen once */
  try {
    if (localStorage.getItem("nit.bell") === "0" && !saved){
      Object.keys(out).forEach(function(k){ out[k].on = false; });
    }
    localStorage.removeItem("nit.bell");
  } catch(e){}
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
var detail = localStorage.getItem("nit.detail") === "1";   /* extra statistics on the cards */
var muted = localStorage.getItem("nit.mute") === "1";   /* every sound, at once */
var alertPrefs = loadAlertPrefs();
var pinned = localStorage.getItem("nit.pin") !== "0";   /* open unless collapsed */
var editingKey = null, detailKey = null, detailMins = 1, traceTimer = null, audio = null;
var tab = localStorage.getItem("nit.tab") || "dns", toolMode = null;
var uiPaused = false, waitingResume = false, resumeFrom = -1;

function $(id){ return document.getElementById(id); }

/* ============ icons ============
   One set, one style: 24-unit grid, round caps and joins, 1.75 stroke,
   drawn at 18px. Every icon in the product comes from here. */
var ICONPATH = {
  edit:     '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  details:  '<path d="M4 6h16M4 12h16M4 18h10"/>',
  compact:  '<path d="M4 9h16M4 15h16"/>',
  pause:    '<rect x="6.5" y="5.5" width="3.8" height="13" rx="1"/><rect x="13.7" y="5.5" width="3.8" height="13" rx="1"/>',
  play:     '<path d="M8.5 6.2v11.6a.8.8 0 0 0 1.2.7l9.2-5.8a.8.8 0 0 0 0-1.4L9.7 5.5a.8.8 0 0 0-1.2.7z"/>',
  globe:    '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5z"/>',
  lock:     '<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7"/>',
  unlock:   '<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 6.8-1.2"/>',
  trash:    '<path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2h9.2L17.5 7"/>',
  add:      '<path d="M12 5v14M5 12h14"/>',
  minus:    '<path d="M5 12h14"/>',
  download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>',
  bell:     '<path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6M10.5 20h3"/>',
  bellOff:  '<path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6M10.5 20h3M4 3l16 18"/>',
  chevronRight:'<path d="M9 6l6 6-6 6"/>',
  chevronLeft: '<path d="M15 6l-6 6 6 6"/>',
  chevronDown: '<path d="M6 9l6 6 6-6"/>',
  chevronUp:   '<path d="M6 15l6-6 6 6"/>',
  close:    '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  winMin:   '<path d="M6 12.5h12"/>',
  nDown:    '<path d="M5 9.5a10 10 0 0 1 14 0M8 13a5.6 5.6 0 0 1 8 0"/><circle cx="12" cy="16.5" r=".9"/><path d="M4 4l16 16"/>',
  nBack:    '<path d="M5 9.5a10 10 0 0 1 14 0M8 13a5.6 5.6 0 0 1 8 0"/><circle cx="12" cy="16.5" r=".9"/><path d="M15.5 19l1.8 1.8L21 17"/>',
  nMiss:    '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 1.5M9.5 3.5h5"/>',
  nDns:     '<path d="M5.5 4.5h10a3 3 0 0 1 3 3v12h-10a3 3 0 0 1-3-3z"/><path d="M5.5 16.5a3 3 0 0 1 3-3h10M9.5 8h5"/>',
  nStorm:   '<path d="M7.5 18.5h9a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 6.6 9.6 4.5 4.5 0 0 0 7.5 18.5z"/><path d="M4 4l16 16"/>',
  nEngine:  '<path d="M9 3.5v4M15 3.5v4M6.5 7.5h11v3a5.5 5.5 0 0 1-11 0zM12 16v4.5"/>',
  nDone:    '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.6 2.6 4.9-5.2"/>',
  nFull:    '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 10h16M4 15h16M10 4v16M15 4v16"/>',
  nTwice:   '<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.7a2.2 2.2 0 0 0-2.2-2.2H6.7a2.2 2.2 0 0 0-2.2 2.2v6.6a2.2 2.2 0 0 0 2.2 2.2h1.8"/>',
  nWarn:    '<path d="M10.3 4.7L3.6 16.4A2 2 0 0 0 5.3 19.4h13.4a2 2 0 0 0 1.7-3L13.7 4.7a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4M12 16.4v.1"/>',
  nOrder:   '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  nLost:    '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4M8.8 8.8l4.4 4.4M13.2 8.8l-4.4 4.4"/>',
  winMax:   '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  winRestore:'<rect x="5.5" y="8.5" width="10" height="10" rx="2"/><path d="M8.5 5.5H16a2.5 2.5 0 0 1 2.5 2.5v7.5"/>',
  winClose: '<path d="M7 7l10 10M17 7L7 17"/>',
  speed:    '<path d="M4.2 16.5a8 8 0 1 1 15.6 0"/><path d="M12 15l4-5"/><circle cx="12" cy="15.5" r="1"/>',
  mtu:      '<rect x="3.5" y="7" width="17" height="10" rx="2"/><path d="M8 7v10M12 7v10"/>',
  heat:     '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  conns:    '<path d="M6 9V6a3 3 0 0 1 6 0M9 12v6M4 12h16v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  reset:    '<path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/>',
  syncZoom: '<path d="M4 5.5v6M20 5.5v6M7 8.5h10M9.5 6L7 8.5l2.5 2.5M14.5 6L17 8.5 14.5 11M4 12.5v6M20 12.5v6M7 15.5h10M9.5 13L7 15.5 9.5 18M14.5 13L17 15.5 14.5 18"/>',
  power:    '<path d="M12 4v8M7 6a8 8 0 1 0 10 0"/>',
  arrowUp:  '<path d="M12 20V6M6.5 11.5L12 6l5.5 5.5"/>',
  open:     '<path d="M14 4h6v6M20 4l-8.5 8.5M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
  sound:    '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>',
  soundOff: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M16 10l4 4M20 10l-4 4"/>',
  pin:      '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/>',
  info:     '<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.2M12 7.8v.1"/>',
  sparkle:  '<path d="M12 4v4M12 16v4M4 12h4M16 12h4M7 7l2.2 2.2M14.8 14.8L17 17M17 7l-2.2 2.2M9.2 14.8L7 17"/>',
  updown:   '<path d="M8 9.5l4-4 4 4M8 14.5l4 4 4-4"/>',
  image:    '<rect x="3.5" y="5" width="17" height="14" rx="2.2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 3.5 3 3-2.5L20 17"/>',
  bolt:     '<path d="M13 3.5L5.5 13.5h5.5l-1 7 7.5-10h-5.5z"/>',
  eye:      '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  grid:     '<rect x="4" y="4" width="4" height="4" rx="1"/><rect x="10" y="4" width="4" height="4" rx="1"/><rect x="16" y="4" width="4" height="4" rx="1"/><rect x="4" y="10" width="4" height="4" rx="1"/><rect x="10" y="10" width="4" height="4" rx="1"/><rect x="16" y="10" width="4" height="4" rx="1"/><rect x="4" y="16" width="4" height="4" rx="1"/><rect x="10" y="16" width="4" height="4" rx="1"/><rect x="16" y="16" width="4" height="4" rx="1"/>',
  rows:     '<rect x="4" y="4.5" width="16" height="3.8" rx="1.2"/><rect x="4" y="10.1" width="16" height="3.8" rx="1.2"/><rect x="4" y="15.7" width="16" height="3.8" rx="1.2"/>',
  hood:     '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.2 15.2L20 20M7.2 10.6h1.7l1.1-2.2 1.6 4.4 1.1-2.2h1.7"/>',
  copy:     '<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.7a2.2 2.2 0 0 0-2.2-2.2H6.7a2.2 2.2 0 0 0-2.2 2.2v6.6a2.2 2.2 0 0 0 2.2 2.2h1.8"/>'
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
var ICON = { edit: icon("edit", 16), trash: icon("trash", 16) };
/* a title: every word starts with a capital, whatever its size; a unit stays a unit */
function titleCase(s){ return String(s == null ? "" : s).replace(/(^|[\s(\/-])([a-z][\w'’]*)/g, function(m, a, w){ return a + (w === "ms" ? w : w.charAt(0).toUpperCase() + w.slice(1)); }); }
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
/* escaped text with every address in it (an IP, a host name, a link) made
   something a click copies: one behaviour everywhere, see copyText */
var ADDRRE = /\b(?:https?:\/\/[^\s<]+|(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?|(?:[a-z0-9-]+\.)+(?:com|net|org|dev|io|gg|tv|co|uk|de|fr|jp|kr|ru|cn|info|cloud|games?)\b)/gi;
function addrs(s){ return esc(s).replace(ADDRRE, function(m){ return '<span class="cp">' + m + '</span>'; }); }
function api(path, body){ return fetch(path, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body||{})}).then(function(r){ return r.json(); }); }
/* a reply under a millisecond reads as ping writes it: <1 */
function msNum(v){ return v === 0 ? "<1" : v; }
function msTxt(v){ return v == null || v < 0 ? "--" : msNum(v) + "ms"; }
/* The once-a-second repaint rewrites card classes. Anything the drag owns has
   to survive it, or a held card drops back under its neighbours mid-drag. */
var CARDKEEP = ["lifted", "carried", "moving", "leaving", "open", "growing", "gshell", "skinless", "asking", "piled", "pilecut", "tagsout", "rowcut", "rowcutdone", "rowback", "rowstill", "binned"];
function setCardClass(c, base){
  var keep = "";
  CARDKEEP.forEach(function(k){ if (c.classList.contains(k)) keep += " " + k; });
  c.className = base + keep;
}
function statusKind(s){ return (s==="DOWN"||s==="TIMEOUT") ? "bad" : (s==="HIGH"||s==="UNSTABLE") ? "warn" : (s==="WAITING"||s==="UNREACHABLE") ? "idle" : "ok"; }
/* what the badge says: the engine's state, in the words a person would use */
var STATUSWORD = {ONLINE:"ONLINE", HIGH:"SLOW", UNSTABLE:"UNSTABLE", TIMEOUT:"MISSED", DOWN:"DOWN", WAITING:"FINDING", UNREACHABLE:"NO ANSWER"};
/* ink reads as text, fill paints dots, bars, stripes and backgrounds */
function kindColor(k){ return k==="bad" ? "var(--badInk)" : k==="warn" ? "var(--slowInk)" : "var(--fastInk)"; }
function kindFill(k){ return k==="bad" ? "var(--bad)" : k==="warn" ? "var(--slow)" : "var(--fast)"; }
function cssVar(n){ return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
/* a duration token, in milliseconds */
function msVar(n){ var v = cssVar(n); return v.indexOf("ms") > 0 ? parseFloat(v) : parseFloat(v) * 1000; }
/* Windows' "animation effects" switched off, or every animation off in Settings */
function reduced(){ return MO.still(); }
/* ============ the face ============ */
/* Saira is the only face. A choice left by an older version is cleared. */
function setFont(){
  try { localStorage.removeItem("nit.font"); } catch(e){}
  document.documentElement.dataset.font = "saira";
}
/* ============ game themes ============
   Each is that game's own poster, Steam's key art for it, shown behind the
   board under a dark fade, at the largest size Steam has it (3840 wide).
   Fetched from Steam when picked, like the welcome's pictures; Nitpick does
   not carry them. The hue in tokens.css tints the fade. */
var GTHEMES = [
  {id:"",       name:"None",                 say:"Just Nitpick."},
  {id:"halo",   name:"Halo",                 say:"The Master Chief Collection", app:976730},
  {id:"vt2",    name:"Warhammer: Vermintide 2", say:"The Skaven and the heroes", app:552500},
  {id:"gow",    name:"God of War",           say:"Kratos and Atreus", app:1593500},
  {id:"cp77",   name:"Cyberpunk",            say:"Night City", app:1091500},
  {id:"doom",   name:"Doom: The Dark Ages",  say:"The Doom Slayer", app:3017860},
  {id:"rdr2",   name:"Red Dead Redemption",  say:"Arthur and the gang", app:1174180},
  {id:"cs2",    name:"Counter-Strike",       say:"Counter-Strike 2", app:730},
  {id:"dota2",  name:"Dota 2",               say:"The Ancients at war", app:570},
  {id:"apex",   name:"Apex Legends",         say:"The Legends", app:1172470},
  {id:"rust",   name:"Rust",                 say:"The island", app:252490},
  {id:"pubg",   name:"PUBG",                 say:"Battlegrounds", app:578080},
  {id:"rivals", name:"Marvel Rivals",        say:"The heroes and villains", app:2767030}
];
/* a theme's poster: the full width one behind the board, the smaller one on its tile */
function posterUrl(app, big){ return "https://cdn.cloudflare.steamstatic.com/steam/apps/" + app + "/library_hero" + (big ? "_2x" : "") + ".jpg"; }
/* the poster fades in once it has loaded, never half drawn */
function paintPoster(){
  var el = $("poster"), t = GTHEMES.filter(function(x){ return x.id === gtheme; })[0], game = !!(t && t.app && themeOn());
  /* no game poster: the character's own background, if it has one */
  var url = game ? posterUrl(t.app, true) : charBg();
  if (url === el._want && el.classList.contains("ready")) return;
  el._want = url;
  el.classList.remove("ready");
  if (!url) return;
  var load = function(src, fallback){
    var img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = function(){
      if (el._want !== url) return;
      el.style.setProperty("--poster", 'url("' + src + '")');
      posterImg = img; img._url = url;
      requestAnimationFrame(function(){ el.classList.add("ready"); glassRest(MO.ms("--dur-enter")); bakePoster(); });
    };
    if (fallback) img.onerror = function(){ if (el._want === url) load(fallback); };
    img.src = src;
  };
  load(url, game ? posterUrl(t.app, false) : "");
}
/* The background drifts: a slow wander a few pixels across and a breath of
   scale, a few minutes round. It moves in small steps twice a second, each
   under a third of a pixel, so it is never seen moving and the frosted
   surfaces over it only redraw twice a second. Nothing moves with Windows'
   animation effects off, or while the window is hidden. */
var DRIFTMS = 500;
(function drift(){
  var el = $("poster"), t0 = performance.now(), TAU = 2 * Math.PI, held = 0;
  setInterval(function(){
    /* under something open the board is the dark's picture: the drift holds its place until it closes */
    if (document.body.classList.contains("modal")){ held += DRIFTMS; return; }
    if (MO.still() || document.hidden || window.NODRIFT || sizing || detailGrow || !el.classList.contains("ready")) return;
    var t = (performance.now() - t0 - held) / 1000, w = el.offsetWidth;
    var x = Math.sin(t * TAU / 240) * w * 0.012, y = Math.sin(t * TAU / 170) * w * 0.006, k = 1.035 + 0.012 * Math.sin(t * TAU / 310);
    posterDrift = {x:+x.toFixed(2), y:+y.toFixed(2), k:+k.toFixed(4)};
    el.style.setProperty("--drift", "translate(" + posterDrift.x + "px," + posterDrift.y + "px) scale(" + posterDrift.k + ")");
    /* the glass follows once the background has moved a pixel under it */
    var g = glassAt0, far = Math.abs(posterDrift.x - g.x) + Math.abs(posterDrift.y - g.y) + Math.abs(posterDrift.k - g.k) * innerWidth / 2;
    if (far >= 1){ glassAt0 = posterDrift; glassPlace(); }
    /* well away from where it was frosted, it is frosted again, so the fade over the picture stays where it is */
    var b = glassDrift;
    if (Math.abs(posterDrift.x - b.x) + Math.abs(posterDrift.y - b.y) > 12 || Math.abs(posterDrift.k - b.k) > 0.008) glassBake();
  }, DRIFTMS);
})();

/* ---- the background, blurred once ----
   The poster's soft focus is drawn into a picture once, when it loads or the
   window's size settles, and that picture is what drifts. A blur needs few
   pixels, so it is drawn at a quarter of the layout's. Poster view hands
   back to the live blur, so the focus still comes and goes as before. */
/* pictures made once are drawn by the processor, so reading them back never waits on the graphics chip */
var PIC2D = {willReadFrequently:true}, PICFINE = {willReadFrequently:true, colorType:"float16"};   /* composing see-through layers keeps its precision */
function pic(){ return document.createElement("canvas"); }
var POSTERQ = 0.25, posterImg = null, posterDrift = {x:0, y:0, k:1}, posterCanvas = null, posterUrl0 = "";
function bakePoster(){
  var el = $("poster"), img = posterImg;
  if (!img || !el.classList.contains("ready")) return;
  var pad = MO.px("--sp-64"), q = POSTERQ;
  var cw = Math.round((innerWidth + 2 * pad) * q), ch = Math.round((innerHeight + 2 * pad) * q);
  var s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight), dw = Math.round(img.naturalWidth * s), dh = Math.round(img.naturalHeight * s);
  /* scaled once into a bitmap that is let go at once, so no decoded copy of the poster is kept about */
  createImageBitmap(img, {resizeWidth:dw, resizeHeight:dh, resizeQuality:"high"}).then(function(bm){
    if (el._want !== img._url){ bm.close(); return; }
    var src = pic(); src.width = cw; src.height = ch;
    src.getContext("2d", PIC2D).drawImage(bm, Math.round((cw - dw) * 0.5), Math.round((ch - dh) * 0.22));   /* center 22% / cover, as the CSS places it */
    bm.close();
    var c = pic(); c.width = cw; c.height = ch;
    var y = c.getContext("2d", PIC2D);
    y.filter = "blur(" + MO.px("--poster-blur") * q + "px)";
    y.drawImage(src, 0, 0);
    src.width = 0;
    bakeDone(el, img, c);
  }).catch(function(){});
}
function bakeDone(el, img, c){
  try {
    c.toBlob(function(b){
      if (!b || el._want !== img._url) return;
      var was = posterUrl0; posterUrl0 = URL.createObjectURL(b); posterCanvas = c;
      el.style.setProperty("--pbake", 'url("' + posterUrl0 + '")');
      if (!el.querySelector(".pbake")){ var i = document.createElement("i"); i.className = "pbake"; el.insertBefore(i, el.firstChild); }
      el.classList.add("baked");
      if (was) setTimeout(function(){ URL.revokeObjectURL(was); }, 2000);
      glassBake();
    });
  } catch(e){}
}

/* ---- Iris Valmont's glass, frosted once ----
   What a glass surface shows through itself is the background, frosted. That
   is drawn once into a plate, the background composed as the page composes
   it and put through the glass's own filter, and each surface shows the part
   of the plate it sits on. The plate is redrawn only when the background
   moves (its drift, twice a second) or changes. A surface over something that
   moves, a watch picked up or the sidebar opened over the board, and every
   surface in poster view, frost live as before. */
/* any CSS colour as [r, g, b, a], whatever form the browser writes it in */
var rgbCtx = Object.assign(pic(), {width:1, height:1}).getContext("2d", {willReadFrequently:true});
function rgbOf(css){
  var px = function(c){ rgbCtx.clearRect(0, 0, 1, 1); rgbCtx.fillStyle = c; rgbCtx.fillRect(0, 0, 1, 1); return rgbCtx.getImageData(0, 0, 1, 1).data; };
  var d = px("rgb(from " + css + " r g b / 1)"), a = px("rgb(from " + css + " calc(alpha * 255) 0 0)")[0];
  return [d[0], d[1], d[2], a / 255];
}
var GLASSQ = 0.25, GLASSEL = ".rail, #cards > .card, .panel", glassUrl = {}, glassGrain = null, glassAt = 0, glassBusy = false, glassDrift = {x:0, y:0, k:1}, glassAt0 = {x:0, y:0, k:1}, GLASSPAD = 64;
(function(){
  var g = MO.tok("--grain").match(/url\("?(.*?)"?\)$/);
  if (g){ glassGrain = new Image(); glassGrain.src = g[1]; }
})();
/* poster view, or the background fading: live until it has settled */
function glassRest(ms){ glassAt = Math.max(glassAt, performance.now() + ms); setTimeout(glassMode, ms + 30); }
function glassWanted(){ return skinNow() === "glass" && !document.body.classList.contains("posterview"); }
function glassMode(){
  var on = glassWanted() && !!glassUrl.glass && performance.now() >= glassAt;
  document.body.classList.toggle("gplate", on);
  if (on) glassPlace();
}
/* the background as the page composes it, at q of the layout's pixels */
function backRaw(q){
  var W = innerWidth, H = innerHeight, w = Math.round(W * q), h = Math.round(H * q);
  var po = $("poster"), pb = posterCanvas, cs = getComputedStyle(po);
  var raw = pic(); raw.width = w; raw.height = h;
  var r = raw.getContext("2d", PICFINE);
  r.fillStyle = getComputedStyle(document.body).backgroundColor; r.fillRect(0, 0, w, h);
  if (pb && po.classList.contains("baked") && po.classList.contains("ready")){
    /* the poster as a group: its picture where the drift has it, then the fade over it */
    var grp = pic(); grp.width = w; grp.height = h;
    var g = grp.getContext("2d", PICFINE), pad = MO.px("--sp-64"), d = posterDrift;
    g.setTransform(q * d.k, 0, 0, q * d.k, q * (W / 2 + d.x - d.k * W / 2), q * (H / 2 + d.y - d.k * H / 2));
    g.drawImage(pb, -pad, -pad, W + 2 * pad, H + 2 * pad);
    g.setTransform(1, 0, 0, 1, 0, 0);
    var pr = document.createElement("i"); po.appendChild(pr); pr.style.color = "var(--fade)";
    var fc = rgbOf(getComputedStyle(pr).color), f = fc.slice(0, 3).join(","); pr.remove();
    var veil = parseFloat(cs.getPropertyValue("--veil")) / 100 || 0;
    var ramp = function(x0, y0, x1, y1, stops){
      var gr = g.createLinearGradient(x0, y0, x1, y1);
      stops.forEach(function(s){ gr.addColorStop(s[0], "rgba(" + f + "," + s[1] * fc[3] + ")"); });
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    };
    /* the stops of .poster::after, bottom layer first */
    ramp(0, 0, w, 0, [[0, .72], [.30, 0], [.70, 0], [1, .72]]);
    ramp(0, 0, 0, h, [[0, .84], [.24, .66], [.55, .80], [.92, 1], [1, 1]]);
    if (veil){ g.fillStyle = "rgba(" + f + "," + veil * fc[3] + ")"; g.fillRect(0, 0, w, h); }
    if (glassGrain && glassGrain.complete && glassGrain.naturalWidth){
      var gt = pic(), n = Math.max(1, Math.round(128 * q));
      gt.width = gt.height = n; gt.getContext("2d", PIC2D).drawImage(glassGrain, 0, 0, n, n);
      g.fillStyle = g.createPattern(gt, "repeat"); g.fillRect(0, 0, w, h);
    }
    r.globalAlpha = document.documentElement.hasAttribute("data-winglass") ? MO.px("--winglass") : 1;
    r.drawImage(grp, 0, 0); r.globalAlpha = 1;
    grp.width = 0;
  }
  return raw;
}
/* a picture put through a glass filter, its edges carried on past the window as the backdrop's own blur reads them */
function frostOf(raw, blur, extra){
  var w = raw.width, h = raw.height, b = blur, m = Math.ceil(b * 3), P = pic(); P.width = w + 2 * m; P.height = h + 2 * m;
  var p = P.getContext("2d", PIC2D);
  p.drawImage(raw, m, m);
  p.drawImage(raw, 0, 0, 1, h, 0, m, m, h); p.drawImage(raw, w - 1, 0, 1, h, w + m, m, m, h);
  p.drawImage(P, 0, m, w + 2 * m, 1, 0, 0, w + 2 * m, m); p.drawImage(P, 0, h + m - 1, w + 2 * m, 1, 0, h + m, w + 2 * m, m);
  var O = pic(); O.width = P.width; O.height = P.height;
  var o = O.getContext("2d", PIC2D);
  o.filter = "blur(" + b + "px)" + (extra || "");
  o.drawImage(P, 0, 0);
  var out = pic(); out.width = w; out.height = h;
  out.getContext("2d", PIC2D).drawImage(O, m, m, w, h, 0, 0, w, h);
  P.width = O.width = 0;   /* scratch pictures give their memory back now, not at the next collection */
  return out;
}
function glassFilter(){ return " saturate(" + MO.tok("--glass-sat") + ") brightness(" + MO.tok("--glass-bright") + ") contrast(" + MO.tok("--glass-contrast") + ")"; }
function glassBake(){
  if (!glassWanted() || sizing || glassBusy) return;
  var q = GLASSQ;
  glassDrift = glassAt0 = posterDrift;
  var raw = backRaw(q);
  var kinds = {glass:MO.px("--glass-blur")}, left = 0;
  glassBusy = true;
  Object.keys(kinds).forEach(function(k){
    var f = frostOf(raw, kinds[k] * q, glassFilter()), m = Math.round(GLASSPAD * q), w = f.width, h = f.height;
    /* a margin round it, the edges carried on, so the plate still covers the window as the drift moves it */
    var out = pic(); out.width = w + 2 * m; out.height = h + 2 * m;
    var o = out.getContext("2d", PIC2D);
    o.drawImage(f, m, m);
    o.drawImage(f, 0, 0, 1, h, 0, m, m, h); o.drawImage(f, w - 1, 0, 1, h, w + m, m, m, h);
    o.drawImage(out, 0, m, w + 2 * m, 1, 0, 0, w + 2 * m, m); o.drawImage(out, 0, h + m - 1, w + 2 * m, 1, 0, h + m, w + 2 * m, m);
    f.width = 0;
    left++;
    try {
      out.toBlob(function(bl){
        out.width = 0;
        if (bl){
          var was = glassUrl[k]; glassUrl[k] = URL.createObjectURL(bl);
          document.documentElement.style.setProperty("--gplate-" + k, 'url("' + glassUrl[k] + '")');
          if (was) setTimeout(function(){ URL.revokeObjectURL(was); }, 2000);
        }
        if (!--left){ glassBusy = false; glassMode(); glassPlace(true); }
      });
    } catch(e){ if (!--left) glassBusy = false; }
  });
}
/* where the plate lies on screen: frosted with the background where glassDrift had it, moved and scaled by the drift since */
function glassBox(){
  var d0 = glassDrift, d = posterDrift, k = d.k / d0.k, cx = innerWidth / 2, cy = innerHeight / 2, P = GLASSPAD;
  return {x:cx + d.x - k * (cx + d0.x + P), y:cy + d.y - k * (cy + d0.y + P), w:k * (innerWidth + 2 * P), h:k * (innerHeight + 2 * P)};
}
/* each surface shows the plate where it is on screen, through any scale it is under */
function glassPlace(){
  if (!document.body.classList.contains("gplate") || sizing) return;
  var B = glassBox(), ox = B.x, oy = B.y, pw = B.w, ph = B.h;
  document.querySelectorAll(GLASSEL).forEach(function(el){
    var w = el.offsetWidth, h = el.offsetHeight; if (!w || !h) return;
    var r = el.getBoundingClientRect(), sx = r.width / w, sy = r.height / h;
    var at = ((ox - r.left) / sx).toFixed(2) + "px " + ((oy - r.top) / sy).toFixed(2) + "px", sz = (pw / sx).toFixed(2) + "px " + (ph / sy).toFixed(2) + "px";
    if (el._gp === at + sz) return;
    el._gp = at + sz; el.style.setProperty("--gpos", at); el.style.setProperty("--gsize", sz);
  });
}
/* while a surface is moving, frame by frame */
var glassUntil = 0, glassLoop = false;
function glassFollow(ms){
  if (!document.body.classList.contains("gplate")) return;
  glassUntil = Math.max(glassUntil, performance.now() + ms);
  if (glassLoop) return;
  glassLoop = true;
  requestAnimationFrame(function f(){
    glassPlace();
    if (performance.now() < glassUntil) requestAnimationFrame(f); else glassLoop = false;
  });
}
(function(){
  var a0 = Element.prototype.animate;
  Element.prototype.animate = function(){
    var a = a0.apply(this, arguments);
    if (document.body.classList.contains("gplate") && (this.matches(GLASSEL) || this.querySelector(GLASSEL))){
      var end = a.effect.getComputedTiming().endTime;
      if (isFinite(end)) glassFollow(end + 50);
    }
    return a;
  };
  document.addEventListener("transitionrun", function(ev){
    var t = ev.target;
    if (!t.matches || ev.pseudoElement || t.classList.contains("app") && ev.propertyName === "transform") return;
    if (/^(transform|translate|scale|width|height|left|top|margin-left)$/.test(ev.propertyName) && (t.matches(GLASSEL) || t.querySelector(GLASSEL))) glassFollow(1000);
  });
  document.addEventListener("transitionend", function(ev){ if (ev.target.classList && ev.target.classList.contains("app")) glassPlace(); });
  try { var ro = new ResizeObserver(function(){ glassPlace(); }); [".app", ".stage", "#cards", ".dock", "header"].forEach(function(q){ var e = document.querySelector(q); if (e) ro.observe(e); }); } catch(e){}
  try {
    var wasPv = false;
    new MutationObserver(function(){
      var pv = document.body.classList.contains("posterview");
      if (pv === wasPv) return;
      wasPv = pv;
      var po = $("poster");
      if (pv){ po.classList.add("live"); glassMode(); return; }
      glassBake(); glassRest(MO.ms("--dur-data"));
      setTimeout(function(){ if (!document.body.classList.contains("posterview")) po.classList.remove("live"); }, MO.ms("--dur-data") + 30);
    }).observe(document.body, {attributes:true, attributeFilter:["class"]});
  } catch(e){}
  /* the sidebar opened over the board shows the board through it, live, until it has folded back */
  var rail = $("rail");
  rail.addEventListener("pointerenter", function(){ if (!document.body.classList.contains("pinned") && !rail.classList.contains("nohover")) rail.classList.add("glive"); });
  rail.addEventListener("transitionend", function(ev){ if (ev.propertyName === "width" && !rail.matches(":hover")) rail.classList.remove("glive"); });
  rail.addEventListener("pointerleave", function(){ setTimeout(function(){ if (!rail.matches(":hover") && rail.offsetWidth <= MO.px("--railw") + 1) rail.classList.remove("glive"); }, MO.ms("--dur-move") + 60); });
})();
function charBg(){ return window.SKINS && BGOK[skinNow()] ? skinBg(skinOf(skinNow())) : ""; }
/* whatever is behind the board, a poster, a character's own background or
   the look's own, can be looked at whole, in every character */
function posterOn(){ return true; }
var gtheme = "";
try { gtheme = localStorage.getItem("nit.gtheme") || ""; if (gtheme === "tww2") gtheme = "vt2"; } catch(e){}
/* game posters belong to Nyx Arai: under any other character the one picked
   is kept, but shows nothing */
function themeOn(){ return !!gtheme && document.documentElement.dataset.skin === "neon"; }
function setGTheme(id){
  var ok = GTHEMES.some(function(t){ return t.id === id; });
  gtheme = ok ? id : "";
  try { localStorage.setItem("nit.gtheme", gtheme); } catch(e){}
  if (themeOn()) document.documentElement.dataset.gtheme = gtheme; else delete document.documentElement.dataset.gtheme;
  if (!themeOn() && charBg()) document.documentElement.dataset.charbg = skinNow(); else delete document.documentElement.dataset.charbg;
  document.querySelectorAll(".gtheme").forEach(function(b){ b.classList.toggle("on", b.dataset.id === gtheme); });
  paintPoster();
  if (window.SKINS) paintGThemeNone();
}
/* ---- poster view ----
   In any character, three clicks on the bare background gather every watch
   into a pile at the bottom left of the board, its foot level with the
   columns' foot, so the poster shows whole. Whatever was open closes first:
   an open column folds to its strip, from any state the board was in. The
   watches stand upright in the board's order: the first at the base, each
   next one a step higher and behind it, so every name and ping still shows.
   Live events never changes side: folded, it stays where it is. Under the
   pointer the pile opens out; a click on the column brings back just it, a
   click on the watches or a double click anywhere else brings back
   everything.
   Each watch in the pile is placed frame by frame against the board as it is
   laid out now, so a column folding or opening, the sidebar or the window
   changing size, moves the pile as a whole and never scrambles it. */
var piled = null, pileEnds = 0, pileSpread = false, pileZone = null, pileBack = [];
var panesPiled = false, paneZone = null;
var pileFrame = 0, unpileT = 0, TRIPLEWAIT = 300;
function bareClick(t){
  return !!t && (t === document.body || t.classList.contains("app") || t.id === "stage" || t.id === "cards" ||
                 t.id === "dockL" || t.id === "dockR" || t.tagName === "HEADER" || t.classList.contains("meta") || t.classList.contains("hacts") || t.classList.contains("hend"));
}
/* a watch's top row in the pile, at its own size: as it rests, and with its tags out */
function pileTop(c){
  var who = c.querySelector(".who"), top = c.querySelector(".top"), b = c.querySelector(".sub .badge");
  var nm = c.querySelector(".nmrow").offsetHeight, ro = c.querySelector(".readout").offsetHeight;
  var tags = (parseFloat(getComputedStyle(who).rowGap) || 0) + (b ? b.offsetHeight : 0);
  return {tight:top.offsetTop + Math.max(nm, ro), wide:top.offsetTop + Math.max(nm + tags, ro)};
}
/* where the watches stand: the board's left edge, or just past Live events
   when it is docked on the left, as it is drawn now, with their foot on its foot */
function pileAnchor(){
  var gap = MO.px("--sp-16"), g = $("cards").getBoundingClientRect(), x = g.left;
  if (pstate.events.side === "left") x = Math.max(x, paneRect(PANES.events).r + gap);
  return {x:x, b:g.bottom};
}
/* a watch's middle in its place on the board, without any transform */
function homeOf(c){
  var g = $("cards").getBoundingClientRect();
  return {x:g.left + c.offsetLeft + c.offsetWidth / 2, y:g.top + c.offsetTop + c.offsetHeight / 2, s:1};
}
/* where each watch goes in the pile, by its place in the board's order, as the
   board is laid out right now */
function pileGeom(cards, spread){
  var a = pileAnchor(), air = MO.px("--sp-8"), step = 0;
  var info = cards.map(function(c){
    var w = c.offsetWidth, h = c.offsetHeight, vw = w, tp = pileTop(c);
    var s = Math.min(1, MO.px("--pile-w") / vw);
    /* the step shows its name and its ping, and a little air */
    step = Math.max(step, ((spread ? tp.wide : tp.tight) + air) * s);
    return {c:c, w:w, h:h, s:s, vw:vw};
  });
  var n = info.length, h0 = info[0].h * info[0].s, g = $("cards").getBoundingClientRect();
  if (spread && n > 1) step = Math.max(step, Math.min(step + MO.px("--pile-step"), (a.b - g.top - h0) / (n - 1)));
  var zone = {l:Infinity, r:-Infinity, t:a.b, b:a.b}, at = new Map();
  info.forEach(function(p, i){
    var w = p.w * p.s, h = p.h * p.s, top = a.b - h0 - i * step, left = a.x;
    zone.l = Math.min(zone.l, left); zone.r = Math.max(zone.r, left + p.vw * p.s); zone.t = Math.min(zone.t, top);
    at.set(p.c, {x:left + w / 2, y:top + h / 2, s:p.s});
  });
  return {at:at, zone:zone};
}
function zoneHas(z, x, y){ return !!z && x >= z.l && x <= z.r && y >= z.t && y <= z.b; }
/* a column's move, from wherever it is drawn now, so a change of mind mid-way never jumps */
function moveTo(el, to, opt){
  var from = getComputedStyle(el).transform;
  if (el._pileAnim) el._pileAnim.cancel();
  var a = el.animate([{transform:from}, {transform:to}], opt);
  el._pileAnim = a;
  return a;
}
/* every watch in or out of the pile, one frame: each eases from where it was
   to where it belongs now, and one at rest simply sits where it belongs */
function pileTick(now){
  pileFrame = 0;
  now = now || performance.now();
  var geo = piled ? pileGeom(piled, pileSpread).at : null, busy = false;
  (piled || []).concat(pileBack).forEach(function(c){
    var a = c._pa, to = geo && geo.get(c) && !(a && a.home) ? geo.get(c) : homeOf(c), v = to;
    if (a){
      var p = a.dur > 0 ? Math.max(0, Math.min(1, (now - a.t0 - a.delay) / a.dur)) : 1;
      if (p > 0 && !a.began){ a.began = true; if (a.begin) a.begin(); }
      var e = a.ease(p);
      v = {x:a.from.x + (to.x - a.from.x) * e, y:a.from.y + (to.y - a.from.y) * e, s:a.from.s + (to.s - a.from.s) * e};
      if (p >= 1){ c._pa = null; if (a.home) return homeCard(c); }
      else busy = true;
    }
    var h = homeOf(c);
    c._pv = v;
    c.style.transform = "translate3d(" + (v.x - h.x).toFixed(1) + "px," + (v.y - h.y).toFixed(1) + "px,0) scale(" + v.s.toFixed(4) + ")";
  });
  if (busy) pileFrame = requestAnimationFrame(pileTick);
}
/* send one watch on its way: into the pile, along it, or home */
function pileGo(c, o){
  c._pa = {from:c._pv || homeOf(c), t0:performance.now(), delay:o.delay || 0, dur:MO.still() ? 0 : o.dur,
           ease:MO.curve(o.ease), home:!!o.home, begin:o.begin};
  if (!pileFrame) pileFrame = requestAnimationFrame(pileTick);
}
/* gathering staggers in; opening out and closing up under the pointer glide on the standard curve */
function placePile(spread, first){
  if (rowsOn) return;
  var n = piled.length;
  piled.forEach(function(c, i){
    c.style.zIndex = String(20 + n - i);
    c.classList.toggle("tagsout", !!spread);
    pileGo(c, first ? {dur:MO.ms("--dur-enter"), delay:i * MO.ms("--stagger"), ease:"--ease-out"} : {dur:MO.ms("--dur-pile"), ease:"--ease"});
  });
}
function measurePile(){
  if (rowsOn){
    var g = $("cards").getBoundingClientRect(), z = {l:Infinity, r:-Infinity, t:Infinity, b:-Infinity};
    piled.forEach(function(c){
      var at = c._to, sm = c._small; if (!at || !sm) return;
      var l = g.left + at.l, t = g.top + at.t;
      z.l = Math.min(z.l, l); z.r = Math.max(z.r, l + sm.w); z.t = Math.min(z.t, t); z.b = Math.max(z.b, t + sm.h);
    });
    pileZone = {tight:z, wide:z};
    return;
  }
  pileZone = {tight:pileGeom(piled, false).zone, wide:pileGeom(piled, true).zone};
}
/* a column's place in its dock, whatever it wears now */
function paneRect(p){
  var op = p.offsetParent, r = op.getBoundingClientRect(), l = r.left + op.clientLeft + p.offsetLeft, t = r.top + op.clientTop + p.offsetTop;
  return {l:l, r:l + p.offsetWidth, t:t, b:t + p.offsetHeight};
}
/* Live events, folded, stays where it is */
function measurePanes(){ paneZone = paneRect(PANES.events); }
function onPanes(x, y){ return panesPiled && zoneHas(paneZone, x, y); }
function pilePanes(){
  if (panesPiled) return;
  panesPiled = true;
  PANES.events.classList.add("piled");
  measurePanes();
}
/* the column back as it was; the watches stay gathered, beside it again */
function openPanes(){
  if (!panesPiled) return;
  panesPiled = false;
  PANES.events.classList.remove("piled");
  if (piled){ measurePile(); placePile(pileSpread, false); }
}
/* an open column folds to its strip: poster view always starts from the same place */
function foldAllPanes(){ if (!pstate.events.c) foldPanel("events", true, true); }
function pileBoxes(){
  if (piled || pileBack.length || !posterOn() || detailKey || carrying || pcarry) return;
  var cards = Array.prototype.slice.call($("cards").querySelectorAll(":scope > .card:not(.leaving)"));
  if (!cards.length) return;
  piled = cards; pileSpread = false;
  pileEnds = performance.now() + (MO.still() ? 0 : rowsOn ? MO.ms("--dur-pile") : MO.ms("--dur-enter") + (cards.length - 1) * MO.ms("--stagger"));
  sfx("collapse");
  if (!rowsOn) foldAllPanes();
  if (rowsOn){
    foldAllPanes(); pilePanes(); rowsCut(cards); measurePile();
    document.body.classList.add("posterview"); eggFound("poster");
    return;
  }
  cards.forEach(function(c){ c._pa = null; c._pv = homeOf(c); c.classList.add("piled", "pilecut"); });
  pilePanes();
  measurePile();
  placePile(false, true);
  document.body.classList.add("posterview");
  eggFound("poster");
}
/* three clicks while gathered: back to how poster view starts, whatever was
   opened since: the columns folded and gathered, the pile closed up */
function regather(){
  foldAllPanes();
  if (!panesPiled) pilePanes(); else measurePanes();
  pileSpread = false; measurePile(); placePile(false, false);
}
/* the whole stack at once, in one movement: every watch leaves together,
   snaps most of the way home and settles, all landing together */
function unpileBoxes(){
  clearTimeout(unpileT);
  if (!piled) return;
  var cards = piled;
  piled = null; pileSpread = false;
  if (rowsOn){
    sfx("expand"); rowsUncut(cards, false); openPanes();
    document.body.classList.remove("posterview", "pilehot");
    return;
  }
  pileBack = cards.slice();
  sfx("expand");
  cards.forEach(function(c){
    pileGo(c, {dur:MO.ms("--dur-unpile"), ease:"--ease-snap", home:true,
               begin:function(){ c.classList.remove("pilecut", "tagsout"); }});
  });
  openPanes();
  document.body.classList.remove("posterview", "pilehot");
}
function homeCard(c){
  c._pa = null; c._pv = null;
  c.style.transform = ""; c.style.zIndex = ""; c.classList.remove("piled", "pilecut", "tagsout");
  pileBack = pileBack.filter(function(x){ return x !== c; });
}
/* ---- rows, out of the way ----
   In the row layout three clicks gather the rows into one column at the
   bottom left of the board, one under another, the board's order top to
   bottom: each comes down to its name and its ping, all of them one size,
   an even gap apart. A slot holds each row's place on the board meanwhile.
   Brought back, all of them grow out again at once, on the same snap as the
   pile. */
function rowsAt(cards){
  var g = $("cards"), gap = MO.px("--sp-8"), n = cards.length, sm = cards[0]._small;
  var x = Math.max(0, pileAnchor().x - g.getBoundingClientRect().left), foot = g.clientHeight;
  cards.forEach(function(c, i){ c._to = {l:x, t:foot - (n - i) * sm.h - (n - 1 - i) * gap}; });
}
function rowsCut(cards){
  var g = $("cards");
  cards.forEach(function(c){
    var sl = document.createElement("div"); sl.className = "cardslot"; g.insertBefore(sl, c); c._slot = sl;
    var r = layoutRect(c), sp = c.querySelector(".spark");
    c._full = r;
    /* the chart keeps its width: the edge passes over it rather than squeezing it */
    sp.style.width = sp.offsetWidth + "px"; sp.style.right = "auto";
    c.style.position = "absolute"; c.style.left = r.l + "px"; c.style.top = r.t + "px"; c.style.width = r.w + "px"; c.style.height = r.h + "px";
    c.classList.add("piled");
  });
  /* what each comes down to, measured once in its final state; then one size for all */
  var W = 0, H = 0;
  cards.forEach(function(c){
    /* a watch is a size container, so it is measured by its name and ping */
    c.classList.add("rowcut", "rowcutdone", "rowstill");
    var t = c.querySelector(".top"), cs = getComputedStyle(c);
    t.style.width = "max-content";
    var bx = c.offsetWidth - c.clientWidth + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    var by = c.offsetHeight - c.clientHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    /* room for the ping to grow by two digits */
    var room = MO.px("--sp-24");
    c._bx = bx;
    W = Math.max(W, Math.ceil(t.offsetWidth + bx + room)); H = Math.max(H, Math.ceil(t.offsetHeight + by));
    t.style.width = "";
    c.classList.remove("rowcut", "rowcutdone", "rowstill");
  });
  cards.forEach(function(c){ c._small = {w:W, h:H, tw:W - c._bx}; });
  rowsAt(cards);
  void g.offsetWidth;
  cards.forEach(function(c){
    var sm = c._small, r = c._full, to = c._to;
    c.style.setProperty("--cutw", sm.tw + "px");
    c.classList.add("rowcut");
    c.style.left = to.l + "px"; c.style.top = to.t + "px"; c.style.width = sm.w + "px"; c.style.height = sm.h + "px";
    var done = function(){ if (c.classList.contains("rowcut")) c.classList.add("rowcutdone"); };
    if (MO.still()) return done();
    c.animate([{left:r.l + "px", top:r.t + "px", width:r.w + "px", height:r.h + "px"}, {left:to.l + "px", top:to.t + "px", width:sm.w + "px", height:sm.h + "px"}],
              {duration:MO.ms("--dur-pile"), easing:MO.tok("--ease")}).onfinish = done;
  });
}
/* the room changed under the column: it keeps to the bottom left, at once */
function rowsRelay(cards){
  if (!cards[0] || !cards[0]._small) return;
  rowsAt(cards);
  cards.forEach(function(c){ c.style.left = c._to.l + "px"; c.style.top = c._to.t + "px"; });
}
function rowsUncut(cards, instant){
  cards.forEach(function(c){
    var sl = c._slot; if (!sl) return;
    var to = {l:sl.offsetLeft, t:sl.offsetTop, w:sl.offsetWidth, h:sl.offsetHeight}, from = layoutRect(c);
    c.classList.remove("rowcutdone", "rowcut"); c.classList.add("rowback");
    c.style.left = to.l + "px"; c.style.top = to.t + "px"; c.style.width = to.w + "px"; c.style.height = to.h + "px";
    var home = function(){
      if (c._slot !== sl) return;
      sl.remove(); c._slot = null;
      c.classList.remove("rowback", "piled");
      c.style.position = c.style.left = c.style.top = c.style.width = c.style.height = "";
      c.style.removeProperty("--cutw");
      var sp = c.querySelector(".spark"); sp.style.width = sp.style.right = "";
      var e = els[c.dataset.key]; if (e){ e.lastSample = -1; paintLine(e, 0); }
    };
    if (instant || MO.still()) return home();
    c.animate([{left:from.l + "px", top:from.t + "px", width:from.w + "px", height:from.h + "px"}, {left:to.l + "px", top:to.t + "px", width:to.w + "px", height:to.h + "px"}],
              {duration:MO.ms("--dur-unpile"), easing:MO.tok("--ease-snap")}).onfinish = home;
  });
}
/* the board is rebuilt under it: everything straight back */
function dropPoster(){
  clearTimeout(unpileT);
  pileBack.slice().forEach(homeCard);
  if (!piled) return;
  if (rowsOn) rowsUncut(piled, true); else piled.forEach(homeCard);
  piled = null; pileSpread = false;
  openPanes();
  document.body.classList.remove("posterview", "pilehot");
}
/* in poster view the board answers only on its two piles; the header's buttons,
   the sidebar and every window work as ever, and so do columns brought back */
function posterPasses(t){
  return !document.querySelector(".app").contains(t) || !!(t.closest && (t.closest(":is(.hacts,.hend) button") || (!panesPiled && t.closest(".panel"))));
}
/* three clicks on nothing gather them. Gathered, a click on a pile brings it
   back, a double click anywhere else on the poster brings everything back, and
   three clicks put poster view back as it started */
document.addEventListener("click", function(ev){
  if (piled){
    if (posterPasses(ev.target)) return;
    ev.stopPropagation(); ev.preventDefault();
    if (ev.detail === 3){ clearTimeout(unpileT); regather(); return; }
    if (ev.detail > 3 || performance.now() < pileEnds) return;
    if (zoneHas(pileSpread ? pileZone.wide : pileZone.tight, ev.clientX, ev.clientY)) unpileBoxes();
    else if (onPanes(ev.clientX, ev.clientY)) openPanes();
    else if (ev.detail === 2){ clearTimeout(unpileT); unpileT = setTimeout(unpileBoxes, TRIPLEWAIT); }
    return;
  }
  if (ev.detail === 3 && posterOn() && bareClick(ev.target)) pileBoxes();
}, true);
document.addEventListener("pointerdown", function(ev){ if (piled && !posterPasses(ev.target)) ev.stopPropagation(); }, true);
/* under the pointer a pile opens out; away from it, it closes up again. The
   watches keep beside the columns as those open out and close */
function pileHover(x, y){
  if (!piled) return;
  var onCards = zoneHas(pileSpread ? pileZone.wide : pileZone.tight, x, y);
  if (onCards !== pileSpread && performance.now() >= pileEnds){ pileSpread = onCards; placePile(onCards, false); }
  document.body.classList.toggle("pilehot", !!(onCards || onPanes(x, y)));
}
document.addEventListener("pointermove", function(ev){ pileHover(ev.clientX, ev.clientY); });
document.documentElement.addEventListener("mouseleave", function(){ pileHover(-1, -1); });
/* the room changes under the piles (the window, the sidebar, a column folding
   or opening): both follow it at once, every frame it changes */
function relayPiles(){
  if (!piled && !pileBack.length) return;
  if (rowsOn && piled){
    rowsRelay(piled);
    measurePile();
    return;
  }
  if (piled && panesPiled) measurePanes();
  if (piled) measurePile();
  pileTick();
}
try { var pileRO = new ResizeObserver(function(){ whenSized("piles", relayPiles); }); pileRO.observe($("stage")); pileRO.observe($("cards")); } catch(e){}

/* ============ what each target is ============ */
var KNOWN = {
  "1.1.1.1":"Cloudflare's free public DNS service. Nothing to do with you personally - it is used as a landmark because it is one of the best-connected addresses on the internet. If you can reach it, the internet works.",
  "8.8.8.8":"Google's free public DNS service. A second landmark alongside Cloudflare, so one company having a bad day cannot fool you.",
  "api.steampowered.com":"Steam's web API - the part of Steam your browser and the store talk to. Tested over TCP 443, the same HTTPS your browser uses.",
  "9.9.9.9":"Quad9's free public DNS service. A third landmark, on a different network again, so no single operator having a bad day can fool you."
};
var DYNWHAT = {
  gateway:"Your own router, sitting in your home. Nitpick found its address on this PC. If this one fails, the problem is inside your house: the cable, the Wi-Fi, or the router itself.",
  isp:"The first machine outside your house, run by your internet provider. Nitpick found it by following the route out. If your router is fine and this is not, the problem is your provider's.",
  resolver:"The address book your router handed this PC. Slow answers here make everything feel slow to start."
};
var GROUPWHAT = {
  LOCAL:"Something inside your home network. If this fails, the fault is on your side of the line.",
  INTERNET:"A well-connected landmark out on the wider internet, used to prove whether the internet itself is reachable.",
  STEAM:"A Steam server. If these fail while the internet landmarks are fine, the problem is between you and Steam specifically.",
  NEARBY:"A server close to you. Compare it against the distant ones to tell a fault near you from one further down the line.",
  DOMESTIC:"A server close to you. Compare it against the distant ones to tell a fault near you from one further down the line.",
  ROUTE:"An alternative path to somewhere distant, kept for comparison against the main one.",
  OTHER:"A watch you added yourself."
};
function describeTarget(t){
  var what = DYNWHAT[t.dyn] || KNOWN[t.host] || GROUPWHAT[t.group] || GROUPWHAT.OTHER;
  if (t.status === "UNREACHABLE") what += " It has never answered from your connection. Some networks and some countries block it; that is not a fault on your line, so it does not count against the verdict at the top.";
  if (t.status === "WAITING" && !t.host) what += " Nitpick is still finding its address on this PC.";
  return what;
}

/* ============ what each event means ============ */
function explainEvent(m){
  if (/is down \(3 in a row\)/.test(m)) return "Three checks in a row got no reply, so this target is now treated as down. This is the point where it stops being noise and becomes a real outage.";
  if (/recovered after/.test(m)) return "It answered again after missing some checks. The number tells you how long the gap was in seconds.";
  if (/timeout$/.test(m)) return "One single check got no reply within 4 seconds. On its own this is normal on a busy line - it only matters when it keeps happening.";
  if (/DNS answer changed/.test(m)) return "The address your DNS gives for Steam changed. Steam does move clients between servers, but it can also mean your DNS switched to a different answer than before.";
  if (/DNS lookup failed/.test(m)) return "Your DNS server did not answer at all. Without DNS nothing can find Steam, no matter how good your connection is.";
  if (/New Steam IP seen/.test(m)) return "A Steam address you had not seen before appeared in a DNS answer. Worth watching if it keeps changing.";
  if (/Now (monitoring|watching)/.test(m)) return "The watches on the board changed. Every one of them is tested once a second from now on.";
  if (/Statistics reset/.test(m)) return "All counters went back to zero. Averages and loss percentages restart from here.";
  if (/paused|resumed/.test(m)) return "Testing was stopped or started again by hand.";
  if (/session started/i.test(m)) return "Your game was detected as running. Everything from here until it closes counts as one session.";
  if (/Session ended/.test(m)) return "The game closed. The numbers in this line summarise how the connection behaved while you played.";
  return "A change in state picked up by the engine.";
}

/* ============ layout / cards ============ */
function layout(n){
  var g = $("cards"), W = g.clientWidth, Hh = g.clientHeight, rows = Math.max(1, Math.round(Math.sqrt(n / 1.35)));
  if (rowsOn){ g.style.gridTemplateColumns = "minmax(0,1fr)"; g.style.gridTemplateRows = "repeat(" + Math.max(1, n) + ",minmax(0,1fr))"; return; }
  /* the rows that give cards closest to their natural shape, a little wider
     than tall, at any number of cards */
  if (W && Hh){
    var best = Infinity;
    for (var r = 1; r <= n; r++){
      /* an empty slot counts against a shape, so the grid is not left half full */
      var c = Math.ceil(n / r), d = Math.abs(Math.log((W / c) / (Hh / r) / 1.35)) + 2 * (r * c - n) / (r * c);
      if (d < best){ best = d; rows = r; }
    }
  }
  var cols = Math.ceil(n / rows);
  g.style.gridTemplateColumns = "repeat(" + cols + ",minmax(0,1fr))";
  g.style.gridTemplateRows = "repeat(" + rows + ",minmax(0,1fr))";
}
/* ---- the board's two layouts ----
   A grid, or one watch to a row at full width. The icon shows the one it
   switches to; the choice is kept. Every card moves and resizes as itself. */
var rowsOn = false;
try { rowsOn = localStorage.getItem("nit.layout") === "rows"; } catch(e){}
document.body.classList.toggle("rows", rowsOn);
function paintLayout(){
  var b = $("bLayout");
  b.innerHTML = icon(rowsOn ? "grid" : "rows");
  iconLabel(b, rowsOn ? "Show the watches as a grid" : "Show the watches as rows");
}
function setRows(on){
  if (on === rowsOn) return;
  if (detailKey) closeDetail(true);
  dropPoster();
  var before = built ? cardRects() : null;
  rowsOn = on;
  try { localStorage.setItem("nit.layout", on ? "rows" : "grid"); } catch(e){}
  document.body.classList.toggle("rows", on);
  paintLayout();
  if (!built) return;
  var ghosts = MO.still() ? [] : layoutGhosts(before, !on);
  layout(order.length);
  Object.keys(els).forEach(function(k){ els[k].lastSample = -1; });
  if (ghosts.length) layoutSwap(ghosts, cardRects());
}
/* The layout being left stays as copies of its watches, each with its chart */
function layoutGhosts(before, wasRows){
  var out = [];
  order.forEach(function(k){
    var e = els[k], a = before[k];
    if (!e || !a) return;
    var g = e.card.cloneNode(true);
    g.classList.add(wasRows ? "gr" : "gg"); g.removeAttribute("data-key"); g.setAttribute("aria-hidden", "true");
    g.style.left = a.l + "px"; g.style.top = a.t + "px"; g.style.width = a.w + "px"; g.style.height = a.h + "px";
    var from = e.card.querySelectorAll("canvas"), to = g.querySelectorAll("canvas");
    to.forEach(function(cv, i){ try { cv.getContext("2d").drawImage(from[i], 0, 0); } catch(err){} });
    $("cards").appendChild(g);
    out.push({el:g, r:a});
  });
  return out;
}
/* The old layout clears from the top, one watch after another in a quick
   ripple, each shrinking a touch as it fades. Each watch of the new one
   arrives the moment the room it needs is clear, so the board fills at the
   top while it is still clearing below. */
function layoutSwap(ghosts, after){
  var step = MO.ms("--stagger") * 1.5, out = MO.ms("--dur-exit"), inn = MO.ms("--dur-enter");
  var meet = function(a, b){ return a.l < b.l + b.w && b.l < a.l + a.w && a.t < b.t + b.h && b.t < a.t + a.h; };
  ghosts.forEach(function(g, i){
    g.end = i * step + out;
    g.el.animate([{opacity:1, transform:"none"}, {opacity:0, transform:"scale(.96)"}],
                 {duration:out, delay:i * step, easing:MO.tok("--ease-in"), fill:"forwards"})
      .onfinish = function(){ g.el.remove(); };
  });
  order.forEach(function(k, i){
    var e = els[k], b = after[k];
    if (!e || !b) return;
    var t = i * step;
    ghosts.forEach(function(g){ if (meet(g.r, b)) t = Math.max(t, g.end - out / 3); });
    e.card.animate([{opacity:0, transform:"scale(.97)"}, {opacity:1, transform:"none"}],
                   {duration:inn, delay:t, easing:MO.tok("--ease-out"), fill:"backwards"});
  });
}
paintLayout();
$("bLayout").addEventListener("click", function(){ setRows(!rowsOn); sfx("select"); });
/* The board keeps its cards. When the list changes, a card that stays is the
   same element: it travels and resizes to its new place. A new one arrives,
   one that goes leaves, and nothing is ever rebuilt from scratch. */
function makeCard(t){
  var c = document.createElement("div");
  c.className = "card"; c.dataset.key = t.key;
  /* x-what and x-tools are empty on the board; the detail moves its own parts
     into them. The last four statistics belong to the detail only. */
  c.innerHTML =
    '<div class="top"><div class="who">' +
      '<div class="nmrow"><div class="nm"></div><i class="boxmute" title="This watch is kept quiet: no notes, no sounds">' + icon("bellOff", 16) + '</i></div>' +
      '<div class="addr"><span class="ip copy cp"></span></div>' +
      '<div class="sub"><div class="badge"><i></i><span>-</span></div>' +
        '<span class="tags"><span class="tag grp"></span><span class="tag pr"></span></span></div></div>' +
      '<div class="readout" title="The last check, exactly as it came back: one reply, never an average"><div class="val"><div class="now">--</div><div class="unit">ms</div></div><div class="trend"></div></div></div>' +
    '<div class="xtra x-what"></div>' +
    '<div class="xtra x-tools"></div>' +
    '<div class="spark"><canvas class="line"></canvas></div>' +
    '<div class="statwrap"><dl class="stats">' +
      '<div><dt>Average</dt><dd class="avg">-</dd></div><div><dt>Best</dt><dd class="min">-</dd></div>' +
      '<div><dt>95% under</dt><dd class="p95">-</dd></div><div><dt>Varies by</dt><dd class="jit">-</dd></div>' +
      '<div><dt>Lost, 1 min</dt><dd class="loss">-</dd></div><div><dt>Spikes, 10 min</dt><dd class="spk">-</dd></div>' +
      '<div class="xs"><dt>Worst</dt><dd class="max">-</dd></div><div class="xs"><dt>99% under</dt><dd class="p99">-</dd></div>' +
      '<div class="xs"><dt>Lost, 1 hour</dt><dd class="lossh">-</dd></div><div class="xs"><dt>Missed checks</dt><dd class="tmo">-</dd></div>' +
    '</dl></div>';
  cardPointer(c, t.key);
  var q = function(s){ return c.querySelector(s); };
  var e = { card:c, spark:q(".spark"), cv:q("canvas.line"), buf:[], lastSample:-1,
    badge:q(".badge"), now:q(".now"), trend:q(".trend"),
    avg:q(".avg"), min:q(".min"), p95:q(".p95"), jit:q(".jit"), loss:q(".loss"), spk:q(".spk"),
    max:q(".max"), p99:q(".p99"), lossh:q(".lossh"), tmo:q(".tmo"),
    nm:q(".nm"), ip:q(".ip"), grp:q(".grp"), pr:q(".pr") };
  /* the chart is re-drawn at whatever size the card is, never stretched */
  try { new ResizeObserver(function(){ whenSized(e, function(){ paintLine(e, 0); }); }).observe(e.spark); } catch(err){}
  e.cv.addEventListener("wheel", function(ev){ if (c.classList.contains("open")) rangeWheel(ev); }, {passive:false});
  wireSlowLine(e, t.key);
  return e;
}
/* the range picked in a card's detail is that card's from then on, open or not */
var RANGEKEEP = {};
try { RANGEKEEP = JSON.parse(localStorage.getItem("nit.ranges") || "{}") || {}; } catch(e){}
function cardMins(key){ return RANGEKEEP[key] || 1; }
function keepRange(key, m){
  var v = Math.round(m * 100) / 100;
  if ((RANGEKEEP[key] || 1) === v) return;
  if (v > 1) RANGEKEEP[key] = v; else delete RANGEKEEP[key];
  lastZoom = v;
  try { localStorage.setItem("nit.ranges", JSON.stringify(RANGEKEEP)); localStorage.setItem("nit.lastzoom", String(v)); } catch(e){}
}
var lastZoom = 0;
try { lastZoom = +localStorage.getItem("nit.lastzoom") || 0; } catch(e){}
/* ---- every box on one zoom ----
   The icon opens a small box under it holding a box's own zoom slider, set to
   the zoom picked last in any box, or else the one most boxes are on. Nothing
   changes until the slider moves; then every box eases to it on its own
   chart, on a log scale, so one minute to four hours reads as one even move. */
var zoomRun = 0, zoomAsk = null;
function sharedZoom(){
  if (lastZoom) return lastZoom;
  var n = {}, best = 1, bn = 0;
  order.forEach(function(k){ var m = cardMins(k); n[m] = (n[m] || 0) + 1; if (n[m] > bn){ bn = n[m]; best = m; } });
  return best;
}
function zoomWords(m){ return m <= 1 ? "minute" : rangeWords(m); }
/* every box's history, as far back as the slider goes, once each time it opens */
function zoomFetch(){
  order.forEach(function(k){
    var e = els[k]; if (!e || e.burn) return;
    fetch("/history.json?key=" + encodeURIComponent(k) + "&mins=240&t=" + Date.now(), {cache:"no-store"})
      .then(function(r){ return r.json(); })
      .then(function(h){ if (els[k] !== e || detailKey === k) return; e.long = h.values || []; e.longAt = Date.now(); paintLine(e, 0); })
      .catch(function(){});
  });
}
/* every box eases from wherever it is to m; a new m mid-way picks up from there */
function zoomAllTo(to){
  var keys = order.filter(function(k){ return els[k] && !els[k].burn; }), from = {};
  var run = ++zoomRun, ease = MO.curve("--ease"), dur = MO.ms("--dur-data"), t0 = performance.now();
  keys.forEach(function(k){ from[k] = els[k].zoomM || cardMins(k); });
  (function frame(now){
    if (run !== zoomRun) return;
    var p = dur > 0 ? Math.min(1, (now - t0) / dur) : 1, q = ease(p);
    keys.forEach(function(k){
      var e = els[k]; if (!e || e.burn) return;
      e.zoomM = p < 1 ? Math.exp(Math.log(from[k]) + (Math.log(to) - Math.log(from[k])) * q) : 0;
      if (p >= 1) keepRange(k, to);
      e.longAt = Date.now();
      paintLine(e, 0);
    });
    if (p < 1) requestAnimationFrame(frame);
  })(t0);
}
function askZoomHere(){
  if (zoomAsk){ zoomAsk.close(); return; }
  sfx("select");
  var box = document.createElement("div"); box.className = "rsask zoomask"; box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "One zoom for every watch");
  box.innerHTML = '<div class="askq"><b>One Zoom For Every Watch</b><small></small></div><div class="range"></div>';
  document.body.appendChild(box);
  var say = box.querySelector("small"), ready = false;
  var sl = rangeSlider(box.querySelector(".range"), sharedZoom(), function(m){
    say.textContent = "Every watch shows the last " + zoomWords(m) + ".";
    if (ready) zoomAllTo(m);
  });
  ready = true;
  zoomFetch();
  box.addEventListener("wheel", sl.wheel, {passive:false});
  /* right under the icon */
  var br = $("bZoom").getBoundingClientRect(), edge = MO.px("--sp-8"), w = box.offsetWidth, h = box.offsetHeight;
  box.style.left = Math.max(edge, Math.min(window.innerWidth - w - edge, br.left + br.width / 2 - w / 2)) + "px";
  box.style.top = Math.max(edge, Math.min(window.innerHeight - h - edge, br.bottom + MO.px("--sp-8"))) + "px";
  if (!MO.still()) box.animate([{opacity:0, transform:"translate3d(0," + (-MO.px("--sink")) + "px,0)"}, {opacity:1, transform:"none"}],
                               {duration:MO.ms("--dur-quick"), easing:MO.tok("--ease-out")});
  var me = {close:function(){
    if (zoomAsk !== me) return;
    zoomAsk = null;
    document.removeEventListener("pointerdown", away, true); document.removeEventListener("keydown", key, true);
    $("bZoom").classList.remove("on");
    if (MO.still()){ box.remove(); return; }
    box.animate([{opacity:1}, {opacity:0}], {duration:MO.ms("--dur-quick-exit"), easing:MO.tok("--ease-in"), fill:"forwards"}).onfinish = function(){ box.remove(); };
  }};
  var away = function(e2){ if (!box.contains(e2.target) && !$("bZoom").contains(e2.target)) me.close(); };
  var key = function(e2){ if (e2.key === "Escape"){ e2.stopPropagation(); me.close(); } };
  zoomAsk = me;
  $("bZoom").classList.add("on");
  setTimeout(function(){ document.addEventListener("pointerdown", away, true); document.addEventListener("keydown", key, true); }, 0);
  try { box.querySelector(".rthumb").focus({preventScroll:true}); } catch(err){}
}
/* a card showing more than its last minute keeps that much history of its own */
function fetchLong(e, key){
  if (e.longBusy || Date.now() - (e.longAt || 0) < 2000) return;
  e.longBusy = true; e.longAt = Date.now();
  fetch("/history.json?key=" + encodeURIComponent(key) + "&mins=" + Math.ceil(cardMins(key)) + "&t=" + Date.now(), {cache:"no-store"})
    .then(function(r){ return r.json(); })
    .then(function(h){ e.longBusy = false; if (detailKey === key) return; e.long = h.values || []; paintLine(e, 0); })
    .catch(function(){ e.longBusy = false; });
}
function cardRects(){
  var g = $("cards").getBoundingClientRect(), m = {};
  $("cards").querySelectorAll(":scope > .card").forEach(function(c){
    var r = c.getBoundingClientRect();
    m[c.dataset.key || c.id] = {l:r.left - g.left, t:r.top - g.top, w:r.width, h:r.height};
  });
  return m;
}
/* Iris Valmont's watches round by a share of their smaller side (--sk-radk), the
   same share as its sample in Appearance, so a watch of any size has the sample's corners */
var radRO = null;
try { radRO = new ResizeObserver(function(list){ list.forEach(function(en){ cardRound(en.target); }); }); } catch(e){}
function cardRound(el){
  var k = parseFloat(getComputedStyle(el).getPropertyValue("--sk-radk"));
  if (k > 0 && el.offsetWidth) el.style.setProperty("--crad", Math.round(k * Math.min(el.offsetWidth, el.offsetHeight)) + "px");
  else el.style.removeProperty("--crad");
}
function roundAll(){
  document.querySelectorAll("#cards > .card, .skcard").forEach(function(el){ if (radRO && !el._rad){ radRO.observe(el); el._rad = true; } cardRound(el); });
}
try { [$("cards"), $("ovSet")].forEach(function(n){ new MutationObserver(roundAll).observe(n, {childList:true, subtree:n.id === "ovSet"}); }); } catch(e){}
function build(list){
  if (detailKey) closeDetail(true);
  dropPoster();
  var wrap = $("cards"), first = !built;
  var before = first ? null : cardRects();
  var w = $("waiting"); if (w) w.remove();
  var next = {}, fresh = [];
  list.forEach(function(t){
    if (els[t.key]) next[t.key] = els[t.key];
    else { next[t.key] = makeCard(t); fresh.push(t.key); }
  });
  var gone = Object.keys(els).filter(function(k){ return !next[k]; }).map(function(k){ return els[k].card; });
  els = next;
  /* the leaving ones keep their place on their own layer while they go;
     one dropped in the bin has already gone */
  gone.forEach(function(c){
    if (c.classList.contains("binned")){ c.remove(); return; }
    var r = before[c.dataset.key];
    c.classList.add("leaving");
    c.style.position = "absolute"; c.style.left = r.l + "px"; c.style.top = r.t + "px";
    c.style.width = r.w + "px"; c.style.height = r.h + "px";
    c.animate([{opacity:1, transform:"none"}, {opacity:0, transform:"translate3d(0," + MO.px("--sink") + "px,0)"}],
              {duration:MO.ms("--dur-exit"), easing:MO.tok("--ease-in"), fill:"forwards"}).onfinish = function(){ c.remove(); };
  });
  list.forEach(function(t){ wrap.appendChild(els[t.key].card); });
  layout(list.length);
  var after = cardRects();
  var wait0 = gone.length ? MO.ms("--dur-exit") * parseFloat(MO.tok("--overlap")) : 0;
  if (first) enterCards(wrap.querySelectorAll(":scope > .card"), after, 0);
  else morphCards(before, after, fresh, wait0);
  built = true;
}
/* arriving: top to bottom, a quick quiet stagger */
function enterCards(nodes, rects, delay){
  var list = Array.prototype.slice.call(nodes);
  list.sort(function(a, b){
    var ra = rects[a.dataset.key || a.id], rb = rects[b.dataset.key || b.id];
    return (ra.t - rb.t) || (ra.l - rb.l);
  });
  var st = MO.ms("--stagger"), rise = MO.px("--rise");
  list.forEach(function(c, i){
    c.animate([{opacity:0, transform:"translate3d(0," + rise + "px,0)"}, {opacity:1, transform:"none"}],
              {duration:MO.ms("--dur-enter"), delay:delay + i * st, easing:MO.tok("--ease-out"), fill:"backwards"});
  });
}
/* staying: each card is lifted onto its own layer and moves and resizes as
   itself, so its content re-lays out at every size instead of stretching */
function morphCards(before, after, fresh, delay){
  var wrap = $("cards"), moved = [];
  wrap.querySelectorAll(":scope > .card:not(.leaving)").forEach(function(c){
    var k = c.dataset.key || c.id, a = before[k], b = after[k];
    if (!a || fresh.indexOf(k) >= 0) return;
    if (Math.abs(a.l - b.l) + Math.abs(a.t - b.t) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h) < 1) return;
    moved.push([c, a, b]);
  });
  var arrive = wrap.querySelectorAll(":scope > .card:not(.leaving)");
  var news = Array.prototype.filter.call(arrive, function(c){ return fresh.indexOf(c.dataset.key) >= 0; });
  if (MO.still()){ enterCards(news, after, 0); return; }
  if (moved.length){
    wrap.classList.add("morphing");
    var dur = MO.ms("--dur-enter"), left = moved.length;
    moved.forEach(function(m){
      var c = m[0], a = m[1], b = m[2];
      c.style.position = "absolute"; c.style.left = b.l + "px"; c.style.top = b.t + "px";
      c.style.width = b.w + "px"; c.style.height = b.h + "px";
      c.animate([{left:a.l + "px", top:a.t + "px", width:a.w + "px", height:a.h + "px"},
                 {left:b.l + "px", top:b.t + "px", width:b.w + "px", height:b.h + "px"}],
                {duration:dur, delay:delay, easing:MO.tok("--ease"), fill:"backwards"})
        .onfinish = function(){
          c.style.position = c.style.left = c.style.top = c.style.width = c.style.height = "";
          var e = els[c.dataset.key]; if (e) e.lastSample = -1;
          if (--left === 0) wrap.classList.remove("morphing");
        };
    });
  }
  enterCards(news, after, delay + (moved.length ? MO.ms("--dur-exit") : 0));
}
/* a press that starts on a scrollbar scrolls, and never picks anything up */
function onScrollbar(e){
  for (var el = e.target; el && el.nodeType === 1 && el !== document.body; el = el.parentElement){
    if (el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth) continue;
    var r = el.getBoundingClientRect(), x = e.clientX - r.left - el.clientLeft, y = e.clientY - r.top - el.clientTop;
    if (x >= el.clientWidth || y >= el.clientHeight) return true;
  }
  return false;
}
/* ---- picking a card up ----
   Click and it opens. Press and move at once, within a short grace, and it is
   a pull: the card comes a few pixels with you and springs back. Hold past
   the grace and the lift is committed: it creeps larger, slowly, then pops
   out of the board in one burst, a little past its size and back, straight
   under the pointer, and every other card jolts. Moving once it is committed
   does not stop it: it pops, then comes to wherever the pointer is. Let go of
   a lifted card to drop it where it is. */
var carrying = null, HOLDSLOP = 16, PULLSLOP = 5;
function scaleOf(el){ var m = new DOMMatrixReadOnly(getComputedStyle(el).transform); return m.a || 1; }
function cardPointer(card, key){
  card.addEventListener("pointerdown", function(e){
    if (e.button !== 0 || onScrollbar(e) || (e.target.closest && e.target.closest(".edit,.ask"))) return;
    if (card.classList.contains("open") || card.classList.contains("growing") || card.classList.contains("asking") || carrying) return;
    var sx = e.clientX, sy = e.clientY, pulled = false, held = false, t0 = performance.now(), last = e, grow = null, hold = 0;
    var rest = MO.ms("--hold") - MO.ms("--hold-grace"), give = function(){ return !MO.still(); };
    if (card._spring){ card._spring.cancel(); card._spring = null; }
    var grace = setTimeout(function(){
      grace = 0;
      grow = MO.still() ? null : card.animate([{transform:"none"}, {transform:"scale(" + MO.tok("--hold-grow") + ")"}],
                                              {duration:rest, easing:MO.tok("--ease-hold"), fill:"forwards"});
      hold = setTimeout(function(){
        held = true;
        off();
        carry(card, e, true, grow, last);
      }, rest);
    }, MO.ms("--hold-grace"));
    function off(){
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
    }
    function move(ev){
      last = ev;
      var dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!pulled){
        /* past the grace the lift is committed: moving never stops it */
        if (!grace || Math.hypot(dx, dy) < PULLSLOP) return;
        pulled = true; clearTimeout(grace); grace = 0;
        if (give()) card.classList.add("lifted");
      }
      if (!give()) return;
      /* the further you pull, the more it resists: a few pixels of give, no more */
      var x = Math.sign(dx) * Math.pow(Math.abs(dx), 0.6) * 0.35, y = Math.sign(dy) * Math.pow(Math.abs(dy), 0.6) * 0.35;
      card.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) scale(" + MO.tok("--press") + ")";
    }
    function up(ev){
      clearTimeout(grace); clearTimeout(hold);
      off();
      if (held) return;
      if (pulled){ if (card.style.transform) settle(card); return; }
      /* a click opens it; a hold let go before it lifted settles back */
      if (ev.type === "pointerup" && performance.now() - t0 < 350){
        if (grow){ grow.cancel(); grow = null; }
        openDetail(key);
      } else if (grow){
        card.style.transform = "scale(" + scaleOf(card).toFixed(4) + ")"; grow.cancel(); grow = null;
        settle(card);
      }
    }
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
  });
}
/* back to rest: decelerating, no overshoot */
function settle(card){
  var from = card.style.transform || "none";
  card.style.transform = "";
  card._spring = card.animate([{transform:from}, {transform:"none"}],
                              {duration:MO.ms("--dur-quick"), easing:MO.tok("--ease-out")});
  card._spring.onfinish = card._spring.oncancel = function(){ card._spring = null; card.classList.remove("lifted"); };
}
/* while one is held out of the board, every other box wiggles, the way icons
   do on a phone held down: a small slow swing either side of upright, each
   box a little out of step with the next. Let go and each swings back to
   upright before it stops */
function wiggleOthers(skip){
  if (MO.still()) return;
  var a = MO.tok("--wiggle"), d = MO.ms("--dur-wiggle");
  $("cards").querySelectorAll(":scope > .card").forEach(function(c, i){
    if (c === skip || c.classList.contains("leaving") || c._wig) return;
    c._wig = c.animate([{transform:"rotate(0deg)"}, {transform:"rotate(" + a + ")"}, {transform:"rotate(0deg)"},
                        {transform:"rotate(-" + a + ")"}, {transform:"rotate(0deg)"}],
                       {duration:d * (0.92 + (i * 7 % 5) * 0.04), delay:(i * 0.37 % 1) * d, iterations:Infinity,
                        easing:MO.tok("--ease-swing"), composite:"add"});
  });
}
function stillOthers(){
  $("cards").querySelectorAll(":scope > .card").forEach(function(c){
    var w = c._wig; if (!w) return;
    c._wig = null;
    var t = w.effect.getComputedTiming();
    if (t.progress == null || MO.still()){ w.cancel(); return; }
    w.effect.updateTiming({iterations:t.currentIteration + 1});
  });
}
/* a card's place in the grid, without whatever transform it is wearing */
function layoutRect(c){ return {l:c.offsetLeft, t:c.offsetTop, w:c.offsetWidth, h:c.offsetHeight}; }
/* Carried, the card is followed on the document, not on itself: moving it
   in the board takes the pointer away from it, and a card that missed its
   own drop would stay half carried and jump about whenever the pointer next
   crossed it. Where it goes is decided by the card, not the pointer: the
   slot whose middle is nearest the middle of the card as it is drawn wins,
   and its own slot keeps it until another is clearly nearer. */
function carry(card, e, lifted, grow, at){
  var wrap = $("cards"), r0 = card.getBoundingClientRect(), k0 = scaleOf(card);
  /* where it was taken, on the card at its own size */
  var gx = (e.clientX - r0.left) / k0, gy = (e.clientY - r0.top) / k0, moved = false, start = order.join("|");
  var s = parseFloat(MO.tok("--lifted")) || 1;
  carrying = card;
  function target(ev, k){
    var w = card.offsetWidth, h = card.offsetHeight, g = wrap.getBoundingClientRect(), L = layoutRect(card);
    k = k || s;
    /* the box in the layout, from the grid, so a transform never skews it */
    var tx = ev.clientX - gx * k - (g.left + L.l) - w / 2 * (1 - k), ty = ev.clientY - gy * k - (g.top + L.t) - h / 2 * (1 - k);
    return "translate3d(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px,0) scale(" + k + ")";
  }
  function place(ev){ card.style.transform = target(ev); }
  if (lifted){
    /* it pops out of the board in one burst, a little past its size, and
       settles back to it under the pointer */
    moved = true; card.classList.add("lifted", "carried");
    var from = "scale(" + k0.toFixed(4) + ")";
    if (grow) grow.cancel();
    sfx("drag-start");
    var to = target(at || e);
    card.style.transform = to;
    if (!MO.still()) card._spring = card.animate([{transform:from}, {transform:to}], {duration:MO.ms("--dur-pop"), easing:MO.tok("--ease-lift")});
    wiggleOthers(card);
    binShow();
  }
  function move(ev){
    if (ev.buttons === 0){ up(); return; }      /* the button came up somewhere we never heard */
    if (!moved){
      if (Math.abs(ev.clientX - e.clientX) + Math.abs(ev.clientY - e.clientY) < 5) return;
      moved = true; card.classList.add("lifted", "carried");
      wiggleOthers(card);
      binShow();
    }
    if (card._spring){ card._spring.cancel(); card._spring = null; }
    place(ev);
    /* over the bin nothing on the board makes room: the drop there is a delete */
    if (binOver(ev.clientX, ev.clientY)) return;
    /* the middle of the card as it is drawn, in the grid's own pixels */
    var g = wrap.getBoundingClientRect(), w = card.offsetWidth * s, h = card.offsetHeight * s;
    var cx = ev.clientX - gx * s + w / 2 - g.left, cy = ev.clientY - gy * s + h / 2 - g.top;
    var cards = Array.prototype.filter.call(wrap.children, function(c){ return c.classList.contains("card") && !c.classList.contains("leaving"); });
    var dist = function(c){ var r = layoutRect(c); return Math.hypot(cx - (r.l + r.w / 2), cy - (r.t + r.h / 2)); };
    var mine = dist(card), best = null, bd = Infinity;
    cards.forEach(function(c){ if (c === card) return; var d = dist(c); if (d < bd){ bd = d; best = c; } });
    /* clearly nearer another slot: a fifth of a card nearer than its own */
    if (!best || bd > mine - Math.min(card.offsetWidth, card.offsetHeight) * 0.2) return;
    var before = {}; cards.forEach(function(c){ if (c !== card) before[c.dataset.key || c.id] = c.getBoundingClientRect(); });
    if (cards.indexOf(card) < cards.indexOf(best)) wrap.insertBefore(card, best.nextSibling);
    else wrap.insertBefore(card, best);
    slideOthers(before, card);
    place(ev);
  }
  function up(){
    document.removeEventListener("pointermove", move);
    document.removeEventListener("pointerup", up);
    document.removeEventListener("pointercancel", up);
    window.removeEventListener("blur", up);
    if (carrying === card) carrying = null;
    card.classList.remove("carried");
    stillOthers();
    if (card._spring){ card.style.transform = getComputedStyle(card).transform; card._spring.cancel(); card._spring = null; }
    if (bin && bin.classList.contains("hot")){ binDrop(card); return; }
    binHide();
    settle(card); sfx("drop");
    /* dropped somewhere new: that order is the board's from now on */
    var now = Array.prototype.map.call($("cards").querySelectorAll(":scope > .card[data-key]"), function(c){ return c.dataset.key; }).join("|");
    if (now !== start) saveOrder();
  }
  document.addEventListener("pointermove", move);
  document.addEventListener("pointerup", up);
  document.addEventListener("pointercancel", up);
  window.addEventListener("blur", up);
}
/* ---- the bin ----
   While a watch is held, a bin waits in the bottom right corner of the
   board, where it stays. Carried over it, it turns red: let go and the watch
   is deleted at once, falling into it. A note beside it offers the watch back
   for a few seconds, exactly as it was, its history with it. */
var bin = null, undoBox = null, UNDOMS = 6000;
function binPlace(el){
  var g = $("cards").getBoundingClientRect(), edge = MO.px("--sp-16");
  el.style.left = (g.right - el.offsetWidth - edge) + "px";
  el.style.top = (g.bottom - el.offsetHeight - edge) + "px";
}
function binShow(){
  if (!bin){
    bin = document.createElement("div"); bin.className = "bin"; bin.setAttribute("aria-hidden", "true");
    bin.innerHTML = '<span class="binic">' + icon("trash", 24) + '</span><span class="binlab"><b>Drop Here To Delete</b><b>Let Go To Delete</b></span>';
    document.body.appendChild(bin);
  }
  if (bin.classList.contains("on")) return;
  bin.getAnimations().forEach(function(a){ a.cancel(); });
  bin.classList.remove("hot");
  bin.classList.add("on");
  binPlace(bin);
  if (!MO.still()) bin.animate([{opacity:0, transform:"translate3d(0," + MO.px("--rise") + "px,0)"}, {opacity:1, transform:"none"}],
                               {duration:MO.ms("--dur-enter"), easing:MO.tok("--ease-out")});
}
function binHide(){
  if (!bin || !bin.classList.contains("on")) return;
  var done = function(){ bin.classList.remove("on", "hot"); };
  if (MO.still()) return done();
  bin.animate([{opacity:1, transform:"none"}, {opacity:0, transform:"translate3d(0," + MO.px("--sink") + "px,0)"}],
              {duration:MO.ms("--dur-exit"), easing:MO.tok("--ease-in")}).onfinish = done;
}
/* the pointer over the bin, give or take a little: it lights up, and says so */
function binOver(x, y){
  if (!bin || !bin.classList.contains("on")) return false;
  var r = bin.getBoundingClientRect(), s = MO.px("--sp-16");
  var on = x >= r.left - s && x <= r.right + s && y >= r.top - s && y <= r.bottom + s;
  if (on !== bin.classList.contains("hot")){ bin.classList.toggle("hot", on); sfx(on ? "toggle-on" : "toggle-off"); }
  return on;
}
/* let go over the bin: gone from the board at once, into the bin */
function binDrop(card){
  var key = card.dataset.key, t = cfg[key], list = boardList();
  var at = list.findIndex(function(x){ return tkey(x.host, x.probe, x.port, x.dyn) === key; });
  card.classList.add("binned"); card.classList.remove("lifted");
  var b = bin.getBoundingClientRect(), g = $("cards").getBoundingClientRect(), L = layoutRect(card);
  var tx = b.left + b.width / 2 - (g.left + L.l + L.w / 2), ty = b.top + b.height / 2 - (g.top + L.t + L.h / 2);
  var from = card.style.transform || "none";
  card.style.transform = "translate3d(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px,0) scale(.1)"; card.style.opacity = "0";
  if (!MO.still()) card.animate([{transform:from, opacity:1}, {transform:card.style.transform, opacity:0}], {duration:MO.ms("--dur-exit"), easing:MO.tok("--ease-in")});
  sfx("delete");
  setTimeout(binHide, MO.ms("--dur-exit"));
  if (!t || at < 0) return;
  var item = list[at];
  list.splice(at, 1);
  api("/targets", {targets:list}).then(function(){ tick(); });
  undoOffer(item, at, t.name);
}
/* the watch back where it was, as it was */
function undoOffer(item, at, name){
  if (undoBox) undoBox.close(true);
  var box = document.createElement("div"); box.className = "undo"; box.setAttribute("role", "status");
  box.innerHTML = '<span class="undotx">Deleted <b>' + esc(name) + '</b></span><button class="btn" type="button">Undo</button><i class="undoclock"></i>';
  document.body.appendChild(box);
  binPlace(box);
  var clock = box.querySelector(".undoclock"), timer = 0;
  var me = {close:function(now){
    if (undoBox !== me) return;
    undoBox = null; clearTimeout(timer);
    if (now || MO.still()){ box.remove(); return; }
    box.animate([{opacity:1}, {opacity:0, transform:"translate3d(0," + MO.px("--sink") + "px,0)"}],
                {duration:MO.ms("--dur-exit"), easing:MO.tok("--ease-in"), fill:"forwards"}).onfinish = function(){ box.remove(); };
  }};
  undoBox = me;
  timer = setTimeout(function(){ me.close(); }, UNDOMS);
  if (!MO.still()){
    box.animate([{opacity:0, transform:"translate3d(0," + MO.px("--rise") + "px,0)"}, {opacity:1, transform:"none"}],
                {duration:MO.ms("--dur-enter"), delay:MO.ms("--dur-exit") * .6, easing:MO.tok("--ease-out"), fill:"backwards"});
    clock.animate([{transform:"scaleX(1)"}, {transform:"scaleX(0)"}], {duration:UNDOMS, easing:"linear", fill:"forwards"});
  }
  box.querySelector("button").addEventListener("click", function(){
    me.close();
    var list = boardList();
    if (boxThere(item)) return;
    if (list.length >= MAXBOXES){ notify("The board is full.", "info", BOARDFULL, null, "nFull"); return; }
    list.splice(Math.min(at, list.length), 0, item);
    sfx("expand");
    api("/targets", {targets:list}).then(function(){
      notifyConfirm(name + " is back.", "Its history came back with it.", "reset");
      tick();
    });
  });
}
window.addEventListener("resize", function(){ if (undoBox) binPlace(document.querySelector(".undo")); });
/* the cards that make room slide; they are the same size, so this is a move */
function slideOthers(before, skip){
  $("cards").querySelectorAll(":scope > .card").forEach(function(c){
    if (c === skip) return;
    var b = before[c.dataset.key || c.id]; if (!b) return;
    var a = c.getBoundingClientRect(), dx = b.left - a.left, dy = b.top - a.top;
    if (!dx && !dy) return;
    c.classList.add("moving");
    c.animate([{transform:"translate3d(" + dx + "px," + dy + "px,0)"}, {transform:"none"}],
              {duration:MO.ms("--dur-move"), easing:MO.tok("--ease-out")}).onfinish = function(){ c.classList.remove("moving"); };
  });
}

/* ============ the line ============
   One chart, drawn the same way on a card and in its detail, on the card's
   own canvas: the last minute on the board, any range up to four hours open.

   One scale for every chart. A healthy line's few milliseconds of wobble get
   most of the height, linearly; anything far above that is still drawn,
   squeezed into the top band on a log scale, so a jump from 4 to 100 shows
   without flattening everything under it. */
function lineKind(v, hi){ return v >= hi * 1.35 ? "bad" : v >= hi ? "slow" : "fast"; }
var NICE = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
function niceUp(x){ if (x <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(x))); for (var i = 0; i < NICE.length; i++) if (NICE[i] * p >= x - 1e-9) return NICE[i] * p; return 10 * p; }
function niceDown(x){ if (x <= 0) return 0; var p = Math.pow(10, Math.floor(Math.log10(x))); for (var i = NICE.length - 1; i >= 0; i--) if (NICE[i] * p <= x + 1e-9) return NICE[i] * p; return p; }
function chartScale(vals, hi){
  var ok = vals.filter(function(v){ return v != null && v >= 0; }).sort(function(a, b){ return a - b; });
  if (!ok.length){ var k0 = niceUp(Math.max(10, hi || 10)); return {lo:0, knee:k0, top:k0, split:1, ticks:[0, k0 / 2, k0]}; }
  var p = function(q){ return ok[Math.min(ok.length - 1, Math.floor(ok.length * q))]; };
  var med = p(0.5), peak = ok[ok.length - 1];
  var lo = p(0.05) > 40 ? niceDown(p(0.05) * 0.8) : 0;
  var knee = niceUp(Math.max(p(0.9) * 1.15, med + 6, lo + 8));
  /* round steps: the floor and the knee land on them, so every label is a round number */
  var step = niceStep((knee - lo) / 3);
  lo = Math.floor(lo / step) * step; knee = Math.ceil(knee / step) * step;
  var ticks = []; for (var v = lo; v <= knee + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
  if (peak <= knee * 1.05){
    /* the top always holds the highest reading, so nothing is flattened against it */
    while (knee < peak){ knee += step; ticks.push(Math.round(knee * 100) / 100); }
    return {lo:lo, knee:knee, top:knee, split:1, ticks:ticks};
  }
  var top = niceUp(Math.max(peak * 1.1, knee * 2));
  return {lo:lo, knee:knee, top:top, split:0.72, ticks:ticks.concat([top])};
}
/* the same scale, reaching down to nothing */
function floorAt0(s){
  var step = niceStep(s.knee / 3), ticks = [];
  for (var v = 0; v <= s.knee + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
  if (s.split < 1) ticks.push(s.top);
  return {lo:0, knee:s.knee, top:s.top, split:s.split, ticks:ticks};
}
function niceStep(x){ var p = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1e-9)))), m = x / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
/* 0 at the floor of the chart, 1 at its top */
function scaleY(s, v){
  if (v <= s.knee) return Math.max(0, (v - s.lo) / (s.knee - s.lo)) * s.split;
  if (s.split >= 1) return 1;
  return Math.min(1, s.split + (1 - s.split) * Math.log(v / s.knee) / Math.log(s.top / s.knee));
}
function msLabel(v){ return v >= 1000 ? (v / 1000).toFixed(v % 1000 ? 1 : 0) + "s" : (v % 1 ? v.toFixed(1) : v) + "ms"; }
/* more readings than pixels: each pixel keeps its worst reading, so a spike never vanishes */
function squeeze(vals, buckets){
  if (vals.length <= buckets) return {vals:vals, k:1};
  var k = vals.length / buckets, out = [];
  for (var b = 0; b < buckets; b++){
    var from = Math.floor(b * k), to = Math.floor((b + 1) * k), worst = null, lost = 0;
    for (var i = from; i < to; i++){ var v = vals[i]; if (v == null) continue; if (v < 0){ if (lost !== -1) lost = v; } else if (worst === null || v > worst) worst = v; }
    out.push(worst === null ? (lost || null) : worst);
  }
  return {vals:out, k:k};
}
/* 0..1 back to a value, on one scale: the inverse of scaleY */
function unscaleY(s, f){
  f = Math.max(0, Math.min(1, f));
  if (f <= s.split || s.split >= 1) return s.lo + (f / s.split) * (s.knee - s.lo);
  return s.knee * Math.exp((f - s.split) / (1 - s.split) * Math.log(s.top / s.knee));
}
/* how the skin draws its charts: read once each time the skin changes. A
   skin that sets nothing draws the product's own line */
var SKINC = null;
function skinChart(){
  if (SKINC) return SKINC;
  var v = function(n){ return cssVar(n); }, num = function(n, d){ var x = parseFloat(v(n)); return isNaN(x) ? d : x; };
  var dash = v("--sk-thd");
  SKINC = {lnw:num("--sk-lnw", 1.6), lnj:v("--sk-lnj") || "round", lnc:v("--sk-lnc") || "round",
           under:v("--sk-under"), underW:num("--sk-underw", 0), underDy:num("--sk-underdy", 0),
           fill:{fast:v("--sk-fill"), slow:v("--sk-warnfill"), bad:v("--sk-badfill")},
           thc:v("--sk-thc"), thd:dash ? dash.split(/[\s,]+/).map(Number).filter(function(n){ return n > 0; }) : null,
           glow:num("--sk-glow", 0), shadow:v("--sk-lnshadow"), rough:v("--sk-rough") === "1", brush:v("--sk-brush") === "1", core:v("--sk-core"),
           sparse:v("--sk-dialsparse") === "1"};
  return SKINC;
}
/* ---- reading a chart under the pointer ----
   Every chart reads out the measurement nearest the pointer: a marker on that
   very point and, beside it, the number, its unit and when it was taken. It
   snaps to readings that were really taken, never to the pixel between them,
   stays inside the box the chart is in, never covers its own point, follows
   the pointer with no lag, and keeps up as new readings arrive. A chart says
   how to find its readings by setting cv._find(x) -> {x, y, v, t, k} or null. */
var chTip = null, chDot = null, chOn = null;
function chartRead(cv){
  if (!chTip){
    chTip = document.createElement("div"); chTip.className = "chtip"; chTip.setAttribute("aria-hidden", "true");
    chDot = document.createElement("i"); chDot.className = "chdot";
    document.body.appendChild(chDot); document.body.appendChild(chTip);
  }
  var info = cv._hx != null && cv._find && !slowDrag && !slowHot && !carrying ? cv._find(cv._hx) : null;
  if (!info || !cv.isConnected){ chartReadOff(cv); return; }
  chOn = cv;
  var r = cv.getBoundingClientRect(), px = r.left + info.x, py = r.top + info.y;
  chDot.style.transform = "translate3d(" + px.toFixed(1) + "px," + py.toFixed(1) + "px,0)";
  chDot.style.setProperty("--k", info.k || "var(--txt)");
  chTip.innerHTML = '<b>' + esc(info.v) + '</b>' + (info.t ? '<span>' + esc(info.t) + '</span>' : '');
  chDot.classList.add("on"); chTip.classList.add("on");
  /* inside whatever box holds the chart: a card, a window's tile, the window */
  var box = (cv.closest(".card,.mcell,.mbig,.spchart,.mo") || cv).getBoundingClientRect(), gap = MO.px("--sp-8");
  var w = chTip.offsetWidth, h = chTip.offsetHeight;
  var x = Math.max(box.left + gap / 2, Math.min(box.right - w - gap / 2, px - w / 2));
  var y = py - h - gap;
  if (y < box.top + gap / 2) y = py + gap;
  chTip.style.transform = "translate3d(" + Math.round(x) + "px," + Math.round(y) + "px,0)";
}
function chartReadOff(cv){
  if (cv && chOn && chOn !== cv) return;
  chOn = null;
  if (chTip){ chTip.classList.remove("on"); chDot.classList.remove("on"); }
}
/* once per canvas: the pointer over it is followed, and the readout with it */
function chartHover(cv){
  if (cv._hov) return;
  cv._hov = true;
  cv.addEventListener("pointermove", function(ev){ var r = cv.getBoundingClientRect(); cv._hx = ev.clientX - r.left; chartRead(cv); });
  cv.addEventListener("pointerleave", function(){ cv._hx = null; chartReadOff(cv); });
}
/* after a chart is redrawn, the readout stays on the same moment's place */
function chartFresh(cv){ if (chOn === cv) chartRead(cv); }
function clockAt(ms){ return new Date(ms).toLocaleTimeString([], {hour:"2-digit", minute:"2-digit", second:"2-digit"}); }
function drawLine(cv, vals, t, o){
  var box = cv.parentNode, W = parseFloat(cv.style.width) || box.clientWidth, H = box.clientHeight;
  if (!W || !H) return;
  cv.style.height = H + "px";
  var dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)){ cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  var a = o.axes || 0, hi = t ? t.highMs : 300, n = Math.max(2, o.n), sub = 1, real = null, kvl = null, pos = null, tms = null;
  vals = vals.slice(-n);
  var off = n - vals.length;
  /* at 200 ms the scale is still the one-second readings', those in view, so nothing re-scales */
  var sv = o.fv && o.fv.scale ? o.fv.scale : vals, S = chartScale(sv, hi), S1 = null;
  /* open, the scale always reaches the slow line, so it is there to be dragged;
     it eases into that scale as the card opens. Held while the line is dragged. */
  if (o.fixS) S1 = o.fixS;
  else if (o.withHi && a > 0 && hi >= S.top) S1 = chartScale(sv.concat([hi * 1.05]), hi);
  if (!o.fixS && o.withHi && a > 0 && hi < (S1 || S).lo) S1 = floorAt0(S1 || S);
  var Y = function(v){ return S1 ? scaleY(S, v) + (scaleY(S1, v) - scaleY(S, v)) * a : scaleY(S, v); };
  var ticks = (S1 || S).ticks;
  g.font = "600 10px " + cssVar("--font");
  /* the plot sits inside the canvas with room for every label, so nothing is cut */
  var lw = 0; ticks.forEach(function(v){ lw = Math.max(lw, g.measureText(msLabel(v)).width); });
  /* small, the plot runs edge to edge and down to the floor; open, it makes room for its labels */
  var pad = {l:(lw + 11) * a, r:5 * a, t:4 + 14 * a, b:1 + 20 * a}, iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  /* at 200 ms: five points a second where every second has its own pixels,
     drawn as they are; at longer ranges each second is its worst reading,
     so the chart buckets exactly as the one-second one does */
  if (o.fv){
    if (n <= Math.floor(iw)){
      var n5 = 5 * (n - 1) + 1;
      if (o.fv.pos){
        /* flowing: every point at its own place, one either side of the window kept so the line runs off both edges */
        var i0 = 0, i1 = o.fv.pos.length;
        while (i0 < i1 - 1 && o.fv.pos[i0 + 1] < 0) i0++;
        while (i1 > i0 + 1 && o.fv.pos[i1 - 2] > n5 - 1 + FLOWAHEAD) i1--;
        vals = o.fv.vals.slice(i0, i1); real = o.fv.real.slice(i0, i1); kvl = o.fv.kv.slice(i0, i1);
        pos = o.fv.pos.slice(i0, i1); tms = o.fv.tms.slice(i0, i1);
      } else { vals = o.fv.vals.slice(-n5); real = o.fv.real.slice(-n5); kvl = o.fv.kv.slice(-n5); }
      n = n5; sub = 5;
    } else vals = o.fv.sec.slice(-n);
    off = pos ? 0 : n - vals.length;
  }
  var sq = sub > 1 ? {vals:vals, k:1} : squeeze(vals, Math.max(2, Math.floor(iw)));
  var pts = sq.vals, m = pts.length, offp = off / sq.k, np = n / sq.k;
  /* what colours each stretch: the readings themselves, or at 200 ms the second each point belongs to */
  var kp = kvl || pts;
  var kindAt = function(q){ return lineKind(Math.max(kp[q], kp[q - 1]), hi); };
  /* after a reset the new line slides in from the right edge */
  var sh = o.reveal != null ? (1 - o.reveal) * (iw * (1 - offp / (np - 1)) + 2) : 0;
  var xs = function(i){ return pad.l + ((pos ? pos[i] : i + offp) / (np - 1)) * iw + sh; }, ys = function(v){ return pad.t + ih - Y(v) * ih; };
  var C = {fast:cssVar("--fast"), slow:cssVar("--slow"), bad:cssVar("--bad")}, cLine = cssVar("--line2"), cDim = cssVar("--dim"), SK = skinChart();
  var card = cv.closest ? cv.closest(".card") : null, kind = card && card.classList.contains("k-bad") ? "bad" : card && card.classList.contains("k-warn") ? "slow" : "fast";
  g.lineWidth = 1;
  if (a > 0){
    /* the axes belong to the large state, and arrive with it */
    g.globalAlpha = a; g.strokeStyle = cLine; g.fillStyle = cDim; g.textAlign = "right";
    ticks.forEach(function(v, i){
      var y = Math.round(ys(v)) + .5;
      g.beginPath(); g.moveTo(pad.l, y); g.lineTo(W - pad.r, y); g.stroke();
      g.fillText(msLabel(v), pad.l - 6, y + 3);
    });
    g.textAlign = "left"; g.fillText(rangeWords(o.mins || 1) + " ago", pad.l, H - 4);
    g.textAlign = "right"; g.fillText("now", W - pad.r, H - 4);
    g.globalAlpha = 1;
  }
  /* the slow line; where it is, for dragging it in the detail */
  var topV = (S1 || S).top;
  cv._thr = null;
  if (hi < topV || S1){
    /* held below the floor, it goes on down at the floor's own rate */
    var hS = S1 || S, yb = pad.t + ih, hy = hi >= hS.lo ? ys(Math.min(hi, topV)) : yb + (hS.lo - hi) / belowRate(hS, ih, H - yb);
    hy = Math.round(Math.min(H - 1, hy)) + .5;
    /* on the board it is 60% fainter than open, so it sits back into the box */
    var thd = SK.thd || [4, 4];
    if (SK.rough && window.rough){
      rough.canvas(cv).line(pad.l, hy, W - pad.r, hy, {stroke:SK.thc || C.slow, strokeWidth:o.thrHot ? 1.5 : 1, roughness:2.4, bowing:2, strokeLineDash:[6, 6], seed:3});
    } else {
      g.strokeStyle = SK.thc || C.slow; g.globalAlpha = o.thrHot ? .95 : SK.thc ? .7 + .3 * a : .08 + .12 * a; g.lineWidth = o.thrHot ? 1.5 : 1; g.setLineDash(SK.thd && !SK.thd.length ? [] : thd);
      g.beginPath(); g.moveTo(pad.l, hy); g.lineTo(W - pad.r, hy); g.stroke();
      g.setLineDash([]); g.globalAlpha = 1; g.lineWidth = 1;
    }
    if (a >= 1) cv._thr = {y:hy, l:pad.l, r:W - pad.r, t:pad.t, ih:ih, H:H, S:S1 || S};
  }
  /* the readings behind the line, one a second (or five), the newest now; a
     point drawn between two readings is not one, so it is never read out */
  var at = Date.now(), nv = vals.length, isReal = function(q){ return !real || real[q]; };
  cv._find = !nv ? null : function(x){
    var j = Math.round(((x - sh - pad.l) / iw) * (np - 1) - offp);
    var sx = pos ? (cv._shiftPx || 0) : 0;
    if (pos){ var fx = (x - pad.l + sx) / iw * (np - 1), bd = Infinity; for (var q0 = 0; q0 < nv; q0++){ var dd = Math.abs(pos[q0] - fx); if (dd < bd && isReal(q0) && vals[q0] != null && pos[q0] <= np - 1){ bd = dd; j = q0; } } }
    if (sq.k > 1){ j = Math.max(0, Math.min(m - 1, j)); var from = Math.floor(j * sq.k), to = Math.min(nv, Math.floor((j + 1) * sq.k)), best = -1;
      for (var q = from; q < to; q++){ var u = vals[q]; if (u != null && isReal(q) && (best < 0 || vals[best] == null || u > vals[best])) best = q; }
      var bv = best < 0 ? null : vals[best];
      return bv == null ? null : {x:xs(j), y:bv < 0 ? pad.t + ih / 2 : ys(bv), v:bv < 0 ? "No reply" : msNum(bv) + " ms",
                                    t:clockAt(at - (nv - 1 - best) * 1000 / sub), k:bv < 0 ? C.bad : C[lineKind(bv, hi)]}; }
    j = Math.max(0, Math.min(nv - 1, j));
    if (!isReal(j)){
      var near = -1;
      for (var d = 1; d < sub && near < 0; d++) near = j - d >= 0 && isReal(j - d) ? j - d : j + d < nv && isReal(j + d) ? j + d : -1;
      if (near < 0) return null;
      j = near;
    }
    var v = vals[j]; if (v == null) return null;
    return {x:xs(j) - sx, y:v < 0 ? pad.t + ih / 2 : ys(v), v:v < 0 ? "No reply" : msNum(v) + " ms", t:clockAt(tms ? tms[j] : at - (nv - 1 - j) * 1000 / sub),
            k:v < 0 ? C.bad : C[lineKind(v, hi)]};
  };
  chartHover(cv); chartFresh(cv);
  if (!m){
    if (a > 0){ g.globalAlpha = a; g.fillStyle = cDim; g.textAlign = "center"; g.fillText("no data yet", W / 2, H / 2); g.globalAlpha = 1; }
    return;
  }
  /* A check that got nothing back is a band as wide as its second. Neighbours
     keep a gap between them and each wears a solid cap, so a run of them reads
     as so many separate checks, never one blur. Open at a short range, each
     cluster says how many above itself. */
  /* flowing, the readings go on a canvas of their own behind a clip at the
     plot's edges, drawn a little past the clock; between redraws the
     compositor slides it left, so the flow costs nothing a frame */
  var G = g, X = xs, PC = cv;
  if (pos){
    var F = flowCanvas(cv, pad.l, iw, H, Math.ceil(FLOWAHEAD * iw / (np - 1)) + 2), fr = pad.l - Math.floor(pad.l);
    G = F.g; PC = F.c; X = function(i){ return fr + (pos[i] / (np - 1)) * iw; };
    cv._fh = o.fv.head; cv._slotPx = iw / (np - 1); cv._shiftPx = 0;
  } else if (cv._fl) cv._fl.d.style.display = "none";
  /* at 200 ms a lost second is still as wide as its second; a lost 200 ms check is its own width */
  var stepW = iw / Math.max(1, np - 1), secW = Math.max(stepW, iw * sub / Math.max(1, n - 1));
  var gapOf = function(w){ return w >= 10 ? 2 : w >= 3 ? 1 : 0; };
  var bw1 = Math.max(1, secW - gapOf(secW)), bw2 = Math.max(1, stepW - gapOf(stepW)), cap = Math.min(3, Math.max(1, ih * 0.03));
  var label = a > 0.5 && (np - 1) / sub < 90, runs = [];
  for (var j = 0; j < m; j++){
    if (pts[j] == null || pts[j] >= 0) continue;
    var bw = pts[j] === -2 ? bw2 : bw1, x = X(j), x0 = Math.round(x - bw / 2);
    G.fillStyle = C.bad; G.globalAlpha = .32; G.fillRect(x0, pad.t, Math.max(1, Math.round(bw)), ih);
    G.globalAlpha = .9; G.fillRect(x0, pad.t, Math.max(1, Math.round(bw)), cap);
    G.globalAlpha = 1;
    var last = runs[runs.length - 1], between = true;
    if (last) for (var q2 = last.to + 1; q2 < j; q2++) if (pts[q2] != null) between = false;
    if (last && j - last.to <= sub && between){ last.to = j; last.n++; } else runs.push({from:j, to:j, n:1});
  }
  if (label && runs.length){
    /* one label per cluster: runs whose labels would touch are counted together */
    G.font = "600 10px " + cssVar("--font");
    var groups = [], word = function(n){ return n > 1 ? "timed out ×" + n : "timed out"; };
    runs.forEach(function(rn){
      var cx = (X(rn.from) + X(rn.to)) / 2, gp = groups[groups.length - 1];
      if (gp){
        var merged = gp.n + rn.n, mx = (gp.x0 + X(rn.to)) / 2, half = G.measureText(word(merged)).width / 2;
        if (cx - G.measureText(word(rn.n)).width / 2 < gp.right + 8){ gp.n = merged; gp.x1 = X(rn.to); gp.right = mx + half; return; }
      }
      var hw = G.measureText(word(rn.n)).width / 2;
      groups.push({x0:X(rn.from), x1:X(rn.to), n:rn.n, right:cx + hw});
    });
    G.fillStyle = cssVar("--badInk");
    groups.forEach(function(gp){
      var x = (gp.x0 + gp.x1) / 2;
      G.textAlign = x > (pos ? iw : W) - 80 ? "right" : x < (pos ? 0 : pad.l) + 40 ? "left" : "center";
      G.fillText(word(gp.n), x, pad.t - 4);
    });
  }
  /* the area under the line, then the line, coloured by how each stretch did */
  var ok = function(v){ return v != null && v >= 0; };
  /* each point's height; at 200 ms a point between two seconds sits on the
     straight line between them on screen, so the log band never bends it */
  var py = pts.map(function(v){ return ok(v) ? ys(v) : null; });
  if (real && sq.k === 1){
    var rl = real.slice(-m);
    for (var i0 = 0, prv = -1; i0 < m; i0++){
      if (rl[i0]){ prv = i0; continue; }
      if (py[i0] == null || prv < 0) continue;
      var nx = i0; while (nx < m && !rl[nx]) nx++;
      if (nx < m && py[nx] != null) py[i0] = py[prv] + (py[nx] - py[prv]) * (pos ? (pos[i0] - pos[prv]) / (pos[nx] - pos[prv]) : (i0 - prv) / (nx - prv));
    }
  }
  var PY = function(q){ return py[q]; };
  var base = H - (H - pad.t - ih) * a;
  G.beginPath(); var open = false, first = 0;
  for (var k = 0; k < m; k++){
    if (!ok(pts[k])){ if (open){ G.lineTo(X(k - 1), base); G.lineTo(X(first), base); G.closePath(); open = false; } continue; }
    if (!open){ G.moveTo(X(k), PY(k)); first = k; open = true; } else G.lineTo(X(k), PY(k));
  }
  if (open){ G.lineTo(X(m - 1), base); G.lineTo(X(first), base); G.closePath(); }
  if (SK.rough && window.rough){
    roughLine(cv, pts, xs, PY, base, ok, kind !== "fast", C.fast);
  } else {
    var fill = SK.fill[kind] || SK.fill.fast;
    if (fill === "none"){}
    else if (fill){ G.fillStyle = fill; G.fill(); }
    else { G.fillStyle = C.fast; G.globalAlpha = .1; G.fill(); G.globalAlpha = 1; }
    if (SK.brush) G.filter = "url(#brush)";
    G.lineJoin = SK.lnj; G.lineCap = SK.lnc;
    var pass = function(w, dy, col, blur, glowCol){
      G.lineWidth = w; G.shadowBlur = blur || 0; G.shadowColor = glowCol || "transparent"; G.shadowOffsetY = 0;
      ["fast", "slow", "bad"].forEach(function(kd){
        G.strokeStyle = col || C[kd]; if (blur && !glowCol) G.shadowColor = C[kd];
        G.beginPath();
        for (var q = 1; q < m; q++){
          if (!ok(pts[q]) || !ok(pts[q - 1])) continue;
          if (kindAt(q) !== kd) continue;
          G.moveTo(X(q - 1), PY(q - 1) + dy); G.lineTo(X(q), PY(q) + dy);
        }
        G.stroke();
      });
    };
    /* a second stroke under the line: engraved, or a broad wet pass of ink */
    if (SK.under) pass(SK.underW || SK.lnw, SK.underDy, SK.under);
    if (SK.shadow){ G.shadowColor = SK.shadow; G.shadowBlur = 1; G.shadowOffsetY = 1; }
    if (SK.glow){ pass(SK.lnw, 0, null, SK.glow * 2.8); pass(SK.lnw, 0, null, SK.glow); }
    else if (SK.shadow){
      G.lineWidth = SK.lnw;
      ["fast", "slow", "bad"].forEach(function(kd){
        G.strokeStyle = C[kd]; G.beginPath();
        for (var q = 1; q < m; q++){
          if (!ok(pts[q]) || !ok(pts[q - 1]) || kindAt(q) !== kd) continue;
          G.moveTo(X(q - 1), PY(q - 1)); G.lineTo(X(q), PY(q));
        }
        G.stroke();
      });
    }
    else pass(SK.lnw, 0);
    /* a lit tube: a white-hot core down the middle */
    if (SK.core) pass(Math.max(.8, SK.lnw * .4), 0, SK.core);
    G.shadowBlur = 0; G.shadowOffsetY = 0; G.shadowColor = "transparent"; G.filter = "none";
  }
  /* a lone reading between two gaps still shows */
  for (var r = 0; r < m; r++){
    if (ok(pts[r]) && !ok(pts[r - 1]) && !ok(pts[r + 1])){ G.fillStyle = C[lineKind(pts[r], hi)]; G.beginPath(); G.arc(X(r), PY(r), 1.6, 0, 7); G.fill(); }
  }
}
/* the sliding canvas over a chart's plot, made once per chart */
var FLOWAHEAD = 10;                      /* 200 ms steps drawn past the clock */
function flowCanvas(cv, l, w, h, ahead){
  var f = cv._fl;
  if (!f){
    var d = document.createElement("div"); d.className = "flowclip";
    var c = document.createElement("canvas"); d.appendChild(c); cv.parentNode.appendChild(d);
    f = cv._fl = {d:d, c:c};
  }
  var dpr = window.devicePixelRatio || 1, cw = w + ahead;
  /* on whole pixels, the fraction drawn into it, so it matches the chart under it exactly */
  var l0 = Math.floor(l); w += l - l0;
  f.d.style.display = ""; f.d.style.left = l0 + "px"; f.d.style.width = w + "px"; f.d.style.height = h + "px";
  f.c.style.width = cw + "px"; f.c.style.height = h + "px"; f.c.style.transform = "none";
  if (f.c.width !== Math.round(cw * dpr) || f.c.height !== Math.round(h * dpr)){ f.c.width = Math.round(cw * dpr); f.c.height = Math.round(h * dpr); }
  var g = f.c.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cw, h);
  return {g:g, c:f.c};
}
/* the Doodle skin: the reading as one sketched stroke, hatched under it while
   something is wrong. Each card keeps its own pen, so it never jitters */
function roughLine(cv, pts, xs, ys, base, ok, hatch, ink){
  var rc = rough.canvas(cv), seed = cv._seed || (cv._seed = 7 + Math.floor(Math.random() * 90));
  var runs = [], cur = null;
  for (var i = 0; i < pts.length; i++){
    if (!ok(pts[i])){ cur = null; continue; }
    if (!cur){ cur = []; runs.push(cur); }
    cur.push([xs(i), ys(i)]);
  }
  runs.forEach(function(r){
    if (r.length < 2) return;
    if (hatch) rc.polygon(r.concat([[r[r.length - 1][0], base], [r[0][0], base]]),
      {stroke:"none", fill:ink, fillStyle:"hachure", fillWeight:.7, hachureAngle:52, hachureGap:5.5, roughness:1.6, seed:seed + 4});
    rc.linearPath(r, {stroke:ink, strokeWidth:2.1, roughness:1.5, bowing:.8, seed:seed});
  });
}
/* the word under the number: what the line in view is doing, in words */
function trendWord(vals){
  var tail = vals.slice(-10), lost = 0, ok = [];
  tail.forEach(function(v){ if (v != null && v < 0) lost++; });
  if (lost >= 3) return "not answering";
  if (lost) return "missing replies";
  var gaps = 0;
  vals.forEach(function(v){ if (v != null && v >= 0) ok.push(v); else if (v != null) gaps++; });
  if (ok.length < 5) return "";
  if (gaps) return gaps === 1 ? "one reply lost" : gaps + " replies lost";
  var s = ok.slice().sort(function(x, y){ return x - y; }), q = function(f){ return s[Math.min(s.length - 1, Math.floor(s.length * f))]; };
  var med = q(0.5), recent = ok.slice(-5).sort(function(x, y){ return x - y; })[2];
  if (q(0.9) - q(0.1) > Math.max(8, med * 0.5)) return "spiky";
  if (recent > med * 1.25 && recent - med > 5) return "climbing";
  if (recent < med * 0.8 && med - recent > 5) return "easing off";
  return "steady";
}
/* On the board: the last minute, sliding left as each second lands. The
   canvas is drawn one step wider than the card and eased across, so the
   slide is the compositor's work, not a redraw a frame. */
/* On the board: the last minute, redrawn as each second lands. It does not
   slide: a chart that moves on its own every second pulls the eye away
   from a game (MOTION.md, never animated). */
function paintLine(e, k){
  var t = cfg[e.card.dataset.key]; if (!t) return;
  if (e.card.classList.contains("open")){
    /* flowing, readings land ahead of the clock: the next step's redraw takes them in */
    if (fast.flow && fast.key === e.card.dataset.key) return;
    return drawDetail(e.card.dataset.key);
  }
  var W = e.spark.clientWidth; if (!W || !e.spark.clientHeight) return;
  var cv = e.cv;
  cv.style.transition = "none"; cv.style.transform = "none"; cv.style.width = W + "px";
  if (e.burn) return;
  var mins = e.zoomM || cardMins(t.key), rv = null;
  if (e.revealAt){
    rv = (performance.now() - e.revealAt) / REVEAL;
    if (rv >= 1){ e.revealAt = 0; rv = null; } else rv = MO.curve("--ease-out")(Math.max(0, rv));
  }
  drawLine(cv, mins > 1 && e.long ? e.long : e.buf, t, {n:Math.round(mins * 60), reveal:rv});
}

/* ============ updating ============
   The engine asks the download site once, at startup. Everything here just
   reflects what it found. Nothing installs, restarts or nags on its own: it
   asks once per launch, and the About row is always there either way. */
var UPD = null, updOffered = false, restartOffered = false, notesOffered = false, failSaid = "";
var dlWas = "", dlRetrySaid = false;
var bootAt = Date.now();   /* let the dashboard arrive before he says anything */

function updSay(u){
  if (u.state === "downloading") return u.note || "Getting it, " + u.pct + "%";
  if (u.state === "installing") return "Restarting into version " + u.latest + "...";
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
  /* a quiet dot on About so there is a reason to open it */
  var sb = document.querySelector('.ri[data-a="about"]');
  if (sb){
    var dot = sb.querySelector(".newdot");
    if (waiting && !dot){ dot = document.createElement("i"); dot.className = "newdot"; sb.appendChild(dot); }
    else if (!waiting && dot) dot.remove();
  }
  if ($("ovAbout").classList.contains("show")) paintVerRow(u);
  /* just updated: a quiet item in the sidebar until the notes have been read */
  var fresh = !!u.fresh && !notesOffered;
  $("riNew").hidden = !fresh;
  if (fresh) $("riNewTxt").textContent = "What " + u.version + " changed.";
  /* the download is in the background, so a retry or a give-up is said out loud */
  var was = dlWas; dlWas = u.state;
  if (u.state === "downloading" && /^The connection dropped/.test(u.note || "") && !dlRetrySaid){
    dlRetrySaid = true;
    notify("The download dropped. Trying again.", "info", "What arrived so far is kept, so it carries on from there.", null, "download");
  }
  if (was === "downloading" && u.state === "error"){
    ask("The update did not download.", [{label:"Try Again", value:"go", go:true}, {label:"Later", value:"no"}], u.error)
      .then(function(v){ if (v === "go") startDownload(); });
  }
  if (u.state !== "downloading") dlRetrySaid = false;
  if (Date.now() - bootAt < 2500) return;
  if (!u.failed) failSaid = "";
  else if (u.failed !== failSaid) return sayFailed(u);
  if (u.newer && !u.hidden && !updOffered && u.state === "available") offerUpdate(u);
  if (u.state === "ready" && !restartOffered) offerRestart(u);
}

function paintVerRow(u){
  var r = $("verRow"); if (!r) return;
  var busy = u.state === "downloading" || u.state === "installing", ready = u.state === "ready";
  var btn = "";
  if (ready) btn = '<button class="btn new" id="vGo">Restart Into It</button>';
  else if (busy) btn = "";
  else if (u.newer) btn = '<button class="btn new" id="vGo">Get Version ' + esc(u.latest) + '</button>';
  else btn = '<button class="btn" id="vGo">Check Again</button>';
  /* the same shape as the card beside it: a label, a number, one line, one button */
  r.innerHTML = '<span class="splab">Your Version</span>' +
    '<div class="abval"><b>' + esc(u.version) + '</b><em class="' + (u.newer ? "up" : "") + '">' +
      (u.newer ? esc(u.latest) + " is out" : u.state === "error" ? "the check failed" : u.latest ? "the newest" : "not checked yet") + '</em></div>' +
    '<p>' + esc(updSay(u)) + (busy ? '<span class="verbar"><i style="width:' + u.pct + '%"></i></span>' : "") + '</p>' +
    '<div class="abact">' + btn + '</div>';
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
                "It downloads in the background. Carry on - nothing restarts until you say so.", "download");
}

/* asked once, at the top of the window. No banner, no modal. */
function offerUpdate(u){
  updOffered = true;
  ask("Version " + u.latest + " is out. Want it?",
         [{label:"Update Now", value:"go", go:true}, {label:"Skip This One", value:"skip"}],
         "You are on " + u.version + ". It is " + (u.size || "a small download") +
         " and it happens in the background - nothing restarts until you say so.",
         {label:"What Is New In " + u.latest, go:function(){ showNotes(u.latest); }})
    .then(function(v){
      if (v === "go") startDownload();
      else if (v === "skip") updApi("skip").then(function(){
        notifyConfirm("Skipped version " + u.latest + ".",
                      "It will not come up again. The next one after it will.", "download");
      });
      /* dismissed rather than answered: leave it, and ask again next launch */
    });
}
function offerRestart(u){
  restartOffered = true;
  ask("Version " + u.latest + " is ready. Restart into it?",
         [{label:"Restart Now", value:"go", go:true}, {label:"Later", value:"no"}],
         "It takes a couple of seconds. Nothing you have set up is touched.")
    .then(function(v){ if (v === "go") updApi("apply"); });
}
/* the swap did not happen: say why, once, and that this version still works */
function sayFailed(u){
  failSaid = u.failed;
  updOffered = restartOffered = true;
  ask("The update did not go through.", [{label:"OK", value:"ok", go:true}],
         u.failed + " Each step is written to update.log in the Nitpick folder in your app data.")
    .then(function(){ updApi("failseen"); });
}
function notesRead(){
  notesOffered = true; $("riNew").hidden = true;
  updApi("seen");
}

/* once a note has opened, it is scrolled to wholly in view, or to its head if it is taller than the view */
function showRel(sec){
  var mb = sec.closest(".mb"); if (!mb) return;
  var body = sec.querySelector(".relbody"), done = false;
  var go = function(){
    if (done) return; done = true;
    if (mb._fitScroll) mb._fitScroll();
    var r = sec.getBoundingClientRect(), v = mb.getBoundingClientRect(), pad = MO.px("--sp-16");
    var by = r.bottom > v.bottom - pad ? Math.min(r.bottom - v.bottom + pad, r.top - v.top - pad) : r.top < v.top ? r.top - v.top - pad : 0;
    if (by) mb.scrollBy({top:by, behavior:MO.still() ? "auto" : "smooth"});
  };
  body.addEventListener("transitionend", go, {once:true});
  setTimeout(go, MO.ms("--dur-quick") + 80);
}
function vnum(v){ return String(v || "").split(".").map(function(x){ return parseInt(x, 10) || 0; }); }
function vcmp(a, b){ var x = vnum(a), y = vnum(b); for (var i = 0; i < 3; i++){ if ((x[i]||0) !== (y[i]||0)) return (y[i]||0) - (x[i]||0); } return 0; }
/* Release notes have their own window. Each version opens and closes, and
   opening one closes whichever was open, so only one is ever open. */
function showNotes(ver){
  var box = $("nBody");
  /* the notes are on this PC: fetched first, the window opens with them in place */
  fetch("/notes.json").then(function(r){ return r.json(); }).then(function(d){
    showPanel("ovNotes");
    var rel = ((d && d.releases) || []).slice().sort(function(a, b){ return vcmp(a.v, b.v); });
    if (!rel.length){ box.innerHTML = '<p class="fnote">No notes here yet. They arrive with the next version.</p>'; return; }
    var want = ver || rel[0].v;
    box.innerHTML = '<div class="rels">' + rel.map(function(r){
      var mine = UPD && r.v === UPD.version, on = r.v === want;
      return '<section class="rel' + (on ? " open" : "") + '">' +
        '<button class="relhead" aria-expanded="' + (on ? "true" : "false") + '">' +
          '<b>' + esc(r.v) + '</b>' + (r.title ? '<span>' + esc(r.title) + '</span>' : '') +
          (mine ? '<em>Yours</em>' : '') + '<i class="chev">' + icon("chevronDown", 18) + '</i></button>' +
        '<div class="relbody"><div><ul>' + (r.items || []).map(function(x){ return '<li>' + esc(x) + '</li>'; }).join("") + '</ul></div></div>' +
        '</section>';
    }).join("") + '</div>';
    box.querySelectorAll(".relhead").forEach(function(h){
      h.addEventListener("click", function(){
        var sec = h.parentNode, on = !sec.classList.contains("open");
        box.querySelectorAll(".rel.open").forEach(function(o){ if (o !== sec){ o.classList.remove("open"); o.querySelector(".relhead").setAttribute("aria-expanded", "false"); } });
        sec.classList.toggle("open", on); h.setAttribute("aria-expanded", on ? "true" : "false");
        if (on) showRel(sec);
      });
    });
    var first = box.querySelector(".rel.open");
    if (first && ver) setTimeout(function(){ showRel(first); }, MO.ms("--dur-open"));
  }).catch(function(){
    box.innerHTML = '<p class="fnote">The notes could not be loaded.</p>';
    showPanel("ovNotes");
  });
}
/* About: who and what, over the line of your own connection. The line, the
   numbers and Nit's eyes are live for as long as About is open, and stop the
   moment it closes. */
var abLive = null;
function openAbout(){
  if (UPD) paintVerRow(UPD);
  fetch("/notes.json").then(function(r){ return r.json(); }).then(function(d){
    var n = ((d && d.releases) || []).length;
    $("abRels").textContent = n || " ";
  }).catch(function(){});
  paintAbNow();
  showPanel("ovAbout");
  startAbout();
}
/* the box whose line runs behind About: the liveliest one past the router */
function aboutBox(){
  var t = lastData && lastData.targets.filter(function(x){ return x.group !== "LOCAL" && x.history && x.history.some(function(v){ return v >= 0; }); })[0];
  return t || (lastData && lastData.targets[0]) || null;
}
function paintAbNow(){
  var d = lastData, n = d ? d.targets.length : 0, t = aboutBox();
  var secs = d ? (function(p){ return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : 0; })(String(d.runtime || "").split(":").map(Number)) : 0;
  var run = secs >= 3600 ? Math.floor(secs / 3600) + "h " + Math.floor(secs % 3600 / 60) + "m" : secs >= 60 ? Math.floor(secs / 60) + "m " + (secs % 60) + "s" : secs + "s";
  $("abNow").innerHTML = d ? '<div><b>' + n + '</b><span>' + (n === 1 ? "watch" : "watches") + ' on the board</span></div>' +
    '<div><b>' + run + '</b><span>running</span></div>' +
    '<div><b>' + (d.sample * n).toLocaleString() + '</b><span>checks so far</span></div>' +
    (t ? '<div><b style="color:' + (t.now == null ? "var(--dim)" : msInk(t.now)) + '">' + (t.now == null ? "--" : t.now + "ms") + '</b><span>' + esc(t.name) + ', now</span></div>' : '') : "";
}
function startAbout(){
  stopAbout();
  var eyes = NITEYES.run($("abEyes"), function(){ return cssVar("--logoInk"); }, {x:48, y:36});
  /* a click in the window is a blink, as on the website; its controls are only what they are */
  var blink = function(ev){ if (!(ev.target.closest && ev.target.closest("button,a,.cp,[data-copy]"))) eyes.blink(); };
  $("ovAbout").addEventListener("pointerdown", blink);
  /* the background scrolls with the page it belongs to */
  var mb = $("ovAbout").querySelector(".mb");
  if (mb && !mb._bg){ mb._bg = 1; mb.addEventListener("scroll", function(){ $("abBg").style.transform = "translate3d(0," + (-mb.scrollTop) + "px,0)"; }); }
  var raf = 0, at = performance.now(), seen = -1, vals = [];
  /* the line scrolls on: each new reading slides in over the second it takes */
  (function frame(now){
    var t = aboutBox();
    if (t && lastData && lastData.sample !== seen){ seen = lastData.sample; vals = t.history.slice(-61); at = now; paintAbNow(); }
    aboutLine(vals, t, MO.still() ? 1 : Math.min(1, (now - at) / 1000));
    raf = requestAnimationFrame(frame);
  })(at);
  abLive = {stop:function(){ eyes.stop(); cancelAnimationFrame(raf); $("ovAbout").removeEventListener("pointerdown", blink); }};
}
function stopAbout(){ if (abLive){ abLive.stop(); abLive = null; } }
/* ---- easter eggs ----
   A few small surprises hide in Nitpick. They have a page of their own in
   Settings: every one a slot, and a locked slot gives only a riddle that
   points at it, never the answer. Found, it says what it is and how to do it
   again. What was found is kept with the rest of the app's settings, so an
   update or a reinstall keeps it. */
var EGGS = [
  {id:"poster", name:"Poster View", glyph:"image",
   hint:"Knock three times on nothing, and the picture behind it all steps forward.",
   what:"Every watch steps aside, so the whole picture behind the board shows.",
   how:"Click three times quickly on an empty part of the board, in any character. Click the watches, or double click the picture, to bring everything back."},
  {id:"startle", name:"Startle Nit", glyph:"bolt",
   hint:"Where the makers sign their names, someone is watching. Wave too fast and see who flinches.",
   what:"Nit's frown softens and his eyes open wide, as if you made him jump.",
   how:"Open About and flick the pointer quickly back and forth across the window."},
  {id:"wander", name:"Nit's Mind Wanders", glyph:"eye",
   hint:"In the same place, be still as a stone. Even the watcher grows bored of watching.",
   what:"Left alone, Nit stops watching the pointer and looks around by himself.",
   how:"Open About and keep the pointer perfectly still for a few seconds."}
];
var eggsGot = {};
try { eggsGot = JSON.parse(localStorage.getItem("nit.eggs") || "{}") || {}; } catch(e){ eggsGot = {}; }
function eggCount(){ return EGGS.filter(function(g){ return eggsGot[g.id]; }).length; }
function eggFound(id){
  if (eggsGot[id] || !EGGS.some(function(g){ return g.id === id; })) return;
  eggsGot[id] = Date.now();
  try { localStorage.setItem("nit.eggs", JSON.stringify(eggsGot)); } catch(e){}
  var g = EGGS.filter(function(x){ return x.id === id; })[0];
  notify("You found an easter egg: " + g.name + ".", "good", eggCount() + " of " + EGGS.length + " found. They are all in Settings, under Easter eggs.", "egg", "sparkle");
  if (topPanel() === "ovSet" && setPageId === "eggs") paintEggs(id);
}
/* every slot, numbered, found or locked, as a grid that holds twenty as well
   as three; the one picked says what it is, or gives its riddle */
var egPick = null;
function paintEggs(fresh){
  var n = eggCount();
  $("egCount").innerHTML = '<b>' + n + '</b><span>of ' + EGGS.length + ' found</span>';
  $("egSteps").innerHTML = EGGS.map(function(g){ return '<i' + (eggsGot[g.id] ? ' class="on"' : '') + '></i>'; }).join("");
  if (fresh) egPick = fresh;
  if (!egPick || !EGGS.some(function(g){ return g.id === egPick; }))
    egPick = (EGGS.filter(function(g){ return !eggsGot[g.id]; })[0] || EGGS[0]).id;
  $("egList").innerHTML = EGGS.map(function(g, i){
    var at = eggsGot[g.id], num = (i < 9 ? "0" : "") + (i + 1);
    return '<li><button class="egg' + (at ? "" : " locked") + (g.id === egPick ? " on" : "") + '" data-id="' + g.id + '" aria-pressed="' + (g.id === egPick) + '">' +
      '<span class="egno">' + num + '</span><span class="egic">' + icon(at ? g.glyph : "lock", 20) + '</span>' +
      '<b>' + (at ? esc(g.name) : "Locked") + '</b></button></li>';
  }).join("");
  $("egList").querySelectorAll(".egg").forEach(function(b){
    b.addEventListener("click", function(){ egPick = b.dataset.id; paintEggs(); sfx("select"); });
  });
  var g = EGGS.filter(function(x){ return x.id === egPick; })[0], at = eggsGot[g.id], i = EGGS.indexOf(g);
  $("egSel").className = "egsel" + (at ? "" : " locked");
  $("egSel").innerHTML = '<span class="egic">' + icon(at ? g.glyph : "lock", 24) + '</span>' +
    '<span class="splab">Number ' + (i + 1) + (at ? ", found " + new Date(at).toLocaleDateString(undefined, {day:"numeric", month:"long", year:"numeric"}) : ", not found yet") + '</span>' +
    (at ? '<b>' + esc(g.name) + '</b><p>' + esc(g.what) + '</p><p class="eghow"><span>How to do it again</span>' + esc(g.how) + '</p>'
        : '<b>A Riddle</b><p class="eghint">' + esc(g.hint) + '</p>');
  $("egReset").hidden = !n;
  var li = fresh && $("egList").querySelector('[data-id="' + fresh + '"]');
  if (li && !MO.still()) li.animate([{opacity:0, transform:"scale(" + MO.tok("--press") + ")"}, {opacity:1, transform:"none"}],
                                    {duration:MO.ms("--dur-enter"), easing:MO.tok("--ease-out")});
}
/* every egg back to unfound, as a new user has them, and nothing else */
$("egReset").addEventListener("click", function(){
  ask("Start the hunt again?", [{label:"Lock Every Egg", value:true, go:true}, {label:"Keep Them", value:false}],
      "Every easter egg goes back to locked, with its riddle. Nothing else in Nitpick changes.").then(function(yes){
    if (!yes) return;
    eggsGot = {}; egPick = null;
    try { localStorage.setItem("nit.eggs", "{}"); } catch(e){}
    paintEggs(); sfx("toggle-off");
  });
});
/* the two of them that are Nit's own, watched for while About is in front */
(function(){
  var last = 0, quick = 0, lx = 0, ly = 0;
  document.addEventListener("pointermove", function(e){
    last = performance.now();
    if (topPanel() !== "ovAbout"){ quick = 0; return; }
    var v = Math.hypot(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY;
    quick = v >= 40 ? quick + 1 : Math.max(0, quick - 1);
    if (quick >= 6) eggFound("startle");
  }, {passive:true});
  setInterval(function(){
    if (topPanel() === "ovAbout" && !document.hidden && last && performance.now() - last > 5500) eggFound("wander");
  }, 1000);
})();
function aboutLine(vals, t, k){
  var cv = $("abLine"), box = cv.parentNode, hero = document.querySelector(".abhero");
  /* the band ends at the hero's foot, and the line keeps to the strip left for it there */
  var foot = Math.round(hero.getBoundingClientRect().bottom - box.parentNode.getBoundingClientRect().top);
  if (foot > 0 && Math.abs(box.offsetHeight - foot) > 1) box.style.height = foot + "px";
  var W = box.clientWidth, H = box.clientHeight, strip = MO.px("--sp-64") + MO.px("--sp-8");
  if (!W || !H) return;
  var dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)){ cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + "px"; cv.style.height = H + "px"; }
  var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  if (!t || vals.length < 3) return;
  var S = chartScale(vals, t.highMs), n = 59, step = W / (n - 1);
  /* drawn one step wider than the window and slid left as the second passes */
  var xs = function(i){ return (i - (vals.length - 1 - n)) * step - k * step; }, ys = function(v){ return H - MO.px("--sp-8") - scaleY(S, v) * (strip - MO.px("--sp-16")); };
  g.beginPath(); var on = false, first = -1;
  vals.forEach(function(v, i){ if (v < 0){ on = false; return; } if (on) g.lineTo(xs(i), ys(v)); else { g.moveTo(xs(i), ys(v)); on = true; if (first < 0) first = i; } });
  var SK = skinChart();
  g.strokeStyle = cssVar("--fast"); g.globalAlpha = .55; g.lineWidth = Math.max(1.75, SK.lnw); g.lineJoin = SK.lnj;
  if (SK.glow){ g.shadowBlur = SK.glow * 2; g.shadowColor = cssVar("--fast"); }
  g.stroke(); g.shadowBlur = 0; g.shadowColor = "transparent";
  g.lineTo(xs(vals.length - 1), H); g.lineTo(xs(first), H); g.closePath();
  g.fillStyle = cssVar("--fast"); g.globalAlpha = .07; g.fill(); g.globalAlpha = 1;
}

/* ---- everything ever added ----
   Each box that appears on the board is remembered here, so one removed and
   forgotten can be found and added again. Kept on this PC only. */
var ADDED = [];
try { ADDED = JSON.parse(localStorage.getItem("nit.added") || "[]") || []; } catch(e){ ADDED = []; }
function rememberAdded(targets){
  var have = {}, changed = false;
  ADDED.forEach(function(a){ have[a.key] = a; });
  targets.forEach(function(t){
    var a = have[t.key];
    if (!a){ ADDED.unshift({key:t.key, name:t.name, host:t.host, group:t.group, highMs:t.highMs, probe:t.probe, port:t.port, dyn:t.dyn || "", at:Date.now()}); changed = true; }
    else if (a.name !== t.name || (t.host && a.host !== t.host)){ a.name = t.name; if (t.host) a.host = t.host; changed = true; }
  });
  if (changed){ ADDED = ADDED.slice(0, 300); try { localStorage.setItem("nit.added", JSON.stringify(ADDED)); } catch(e){} if (addPane === "history") renderHistory(); }
}
var booted = false;
function render(d){
  lastData = d;
  rememberAdded(d.targets);
  if (!booted){ booted = true; if (needWelcome(d)) openWelcome(false); else revealBoard(); }
  var key = d.targets.map(function(t){ return t.key; }).join("|");
  cfg = {}; d.targets.forEach(function(t){ cfg[t.key] = t; });
  if (slowHold && cfg[slowHold.key]){
    if (cfg[slowHold.key].highMs === slowHold.v || Date.now() > slowHold.until) slowHold = null;
    else cfg[slowHold.key].highMs = slowHold.v;
  }
  dropSettled();
  if (!built || key !== order.join("|")){
    /* only the order differs, and the board's own is newer than this answer
       (a drop still being saved), or a card is in the hand: keep the board as it is */
    var keys = d.targets.map(function(t){ return t.key; });
    var reorder = built && keys.slice().sort().join(" ") === order.slice().sort().join(" ");
    if (!carrying && !(reorder && (d._at || 0) < orderSavedAt)){ order = keys; build(d.targets); }
  }

  if (waitingResume && !d.paused && d.sample > resumeFrom){ waitingResume = false; uiPaused = false; }
  var showPaused = uiPaused || d.paused;

  var rt = runFor(d.runtime), rl = $("runtime").textContent.length;
  $("runtime").textContent = rt;
  if (rt.length !== rl) hdrFit();
  $("upd").textContent = new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",second:"2-digit"});
  var lk = d.link || {};
  var lt = lk.type ? lk.type + (lk.type !== "Cable" && lk.signal >= 0 ? ", signal " + lk.signal + "%" : "") + (lk.vpn ? ", through a VPN" : "") : "-";
  if ($("linkTxt").textContent !== lt){ $("linkTxt").textContent = lt; hdrFit(); }
  $("sessTxt").textContent = d.session && d.session.active && d.session.game ? ("Playing " + d.session.game) : "";
  paintPause(showPaused);
  queueEvents(d.events);
  if (showPaused) return;


  watchFrameState(d.frames);
  if (d.update) paintUpdate(d.update);

  d.targets.forEach(function(t){
    var e = els[t.key]; if (!e || e.burn) return;
    var k = statusKind(t.status);
    setCardClass(e.card, "card s-" + t.status.toLowerCase() + " k-" + k + (boxAlerts(t.key) ? "" : " quiet"));
    e.nm.textContent = t.name; e.ip.textContent = t.host; e.grp.textContent = t.group;
    e.ip.title = t.host; e.nm.title = t.name;
    e.nm.dataset.lead = "What this watch keeps an eye on.";
    e.nm.dataset.tip = describeTarget(t);
    e.pr.textContent = t.probe === "tcp" ? ("TCP " + t.port) : "PING";
    e.badge.lastChild.textContent = STATUSWORD[t.status] || t.status;
    e.now.textContent = (t.now === null) ? "--" : msNum(t.now);
    var cm = cardMins(t.key);
    e.trend.textContent = trendWord(detailKey === t.key && detailHist ? detailHist.slice(-Math.round(detailMins * 60))
                                    : cm > 1 && e.long ? e.long.slice(-Math.round(cm * 60)) : t.history);
    e.avg.textContent = t.min < 0 ? "--" : msNum(t.avg) + "ms"; e.min.textContent = msTxt(t.min); e.p95.textContent = msTxt(t.p95);
    e.jit.textContent = t.jitter + "ms"; e.loss.textContent = t.loss60 + "%"; e.spk.textContent = t.spikes10;
    e.loss.className = "loss " + (t.loss60 >= 20 ? "bad" : t.loss60 > 0 ? "warn" : "");
    e.spk.className = "spk " + (t.spikes10 >= 10 ? "bad" : t.spikes10 > 0 ? "warn" : "");
    e.max.textContent = msTxt(t.max); e.p99.textContent = msTxt(t.p99);
    e.lossh.textContent = t.lossHour + "%"; e.tmo.textContent = t.timeouts;
    e.lossh.className = "lossh " + (t.lossHour >= 2 ? "bad" : t.lossHour > 0 ? "warn" : "");
    /* t.n counts this card's settled probes; a slow reply settles late but in order */
    var h = t.history, k2 = t.n - e.lastSample;
    if (cm > 1 && detailKey !== t.key && (!e.long || e.lastSample < 0 || k2 < 0 || k2 > 10)) fetchLong(e, t.key);
    if (e.lastSample < 0 || k2 < 0 || k2 > 10 || h.length < k2){ e.buf = h.slice(); paintLine(e, 0); }
    else if (k2 > 0){
      var fresh2 = h.slice(h.length - k2);
      e.buf = e.buf.concat(fresh2).slice(-(SLOTS + 10));
      if (e.long) e.long = e.long.concat(fresh2).slice(-14400);
      if (detailKey === t.key && detailHist){
        var dk = t.n - detailN;
        if (dk > 0 && dk <= h.length){ detailHist = detailHist.concat(h.slice(h.length - dk)).slice(-14400); detailN = t.n; }
      }
      paintLine(e, k2);
    }
    e.lastSample = t.n;
  });

  renderTab(d);
  if ($("ovWatches").classList.contains("show")) paintWatches();
  if (detailKey) refreshDetailStats();
  if (toolMode === CONNTITLE && d.conns && d.conns.updated) renderConns(d.conns);
}

/* "01:05:09" from the engine, as a person would say it */
function runFor(hms){
  var p = String(hms || "").split(":").map(Number);
  if (p.length !== 3 || p.some(isNaN)) return hms || "-";
  if (p[0]) return p[0] + "h " + p[1] + "m";
  if (p[1]) return p[1] + "m";
  return p[2] + "s";
}
/* narrow, the header drops what it must, in order, rather than cut anything */
function hdrFit(){
  var h = document.querySelector(".app header"), end = h.querySelector(".hend");
  /* hidden, there is nothing to measure; layout sizes, so a board scaled behind a window measures the same */
  if (!h.clientWidth) return;
  var over = function(){ return end.offsetLeft + end.offsetWidth - h.offsetLeft > h.clientWidth - parseFloat(getComputedStyle(h).paddingRight) + 0.5; };
  h.classList.remove("fit1", "fit2", "fit3", "fit4");
  for (var i = 1; i <= 4 && over(); i++) h.classList.add("fit" + i);
}
try { new ResizeObserver(function(){ hdrFit(); }).observe(document.querySelector(".app header")); } catch(e){}
/* the words are measured again once their own face has arrived */
try { document.fonts.addEventListener("loadingdone", hdrFit); document.fonts.ready.then(hdrFit); } catch(e){}
function iconLabel(btn, label){ btn.title = label; btn.setAttribute("aria-label", label); }
function paintPause(p){
  var btn = $("bPause");
  btn.disabled = !!waitingResume;
  var want = p ? "play" : "pause";
  if (btn.dataset.ic !== want){ btn.dataset.ic = want; btn.innerHTML = icon(want); }
  btn.className = "hicon" + (p ? " warn" : "");
  iconLabel(btn, waitingResume ? "Resuming..." : p ? "Resume testing" : "Pause testing");
  document.body.classList.toggle("paused", !!p);
}
function clickPause(){
  if (waitingResume) return;
  if (uiPaused){
    waitingResume = true; resumeFrom = lastData ? lastData.sample : 0; paintPause(true);
    api("/control", {action:"resume"}).then(function(){ setTimeout(tick, 250); });
  } else { uiPaused = true; paintPause(true); api("/control", {action:"pause"}); }
  sfx(uiPaused && !waitingResume ? "toggle-off" : "toggle-on");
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
/* what each check is and when to look at it, in plain words, at the head of its page */
var TABWHY = {
  dns:"Your PC looks up every name, like steampowered.com, in an address book. This checks the book is telling the truth by racing it against four others. Look here when a game will not connect at all.",
  relays:"Valve carries game traffic over a network of its own relays. This is your ping to every one of them, best first. Look here when matches feel laggy and you want to know which route is closest.",
  steam:"Asks Steam's own services directly whether they answer you. A refusal or a block page means something between you and Steam is stopping you. Look here when Steam will not log in or load.",
  path:"Every router between your PC and a watch, each checked once a second. The first one that starts losing checks is where the trouble lives: your home, your provider, or further out.",
  spikes:"Averages hide the bad moments you actually feel. This is the worst of each watch: how slow its slowest replies get, how often it spikes and how much it loses.",
  frames:"How steadily your game draws its frames, read from Windows' own frame events. Look here when the game stutters but the ping looks fine.",
  rig:"Your PC itself, checked for the usual causes of stutter: memory speed, overlays, power plan, shader cache and free space. Each row says how to fix it yourself.",
  link:"How this PC reaches your router: Wi-Fi or cable, how fast that link is, the signal, and whether a VPN is in the way. Wi-Fi is the most common cause of random spikes."
};
/* a page's head: what this check is and how it is doing, then what it sees right now */
function thead(glyph, title, sub, right){
  var b = $("tabs").querySelector('[data-t="' + tab + '"]'), name = b ? b.dataset.label : "";
  return '<div class="hph"><span class="hpic">' + ico(glyph, 24) + '</span><div class="hptx"><b>' + esc(name) + '</b><p>' + esc(TABWHY[tab] || "") + '</p></div>' +
    '<div class="tright">' + tabState() + (right || '') + '</div></div>' +
    '<div class="hnow">' + (title ? '<b>' + title + '</b>' : '') + (sub ? '<span>' + sub + '</span>' : '') + '</div>';
}
/* one row of a tab: a mark, a name and its number on the first line, a line
   about it under that, and a bar if it has one. Rows stretch to fill the
   column's height, and the column scrolls only once they reach their least. */
function nrow(o){
  return '<div class="nrow' + (o.hot ? " hot" : "") + '"' + (o.click ? ' onclick="' + o.click + '"' : '') + '>' + (o.lvl ? mark(o.lvl) : '') +
    '<div class="nb"><div class="n1"><span class="nn">' + o.name + '</span>' + (o.val != null ? '<span class="nv"' + (o.ink ? ' style="color:' + o.ink + '"' : '') + '>' + o.val + '</span>' : '') + '</div>' +
    (o.sub ? '<div class="n2"' + (o.subInk ? ' style="color:' + o.subInk + '"' : '') + '>' + o.sub + '</div>' : '') +
    (o.extra || '') + (o.meter || '') + '</div>' + (o.act || '') + '</div>';
}
/* something on its way: what it is doing, in words */
function nlist(rows, fill, cls){ return '<div class="nlist' + (fill === false ? "" : " fill") + (cls ? " " + cls : "") + '">' + rows.join("") + '</div>'; }
function nsec(t){ return '<div class="nsec">' + t + '</div>'; }
function tempty(glyph, title, text){
  return '<div class="tempty">' + ico(glyph, 32) + '<b>' + title + '</b><p>' + text + '</p></div>';
}
/* a placeholder in the shape of the list that is coming: the same rows, with
   a meter where the real ones carry one, and a button where they have one */
function skRows(n, o){
  o = o || {};
  var h = '';
  for (var i = 0; i < n; i++) h += '<div class="nrow"><span class="mark idle"></span><div class="nb"><div class="n1"><span class="nn"><span class="sk skt" style="width:' + (45 + (i * 17) % 35) + '%"></span></span>' +
    (o.val ? '<span class="nv"><span class="sk skt" style="width:3em"></span></span>' : '') + '</div>' +
    '<div class="n2"><span class="sk skt" style="width:' + (25 + (i * 11) % 30) + '%"></span></div>' + (o.meter ? meter(0, "", true) : '') + '</div>' +
    (o.act ? '<span class="nadd sk-btn"></span>' : '') + '</div>';
  return '<div class="nlist fill">' + h + '</div>';
}
/* the verdict's place, at the foot where the real one will stand */
function skVerdict(top){ return '<div class="tverd' + (top ? " top" : "") + '">' + ico(GLYPH.dots, 16) + '<div><span class="sk skt" style="width:28em"></span>' + (top ? '<br><span class="sk skt" style="width:16em"></span>' : '') + '</div></div>'; }

/* "1 Gbps", "866.7 Mbps", "1000baseT" -> megabits a second, or 0 */
function linkMbps(t){
  var m = String(t || "").match(/([\d.]+)\s*(G|M)/i) || String(t || "").match(/(\d+)base/i);
  if (!m) return 0;
  return parseFloat(m[1]) * (m[2] && m[2].toUpperCase() === "G" ? 1000 : 1);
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

/* each tab's own state, in words, so the dot never has to be learned */
var TABSAYS = {ok:"All fine", warn:"Worth a look", bad:"Something is wrong", idle:"Not measured yet"};
var TABGLYPH = {dns:"globe", relays:"relay", steam:"lock", path:"route", spikes:"spike", frames:"frame", rig:"chip", link:"cable"};
function tabLabel(b, s2){
  var g = b.dataset.t === "link" && lastData && lastData.link && lastData.link.type === "Wi-Fi" ? "wifi" : TABGLYPH[b.dataset.t];
  return '<span class="tic">' + ico(GLYPH[g], 20) + '<i class="tdot ' + s2.level + '"></i></span><span class="tlab">' + esc(b.dataset.label) + '</span>' +
    '<em class="tcount ' + s2.level + '">' + (s2.n ? s2.n : "") + '</em>';
}
/* the same dot, with its meaning written beside it, at the head of the open tab */
function tabState(){
  var s2 = tabSt[tab] || {level:"idle", n:0};
  return '<span class="tstate ' + s2.level + '"><i class="tdot ' + s2.level + '"></i>' + TABSAYS[s2.level] +
    (s2.n ? " \u00b7 " + s2.n + (s2.n === 1 ? " thing" : " things") : "") + '</span>';
}
var tabSt = {};
function renderTab(d){
  var st = tabSt = tabStates(d);
  Array.prototype.forEach.call($("tabs").querySelectorAll(":scope > button[data-t]"), function(b){
    var s2 = st[b.dataset.t] || {level:"idle", n:0}, h = tabLabel(b, s2);
    if (b.dataset.h !== h){ b.dataset.h = h; b.innerHTML = h; b.title = b.dataset.label + ": " + TABSAYS[s2.level].toLowerCase(); }
    b.classList.toggle("on", b.dataset.t === tab);
  });
  /* the pages are drawn only while the window is open */
  if (!$("ovHood").classList.contains("show")) return;
  var b = $("tabbody"), html = "";

  if (tab === "dns"){
    var cur = d.dns.current || [], seen = (d.dns.seen || []).filter(function(o){ return cur.indexOf(o.ip) < 0; });
    html = thead(GLYPH.globe, esc(d.dns.host), cur.length ? "Your address book points it at " + cur.length + " address" + (cur.length > 1 ? "es" : "") + " right now." : "Your address book did not answer for it.");
    html += '<div class="hcols"><div>' + nsec("What Your Address Book Says") +
      '<div class="chipset">' + (cur.length ? '<div class="chips">' + cur.map(function(ip){ return '<div class="chip copy cp">' + esc(ip) + '</div>'; }).join("") + '</div>'
                                                   : '<div class="chips"><div class="chip bad">no answer</div></div>') +
      (seen.length ? '<span class="chiplab">Seen before</span><div class="chips">' + seen.map(function(o){ return '<div class="chip copy cp">' + esc(o.ip) + '</div>'; }).join("") + '</div>' : '') + '</div></div><div>';
    var rows = (d.dnsRace && d.dnsRace.rows) || [];
    html += nsec("Five Address Books, Raced");
    if (!rows.length) html += skRows(5, {val:true, meter:true}) + '</div></div>' + skVerdict();
    else {
      var slow = 8; rows.forEach(function(r){ if (r.ok && r.ms > slow) slow = r.ms; });
      var norm = function(x){ return (x || "").split(/\s*,\s*/).sort().join(","); };
      var agree = {}; rows.forEach(function(r){ if (r.ok) agree[norm(r.ips)] = (agree[norm(r.ips)] || 0) + 1; });
      var top = ""; Object.keys(agree).forEach(function(k){ if (!top || agree[k] > agree[top]) top = k; });
      html += nlist(rows.map(function(r){
        var odd = r.ok && top && norm(r.ips) !== top;
        var lvl = !r.ok ? "bad" : odd ? "warn" : "ok";
        return nrow({lvl:lvl, name:esc(r.name), val:r.ok ? r.ms + "ms" : "fail", ink:r.ok ? msInk(r.ms) : "var(--badInk)",
          sub:addrs(r.server || "") + (r.server ? " · " : "") + (!r.ok ? "no answer" : odd ? "a different answer" : "the same answer"),
          subInk:!r.ok ? "var(--badInk)" : odd ? "var(--slowInk)" : "",
          meter:r.ok ? meter((r.ms / slow) * 100, msFill(r.ms), true) : ""});
      })) + '</div></div>';
      html += d.dnsRace.disagree
        ? verdict("bad", "They do not agree. One of them is being tampered with, or is out of date. Prefer the one whose addresses you can actually reach.")
        : verdict("ok", "All five agree on the same addresses, so nothing is being tampered with.");
    }
  }

  else if (tab === "relays"){
    var rl = d.relays || {}, best = rl.best || [];
    html = thead(GLYPH.relay, "",
      rl.status === "scanning" ? ("Measuring " + rl.scanned + " of " + rl.total + "...") : rl.updated ? ("Your ping to each of Valve's relays, measured at " + esc(rl.updated) + ".") : "Your ping to each of Valve's relays.",
      '<button class="minibtn" onclick="rescanRelays(this)">Rescan</button>');
    if (rl.status === "scanning" || !best.length) html += skRows(Math.min(rl.total || 20, best.length || 20), {val:true, meter:true, act:true}) + skVerdict();
    else {
      var worst = 20; best.forEach(function(r){ if (r.ms > worst) worst = r.ms; });
      html += nlist(best.map(function(r, i){
        return nrow({lvl:r.ms < 0 ? "bad" : r.ms < 120 ? "ok" : r.ms < 260 ? "warn" : "bad", name:esc(r.desc),
          val:r.ms < 0 ? "--" : r.ms + "ms", ink:msInk(r.ms), sub:i === 0 ? "The best route for you" : esc(r.code || ""),
          meter:r.ms < 0 ? "" : meter((r.ms / worst) * 100, msFill(r.ms), true),
          act:'<button class="nadd" title="Watch this relay on the board" aria-label="Watch ' + esc(r.desc) + '" onclick="addRelay(\'' + esc(r.code) + '\',\'' + esc(r.ip) + '\')">' + icon("add", 16) + '</button>'});
      }));
      html += verdict(best[0] && best[0].ms >= 0 && best[0].ms < 120 ? "ok" : "warn",
        "Your game traffic rides this network. The top one is the route Steam should be picking for you: " +
        esc(best[0] ? best[0].desc : "") + ", " + (best[0] && best[0].ms >= 0 ? best[0].ms + "ms" : "no answer") + ".");
    }
  }

  else if (tab === "steam"){
    var bl = d.blocks || {}, rws = bl.rows || [];
    if (!rws.length) html = thead(GLYPH.lock, "", "Asking Steam whether it answers you.") + skRows(4, {val:true}) + skVerdict();
    else {
      var okN = 0;
      rws.forEach(function(r){ if (r.state === "ok") okN++; });
      html = thead(GLYPH.lock, "", okN + " of " + rws.length + " answer normally.");
      var M = {ok:["Answers normally", "ok"], forbidden:["You are being blocked", "bad"], filtered:["Something sent a block page instead", "bad"],
               unreachable:["No answer at all", "bad"], error:["It answered with a problem", "warn"]};
      html += nlist(rws.map(function(r){
        var v = M[r.state] || [r.state, "warn"];
        return nrow({lvl:v[1], name:esc(r.name), val:r.ms >= 0 ? r.ms + "ms" : "-", ink:r.ms >= 0 ? msInk(r.ms) : "var(--dim)",
          sub:esc(v[0]), subInk:v[1] === "ok" ? "" : v[1] === "bad" ? "var(--badInk)" : "var(--slowInk)"});
      }));
      html += verdict(okN === rws.length ? "ok" : "bad", esc(bl.verdict));
    }
  }

  else if (tab === "path"){
    var pp = d.path || {};
    if (!pp.host) html = thead(GLYPH.route, "", "Nothing is being followed right now.") +
      tempty(GLYPH.route, "Follow The Route To Any Watch", "Open a watch and press Watch each step live. Every router between you and it shows here, checked once a second. The first one that starts losing checks is where the trouble is.");
    else if (pp.status === "discovering")
      html = thead(GLYPH.route, esc(cfgName(pp.host)), "Finding the routers on the way... " + (pp.hops ? pp.hops.length : 0) + " found") + skVerdict(true) + routeHops(10, true);
    else html = thead(GLYPH.route, esc(cfgName(pp.host)), (pp.hops || []).length + " steps, each checked once a second") + renderPath(pp, true);
  }

  else if (tab === "spikes"){
    html = thead(GLYPH.spike, "", "Every watch, measured over the last ten minutes and the last hour.");
    var worstP = 20;
    d.targets.forEach(function(t){ if (t.p99 > worstP) worstP = t.p99; });
    var cell = function(v, ink){ return '<span class="hv"' + (ink ? ' style="color:' + ink + '"' : '') + '>' + v + '</span>'; };
    html += '<div class="htable spk"><div class="hth"><span></span><span>Watch</span><span>95% Under</span><span>99% Under</span><span>Spikes, 10 Min</span><span>Lost, 1 Hour</span><span>Its Worst, Against The Others</span></div>' +
      d.targets.map(function(t){
        var lvl = t.lossHour >= 2 ? "bad" : (t.spikes10 >= 10 || t.p99 > t.highMs) ? "warn" : "ok";
        return '<div class="htr">' + mark(lvl) + '<span class="nn">' + esc(t.name) + '</span>' + cell(msTxt(t.p95)) +
          cell(msTxt(t.p99), msInk(t.p99 < 0 ? -1 : t.p99)) +
          cell(t.spikes10, t.spikes10 >= 10 ? "var(--badInk)" : t.spikes10 > 0 ? "var(--slowInk)" : "") +
          cell(t.lossHour + "%", t.lossHour >= 2 ? "var(--badInk)" : t.lossHour > 0 ? "var(--slowInk)" : "") +
          meter(t.p99 > 0 ? (t.p99 / worstP) * 100 : 2, msFill(t.p99 < 0 ? -1 : t.p99), true) + '</div>';
      }).join("") + '</div>';
    html += verdict("idle", "95% under means 95 of every 100 replies were faster than that; the other 5 are the ones you feel. A spike is a reply more than twice that watch's own normal.");
  }

  else if (tab === "rig"){
    var rg = d.rig || {}, ck = rg.checks || [];
    var bad = 0, warn = 0;
    ck.forEach(function(k){ if (k.state === "bad") bad++; else if (k.state === "warn") warn++; });
    html = thead(GLYPH.chip, "", rg.updated ? ("The usual causes of stutter, checked at " + esc(rg.updated) + ".") : "The usual causes of stutter.",
      '<button class="minibtn" onclick="rescanRig(this)">Rescan</button>');
    if (!ck.length) html += '<div class="tiles">' + ["Checked", "Problems", "Worth A Look"].map(function(x){ return '<div class="tile"><span>' + x + '</span><b><span class="sk skt" style="width:1em"></span></b></div>'; }).join("") + '</div>' +
      skRows(2, {val:true}) + skVerdict();
    else {
      html += '<div class="tiles">' +
        '<div class="tile"><span>Checked</span><b>' + ck.length + '</b></div>' +
        '<div class="tile"><span>Problems</span><b style="color:' + (bad ? "var(--badInk)" : "var(--mute)") + '">' + bad + '</b></div>' +
        '<div class="tile"><span>Worth A Look</span><b style="color:' + (warn ? "var(--slowInk)" : "var(--mute)") + '">' + warn + '</b></div></div>';
      html += nlist(ck.map(function(k, idx){
        var lvl = k.state === "bad" ? "bad" : k.state === "warn" ? "warn" : "ok";
        var word = k.state === "bad" ? "Problem" : k.state === "warn" ? "Worth a look" : "Fine";
        return nrow({lvl:lvl, hot:true, click:"openRig(" + idx + ")", name:esc(titleCase(k.name)), sub:esc(k.value),
          val:word + (k.fix && k.fix.length ? ' ' + ico(GLYPH.arrow, 12) : ''), ink:lvl === "ok" ? "var(--dim)" : lvl === "bad" ? "var(--badInk)" : "var(--slowInk)"});
      }));
      html += verdict(bad ? "bad" : warn ? "warn" : "ok",
        bad || warn ? "Click any row for the reason and the exact steps. Nothing is changed for you."
                    : "Nothing here is causing stutter. Click any row to see what was checked.");
    }
  }

  else if (tab === "link"){
    var l = d.link || {};
    if (!l.type) html = thead(GLYPH.cable, "", "Reading how this PC is connected.") + skRows(4, {val:true}) + skVerdict();
    else {
      var wifi = l.type === "Wi-Fi", sig = l.signal, mb = linkMbps(l.speed), rowsL = [];
      var row = function(lvl, label, value, say){ return nrow({lvl:lvl, name:label, val:value, sub:say}); };
      html = thead(wifi ? GLYPH.wifi : GLYPH.cable, wifi ? "Wi-Fi" : "Cable", esc(wifi && l.ssid ? l.ssid : l.name || ""));
      if (wifi && sig >= 0)
        rowsL.push(row(sig < 60 ? "bad" : sig < 75 ? "warn" : "ok", "Signal", sig + "%",
          sig < 60 ? "Weak. Expect spikes and lost checks." : sig < 75 ? "Patchy. Fine most of the time, spiky some of it." : "Strong."));
      if (wifi && l.band)
        rowsL.push(row(/^2/.test(l.band) ? "warn" : "ok", "Band", esc(l.band),
          /^2/.test(l.band) ? "Reaches further, but crowded: neighbours' Wi-Fi shares it." : "The faster, less crowded one."));
      if (l.speed)
        rowsL.push(row(mb && mb < 100 ? "warn" : "ok", "Link Speed", esc(l.speed),
          wifi ? "Between this PC and your router, right now. It drops as the signal does."
               : mb && mb < 100 ? "Slow for a cable. Usually a damaged cable or a plug not fully in."
                                : "Between this PC and your router. More than any game needs."));
      if (l.vpn !== undefined)
        rowsL.push(row(l.vpn ? "warn" : "ok", "VPN", l.vpn ? "On" : "Off",
          l.vpn ? "Everything goes through " + esc(l.vpn) + " first, a detour that adds ping."
                : "Nothing is taking your games the long way round."));
      html += nlist(rowsL);
      var weak = wifi && sig >= 0 && sig < 75;
      html += verdict(weak ? "bad" : wifi ? "warn" : l.vpn ? "warn" : "ok",
        (wifi ? (weak ? "Your Wi-Fi signal is weak, which is the most common cause of random spikes. A cable removes the whole question."
                      : "You are on Wi-Fi. It is the most common cause of random spikes and loss - a cable removes the whole question.")
              : "Wired. Good: that rules out Wi-Fi as the cause of spikes.") +
        (l.vpn ? " A VPN is on: if ping is high, try a game with it switched off." : ""));
    }
  }

  else if (tab === "frames"){
    html = thead(GLYPH.frame, "", "Every frame your game draws, and how steady they are.") + renderFrames(d.frames || {});
  }
  if (b.dataset.k === html) return;
  b.dataset.k = html;
  var TABS = ["dns","relays","steam","path","spikes","frames","rig","link"];
  if (b.dataset.tab && b.dataset.tab !== tab && b.firstChild){
    var dir = TABS.indexOf(tab) > TABS.indexOf(b.dataset.tab) ? 1 : -1;
    b.dataset.tab = tab;
    swapContent(b, html, dir, "x", true);
  } else {
    b.dataset.tab = tab;
    var live = b.querySelector(":scope > .swap-new");
    (live || b).innerHTML = html;
  }
}
/* ============ the route ============
   Each step between this PC and an address, named in words, with how long
   it took to get that far. The address and who owns it are the detail. */
function hopLabel(h, hops, dest){
  if (h.ip === "*") return "A step that does not answer";
  if (h.reached) return dest || "The other end";
  if (h.ttl === 1) return "Your router";
  var seenPublic = hops.some(function(x){ return x.ttl < h.ttl && x.ip !== "*" && !x.private; });
  if (h.private && !seenPublic) return "Your internet provider";
  if (h.who) return h.who;
  return "A router on the way";
}
/* the step where the time jumps most, and where loss starts and carries on */
function routeStory(hops, dest, live){
  var ans = hops.filter(function(h){ return h.ip !== "*" && h.avg > 0; });
  var last = hops[hops.length - 1], reached = hops.some(function(h){ return h.reached; });
  var out = [], level = "ok";
  if (!hops.length) return {level:"idle", text:"No steps found yet."};
  out.push(reached ? "Your traffic takes " + hops.length + " steps to reach " + dest + "."
                   : "The route stops answering after step " + last.ttl + ". Some servers never answer this kind of check, so on its own that is not a fault.");
  var jump = null;
  for (var i = 1; i < ans.length; i++){
    var d = ans[i].avg - ans[i-1].avg;
    if (!jump || d > jump.d) jump = {d:d, h:ans[i], from:ans[i-1]};
  }
  if (jump && jump.d >= 25){
    out.push("Most of the delay is added at step " + jump.h.ttl + " (" + hopLabel(jump.h, hops, dest).toLowerCase().replace(/^your /, "your ") +
             "): it goes from " + jump.from.avg + "ms to " + jump.h.avg + "ms there.");
    if (jump.d >= 80) level = "warn";
  }
  var key = live ? "loss" : "loss", lossy = hops.filter(function(h){ return h.ip !== "*" && h[key] >= 10; });
  var endLoss = last && last.ip !== "*" ? last[key] : 0;
  if (lossy.length && endLoss >= 10){
    var first = lossy[0];
    out.push("Checks start getting lost at step " + first.ttl + " and it carries on to the end. That is where the problem is.");
    level = "bad";
  } else if (lossy.length){
    out.push("Step " + lossy[0].ttl + " ignores some checks, but the steps after it are fine, so that is harmless: routers often do not bother answering.");
  } else if (ans.length) {
    out.push("Nothing along the way is losing anything.");
  }
  return {level:level, text:out.join(" ")};
}
function routeRows(hops, dest, live){
  var top = 1;
  hops.forEach(function(h){ var v = live ? h.avg : h.avg; if (v > top) top = v; });
  return '<ol class="route' + (live ? " live" : "") + '">' + hops.map(function(h){
    var dead = h.ip === "*", ms = h.avg, loss = h.loss || 0;
    var lvl = dead ? "idle" : loss >= 10 ? "bad" : loss > 0 ? "warn" : "ok";
    var sub = dead ? "" : '<span class="copy cp">' + esc(h.ip) + '</span>' + (h.who && !h.reached ? '' : h.who ? ' · ' + esc(h.who) : '');
    var hist = "";
    if (live && h.hist && h.hist.length){
      var mx = 1; h.hist.forEach(function(x){ if (x > mx) mx = x; });
      hist = '<span class="hopbar">' + h.hist.map(function(v){
        return v < 0 ? '<i style="height:100%;background:var(--bad)"></i>'
                     : '<i style="height:' + Math.max(8, v / mx * 100).toFixed(0) + '%;background:' + msFill(v) + '"></i>';
      }).join("") + '</span>';
    }
    return '<li class="hop ' + lvl + (dead ? " dead" : "") + (h.reached ? " end" : "") + '">' +
      '<span class="node">' + h.ttl + '</span>' +
      '<span class="hname"><b>' + esc(hopLabel(h, hops, dest)) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' +
      (dead ? '<span class="htime dim">no answer</span>' :
        '<span class="htime">' + meter(ms > 0 ? ms / top * 100 : 2, ms > 0 ? msFill(ms) : "var(--ctl)", true) +
        '<b style="color:' + (ms > 0 ? msInk(ms) : "var(--dim)") + '">' + (ms > 0 ? ms + "ms" : "--") + '</b></span>') +
      (live ? hist : '') +
      '<span class="hloss ' + lvl + '">' + (dead ? "" : loss ? loss + "% lost" : "") + '</span>' +
    '</li>';
  }).join("") + '</ol>';
}
function renderPath(p, compactMode){
  if (!p.hops || !p.hops.length) return '<div class="note">No steps yet.</div>';
  var dest = cfgName(p.host);
  var st = routeStory(p.hops, dest, true);
  return verdict(st.level, esc(st.text)).replace('class="tverd', 'class="tverd top') + routeRows(p.hops, dest, true);
}
function cfgName(host){
  var n = host; Object.keys(cfg).forEach(function(k){ if (cfg[k].host === host) n = cfg[k].name; });
  return n;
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
    '<div class="bigstats"><div><span>Status</span><b style="color:' + col + '">' + esc(k.value) + '</b></div></div>' +
    '<div class="note" style="margin-top:var(--sp-8)">' + esc(k.why) + '</div>' +
    (steps ? '<div class="sechead" style="margin-top:var(--sp-16)">What To Do</div>' + steps : '') +
    '<div class="note" style="margin-top:var(--sp-16);color:var(--dim)">This app has not changed anything on your PC and never will. Every step above is yours to do or skip.</div>');
}
function rescanRelays(btn){ btn.innerHTML = 'scanning'; api("/relayscan", {}); }
function addRelay(code, ip){
  addBoxes([{name:"Relay " + code, host:ip, group:"STEAM", highMs:250, probe:"icmp", port:0}]).then(function(got){
    if (got.length) notifyConfirm("Watching relay " + code + " now.", "It is on the main screen, tested once a second like the rest.", "add");
  });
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
/* every new line lands at once: the list is live data, so it never drips in */
function pumpEvents(){
  while (evQ.length) addEventRow(evQ.shift());
}
var evSeq = 0;
function addEventRow(item){
  var ev = item.ev, ul = $("events");
  var empty = ul.querySelector(".empty"); if (empty) ul.removeChild(empty);
  var key = findCardFor(ev.m);
  /* never the same line twice in a row, whatever sent it: the one already
     there counts it and takes the new time */
  var top = ul.firstElementChild, same = ev.k + "|" + ev.m;
  if (top && top.dataset.same === same){
    var n = (+top.dataset.n || 1) + 1;
    top.dataset.n = n;
    top.querySelector("time").textContent = ev.t;
    var xn = top.querySelector(".evn");
    xn.textContent = "×" + n;
    paintEvMini();
    if (!item.silent) announce(ev, key);
    return;
  }
  var li = document.createElement("li");
  var nm = key && cfg[key] ? cfg[key].name : "";
  li.dataset.same = same; li.dataset.k = ev.k; li.dataset.id = ++evSeq;
  /* every event open: its kind's mark, the line, what it means, and when */
  li.innerHTML = '<span class="evk" aria-hidden="true">' + icon(ALERTMARK[eventKind(ev.m)] || (ev.k === "good" ? "nBack" : ev.k === "bad" ? "nDown" : "info"), 16) + '</span>' +
    '<div class="evb"><span class="msg ' + ev.k + '">' + addrs(ev.m) + '</span>' +
    '<p class="evx">' + esc(explainEvent(ev.m)) + '</p>' +
    '<div class="evm"><time>' + esc(ev.t) + '</time><em class="evn"></em></div></div>' +
    (key ? '<button class="evopen" data-open="' + esc(key) + '" title="Open ' + esc(nm) + '" aria-label="Open ' + esc(nm) + '">' + icon("open", 16) + '</button>' : '');
  var ob = li.querySelector(".evopen");
  if (ob) ob.addEventListener("click", function(e){
    e.stopPropagation();
    var k = ob.dataset.open, c = els[k];
    if (!cfg[k] || !c){ notify("That watch is not on the board any more.", "info", "It was removed after this happened.", null, "nLost"); return; }
    openDetail(k);
  });
  ul.insertBefore(li, ul.firstChild);
  while (ul.children.length > 40) ul.removeChild(ul.lastChild);
  paintEvMini();
  if (!item.silent) announce(ev, key);
}
function findCardFor(msg){
  var hit = null;
  Object.keys(cfg).forEach(function(k){ var n = cfg[k].name; if (n && msg.indexOf(n) === 0 && (!hit || n.length > cfg[hit].name.length)) hit = k; });
  return hit;
}
/* kept for later; nothing on the board flashes now (MOTION.md) */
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

/* ---- alerts, box by box ----
   Every box may alert unless it has been switched off: from its own card, or
   in Settings. A box switched off sends no note and no sound; its card and
   Live events still show everything. */
var boxQuiet = {};
try { boxQuiet = JSON.parse(localStorage.getItem("nit.boxquiet") || "{}") || {}; } catch(e){}
function boxAlerts(key){ return !boxQuiet[key]; }
function setBoxAlerts(key, on){
  if (on) delete boxQuiet[key]; else boxQuiet[key] = 1;
  try { localStorage.setItem("nit.boxquiet", JSON.stringify(boxQuiet)); } catch(e){}
  sfx(on ? "toggle-on" : "toggle-off");
  paintBell();
  if (els[key]) els[key].card.classList.toggle("quiet", !on);
  if ($("ovSet").classList.contains("show")) buildBoxAlerts();
}
function paintBell(){
  var b = $("dBell"), on = !detailKey || boxAlerts(detailKey), want = on ? "bell" : "bellOff";
  if (b.dataset.ic !== want){ b.dataset.ic = want; b.innerHTML = icon(want, 16); }
  b.classList.toggle("off", !on);
  b.setAttribute("aria-pressed", on ? "true" : "false");
  iconLabel(b, on ? "Alerts from this watch are on. Click to keep it quiet" : "This watch is kept quiet. Click to let it alert you again");
}
/* Every box a chip: lit, it may alert you; quiet, it is drawn struck through.
   A click on a chip is the same as the bell on that open box */
function buildBoxAlerts(){
  var box = $("boxAlertList"), say = $("bxSay"), list = order.map(function(k){ return cfg[k]; }).filter(Boolean);
  if (!list.length){ box.innerHTML = ""; say.innerHTML = '<p class="fnote dim">No watches yet.</p>'; return; }
  var quiet = list.filter(function(t){ return !boxAlerts(t.key); }).length;
  say.innerHTML = '<p class="fnote dim">' + (quiet ? quiet + " of " + list.length + (quiet === 1 ? " watch is" : " watches are") + " kept quiet: no note and no sound, though the board and Live events still show everything."
                                                  : "Every watch can alert you. Click one to keep it quiet; the board and Live events still show everything.") + '</p>' +
    (quiet ? '<button class="minibtn" id="bxAll">Let Every Watch Alert You</button>' : '');
  box.innerHTML = list.map(function(t){
    var on = boxAlerts(t.key);
    return '<button class="bxchip' + (on ? "" : " quiet") + '" data-k="' + esc(t.key) + '" aria-pressed="' + on + '" title="' +
      esc(on ? t.name + " can alert you. Click to keep it quiet" : t.name + " is kept quiet. Click to let it alert you") + '">' +
      icon(on ? "bell" : "bellOff", 16) + '<span>' + esc(t.name) + '</span></button>';
  }).join("");
  box.querySelectorAll(".bxchip").forEach(function(b){
    b.addEventListener("click", function(){ setBoxAlerts(b.dataset.k, !boxAlerts(b.dataset.k)); });
  });
  var all = $("bxAll");
  if (all) all.addEventListener("click", function(){
    list.forEach(function(t){ delete boxQuiet[t.key]; if (els[t.key]) els[t.key].card.classList.remove("quiet"); });
    try { localStorage.setItem("nit.boxquiet", JSON.stringify(boxQuiet)); } catch(e){}
    sfx("toggle-on"); paintBell(); buildBoxAlerts();
  });
}

function announce(ev, key){
  var e = (key && els[key]) ? els[key] : null;
  var kind = eventKind(ev.m);
  var alerty = (ev.k === "bad" || ev.k === "good");
  var who = key || (/dns|steam ip/i.test(ev.m) ? "dns" : "app");
  var gate = alerty ? alertGate(who, kind) : "show";
  if (gate === "drop") return;
  if (key && !boxAlerts(key) && gate !== "storm") return;     /* this box was asked to keep quiet */
  var pref = alertPrefs[kind] || {on:true, snd:false};
  if (alerty && pref.snd) beep(ALERTTONE[kind] || ev.k);   /* a sound needs no note, and a note no sound */
  if (!pref.on) return;
  var where = "";
  /* the note at the top is the alert; the board itself does not flash */
  if (e) where = cfg[key].name + ", on your board.";
  else if (/dns|steam ip/i.test(ev.m)) where = "In Under The Hood, under Address Book.";
  else where = "In Live Events.";
  if (!alerty) return;
  var msg = ev.m;
  if (gate === "storm"){
    msg = stormN + " connections stopped answering at once";
    where = "Your internet dropped, not the games.";
    who = "storm";
  }
  showNotice(msg, ev.k, where, who, gate === "storm" ? "nStorm" : ALERTMARK[kind] || (ev.k === "good" ? "nBack" : "nDown"));
  try{ if (window.Notification && Notification.permission === "granted") new Notification("Nitpick", {body:msg, silent:true}); }catch(e2){}
}

/* ============ messages ============
   Anything the app has to say is the one line at the top of the window: an
   alert, or the confirmation of something you did. notify() is the only door. */
function notify(msg, kind, sub, group, ic){
  showNotice(msg, kind === "good" || kind === "bad" ? kind : "info", sub, group || null, ic);
}
/* each kind of alert has its own mark, so it is known before it is read */
var ALERTMARK = {down:"nDown", back:"nBack", timeout:"nMiss", dns:"nDns"};
/* Confirmations of things you did yourself. Never an alert, so never gated. */
function notifyConfirm(msg, sub, ic){ notify(msg, "good", sub, null, ic); }
/* A question: the same place at the top, with its answers, until one is
   picked or it is dismissed (null). One at a time. */
var asking = null;
/* link: an optional {label, go} shown under the detail; it does something
   without answering, so the question stays up */
function ask(question, choices, detail, link){
  if (asking) asking.settle(null);
  return new Promise(function(res){
    var n = $("asknote");
    n.innerHTML = '<div class="aq"><b>' + esc(question) + '</b>' + (detail ? '<span>' + esc(detail) + '</span>' : '') +
      (link ? '<button class="aqlink" type="button">' + esc(link.label) + '</button>' : '') + '</div>' +
      '<div class="aqb">' + choices.map(function(c, i){
        return '<button class="btn' + (c.go ? " primary" : "") + '" data-i="' + i + '">' + esc(c.label) + '</button>';
      }).join("") + '</div>';
    var me = {settle:function(v){
      if (asking !== me) return;
      asking = null; n.classList.remove("on"); placeNotice(); res(v);
    }};
    asking = me;
    n.querySelectorAll("button[data-i]").forEach(function(b){
      b.addEventListener("click", function(){ me.settle(choices[+b.dataset.i].value); });
    });
    if (link) n.querySelector(".aqlink").addEventListener("click", link.go);
    void n.offsetWidth; n.classList.add("on"); placeNotice();
  });
}

/* an alert's own tone, from the same pack: good rises, bad falls, the rest is
   one quiet tick or a soft two-note. Mute silences it; the sound switch for
   what you do does not. */
var ALERTSND = {good:"up-c", bad:"down-a", warn:"single-c", info:"up-b"};
var ALERTTONE = {down:"bad", back:"good", timeout:"warn", dns:"info"};
function beep(kind){ sfx(ALERTSND[kind] || "down-a", false, true, 1.4); }
/* ============ sounds for what you do ============
   JC Sounds' UI Utility Pack, set 11 (CC BY 4.0): seven short files, each
   moment mapped to one. Played very quietly through a low pass and a short
   fade in, so nothing arrives with an edge. Mute silences these too; they can
   be turned off on their own in Settings. */
var SFXFILE = ["single-a", "single-b", "single-c", "up-a", "up-b", "up-c", "down-a"];
var SFXMAP = {hover:"single-b", press:"single-a", select:"single-c", "toggle-on":"up-a", "toggle-off":"down-a",
              open:"up-a", close:"down-a", expand:"up-b", collapse:"down-a", "drag-start":"single-c", drop:"single-a", "delete":"down-a"};
var SFXGAIN = {whisper:0.05, soft:0.1, clear:0.17};
var sfxOn = localStorage.getItem("nit.sfx") !== "0";
var sfxLevel = SFXGAIN[localStorage.getItem("nit.sfxlevel")] ? localStorage.getItem("nit.sfxlevel") : "whisper";
var sfxBuf = {}, sfxLast = 0, sfxHoverAt = 0;
function actx(){
  if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === "suspended" && navigator.userActivation && navigator.userActivation.hasBeenActive) audio.resume().catch(function(){});
  return audio;
}
/* decoded off to the side, so nothing asks to play before the first click */
function loadSfx(){
  var dec = new OfflineAudioContext(1, 1, 44100);
  SFXFILE.forEach(function(n){
    var url = (window.SOUNDURI && SOUNDURI[n]) || "sounds/" + n + ".ogg";
    fetch(url).then(function(r){ return r.arrayBuffer(); })
      .then(function(b){ return dec.decodeAudioData(b); })
      .then(function(buf){ sfxBuf[n] = buf; }).catch(function(){});
  });
}
/* quiet: half as loud again, for things that happen often, like hovering */
function sfx(n, quiet, force, boost){
  sfxLast = performance.now();
  n = SFXMAP[n] || n;
  if (muted || (!sfxOn && !force) || !sfxBuf[n]) return;
  if (!audio && !(navigator.userActivation && navigator.userActivation.hasBeenActive)) return;
  try {
    var c = actx(), src = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    src.buffer = sfxBuf[n];
    lp.type = "lowpass"; lp.frequency.value = 2600; lp.Q.value = 0.5;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(SFXGAIN[sfxLevel] * (quiet ? 0.5 : 1) * (boost || 1), t + 0.012);
    src.connect(lp); lp.connect(g); g.connect(c.destination);
    src.start(t);
  } catch(e){}
}
/* Any click that changes something answers with a press, unless what it
   did already made a sound of its own. */
document.addEventListener("click", function(ev){
  var b = ev.target.closest ? ev.target.closest("button,[role=switch],.sw2,.cty,.gr") : null;
  if (!b || b.disabled) return;
  var at = performance.now();
  setTimeout(function(){ if (sfxLast < at) sfx("press"); }, 0);
}, true);
document.addEventListener("pointerdown", function(){ if (!muted) actx(); }, true);
$("rail").addEventListener("mouseover", function(ev){
  var b = ev.target.closest ? ev.target.closest(".ri") : null;
  if (!b || (ev.relatedTarget && b.contains(ev.relatedTarget))) return;
  var now = performance.now();
  if (now - sfxHoverAt < 60) return;
  sfxHoverAt = now; sfx("hover", true);
});

/* Mute: one press and Nitpick makes no sound at all. Which alerts would have
   a sound is kept, in Settings, for when it is pressed again. */
function setMute(on, quiet){
  muted = on;
  try { localStorage.setItem("nit.mute", on ? "1" : "0"); } catch(e){}
  var b = $("bMute"), want = on ? "soundOff" : "sound";
  if (b.dataset.ic !== want){ b.dataset.ic = want; b.innerHTML = icon(want); }
  b.className = "hicon" + (on ? " on" : "");
  b.setAttribute("aria-pressed", on ? "true" : "false");
  iconLabel(b, on ? "Sound is off. Click to turn it back on" : "Mute every sound");
  if (!quiet) notifyConfirm(on ? "Muted." : "Sound is back on.",
                            on ? "Nitpick makes no sound until you press it again." : "Alerts that have a sound will play it.", on ? "soundOff" : "sound");
  if (!on && !quiet) sfx("toggle-on");
  if ($("swMuteAll")) $("swMuteAll").classList.toggle("on", on);
}

function slim(t){ var o = {name:t.name, host:t.host, group:t.group, highMs:t.highMs, probe:t.probe, port:t.port}; if (t.dyn) o.dyn = t.dyn; return o; }
function currentList(){ return order.map(function(k){ return cfg[k]; }).filter(Boolean).map(slim); }
var orderSavedAt = 0;
function saveOrder(){
  var keys = Array.prototype.map.call($("cards").querySelectorAll(":scope > .card[data-key]"), function(c){ return c.dataset.key; });
  order = keys; orderSavedAt = Infinity;
  return api("/targets", {targets: keys.map(function(k){ return cfg[k]; }).filter(Boolean).map(slim)})
    .then(function(){ orderSavedAt = Date.now(); notifyConfirm("Order saved.", "The watches come back in this order next time.", "nOrder"); },
          function(){ orderSavedAt = Date.now(); });
}

/* ============ removing a box, from its card ============
   The question is asked inside the card itself: its content steps back and
   the question comes up in its place. Yes, and the card leaves the board the
   way any card leaves, while the others close the gap. */
function askRemove(c, key){
  if (c.classList.contains("asking")) return;
  var t = cfg[key]; if (!t) return;
  var ask = document.createElement("div"); ask.className = "ask"; ask.setAttribute("role", "alertdialog");
  ask.innerHTML = '<div class="askq"><b>Remove ' + esc(t.name) + '?</b><small>It stops being tested, and its history goes with it. Nothing else is touched.</small></div>' +
    '<div class="askb"><button class="btn danger" data-a="yes">Remove</button><button class="btn" data-a="no">Keep It</button></div>';
  c.appendChild(ask); c.classList.add("asking");
  var opt = {duration:MO.ms("--dur-enter"), easing:MO.tok("--ease-out"), fill:"backwards"};
  ask.animate([{opacity:0, transform:"translate3d(0," + MO.px("--sink") + "px,0)"}, {opacity:1, transform:"none"}], opt);
  var off = function(){
    document.removeEventListener("pointerdown", away, true); document.removeEventListener("keydown", key2, true);
  };
  var keep = function(){
    off(); c.classList.remove("asking");
    var a = ask.animate([{opacity:1}, {opacity:0}], {duration:MO.ms("--dur-exit"), easing:MO.tok("--ease-in"), fill:"forwards"});
    a.onfinish = function(){ ask.remove(); };
  };
  var away = function(ev){ if (!ask.contains(ev.target)) keep(); };
  var key2 = function(ev){ if (ev.key === "Escape"){ ev.stopPropagation(); keep(); } };
  setTimeout(function(){ document.addEventListener("pointerdown", away, true); document.addEventListener("keydown", key2, true); }, 0);
  ask.querySelector('[data-a="no"]').addEventListener("click", keep);
  ask.querySelector('[data-a="yes"]').addEventListener("click", function(){
    off();
    ask.querySelectorAll("button").forEach(function(b){ b.disabled = true; });
    sfx("delete");
    var list = boardList().filter(function(x){ return tkey(x.host, x.probe, x.port, x.dyn) !== key; });
    api("/targets", {targets:list}).then(function(){
      notifyConfirm("Removed " + t.name + ".", "Its history went with it. Nothing else was touched.", "trash");
      tick();
    });
  });
  try { ask.querySelector('[data-a="no"]').focus({preventScroll:true}); } catch(e){}
}

/* ============ edit ============ */
function groupOptions(sel, current){
  var groups = ["LOCAL","NEARBY","INTERNET","STEAM","ROUTE","OTHER"];
  Object.keys(cfg).forEach(function(k){ if (groups.indexOf(cfg[k].group) < 0) groups.push(cfg[k].group); });
  sel.innerHTML = ""; groups.forEach(function(g){ var o = document.createElement("option"); o.value = g; o.textContent = groupWord(g); sel.appendChild(o); });
  sel.value = current && groups.indexOf(current) >= 0 ? current : "OTHER";
}
/* a group as a person would write it, not as it is stored */
var GROUPWORD = {LOCAL:"Local", NEARBY:"Nearby", INTERNET:"Internet", STEAM:"Steam", ROUTE:"Route", OTHER:"Other", GAME:"Game",
                 PLATFORM:"Platform", VOICE:"Voice", DNS:"DNS", STREAM:"Streaming", DOMESTIC:"Nearby"};
function groupWord(g){ return GROUPWORD[g] || (String(g).charAt(0) + String(g).slice(1).toLowerCase()); }
function syncProbe(){ $("portLabel").className = $("eProbe").value === "tcp" ? "" : "off"; }
function openEdit(key){
  editingKey = key; var t = key ? cfg[key] : null;
  $("eTitle").textContent = t ? "Edit This Watch" : "Add A Watch";
  $("eName").value = t ? t.name : ""; $("eHost").value = t ? t.host : ""; $("eHigh").value = t ? t.highMs : 300;
  $("eProbe").value = t ? t.probe : "icmp"; $("ePort").value = t && t.port ? t.port : 443;
  groupOptions($("eGroup"), t ? t.group : "OTHER");
  $("eDelete").style.display = t ? "" : "none";
  syncProbe(); syncSelects(); showPanel("ovEdit"); setTimeout(function(){ $("eName").focus(); }, 50);
}
function closeEdit(){ hidePanel("ovEdit"); editingKey = null; }
/* one save at a time: a held Enter or a double click must not send the list
   again, and a late one must not land after the panel forgot which box it was */
var editBusy = false;
function saveEdit(){
  if (editBusy || topPanel() !== "ovEdit") return;
  var name = $("eName").value.trim(), host = $("eHost").value.trim(), group = $("eGroup").value;
  var hi = parseInt($("eHigh").value,10) || 300, probe = $("eProbe").value, port = parseInt($("ePort").value,10) || 443;
  if (!host){ $("eHost").focus(); return; }
  if (!name) name = host;
  var was = editingKey, list = boardList(), item = {name:name, host:host, group:group, highMs:hi, probe:probe, port:(probe === "tcp" ? port : 0)};
  /* an address another box already watches is not taken a second time */
  var there = was && cfg[was] && boxAddr(cfg[was]) === boxAddr(item) ? null : boxThere(item, was);
  if (there){ notify(host + " is already on the board.", "info", "It is the watch called " + there.name + ".", null, "nTwice"); $("eHost").focus(); return; }
  if (!was && list.length >= MAXBOXES){ notify("The board is full.", "info", BOARDFULL, null, "nFull"); return; }
  if (was){ var i = list.findIndex(function(t){ return tkey(t.host, t.probe, t.port, t.dyn) === was; }); if (i >= 0) list[i] = item; else list.push(item); }
  else list.push(item);
  editBusy = true;
  api("/targets", {targets:list}).then(function(){ closeEdit(); notifyConfirm(was ? "Watch updated." : "Watch added.", "Testing starts within a second.", was ? "edit" : "add"); setTimeout(tick, 1100); })
    .finally(function(){ editBusy = false; });
}
function deleteEdit(){
  if (!editingKey || editBusy) return;
  var was = editingKey;
  var list = boardList().filter(function(t){ return tkey(t.host, t.probe, t.port, t.dyn) !== was; });
  editBusy = true;
  api("/targets", {targets:list}).then(function(){
    closeEdit(); notifyConfirm("Watch removed.", "Its history goes with it. Nothing else is touched.", "trash");
    setTimeout(tick, 1100);
  }).finally(function(){ editBusy = false; });
}

/* ============ catalogue: add target ============ */
var addPane = "find", browseCat = "all";

function netinfo(){ return (lastData && lastData.netinfo) || {gateway:"", resolvers:[], isp:"", ready:false}; }
function sdrList(){ var r = lastData && lastData.relays; return (r && r.best) || []; }

/* Targets added since the last poll. Without this, two quick adds would each
   send a list built before the other landed, and the first would be lost. */
var pendingAdds = [];
function tkey(host, probe, port, dyn){ return (host || "@" + (dyn || "")) + "|" + probe + "|" + (probe === "tcp" ? port : 0); }
/* the address a box watches: its own, or the one found on this PC for it */
function boxAddr(t){ return String(t.host || (t.dyn ? dynHost({dyn:t.dyn}) : "") || "").trim().toLowerCase(); }
/* one box, however it was added: the same address, or the same thing found on this PC */
function sameBox(a, b){
  if (a.dyn && a.dyn === b.dyn) return true;
  var x = boxAddr(a);
  return !!x && x === boxAddr(b);
}
function dropSettled(){
  pendingAdds = pendingAdds.filter(function(t){ return !Object.keys(cfg).some(function(k){ return sameBox(t, cfg[k]); }); });
}
function boardList(){
  var list = currentList();
  pendingAdds.forEach(function(t){ if (!list.some(function(x){ return sameBox(x, t); })) list.push(t); });
  return list;
}
/* the box on the board, or on its way there, that item would repeat; skip: a key to leave out */
function boxThere(item, skip){
  return boardList().filter(function(t){ return tkey(t.host, t.probe, t.port, t.dyn) !== skip && sameBox(item, t); })[0] || null;
}
function watching(host){ return !!host && !!boxThere({host:host}); }
/* ---- the one door every new box comes through ----
   An address already watched, or already on its way, is never added twice:
   the board is left as it is and the note says the box is there. Resolves to
   the boxes actually added. */
function newBoxes(items){
  var out = [];
  items.forEach(function(it){
    if (!it || (!it.host && !it.dyn) || boxThere(it) || out.some(function(o){ return sameBox(o, it); })) return;
    var o = {name:it.name || it.host, host:it.host || "", group:it.group, highMs:it.highMs, probe:it.probe, port:it.probe === "tcp" ? it.port : 0};
    if (it.dyn) o.dyn = it.dyn;
    out.push(o);
  });
  return out;
}
/* the board never holds more than this many boxes */
var MAXBOXES = 9;
var BOARDFULL = "The board holds " + MAXBOXES + " watches at most. Remove one to make room for another.";
function boxRoom(){ return Math.max(0, MAXBOXES - boardList().length); }
function addBoxes(items){
  var fresh = newBoxes(items), list = boardList(), room = boxRoom();
  if (fresh.length > room){
    notify(room ? "Only " + room + (room === 1 ? " more watch fits" : " more watches fit") + " on the board." : "The board is full.", "info", BOARDFULL, null, "nFull");
    fresh = fresh.slice(0, room);
    if (!fresh.length) return Promise.resolve([]);
  }
  else if (fresh.length < items.length){
    var dup = items.filter(function(it){ return !fresh.some(function(o){ return sameBox(o, it); }); });
    var there = dup[0] && boxThere(dup[0]);
    if (dup.length === 1) notify((dup[0].name || dup[0].host) + " is already on the board.", "info",
                                there && there.name !== dup[0].name ? "It is the watch called " + there.name + "." : "It is one of the watches on the main screen.");
    else notify(dup.length + " of these are already on the board.", "info", "Nothing was added twice.", null, "nTwice");
  }
  if (!fresh.length) return Promise.resolve([]);
  pendingAdds = pendingAdds.concat(fresh);
  return api("/targets", {targets:list.concat(fresh)}).then(function(){ setTimeout(tick, 900); return fresh; });
}

function dynHost(item){
  var n = netinfo();
  if (item.dyn === "gateway") return n.gateway || "";
  if (item.dyn === "isp") return n.isp || "";
  if (item.dyn === "resolver") return (n.resolvers && n.resolvers[0]) || "";
  if (item.dyn === "relay"){ var r = sdrList().filter(function(x){ return x.ms >= 0; })[0]; return r ? r.ip : ""; }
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
  return addBoxes([{name:name, host:host, group:group, highMs:highMs, probe:probe, port:port}]).then(function(got){
    if (got.length) notifyConfirm("Added " + name + ".", "It is on the main screen now.", "add");
    return got.length > 0;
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
      '<div class="ah">' + addrs(sub) + '</div>' +
      (item.note ? '<div class="anote">' + esc(item.note) + '</div>' : '') + '</div>';
  if (opts.length){
    var chip = function(o){
      var got = watching(o.host, item.probe, item.port);
      return '<button class="achip' + (got ? " got" : "") + '" data-opt="' + opts.indexOf(o) + '">' + esc(o.name) +
             (o.ms != null && o.ms >= 0 ? '<em>' + o.ms + 'ms</em>' : '') + '</button>';
    };
    h += item.dyn === "sdr"
      ? '<div class="aopts grouped">' + optGroups(opts).map(function(g){
          return '<div class="agrp"><span class="splab">' + g[0] + '</span><div class="agchips">' + g[1].map(chip).join("") + '</div></div>'; }).join("") + '</div>'
      : '<div class="aopts">' + opts.map(chip).join("") + '</div>';
  } else {
    h += '<button class="aadd' + (on ? " got" : "") + '"' + (ready ? "" : " disabled") + '>' +
         (on ? "On the board" : "Add") + '</button>';
  }
  return h + '</div>';
}
/* Valve's relays by part of the world, as Game Servers groups them; the part
   with the fastest relay first, each still fastest first */
function optGroups(opts){
  var groups = [];
  opts.forEach(function(o){
    var c = CONTINENT.filter(function(c){ return c[1].test(o.name); })[0], name = c ? c[0] : "Elsewhere";
    var g = groups.filter(function(g){ return g[0] === name; })[0];
    if (g) g[1].push(o); else groups.push([name, [o]]);
  });
  return groups;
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

/* Search and browse are one list: the categories narrow it, the search
   field narrows it further, and with nothing typed a category is simply
   everything in it. Each count says how many match what is typed. */
function paintRegion(){
  $("aRegion").querySelector("[data-val]").textContent = loc ? loc.name : "Your region";
  $("aRegion").classList.toggle("unset", !loc);
}
$("aRegion").addEventListener("click", function(){
  var b = this;
  morphMenu(b, [{html:"No region", value:"", on:!loc}].concat(REGIONS.map(function(r){ return {html:esc(r.name), value:r.id, on:!!loc && loc.region === r.id}; })),
    function(v){
      if (!v){ loc = null; try { localStorage.removeItem("nit.loc"); } catch(e){} if (browseCat === "near") browseCat = "all"; }
      else { var r = regionById(v); saveLoc({region:r.id, name:r.name, how:"picked"}); browseCat = "near"; }
      paintRegion(); renderFind();
    }, "selmenu");
});
/* what is near the region picked, as rows that can be added */
function nearRows(q){
  return locSuggestions().filter(function(s){ return !q || (s.name + " " + s.host + " " + (s.note || "")).toLowerCase().indexOf(q) >= 0; });
}
function nearRow(s){
  var on = watching(s.host, s.probe, s.port);
  return '<div class="arow"><div class="atext"><div class="an">' + esc(s.name) +
    (s.ms != null && s.ms >= 0 ? '<em class="acat">' + s.ms + 'ms</em>' : '') + '</div>' +
    '<div class="ah">' + addrs(s.host + (s.probe === "tcp" ? "  ·  TCP " + s.port : "  ·  ping")) + '</div>' +
    (s.note ? '<div class="anote">' + esc(s.note) + '</div>' : '') + '</div>' +
    '<button class="aadd' + (on ? " got" : "") + '">' + (on ? "On the board" : "Add") + '</button></div>';
}
function renderFind(){
  var q = $("aQ").value.trim().toLowerCase(), cats = $("aCats"), box = $("aResults"), hits = [], counts = {}, total = 0;
  paintRegion();
  var near = loc ? nearRows(q) : [];
  if (!loc && browseCat === "near") browseCat = "all";
  CATALOG.forEach(function(c){
    counts[c.id] = 0;
    c.items.forEach(function(it){
      var hay = (it.name + " " + c.name + " " + (it.host || "") + " " + (it.note || "")).toLowerCase();
      if (q && hay.indexOf(q) < 0) return;
      counts[c.id]++; total++;
      if (browseCat === "all" || browseCat === c.id) hits.push({item:it, cat:c});
    });
  });
  cats.innerHTML = '<button class="acatb' + (browseCat === "all" ? " on" : "") + '" data-c="all">Everything<em>' + total + '</em></button>' +
    (loc ? '<button class="acatb' + (browseCat === "near" ? " on" : "") + '" data-c="near">Near you<em>' + near.length + '</em></button>' : '') +
    CATALOG.map(function(c){
      return '<button class="acatb' + (c.id === browseCat ? " on" : "") + '" data-c="' + c.id + '">' + esc(c.name) + '<em>' + counts[c.id] + '</em></button>';
    }).join("");
  Array.prototype.forEach.call(cats.querySelectorAll(".acatb"), function(b){
    b.addEventListener("click", function(){ if (browseCat !== b.dataset.c){ browseCat = b.dataset.c; sfx("select"); renderFind(); } });
  });
  if (browseCat === "near"){
    box.innerHTML = '<div class="ahint">Picked for ' + esc(loc.name) + ': your fastest measured Valve relays, the services that answer there, and the quickest address books.</div>' +
      (near.length ? near.map(nearRow).join("") : '<div class="aempty">Still measuring. Give it a few seconds.</div>');
    box.querySelectorAll(".arow").forEach(function(row, i){
      var s = near[i], b = row.querySelector(".aadd");
      if (b && !b.classList.contains("got")) b.addEventListener("click", function(){ addTarget(s.name, s.host, s.group, s.highMs, s.probe, s.port).then(function(ok){ if (ok) renderFind(); }); });
    });
    return;
  }
  if (!hits.length){
    box.innerHTML = '<div class="aempty">Nothing matches that here. Try <b>Paste An Address</b> - anything you can name, Nitpick can watch.</div>';
    return;
  }
  var one = null; CATALOG.forEach(function(c){ if (c.id === browseCat) one = c; });
  box.innerHTML = (one && one.hint && !q ? '<div class="ahint">' + esc(one.hint) + '</div>' : '') +
    hits.slice(0, 60).map(function(h){ return itemRow(h.item, browseCat === "all" ? h.cat.name : null); }).join("");
  wireRows(box, hits.slice(0, 60).map(function(h){ return h.item; }));
}
function refreshAdd(){
  if (addPane === "find") renderFind();
  if (addPane === "history") renderHistory();
}
function renderHistory(){
  var q = $("aHq").value.trim().toLowerCase(), box = $("aHist");
  var list = ADDED.filter(function(a){ return !q || (a.name + " " + (a.host || "") + " " + groupWord(a.group)).toLowerCase().indexOf(q) >= 0; });
  if (!list.length){ box.innerHTML = '<div class="aempty">' + (ADDED.length ? "Nothing you added before matches that." : "Everything you add is remembered here, so a watch you remove can be found again.") + '</div>'; return; }
  box.innerHTML = list.map(function(a, i){
    var on = !!cfg[a.key] || !!boxThere(a), when = new Date(a.at);
    return '<div class="arow"><div class="atext"><div class="an">' + esc(a.name) + '<em class="acat">' + esc(groupWord(a.group)) + '</em></div>' +
      '<div class="ah">' + addrs((a.host || "found on this PC") + (a.probe === "tcp" ? "  ·  TCP " + a.port : "  ·  ping")) + '</div>' +
      '<div class="anote">First added ' + esc(when.toLocaleDateString("en-GB", {day:"numeric", month:"long", year:"numeric"})) + '</div></div>' +
      '<button class="aadd' + (on ? " got" : "") + '" data-i="' + i + '">' + (on ? "On the board" : "Add again") + '</button></div>';
  }).join("");
  box.querySelectorAll(".aadd:not(.got)").forEach(function(b){
    b.addEventListener("click", function(){
      var a = list[+b.dataset.i];
      /* a router or provider is found on this PC again, not at the address it had */
      addBoxes([{name:a.name, host:a.dyn ? "" : a.host, dyn:a.dyn || "", group:a.group, highMs:a.highMs, probe:a.probe, port:a.port}]).then(function(got){
        if (got.length){ notifyConfirm("Added " + a.name + ".", "It is on the main screen now.", "add"); renderHistory(); }
      });
    });
  });
}
var ADDPANES = ["find","paste","history"];
function paneEl(x){ return $("ap" + x.charAt(0).toUpperCase() + x.slice(1)); }
/* the panes hand off inside the window, in tab order; instant when it is opening */
function setAddPane(p, instant){
  var was = addPane; addPane = p;
  if (!instant && was !== p) sfx("select");
  Array.prototype.forEach.call($("aTabs").querySelectorAll("button"), function(b){ b.className = b.dataset.p === p ? "on" : ""; });
  refreshAdd();
  var out = paneEl(was), inn = paneEl(p);
  if (instant || was === p || !out.classList.contains("on")){
    ADDPANES.forEach(function(x){ paneEl(x).className = "apane" + (x === p ? " on" : ""); });
  } else {
    out._gone = function(){ if (addPane !== was) out.classList.remove("on"); out.style.cssText = ""; };
    handoff(out, inn, ADDPANES.indexOf(p) > ADDPANES.indexOf(was) ? 1 : -1, "x", null, function(){ inn.classList.add("on"); }, true);
  }
  if (p === "find") setTimeout(function(){ $("aQ").focus(); }, 40);
  if (p === "history") setTimeout(function(){ $("aHq").focus(); }, 40);
}
function paintPreview(){
  var host = $("aHost").value.trim(), name = $("aName").value.trim() || host || "Your new watch", tcp = $("aProbe").value === "tcp";
  var hi = parseInt($("aHigh").value, 10) || 300;
  $("aPrev").innerHTML = '<div class="card pcard k-idle"><div class="top"><div class="who"><div class="nmrow"><div class="nm">' + esc(name) + '</div></div>' +
      '<div class="addr"><span class="ip">' + esc(host || "its address") + '</span></div>' +
      '<div class="sub"><div class="badge"><i></i><span>New</span></div><span class="tags"><span class="tag">' + esc(groupWord($("aGroup").value).toUpperCase()) + '</span>' +
      '<span class="tag">' + (tcp ? "TCP " + (parseInt($("aPort").value, 10) || 443) : "PING") + '</span></span></div></div>' +
      '<div class="readout" title="The last check, exactly as it came back: one reply, never an average"><div class="val"><div class="now">--</div><div class="unit">ms</div></div><div class="trend">waiting</div></div></div>' +
    '<div class="pline"><span>slow above ' + hi + ' ms</span></div></div>' +
    '<p class="fnote dim">' + (host ? "Once it is added, Nitpick checks " + esc(host) + (tcp ? " by opening a connection to it" : " by pinging it") + " every second, and turns it gold when it takes longer than " + hi + " ms."
                                    : "Type the address on the left and this fills in as you go.") + '</p>';
}
["aHost", "aName", "aHigh", "aPort"].forEach(function(id){ $(id).addEventListener("input", paintPreview); });
["aGroup", "aProbe"].forEach(function(id){ $(id).addEventListener("change", paintPreview); });
function openAdd(){
  browseCat = loc ? "near" : "all";
  $("aQ").value = ""; $("aHost").value = ""; $("aName").value = "";
  groupOptions($("aGroup"), "OTHER");
  syncSelects();
  setAddPane("find", true);
  paintPreview();
  showPanel("ovAdd");
}
function closeAdd(){ hidePanel("ovAdd"); }

/* ============ location card ============ */
var loc = null;
try { loc = JSON.parse(localStorage.getItem("nit.loc") || "null"); } catch(e){ loc = null; }

function regionById(id){ var r = null; REGIONS.forEach(function(x){ if (x.id === id) r = x; }); return r; }
function saveLoc(v){ loc = v; try { localStorage.setItem("nit.loc", JSON.stringify(v)); } catch(e){} }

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
    out.push({name:"Twitch Ingest - " + (city || h), host:h, group:"STREAM", highMs:200, probe:"tcp", port:1935,
              note:"The closest Twitch ingest for " + loc.name + "."});
  });
  if (picks.bnet) out.push({name:"Battle.net - " + loc.name, host:picks.bnet, group:"PLATFORM", highMs:300,
                            probe:"tcp", port:1119, note:"Blizzard's server for your part of the world."});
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

/* ============ frametime ============ */
var framesAsked = false, lastFrameState = "";

function watchFrameState(f){
  if (!f) return;
  if (lastFrameState === "live" && f.state === "stopped" && f.total > 200){
    ask((f.game || "That session") + " finished. Want the report?",
           [{label:"Show Me", value:true, go:true}, {label:"Not Now", value:false}],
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
  if (!f.supported)
    return tempty(GLYPH.frame, "Frame Times Are Windows Only", esc(f.why || "") + " Everything else in Nitpick works here as normal.");
  if (!f.hasTool)
    return tempty(GLYPH.frame, "The Measuring Tool Is Missing", "Frame times are read with Intel PresentMon, which should be bundled in tools/presentmon. It is not there.");

  var st = f.stats;
  /* idle: what it does, what it needs, and the one button */
  if (f.state === "idle" || f.state === "error"){
    var games = f.games || [];
    return '<div class="tempty ftidle">' + ico(GLYPH.frame, 32) + '<b>Measure Your Frames</b>' +
      '<p>' + (games.length ? esc(games[0].name) + " is running." : "No game is running yet; it will watch whatever starts.") + '</p>' +
      '<button class="btn primary" onclick="askFrames()">Measure Frametimes</button>' +
      (f.error ? '<p class="fterr">' + esc(f.error) + '</p>' : '') +
      '<p>It watches every frame your game draws and tells you whether your PC or your connection is what you are feeling. ' +
      'It needs administrator rights for one reason' + (framesExplained() ? '.' : ', which it explains before it does anything.') + '</p>' +
      (framesExplained() ? '<button class="whylink" onclick="showFramesPanel(false)">Why does this need permission?</button>' : '') +
      (games.length > 1 ? '<p>Also running: ' + esc(games.slice(1).map(function(g){ return g.name; }).join(", ")) + '</p>' : '') + '</div>';
  }
  if (f.state === "starting")
    return '<div class="tempty"><b>Waiting For Windows</b><p>If you see a prompt asking for administrator rights, that is the one. Nothing is measured until you say yes.</p></div>';

  /* live or finished */
  var live = f.state === "live";
  var head = '<div class="fthead"><div class="th1"><b>' + esc(f.game || f.exe || "Capturing") + '</b><span class="tag pr">' + (live ? "Live" : "Finished") + '</span></div>' +
    '<div class="ftmeta"><span>' + f.seconds + 's, ' + f.total + ' frames</span>' +
    (live ? '<button class="minibtn" onclick="stopFrames()">Stop</button>' : '<button class="minibtn" onclick="openReport()">Session Report</button>') + '</div></div>';
  if (!st) return head + '<div class="tempty"><b>Waiting For The First Frames</b></div>';

  var lowCol = st.low1 < st.fps * 0.5 ? "var(--badInk)" : st.low1 < st.fps * 0.7 ? "var(--slowInk)" : "var(--fastInk)";
  var boundTxt = f.bound === "cpu" ? "CPU bound" : f.bound === "gpu" ? "GPU bound" : "Shared";
  var boundCol = f.bound === "cpu" ? "var(--slowInk)" : f.bound === "gpu" ? "var(--fastInk)" : "var(--mute)";
  var boundBar = f.bound === "cpu" ? "var(--slow)" : f.bound === "gpu" ? "var(--fast)" : "var(--ctl)";
  return head +
    '<div class="ftnow"><b>' + st.ft.toFixed(1) + '</b><span>ms this frame</span></div>' +
    '<div class="ftavg">' + st.ftAvg.toFixed(1) + 'ms average over the last ' + st.window + ' frames</div>' +
    ftSpark(st.graph, st.ftMedian) +
    '<div class="ftrow">' +
      '<div class="ftstat"><span>Average</span><b>' + st.fps + '</b><i>fps</i></div>' +
      '<div class="ftstat"><span>1% Low</span><b style="color:' + lowCol + '">' + st.low1 + '</b><i>fps</i></div>' +
      '<div class="ftstat"><span>0.1% Low</span><b style="color:' + lowCol + '">' + st.low01 + '</b><i>fps</i></div>' +
      '<div class="ftstat"><span>Dropped</span><b>' + f.dropped + '</b><i>frames</i></div>' +
      '<div class="ftstat"><span>Stutters</span><b style="color:' + (f.stutters > 20 ? "var(--slowInk)" : "var(--mute)") + '">' + f.stutters + '</b><i>over 2x normal</i></div>' +
    '</div>' +
    '<div class="note">The lows are the slowest 1 and 0.1 percent of your frames: the ones you feel as a stutter. A big gap between them and the average means the game is uneven even when the average looks fine.</div>' +
    (st.gpuBusy >= 0 ?
      '<div class="ftbound">' +
        '<div class="ftbar"><span>Frame</span><div class="ftbt"><i style="width:100%;background:var(--ctl)"></i></div><b>' + st.ftAvg.toFixed(1) + 'ms</b></div>' +
        '<div class="ftbar"><span>GPU Busy</span><div class="ftbt"><i style="width:' + Math.min(100, f.gpuShare) + '%;background:' + boundBar + '"></i></div><b>' + st.gpuBusy.toFixed(1) + 'ms</b></div>' +
        '<div class="ftverd" style="color:' + boundCol + '">' + boundTxt + ' · the graphics card is busy for ' + f.gpuShare + '% of each frame</div>' +
      '</div>' : '') +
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
  /* the engine holds it: fetched first, the window opens with it in place */
  fetch("/report.json").then(function(r){ return r.json(); }).then(function(rp){
    if (!rp || !rp.stats){ notify("Nothing captured yet.", "info", "Start measuring from the FPS tab in Under The Hood while a game is running, and the report fills itself in.", null, "info"); return; }
    var st = rp.stats;
    $("rpTitle").textContent = rp.game ? rp.game + " - Session Report" : "Session Report";
    $("rpBody").innerHTML =
      '<div class="ftrow" style="margin-bottom:var(--sp-8)">' +
        '<div class="ftstat"><span>Played</span><b>' + (rp.seconds >= 90 ? Math.round(rp.seconds / 60) : rp.seconds) + '</b><i>' + (rp.seconds >= 90 ? "minutes" : "seconds") + '</i></div>' +
        '<div class="ftstat"><span>Average</span><b>' + st.fps + '</b><i>fps</i></div>' +
        '<div class="ftstat"><span>1% Low</span><b>' + st.low1 + '</b><i>fps</i></div>' +
        '<div class="ftstat"><span>0.1% Low</span><b>' + st.low01 + '</b><i>fps</i></div>' +
        '<div class="ftstat"><span>Stutters</span><b>' + rp.stutters + '</b><i>frames</i></div>' +
        '<div class="ftstat"><span>Dropped</span><b>' + rp.dropped + '</b><i>frames</i></div>' +
      '</div>' +
      '<div class="sechead">Your PC</div><div class="verdict">' + esc(rp.verdict.text) + '</div>' +
      '<div class="sechead">Your Connection</div><div class="verdict">' +
        esc(rp.net.text.charAt(0).toUpperCase() + rp.net.text.slice(1)) + ' during the same period.</div>' +
      '<div class="sechead">Which One Was It</div><div class="verdict ftfinal">' + esc(rp.blame) + '</div>';
    showPanel("ovReport");
  });
}

/* ============ detail ============
   A card's detail is the card. It is lifted off the board onto its own layer
   and grows into the large state: everything it showed small moves to its
   place in the large one, and what only the large state has (what the box is,
   the tools, the range) opens out of nothing in the same motion. Closing is
   the same motion backwards, into the slot it left. One clock, one curve for
   every part, so nothing arrives early or late. */
var detailSlot = null, detailGrow = null, closingKey = null;
function detailRect(){
  var gap = MO.px("--sp-32");
  var W = Math.min(1040, window.innerWidth - gap * 2), H = Math.min(760, window.innerHeight - gap * 2);
  return {l:(window.innerWidth - W) / 2, t:(window.innerHeight - H) / 2, w:W, h:H};
}
function slotRect(){
  var r = detailSlot.getBoundingClientRect();
  return {l:r.left, t:r.top, w:r.width, h:r.height};
}
function placeCard(c, r){ c.style.left = r.l + "px"; c.style.top = r.t + "px"; c.style.width = r.w + "px"; c.style.height = r.h + "px"; }
/* The card's content as it is on the board, standing in for it while the card
   grows out of its slot or shrinks back: canvases are copied, being pictures */
function cardGhost(c, r){
  var g = c.cloneNode(true), src = c.querySelectorAll("canvas"), dst = g.querySelectorAll("canvas");
  for (var i = 0; i < src.length; i++){
    dst[i].width = src[i].width; dst[i].height = src[i].height;
    try { dst[i].getContext("2d").drawImage(src[i], 0, 0); } catch(err){}
  }
  g.classList.remove("growing", "open", "gshell");
  g.classList.add("cghost");
  g.removeAttribute("id"); g.removeAttribute("style");
  if (c.style.getPropertyValue("--crad")) g.style.setProperty("--crad", c.style.getPropertyValue("--crad"));
  placeCard(g, r);
  $("ovDetail").appendChild(g);
  return g;
}
/* Iris Valmont's open card is glass over the dark behind it: that dark,
   frosted once, is its plate (veilPlate), and while it grows out of its slot
   the board's own glass fades off it as the dark comes in */
function cardGlassFrom(c, big, small, show){
  var g = document.createElement("i"); g.className = "gfrom";
  var sx = small.w / big.w, sy = small.h / big.h, B = glassBox();
  g.style.setProperty("--gfpos", ((B.x - small.l) / sx).toFixed(2) + "px " + ((B.y - small.t) / sy).toFixed(2) + "px");
  g.style.setProperty("--gfsize", (B.w / sx).toFixed(2) + "px " + (B.h / sy).toFixed(2) + "px");
  c.insertBefore(g, c.firstChild);
  return g.animate(show ? [{opacity:0}, {opacity:1}] : [{opacity:1}, {opacity:0}],
                   {duration:MO.ms(show ? "--dur-exit" : "--dur-enter"), easing:MO.tok(show ? "--ease-in" : "--ease-out"), fill:"forwards"});
}

/* Opening: the card takes its open size and place at once, and a transform
   carries it there from its slot, so nothing is laid out or redrawn on the way.
   What it showed on the board fades off it as it starts out, and its open
   content fades in as it arrives. Closing is the same backwards. */
function growCard(e, open, done){
  var c = e.card, lay = $("ovDetail");
  if (detailGrow){ detailGrow.forEach(function(a){ a.finish(); }); detailGrow = null; }
  lay.querySelectorAll(".cghost").forEach(function(g){ g.remove(); });
  c.querySelectorAll(".gfrom").forEach(function(g){ g.remove(); });
  var dur = MO.ms(open ? "--dur-grow" : "--dur-shrink"), ease = MO.tok(open ? "--ease-out" : "--ease");
  var from, to, ghost;
  var rectOf = function(x){ var r = x.getBoundingClientRect(); return {l:r.left, t:r.top, w:r.width, h:r.height}; };
  c.classList.add("growing");
  if (open){
    from = rectOf(c);
    ghost = cardGhost(c, from);
    detailSlot = document.createElement("div"); detailSlot.className = "cardslot";
    c.parentNode.insertBefore(detailSlot, c);
    lay.classList.add("show");
    c.querySelector(".x-what").appendChild($("dWhat"));
    c.querySelector(".x-tools").appendChild($("dTools"));
    c.appendChild($("dActs"));
    lay.appendChild(c);
    c.classList.add("open");
    to = detailRect(); placeCard(c, to);
    if (veilBuild(from)) veilPlate(c, to);
  } else {
    from = {l:parseFloat(c.style.left), t:parseFloat(c.style.top), w:c.offsetWidth, h:c.offsetHeight};
    to = slotRect();
    if (!c.classList.contains("gshell")) veilPlate(c, from);
    /* the small card, laid out on its own from a copy, its chart drawn fresh into the copy */
    ghost = cardGhost(c, to);
    ghost.querySelectorAll(".dacts, .x-what > *, .x-tools > *, .gfrom").forEach(function(x){ x.remove(); });
    ghost.querySelectorAll("[id]").forEach(function(x){ x.removeAttribute("id"); });
    var gs = ghost.querySelector(".spark"), gc = ghost.querySelector("canvas.line");
    if (gs && gc) paintLine(Object.assign({}, e, {spark:gs, cv:gc, card:ghost, lastSample:-1}), 0);
  }
  e.chartFrom = e.chartTo = 0;
  if (MO.still()){
    ghost.remove();
    var a0 = c.animate([{opacity:open ? 0 : 1}, {opacity:open ? 1 : 0}], {duration:dur, easing:ease});
    a0.onfinish = function(){ detailGrow = null; c.classList.remove("growing"); if (done) done(); };
    detailGrow = [a0];
    return;
  }
  var big = open ? to : from, small = open ? from : to, opt = {duration:dur, easing:ease, fill:"forwards"}, anims = [];
  var shrunk = "translate(" + (small.l - big.l) + "px," + (small.t - big.t) + "px) scale(" + small.w / big.w + "," + small.h / big.h + ")";
  var moved = "translate(" + (big.l - small.l) + "px," + (big.t - small.t) + "px)";
  c.style.transformOrigin = "0 0";
  anims.push(c.animate(open ? [{transform:shrunk}, {transform:"none"}] : [{transform:"none"}, {transform:shrunk}], opt));
  /* the board's content rides on the card's corner, out early going, in late coming back */
  anims.push(ghost.animate(open ? [{transform:"none"}, {transform:moved}] : [{transform:moved}, {transform:"none"}], opt));
  anims.push(ghost.animate(open ? [{opacity:1}, {opacity:0, offset:.35}, {opacity:0}] : [{opacity:0}, {opacity:0, offset:.65}, {opacity:1}], opt));
  Array.prototype.forEach.call(c.children, function(x){
    if (x.classList.contains("gfrom")) return;
    anims.push(x.animate(open ? [{opacity:0}, {opacity:0, offset:.45}, {opacity:1}] : [{opacity:1}, {opacity:0, offset:.35}, {opacity:0}], opt));
  });
  var glass = c.classList.contains("gshell") ? cardGlassFrom(c, big, small, !open) : null;
  detailGrow = anims;
  anims[0].onfinish = function(){
    detailGrow = null;
    /* landed first, then the motion let go, so no frame shows the card between the two */
    c.classList.remove("growing");
    if (done) done();
    anims.forEach(function(x){ x.cancel(); });
    ghost.remove();
    if (glass && open) glass.effect.target.remove();
    c.style.transformOrigin = "";
    if (detailKey) drawDetail();
    if (heldData){ var d = heldData; heldData = null; render(d); }
  };
}

function openDetail(key){
  var e = els[key]; if (!e || detailKey) return;
  detailKey = key; detailHist = e.long || null; detailN = e.lastSample;
  fastReset(); paintFast();
  paintBell(); sfx("expand");
  if (traceTimer){ clearInterval(traceTimer); traceTimer = null; }
  setRange(cardMins(key), false);
  refreshDetailStats();
  growCard(e, true);
  showPanel("ovDetail");
  loadHistory();
}
/* instant: the card is going away under it, so it goes straight back */
function closeDetail(instant){
  if (!detailKey) return;
  var key = detailKey, e = els[key], closedHist = detailHist;
  if (traceTimer){ clearInterval(traceTimer); traceTimer = null; }
  keepRange(key, detailMins);
  fastStop();
  detailKey = null; closingKey = key;
  if (!instant) sfx("collapse");
  hidePanel("ovDetail");
  var land = function(){
    var c = e && e.card;
    if (c){
      c.classList.remove("open", "growing", "gshell");
      c.querySelectorAll(".gfrom").forEach(function(g){ g.remove(); });
      c.style.left = c.style.top = c.style.width = c.style.height = "";
      $("dParts").appendChild($("dWhat")); $("dParts").appendChild($("dTools")); $("dParts").appendChild($("dActs"));
      if (detailSlot && detailSlot.parentNode) detailSlot.parentNode.replaceChild(c, detailSlot);
      e.buf = (cfg[key] && cfg[key].history || []).slice(); e.lastSample = -1;
      e.long = cardMins(key) > 1 ? closedHist : null; e.longAt = Date.now();
    }
    detailSlot = null; closingKey = null;
    if (!detailKey) fastReset();
    $("ovDetail").classList.remove("show");
    if (e) paintLine(e, 0);
  };
  if (instant || !e || !detailSlot) return land();
  growCard(e, false, land);
}
function refreshDetailStats(){
  var t = cfg[detailKey]; if (!t) return;
  $("dWhat").textContent = describeTarget(t);
}
/* the open card's chart, and the closing one's all the way back into its slot */
function drawDetail(key){
  key = key || detailKey;
  var e = els[key]; if (!e || (key !== detailKey && key !== closingKey)) return;
  var box = e.spark, W = box.clientWidth; if (!W) return;
  var span = e.chartTo - e.chartFrom, a = span > 1 ? (box.clientHeight - e.chartFrom) / span : 1;
  /* closing, the axes go on the shrink's own clock, so the chart lands with the card */
  if (key === closingKey && e.shrink){ var sp = e.shrink.effect && e.shrink.effect.getComputedTiming().progress; a = sp == null ? 0 : 1 - sp; }
  e.cv.style.transition = "none"; e.cv.style.transform = "none"; e.cv.style.width = W + "px";
  /* flowing, the clock is what draws it, every frame */
  if (fast.flow && fast.key === key && !flowDraw){ fast.dirty = true; return; }
  var vals = detailHist || e.buf, n = Math.round(detailMins * 60);
  var o = {n:n, axes:Math.max(0, Math.min(1, a)), mins:detailMins, withHi:true, fixS:slowDrag ? slowDrag.S : null, thrHot:!!(slowHot || slowDrag)};
  o.fv = fineVals(key, vals, lastSeq(e), n);
  drawLine(e.cv, vals, cfg[key], o);
  e.trend.textContent = trendWord(vals.slice(-n));
}
/* ---- the slow line, dragged ----
   Only the line itself takes the pointer: the resize cursor shows on it and
   nowhere else. Dragging it is the same as typing the number in Edit: the
   value follows the pointer, the chart recolours as it goes, and letting go
   saves it. The scale holds still under the drag. */
var slowHot = false, slowDrag = null, slowHold = null;
var SLOWMIN = 1;
function snapMs(v){ var st = v < 100 ? 1 : v < 300 ? 5 : 10; return Math.max(SLOWMIN, Math.round(v / st) * st); }
/* below the chart's floor the slow line carries on at the floor's own rate, or
   faster where it must, so it always reaches SLOWMIN by the chart's bottom edge
   (room: the pixels from the floor to that edge). Milliseconds per pixel. */
function belowRate(S, ih, room){ return Math.max((S.knee - S.lo) / (S.split * ih), (S.lo - SLOWMIN) / Math.max(1, room)); }
function wireSlowLine(e, key){
  var cv = e.cv, tip = null;
  var onLine = function(ev){
    var th = cv._thr, c = e.card;
    if (!th || !c.classList.contains("open") || c.classList.contains("growing") || detailKey !== key) return false;
    var r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    return x >= th.l && x <= th.r && Math.abs(y - th.y) <= 6;
  };
  var hot = function(on){ if (slowHot !== on){ slowHot = on; drawSoon(); } cv.style.cursor = on ? "ns-resize" : ""; };
  var value = function(ev){
    var r = cv.getBoundingClientRect(), y = ev.clientY - r.top, d = slowDrag, yb = d.t + d.ih;
    var v = y <= yb ? unscaleY(d.S, (yb - y) / d.ih) : d.S.lo - (y - yb) * belowRate(d.S, d.ih, d.H - yb);
    return Math.min(snapMs(v), Math.round(d.S.top));
  };
  var showTip = function(ev, v){
    if (!tip){
      tip = document.createElement("div"); tip.className = "slowtip";
      tip.innerHTML = '<span class="stl">Slow above</span><span class="stv"><b></b><i>ms</i></span>';
      document.body.appendChild(tip);
      cv.style.cursor = "none";
    }
    tip.querySelector("b").textContent = v;
    /* centred on the pointer: it is the pointer while the line is held */
    tip.style.transform = "translate3d(" + Math.round(ev.clientX - tip.offsetWidth / 2) + "px," + Math.round(ev.clientY - tip.offsetHeight / 2) + "px,0)";
  };
  cv.addEventListener("pointermove", function(ev){
    if (!slowDrag){ hot(onLine(ev)); return; }
    var v = value(ev);
    slowDrag.v = v; slowHold = {key:key, v:v, until:Infinity};
    if (cfg[key]) cfg[key].highMs = v;
    showTip(ev, v);
    drawSoon();
  });
  cv.addEventListener("pointerleave", function(){ if (!slowDrag) hot(false); });
  cv.addEventListener("pointerdown", function(ev){
    if (ev.button !== 0 || !onLine(ev)) return;
    ev.preventDefault(); ev.stopPropagation();
    try { cv.setPointerCapture(ev.pointerId); } catch(err){}
    var th = cv._thr, now = cfg[key] ? cfg[key].highMs : 0;
    slowDrag = {S:th.S, t:th.t, ih:th.ih, H:th.H, v:now, from:now};
    showTip(ev, now);
    drawSoon();
  });
  var end = function(){
    if (!slowDrag) return;
    var d = slowDrag; slowDrag = null;
    if (tip){ tip.remove(); tip = null; }
    cv.style.cursor = slowHot ? "ns-resize" : "";
    drawSoon();
    if (d.v !== d.from){ sfx("drop"); saveSlow(key, d.v); }
    else slowHold = null;
  };
  cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end); cv.addEventListener("lostpointercapture", end);
}
function saveSlow(key, v){
  var list = boardList(), i = list.findIndex(function(t){ return tkey(t.host, t.probe, t.port, t.dyn) === key; });
  if (i < 0){ slowHold = null; return; }
  list[i].highMs = v;
  slowHold = {key:key, v:v, until:Date.now() + 6000};
  api("/targets", {targets:list}).then(function(){
    notifyConfirm("Slow above is now " + v + "ms.", "The same as changing it in Edit. Testing carries on as before.", "edit");
    setTimeout(tick, 300);
  });
}
/* ---- 1s or 200 ms ----
   Only the open watch can be checked every 200 ms, only while it is open,
   and it opens at one second every time. History, numbers and alerts stay
   at one a second: the faster checks are drawn, never stored or counted.
   At 200 ms the chart runs on a clock, redrawn every frame: each reading is
   placed by when it was sent and the line is drawn in up to the clock, so
   it flows on evenly. The clock starts where the one-second chart stands
   and, switched back, runs on until it meets the newest second again, so
   neither way jumps. Connection watches stay at one second (the note says why). */
var FASTCPU = "30%";       /* measured: one watch open, flowing, 60 s at each rate, three rounds: +29.7% of one core */
var fast = null;
function fastReset(){
  if (fast){ clearInterval(fast.timer); cancelAnimationFrame(fast.raf); }
  fast = {on:false, key:detailKey || "", at:0, m:{}, hi:-1, timer:0, busy:false, anchor:null, flow:false, dirty:false, off:0, late:[], raf:0, t0:0};
}
fastReset();
function fastAllowed(key){ var t = cfg[key]; return !!t && t.probe !== "tcp"; }
function paintFast(){
  var sw = $("dFast"), ok = !!detailKey && fastAllowed(detailKey);
  sw.classList.toggle("on", fast.on); sw.classList.toggle("off", !ok);
  sw.setAttribute("aria-checked", fast.on ? "true" : "false"); sw.setAttribute("aria-disabled", ok ? "false" : "true");
  $("dFastNote").textContent = ok ? "200 ms adds about " + FASTCPU + " of one CPU core while this watch is open."
    : "Connection watches stay at one check a second: five connections a second can trip a server's rate limit and show losses that are not real.";
}
function setFast(on){
  var key = detailKey;
  if (!key || fast.on === on || (on && !fastAllowed(key))) return;
  fast.on = on; fast.key = key;
  clearInterval(fast.timer); fast.timer = 0;
  api("/fast", {key:key, on:on});
  if (on){ fast.timer = setInterval(fineFetch, 200); fineFetch(); }
  paintFast(); sfx("select");
}
/* closing: back to one second at once; what was drawn stays until it has landed */
function fastStop(){
  fast.flow = false; cancelAnimationFrame(fast.raf);
  if (!fast.on) return;
  clearInterval(fast.timer); fast.timer = 0; fast.on = false;
  api("/fast", {key:fast.key, on:false});
}
/* when a one-second check left, from the newest one the engine has settled */
function sentAt(seq){ var a = fast.anchor; return a[1] + (seq - a[0]) * 1000; }
function lastSeq(e){ return (detailHist ? detailN : e.lastSample) - 1; }
/* the right edge of the one-second chart: its newest reading, 200 ms ones included */
function edgeOf(e){
  var m = fast.m, end = lastSeq(e), k = 0;
  while (m[(end + 1) * 5] !== undefined) end++;
  while (k < 4 && m[end * 5 + k + 1] !== undefined) k++;
  return {seq:end, k:k};
}
function edgeTime(e){ var d = edgeOf(e); return sentAt(d.seq) + d.k * 200; }
function clockNow(){ return performance.timeOrigin + performance.now(); }
function fineFetch(){
  if (fast.busy || !fast.on || detailKey !== fast.key) return;
  var f0 = fast, key = f0.key;
  f0.busy = true;
  fetch("/fine.json?key=" + encodeURIComponent(key) + "&after=" + f0.at + "&t=" + Date.now(), {cache:"no-store"})
    .then(function(r){ return r.json(); })
    .then(function(f){
      f0.busy = false;
      if (fast !== f0) return;
      if (f.main && f.main[0] >= 0) f0.anchor = f.main;
      var now = clockNow(), first = !f0.at, e0 = els[key];
      /* switching on, the chart as it stands is where the clock starts, and
         readings from an earlier time at 200 ms are left out */
      var pre = !f0.flow && e0 ? edgeOf(e0) : null;
      (f.rows || []).forEach(function(r){
        if (first && pre && (r[1] < pre.seq || (r[1] === pre.seq && r[2] <= pre.k))){ f0.at = Math.max(f0.at, r[0]); return; }
        f0.at = Math.max(f0.at, r[0]); f0.hi = Math.max(f0.hi, r[1]);
        f0.m[r[1] * 5 + r[2]] = r[3] < 0 ? (r[2] ? -2 : -1) : r[3];
        /* how late a reading reaches the page: the clock runs that far behind */
        if (f0.anchor && r[3] >= 0 && !first) f0.late.push(now - sentAt(r[1]) - r[2] * 200);
      });
      if (f0.late.length > 40) f0.late = f0.late.slice(-40);
      if (!f.fast && f0.on) api("/fast", {key:key, on:true});      /* the engine restarted: ask again */
      if (f0.on && !f0.flow && f0.anchor && pre) flowStart(pre);
    }).catch(function(){ f0.busy = false; });
}
function flowStart(pre){
  var e = els[fast.key]; if (!e) return;
  fast.off = clockNow() - (sentAt(pre.seq) + pre.k * 200);
  fast.flow = true; fast.t0 = performance.now();
  cancelAnimationFrame(fast.raf);
  fast.raf = requestAnimationFrame(flowFrame);
}
function flowFrame(now){
  var f = fast, e = els[f.key];
  if (!f.flow || !e || detailKey !== f.key){ f.flow = false; return; }
  var dt = Math.min(100, now - f.t0); f.t0 = now;
  /* at 200 ms the clock stays just behind the latest reading; switched back,
     it catches up with the newest second and hands over to the one-second chart */
  var want = 0;
  if (f.on){ var l = f.late.slice().sort(function(a, b){ return a - b; }); want = Math.min(2000, Math.max(250, (l.length ? l[Math.floor(l.length * .95)] : 400) + 80)); }
  f.off += Math.max(-dt * .12, Math.min(dt * .12, want - f.off));
  if (!f.on && clockNow() - f.off >= edgeTime(e)){ f.flow = false; drawDetail(f.key); return; }
  var cv = e.cv, px = cv._fl && cv._fh ? (clockNow() - f.off - cv._fh) / 200 * cv._slotPx : Infinity;
  if (!f.dirty && px >= 0 && px < cv._slotPx){
    /* moved a whole device pixel at a time, the smallest step a screen shows:
       every move costs the window a whole new frame */
    if (Math.abs(px - cv._shiftPx) * (window.devicePixelRatio || 1) >= 1){
      cv._shiftPx = px; cv._fl.c.style.transform = "translate3d(" + (-px).toFixed(2) + "px,0,0)";
      if (chOn === cv) chartRead(cv);
    }
  } else { f.dirty = false; flowDraw = true; drawDetail(f.key); flowDraw = false; }
  f.raf = requestAnimationFrame(flowFrame);
}
var flowDraw = false;
/* the open chart at five points a second: each second's own reading, the
   200 ms ones after it where there are any, else the point on the straight
   line to the next second, which is where the one-second chart draws it.
   Flowing, each point also gets its place by when it was sent */
function fineVals(key, vals, last, n){
  var m = fast.m, nv = Math.min(vals.length, n), flow = fast.flow && fast.anchor;
  if (fast.key !== key || (!flow && fast.hi < last - nv + 1) || !nv) return null;
  var b0 = vals.length - nv, out = [], real = [], kv = [], sec = vals.slice(-nv), pos = flow ? [] : null, tms = flow ? [] : null;
  var head = flow ? clockNow() - fast.off : 0, N = 5 * (n - 1) + 1;
  var one = function(seq){ return seq <= last ? vals[b0 + nv - 1 - (last - seq)] : m[seq * 5]; };
  var end = last; while (m[(end + 1) * 5] !== undefined) end++;
  var put = function(v, r, k, seq, s){
    out.push(v); real.push(r); kv.push(k);
    if (flow){ var t = sentAt(seq) + s * 200; pos.push((N - 1) - (head - t) / 200); tms.push(t); }
  };
  for (var seq = last - nv + 1; seq <= end; seq++){
    var a = one(seq), b = seq < end ? one(seq + 1) : undefined;
    put(a, 1, a, seq, 0);
    for (var s = 1; s <= 4; s++){
      var f = m[seq * 5 + s];
      if (f !== undefined){
        put(f, 1, f, seq, s);
        if (seq <= last && f >= 0){ var si = nv - 1 - (last - seq); if (!(sec[si] >= f)) sec[si] = f; }
        continue;
      }
      if (b === undefined) break;
      var both = a != null && a >= 0 && b != null && b >= 0;
      /* a point on the straight line takes that second's colour, as the one-second line has it */
      put(both ? a + (b - a) * s / 5 : null, 0, both ? Math.max(a, b) : null, seq, s);
    }
  }
  /* flowing, the scale is the one-second readings in view at the clock */
  var scale = null;
  if (flow){
    scale = [];
    for (var q = last - nv + 1; q <= end; q++){ var tq = sentAt(q); if (tq <= head + 1 && tq >= head - (n - 1) * 1000 - 1) scale.push(one(q)); }
  }
  return {vals:out, real:real, kv:kv, sec:sec, pos:pos, tms:tms, head:head, scale:scale};
}
$("dFast").addEventListener("click", function(){ setFast(!fast.on); });
$("dFast").addEventListener("keydown", function(ev){ if (ev.key === " " || ev.key === "Enter"){ ev.preventDefault(); setFast(!fast.on); } });
/* one redraw a frame at most, however fast the range is asked to change */
var drawQueued = 0;
function drawSoon(){ if (!drawQueued) drawQueued = requestAnimationFrame(function(){ drawQueued = 0; if (detailKey) drawDetail(); }); }
window.addEventListener("resize", function(){
  var tm = $("ovTool").querySelector(".mo");
  if (tm.classList.contains("boxsize")){ var r = detailRect(); tm.style.width = r.w + "px"; tm.style.height = r.h + "px"; }
  var e = detailKey && els[detailKey];
  if (e && e.card.classList.contains("open") && !detailGrow){ placeCard(e.card, detailRect()); }
});

/* ---- how far back the graph goes ----
   From one minute to four hours. Dragging the handle and the wheel move it
   continuously and the graph follows at once, one redraw a frame; clicking
   a milestone or the arrow keys ease it there. The whole four hours are
   fetched once and sliced here. */
var RANGES = [1, 2, 5, 10, 15, 30, 60, 120, 240], detailHist = null, detailN = 0, rangeTween = 0, rangeTarget = 1;
function rangePos(m){            /* minutes -> 0..1, milestones evenly spaced */
  m = Math.max(RANGES[0], Math.min(RANGES[RANGES.length - 1], m));
  for (var i = 1; i < RANGES.length; i++){
    if (m <= RANGES[i]) return (i - 1 + Math.log(m / RANGES[i-1]) / Math.log(RANGES[i] / RANGES[i-1])) / (RANGES.length - 1);
  }
  return 1;
}
function rangeMins(p){           /* 0..1 -> minutes */
  var f = Math.max(0, Math.min(1, p)) * (RANGES.length - 1), i = Math.min(RANGES.length - 2, Math.floor(f));
  return RANGES[i] * Math.pow(RANGES[i+1] / RANGES[i], f - i);
}
function rangeWords(m){
  var whole = Math.max(1, Math.round(m));
  if (whole >= 60){ var h = Math.round(whole / 6) / 10; return h + (h === 1 ? " hour" : " hours"); }
  return whole + (whole === 1 ? " minute" : " minutes");
}
function buildTicks(){
  var t = $("dRangeTicks"); if (t.childNodes.length) return;
  t.innerHTML = RANGES.map(function(m){
    return '<button data-m="' + m + '" style="left:' + (rangePos(m) * 100).toFixed(3) + '%">' + (m >= 60 ? m / 60 + "h" : m + "m") + '</button>';
  }).join("");
  t.addEventListener("click", function(ev){
    var b = ev.target.closest("button"); if (b) setRange(+b.dataset.m, true);
  });
}
/* tween the range itself, from wherever it is now, so the graph eases between
   the two; a new target mid-way picks up from the current value */
function setRange(m, animate){
  buildTicks();
  m = Math.max(RANGES[0], Math.min(RANGES[RANGES.length - 1], m));
  rangeTarget = m;
  cancelAnimationFrame(rangeTween);
  if (!animate || reduced()){ paintRange(m); return; }
  var from = detailMins, t0 = performance.now(), dur = msVar("--dur-quick");
  (function step(now){
    var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    paintRange(Math.exp(Math.log(from) + (Math.log(m) - Math.log(from)) * e));
    if (k < 1) rangeTween = requestAnimationFrame(step);
  })(t0);
}
function paintRange(m){
  detailMins = Math.max(RANGES[0], Math.min(RANGES[RANGES.length - 1], m));
  var p = rangePos(detailMins) * 100;
  $("dRangeThumb").style.left = p + "%"; $("dRangeFill").style.width = p + "%";
  $("dRangeThumb").setAttribute("aria-valuenow", String(Math.round(detailMins)));
  $("dRangeThumb").setAttribute("aria-valuetext", rangeWords(detailMins));
  $("dRangeTicks").querySelectorAll("button").forEach(function(b){ b.classList.toggle("on", +b.dataset.m === Math.round(rangeTarget)); });
  if (detailKey){ keepRange(detailKey, detailMins); drawSoon(); }
}
function nearestRange(m){
  var best = RANGES[0];
  RANGES.forEach(function(r){ if (Math.abs(Math.log(r / m)) < Math.abs(Math.log(best / m))) best = r; });
  return best;
}
/* the wheel moves the range by a share of itself, at once, so it feels the
   same at one minute as at four hours */
function rangeWheel(ev){
  ev.preventDefault();
  var steps = ev.deltaMode === 1 ? ev.deltaY / 3 : ev.deltaY / 100;
  cancelAnimationFrame(rangeTween);
  rangeTarget = Math.max(RANGES[0], Math.min(RANGES[RANGES.length - 1], rangeTarget * Math.pow(1.15, steps)));
  paintRange(rangeTarget);
}
(function wireRange(){
  var track = $("dRangeTrack"), thumb = $("dRangeThumb"), drag = false;
  /* the handle sits exactly under the pointer while it drags */
  function at(ev){ var r = track.getBoundingClientRect(); return rangeMins((ev.clientX - r.left) / r.width); }
  track.addEventListener("pointerdown", function(ev){
    drag = true; track.setPointerCapture(ev.pointerId); thumb.classList.add("held");
    if (ev.target === thumb){ return; }
    setRange(at(ev), true);
  });
  track.addEventListener("pointermove", function(ev){
    if (!drag) return;
    cancelAnimationFrame(rangeTween);
    rangeTarget = at(ev); paintRange(rangeTarget);
  });
  function up(){ drag = false; thumb.classList.remove("held"); }
  track.addEventListener("pointerup", up); track.addEventListener("pointercancel", up);
  thumb.addEventListener("keydown", function(ev){
    var i = RANGES.indexOf(nearestRange(rangeTarget));
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp"){ setRange(RANGES[Math.min(RANGES.length - 1, i + 1)], true); ev.preventDefault(); }
    if (ev.key === "ArrowLeft" || ev.key === "ArrowDown"){ setRange(RANGES[Math.max(0, i - 1)], true); ev.preventDefault(); }
  });
})();
/* The same slider anywhere else a chart needs it (Keep watching): the same
   milestones, the same drag, click, keys and wheel, built into host.
   onChange(minutes) is called as it moves. */
function rangeSlider(host, start, onChange){
  host.innerHTML = '<div class="rbody"><div class="rtrack"><i class="rfill"></i><span class="rthumb" role="slider" tabindex="0" aria-label="How far back the charts go" aria-valuemin="1" aria-valuemax="240"></span></div>' +
    '<div class="rticks">' + RANGES.map(function(m){ return '<button data-m="' + m + '" style="left:' + (rangePos(m) * 100).toFixed(3) + '%">' + (m >= 60 ? m / 60 + "h" : m + "m") + '</button>'; }).join("") + '</div></div>';
  var track = host.querySelector(".rtrack"), thumb = host.querySelector(".rthumb"), fill = host.querySelector(".rfill"), ticks = host.querySelector(".rticks");
  var cur = start || 10, target = cur, tween = 0, drag = false;
  function paint(m){
    cur = Math.max(RANGES[0], Math.min(RANGES[RANGES.length - 1], m));
    var p = rangePos(cur) * 100;
    thumb.style.left = p + "%"; fill.style.width = p + "%";
    thumb.setAttribute("aria-valuenow", String(Math.round(cur))); thumb.setAttribute("aria-valuetext", rangeWords(cur));
    ticks.querySelectorAll("button").forEach(function(b){ b.classList.toggle("on", +b.dataset.m === Math.round(target)); });
    onChange(cur);
  }
  function set(m, animate){
    m = Math.max(RANGES[0], Math.min(RANGES[RANGES.length - 1], m)); target = m;
    cancelAnimationFrame(tween);
    if (!animate || reduced()){ paint(m); return; }
    var from = cur, t0 = performance.now(), dur = msVar("--dur-quick");
    (function step(now){
      var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      paint(Math.exp(Math.log(from) + (Math.log(m) - Math.log(from)) * e));
      if (k < 1) tween = requestAnimationFrame(step);
    })(t0);
  }
  function at(ev){ var r = track.getBoundingClientRect(); return rangeMins((ev.clientX - r.left) / r.width); }
  track.addEventListener("pointerdown", function(ev){
    drag = true; track.setPointerCapture(ev.pointerId); thumb.classList.add("held");
    if (ev.target !== thumb) set(at(ev), true);
  });
  track.addEventListener("pointermove", function(ev){ if (!drag) return; cancelAnimationFrame(tween); target = at(ev); paint(target); });
  var up = function(){ drag = false; thumb.classList.remove("held"); };
  track.addEventListener("pointerup", up); track.addEventListener("pointercancel", up);
  ticks.addEventListener("click", function(ev){ var b = ev.target.closest("button"); if (b) set(+b.dataset.m, true); });
  thumb.addEventListener("keydown", function(ev){
    var i = RANGES.indexOf(nearestRange(target));
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp"){ set(RANGES[Math.min(RANGES.length - 1, i + 1)], true); ev.preventDefault(); }
    if (ev.key === "ArrowLeft" || ev.key === "ArrowDown"){ set(RANGES[Math.max(0, i - 1)], true); ev.preventDefault(); }
  });
  paint(cur);
  return {set:set, get:function(){ return cur; },
    wheel:function(ev){
      ev.preventDefault();
      var steps = ev.deltaMode === 1 ? ev.deltaY / 3 : ev.deltaY / 100;
      cancelAnimationFrame(tween);
      target = Math.max(RANGES[0], Math.min(RANGES[RANGES.length - 1], target * Math.pow(1.15, steps)));
      paint(target);
    }};
}
function loadHistory(){
  var key = detailKey;
  fetch("/history.json?key=" + encodeURIComponent(key) + "&mins=240&t=" + Date.now(), {cache:"no-store"})
    .then(function(r){ return r.json(); })
    .then(function(h){ if (detailKey !== key) return; detailHist = h.values || []; detailN = h.n || 0; if (!detailGrow) drawDetail(); }).catch(function(){});
}
var ROUTETITLE = "The Route";
function runTrace(){
  var t = cfg[detailKey]; if (!t) return;
  var host = t.host, dest = t.name;
  openTool(ROUTETITLE, routeSkeleton("trace", host), 0, "route", "", "box");
  api("/trace", {host:host}).then(function(){
    if (traceTimer) clearInterval(traceTimer);
    traceTimer = setInterval(function(){
      if (toolMode !== ROUTETITLE){ clearInterval(traceTimer); traceTimer = null; return; }
      fetch("/trace.json?host=" + encodeURIComponent(host) + "&t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(x){
        if (toolMode !== ROUTETITLE) return;
        if (x.error){ setBody($("tBody"), '<p class="fnote">' + esc(x.error) + '</p>'); clearInterval(traceTimer); traceTimer = null; return; }
        if (!x.hops || !x.hops.length) return;
        traceHops[host] = traceHops[""] = x.hops.length;
        var st = routeStory(x.hops, dest, false);
        var head = '<p class="fnote">' + (x.running
          ? "Looked " + x.round + " of " + x.rounds + " times. Each step is checked three times, so a single slow answer does not mislead."
          : "Each step was checked three times. The time is how long it takes to get that far and back.") + '</p>';
        setBody($("tBody"), verdict(st.level, esc(st.text)).replace('class="tverd', 'class="tverd top') + head + routeRows(x.hops, dest, false) +
          (x.running ? "" : '<div class="actions"><button class="btn" id="rtAgain">Look Again</button></div>'));
        var again = $("rtAgain"); if (again) again.addEventListener("click", function(){ runTrace(); });
        if (!x.running){ clearInterval(traceTimer); traceTimer = null; }
      }).catch(function(){});
    }, 700);
  });
}
/* steps still to come, each in the shape of a real one */
function routeHops(n, live){
  var h = '<ol class="route' + (live ? " live" : "") + '">';
  for (var i = 0; i < n; i++) h += '<li class="hop sk-hop"><span class="node">' + (i + 1) + '</span><span class="hname"><b><span class="sk skt" style="width:' + (40 + (i * 17) % 35) + '%"></span></b><small><span class="sk skt" style="width:' + (25 + (i * 11) % 20) + '%"></span></small></span>' +
    '<span class="htime">' + meter(0, "", true) + '<b><span class="sk skt" style="width:2.6em"></span></b></span>' + (live ? '<span class="hopbar"></span>' : '') + '<span class="hloss"></span></li>';
  return h + '</ol>';
}
/* the finished route's page, with nothing in it yet: the same parts in the same order */
var traceHops = {};
function routeSkeleton(kind, host){
  var n = traceHops[host] || traceHops[""] || 12;
  if (kind === "path") return '<p class="fnote">' + PATHSAY + '</p>' + skVerdict(true) + routeHops(n, true);
  return skVerdict(true) + '<p class="fnote">Looked 1 of 3 times. Each step is checked three times, so a single slow answer does not mislead.</p>' + routeHops(n, false);
}
/* replace a body's content only when it changed. The first real content
   after a placeholder hands off from it; later updates replace in place. */
function setBody(el, html){
  if (el.dataset.k === html) return;
  el.dataset.k = html;
  if (el.dataset.sk === "1"){
    /* the placeholder already holds every block in place: the content lands
       where it stands and only fades up, so nothing moves */
    el.dataset.sk = ""; el.innerHTML = html;
    if (!MO.still()) Array.prototype.forEach.call(el.children, function(c){ c.animate([{opacity:.35}, {opacity:1}], {duration:MO.ms("--dur-quick"), easing:MO.tok("--ease-out")}); });
    return;
  }
  var live = el.querySelector(":scope > .swap-new");
  (live || el).innerHTML = html;
}

/* ============ every check behind a card ============
   The raw probes the numbers are built from, newest first, so a number that
   looks wrong can be traced back to exactly what was sent and what came back. */
var RAWTITLE = "Every Check";
/* the checks are kept by the engine, so they are fetched first and the
   window opens with them in it: there is nothing to wait for, and nothing moves */
function openRaw(){
  var t = cfg[detailKey]; if (!t) return;
  var key = t.key;
  fetch("/raw.json?key=" + encodeURIComponent(key) + "&t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(x){
    if (detailKey !== key) return;
    rawKey = key; rawSeen = "";
    openTool(RAWTITLE, "", 0, "raw", "", "box");
    $("tBody").dataset.sk = "";
    rawPaint(x);
  }).catch(function(){});
}
var rawKey = null, rawSeen = "";
/* A terminal: it follows the newest line at the bottom; scrolled away from
   the bottom it stays exactly where it was left, even as the oldest lines
   drop off the top, until it is scrolled back down. */
function termAtEnd(tb){ return tb.scrollTop + tb.clientHeight >= tb.scrollHeight - 4; }
function termFollow(){
  $("tBody").querySelectorAll(".termbody").forEach(function(tb){
    if (tb._wired) return;
    tb._wired = true; tb._follow = true;
    tb.scrollTop = tb.scrollHeight;
    tb.addEventListener("scroll", function(){ tb._follow = termAtEnd(tb); tb._keep = tb.scrollTop; }, {passive:true});
  });
}
function termWrite(tb, html){
  if (tb._follow){ tb.innerHTML = html; tb.scrollTop = tb.scrollHeight; return; }
  /* the first line in view, and how far into it, found again after the rewrite */
  var top = tb.scrollTop, mark = null, off = 0;
  var spans = tb.querySelectorAll("[data-t]");
  for (var i = 0; i < spans.length; i++){ if (spans[i].offsetTop + spans[i].offsetHeight > top){ mark = spans[i].dataset.t; off = top - spans[i].offsetTop; break; } }
  tb.innerHTML = html;
  var again = mark ? tb.querySelector('[data-t="' + CSS.escape(mark) + '"]') : null;
  tb.scrollTop = again ? again.offsetTop + off : top;
  tb._follow = false;
}
/* each check written as the same tool would print it in a terminal: Windows'
   own ping for a ping, tcping for a connection; oldest at the top, newest at
   the bottom, and the totals under them as ping prints them when stopped */
function termLines(t, x, rows){
  var tcp = t.probe === "tcp", ip = x.address || t.host, port = t.port || 443, out = [];
  var named = t.host && x.address && t.host !== x.address;
  out.push('<span class="tp">C:\\Users\\you&gt;</span> ' + (tcp ? "tcping -t " + esc(t.host) + " " + port : "ping -t " + esc(t.host)), "");
  out.push(tcp ? "Probing " + esc(ip) + ":" + port + "/tcp - every second:" : "Pinging " + esc(t.host) + (named ? " [" + esc(ip) + "]" : "") + " with 32 bytes of data:");
  rows.slice().reverse().forEach(function(r){
    var k = r.kind || (r.ms < 0 ? "lost" : "reply"), l;
    if (tcp){
      if (k === "reply") l = "Probing " + esc(ip) + ":" + port + "/tcp - Port is open - time=" + r.ms.toFixed(3) + "ms";
      else if (k === "refused") l = "Probing " + esc(ip) + ":" + port + "/tcp - Port is closed";
      else if (k === "name") l = "DNS: Could not find host - " + esc(t.host) + ", aborting";
      else l = "Probing " + esc(ip) + ":" + port + "/tcp - No response - time=" + (x.lostMs || 4000).toFixed(3) + "ms";
    } else {
      if (k === "reply") l = "Reply from " + esc(ip) + ": bytes=32 time" + (r.ms < 1 ? "<1" : "=" + r.ms) + "ms" + (r.ttl ? " TTL=" + r.ttl : "");
      else if (k === "lost") l = "Request timed out.";
      else if (k === "unreach") l = "Destination host unreachable.";
      else if (k === "name") l = "Ping request could not find host " + esc(t.host) + ". Please check the name and try again.";
      else l = "General failure.";
    }
    out.push('<span class="' + (r.ms < 0 ? "tl" : "") + '" data-t="' + esc(r.t) + '" title="sent at ' + esc(r.t) + '">' + l + '</span>');
  });
  var ok = rows.filter(function(r){ return r.ms >= 0; }).map(function(r){ return r.ms; });
  var lost = rows.length - ok.length;
  out.push("", (tcp ? "Probe statistics for " : "Ping statistics for ") + esc(ip) + ":",
    "    " + (tcp ? "Probes" : "Packets") + ": Sent = " + rows.length + ", Received = " + ok.length + ", Lost = " + lost +
    " (" + (rows.length ? Math.round(lost * 100 / rows.length) : 0) + "% loss),");
  if (ok.length){
    var mn = Math.min.apply(null, ok), mx = Math.max.apply(null, ok), av = Math.round(ok.reduce(function(a, b){ return a + b; }, 0) / ok.length);
    out.push("Approximate round trip times in milli-seconds:", "    Minimum = " + mn + "ms, Maximum = " + mx + "ms, Average = " + av + "ms");
  }
  return out.join("\n");
}
function rawPoll(){
  if (toolMode !== RAWTITLE || !rawKey) return;
  fetch("/raw.json?key=" + encodeURIComponent(rawKey) + "&t=" + Date.now(), {cache:"no-store"})
    .then(function(r){ return r.json(); }).then(rawPaint).catch(function(){});
}
function rawPaint(x){
      if (toolMode !== RAWTITLE) return;
      var t = cfg[rawKey] || {}, rows = (x.rows || []).slice(0, 300);
      var stamp = (rows[0] ? rows[0].t : "") + "|" + x.waiting;
      if (stamp === rawSeen) return;
      rawSeen = stamp;
      var lost = 0; rows.forEach(function(r){ if (r.ms < 0) lost++; });
      var secs = Math.round((x.lostMs || 4000) / 1000);
      var words = '<p class="fnote">' + esc(t.name) + ' is checked once a second at <b class="copy cp">' + esc(x.address || t.host) + '</b>' +
        (t.host && x.address && t.host !== x.address ? ' (<span class="cp">' + esc(t.host) + '</span>)' : '') +
        (t.probe === "tcp" ? ', by opening a connection to it' : ', by pinging it') +
        '. Each check waits up to ' + secs + ' seconds for an answer. Only a check that gets nothing back in that time counts as lost - a slow answer counts as slow.</p>' +
        '<p class="fnote dim">Down means three checks in a row got nothing back. Slow means the last three answers were all over ' + esc(t.highMs) + 'ms. ' +
        'Unstable means at least one in twenty of the last minute of checks were lost.' +
        (x.waiting > 1 ? ' ' + (x.waiting - 1) + ' check' + (x.waiting > 2 ? "s are" : " is") + ' still waiting for an answer right now.' : '') + '</p>' +
        '<p class="fnote dim">Below is exactly what you would see if you ran this yourself in a terminal: the last ' + rows.length + ' checks, oldest first. ' + lost + ' lost.</p>';
      var lines = termLines(t, x, rows) + '<span class="tcur"></span>';
      var host = $("tBody").querySelector(":scope > .swap-new") || $("tBody");
      var tb = host.querySelector(".termbody");
      if (!tb){
        setBody($("tBody"), '<div class="rawpage"><div class="rawtext">' + words + '</div>' +
          '<div class="term"><div class="termbar"><span>' + (t.probe === "tcp" ? "tcping" : "Command Prompt") + '</span><i></i><i></i><i></i></div>' +
          '<pre class="termbody copy">' + lines + '</pre></div></div>');
        termFollow();
        $("tBody").querySelectorAll(".termbody").forEach(function(e){ e.scrollTop = e.scrollHeight; });
        return;
      }
      /* updated in place, so the terminal keeps its own scroll */
      host.querySelector(".rawtext").innerHTML = words;
      termWrite(tb, lines);
}

/* ============ settings pages ============ */
var setPageId = "alerts";
var SETORDER = ["alerts", "look", "eggs"];
function setPage(id){
  if (id === setPageId) return;
  sfx("select");
  var pages = $("setPages"), out = pages.querySelector('.setpage[data-page="' + setPageId + '"]'),
      inn = pages.querySelector('.setpage[data-page="' + id + '"]');
  if (!inn) return;
  var dir = SETORDER.indexOf(id) > SETORDER.indexOf(setPageId) ? 1 : -1;
  setPageId = id;
  $("setNav").querySelectorAll("button").forEach(function(b){ b.classList.toggle("on", b.dataset.page === id); });
  out._gone = function(){ if (setPageId !== out.dataset.page) out.classList.remove("on"); out.style.cssText = ""; };
  pages.scrollTop = 0;
  handoff(out, inn, dir, "y", null, function(){ inn.classList.add("on"); }, true);
}
/* Settings always opens on its first page, whatever was showing last time */
function setPageNow(id){
  setPageId = id;
  $("setNav").querySelectorAll("button").forEach(function(b){ b.classList.toggle("on", b.dataset.page === id); });
  $("setPages").querySelectorAll(".setpage").forEach(function(p){
    p.getAnimations().forEach(function(a){ a.cancel(); });
    delete p.dataset.frozen; p.style.cssText = "";
    p.classList.toggle("on", p.dataset.page === id);
  });
  $("setPages").scrollTop = 0;
}
function openSettings(){
  buildSettings();
  setPageNow(SETORDER[0]);
  showPanel("ovSet");
  setNavInd(true);
}
/* The Alerts page, read at a glance: what alerts you and how, in one line;
   then a row for each kind with its two switches in aligned columns; then
   which watches may; then sound, whose finer settings show only while sound
   is on */
function buildAlerts(){
  var al = $("alertList");
  al.innerHTML = ALERTKINDS.map(function(k){
    var p = alertPrefs[k.id];
    return '<div class="akind alrow" data-k="' + k.id + '"><span class="akic" aria-hidden="true">' + icon(ALERTMARK[k.id] || "info", 16) + '</span>' +
      '<div class="atx"><b>' + esc(k.name) + '</b><small>' + esc(k.desc) + '</small></div>' +
      '<div class="sw2 asw' + (p.on ? " on" : "") + '" data-f="on" role="switch" tabindex="0" aria-checked="' + p.on + '" aria-label="A note: ' + esc(k.name.toLowerCase()) + '"><div class="tg"></div></div>' +
      '<div class="sw2 asw' + (p.snd ? " on" : "") + (muted ? " muted" : "") + '" data-f="snd" role="switch" tabindex="0" aria-checked="' + p.snd + '" aria-label="A sound: ' + esc(k.name.toLowerCase()) + '"><div class="tg"></div></div></div>';
  }).join("");
  al.querySelectorAll(".akind").forEach(function(row){
    var id = row.dataset.k;
    row.querySelectorAll(".asw").forEach(function(b){
      var flip = function(){
        var f = b.dataset.f;
        alertPrefs[id][f] = !alertPrefs[id][f]; saveAlertPrefs(); buildAlerts(); sfx(alertPrefs[id][f] ? "toggle-on" : "toggle-off");
        if (f === "snd" && alertPrefs[id].snd) beep(ALERTTONE[id]);
      };
      b.addEventListener("click", flip);
      b.addEventListener("keydown", function(ev){ if (ev.key === " " || ev.key === "Enter"){ ev.preventDefault(); flip(); } });
    });
  });
  paintAlertSum();
}
function paintAlertSum(){
  var on = ALERTKINDS.filter(function(k){ return alertPrefs[k.id].on || alertPrefs[k.id].snd; });
  var notes = on.filter(function(k){ return alertPrefs[k.id].on; }).length, snds = on.filter(function(k){ return alertPrefs[k.id].snd; }).length;
  var list = on.map(function(k){ return k.name.replace(/^A /, "a ").replace(/^Steam/, "Steam"); });
  var words = list.length > 1 ? list.slice(0, -1).join(", ") + " or " + list[list.length - 1] : list[0];
  var how = notes && snds && !muted ? "with a note" + (snds < notes ? ", and a sound for " + snds : " and a sound") : notes ? "with a note" + (snds && muted ? "; every sound is muted" : "") : muted ? "but every sound is muted" : "with a sound";
  $("aSumTx").innerHTML = list.length ? "Nitpick tells you when " + esc(words.toLowerCase().replace(/steam/g, "Steam")) + ", " + esc(how) + "." : "Nothing alerts you. Every change still shows on the board and in Live Events.";
  $("aSumIc").innerHTML = icon(list.length ? "bell" : "bellOff", 20);
  $("aSum").classList.toggle("off", !list.length);
  $("aAllOff").textContent = list.length ? "Turn Every Alert Off" : "Turn The Usual Ones On";
  $("sTry").hidden = !list.length;
}
$("aAllOff").addEventListener("click", function(){
  var any = ALERTKINDS.some(function(k){ return alertPrefs[k.id].on || alertPrefs[k.id].snd; });
  ALERTKINDS.forEach(function(k){ alertPrefs[k.id] = any ? {on:false, snd:false} : {on:!!k.on, snd:!!k.snd}; });
  saveAlertPrefs(); buildAlerts(); sfx(any ? "toggle-off" : "toggle-on");
});

/* ============ the alert notice ============
   One line at the top of the window. It slides in, stays a few seconds and
   leaves on its own; it never waits to be closed. The same thing again
   while it is up adds a count instead of a second line. */
var NOTICE_MS = 4600, noticeTimer = null, noticeWho = null, noticeN = 1;
function showNotice(msg, kind, sub, who, ic){
  var n = $("notice");
  if (noticeTimer) clearTimeout(noticeTimer);
  noticeWho = who || null; noticeN = 1;
  n.className = "notice k-" + (kind === "good" ? "ok" : kind === "bad" ? "bad" : "info");
  n.style.setProperty("--life", NOTICE_MS + "ms");
  n.innerHTML = '<span class="nmark" aria-hidden="true">' + icon(ic || (kind === "good" ? "nDone" : kind === "bad" ? "nDown" : "info"), 20) + '</span>' +
    '<span class="ntx"><b>' + esc(msg) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</span><em class="xn"></em><i class="nlife" aria-hidden="true"></i>';
  placeNotice();
  void n.offsetWidth;
  n.classList.add("on");
  noticeTimer = setTimeout(hideNotice, NOTICE_MS);
}
/* a question that is up keeps its place; a note arriving meanwhile sits under it */
function placeNotice(){
  var q = $("asknote"), n = $("notice");
  n.style.top = asking ? (q.offsetTop + q.offsetHeight + MO.px("--sp-8")) + "px" : "";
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
var PANELNAME = { ovSet:"Settings", ovAbout:"About", ovNotes:"Release Notes", ovWatches:"Watches", ovFrames:"Frametimes", ovReport:"Session Report",
                  ovAdd:"Add Something To Watch", ovEdit:"Edit", ovSpeed:"Speed Test", ovHood:"Under The Hood" };
function panelLabel(id){
  if (id === "ovTool") return $("tTitle").textContent || "back";
  if (id === "ovDetail") return detailKey && cfg[detailKey] ? cfg[detailKey].name : "the watch";
  return PANELNAME[id] || "back";
}
/* ---- one window ----
   Every dialog is drawn on one surface, the sheet. A dialog's own box (.mo)
   has no background or edge: it only holds content. Going from one dialog to
   another, the sheet stays where it is and reshapes into the next one while
   the content inside hands off, the old leaving one way and the new arriving
   from the other. Content is clipped to the sheet as it reshapes, so nothing
   ever shows outside the window. The open card is its own surface: going
   from it to a dialog, the sheet takes over its outline exactly, the card's
   content leaves, and the sheet reshapes; coming back, the reverse. */
var sheet = document.createElement("div");
sheet.className = "sheet"; sheet.setAttribute("aria-hidden", "true");
sheet.innerHTML = ["shadow", "base", "frost1", "frost2", "tint", "plate", "sheen", "lens", "edge", "grain", "solid"].map(function(k){ return '<i class="g-' + k + '"></i>'; }).join("");
document.body.appendChild(sheet);
var sheetAnim = 0, sheetFor = "";
/* the glass's grain: one tile of noise, made once */
(function(){
  try {
    var c = document.createElement("canvas"); c.width = c.height = 150;
    var x = c.getContext("2d"), d = x.createImageData(150, 150), p = d.data;
    for (var i = 0; i < p.length; i += 4){ var v = 150 + Math.random() * 62; p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 14; }
    x.putImageData(d, 0, 0);
    document.documentElement.style.setProperty("--grainimg", 'url("' + c.toDataURL() + '")');
  } catch(e){}
})();
/* the sheen follows the pointer across the window, unless nothing may move */
document.addEventListener("pointermove", function(ev){
  if (!sheetFor || MO.still()) return;
  var r = sheet.getBoundingClientRect(); if (!r.width) return;
  sheet.style.setProperty("--mx", ((ev.clientX - r.left) / r.width * 100).toFixed(1) + "%");
  sheet.style.setProperty("--my", ((ev.clientY - r.top) / r.height * 100).toFixed(1) + "%");
}, {passive:true});
/* which window the sheet is drawn for: glass, or an open box's own surface */
function sheetIs(id){ sheetFor = id; if (id) sheet.dataset.win = id; }
/* put away: it keeps no window's look for the next one to start from */
function sheetOff(){ sheet.classList.remove("on"); sheetFor = ""; delete sheet.dataset.win; }
/* the window fades by its layers, each between nothing and its own resting
   opacity, so no layer is ever shown that the window at rest does not show */
function sheetFade(show, opt){
  var last = null;
  Array.prototype.forEach.call(sheet.children, function(l){
    var cs = getComputedStyle(l), o = parseFloat(cs.opacity);
    if (cs.display === "none" || !(o > 0)) return;
    last = l.animate(show ? [{opacity:0}, {opacity:o}] : [{opacity:o}, {opacity:0}], opt);
  });
  return last;
}
function moOf(id){
  if (id === "ovDetail") return detailKey && els[detailKey] ? els[detailKey].card : $(id);
  return $(id).querySelector(".mo");
}
/* a dialog's place, in layout pixels, whatever it is doing at the moment */
function boxOf(id){
  var m = moOf(id);
  if (id === "ovDetail") return {l:parseFloat(m.style.left), t:parseFloat(m.style.top), w:m.offsetWidth, h:m.offsetHeight};
  return {l:m.offsetLeft, t:m.offsetTop, w:m.offsetWidth, h:m.offsetHeight};
}
function sheetPlace(r){
  sheet.style.left = r.l + "px"; sheet.style.top = r.t + "px"; sheet.style.width = r.w + "px"; sheet.style.height = r.h + "px";
  sheet.style.setProperty("--gsat", (-r.l) + "px " + (-r.t) + "px");
}
function sheetNow(){ return {l:sheet.offsetLeft, t:sheet.offsetTop, w:sheet.offsetWidth, h:sheet.offsetHeight}; }
/* every showing dialog's content is clipped to the sheet */
function clipToSheet(){
  var s = sheet.getBoundingClientRect(), R = getComputedStyle(sheet).borderTopLeftRadius;
  document.querySelectorAll(".ov.show:not(.lift) > .mo").forEach(function(m){
    var r = {l:m.offsetLeft, t:m.offsetTop, w:m.offsetWidth, h:m.offsetHeight};
    m.style.clipPath = "inset(" + Math.max(0, s.top - r.t) + "px " + Math.max(0, r.l + r.w - s.right) + "px " +
      Math.max(0, r.t + r.h - s.bottom) + "px " + Math.max(0, s.left - r.l) + "px round " + R + ")";
  });
}
function unclip(){ document.querySelectorAll(".ov > .mo").forEach(function(m){ m.style.clipPath = ""; }); }
/* Reshape from wherever it is now to the dialog id. Driven frame by frame
   toward where that dialog is at each frame, so a dialog still growing to
   fit what loaded into it is met, not chased. */
function sheetTo(id, done){
  var from = sheetNow(), t0 = performance.now(), dur = MO.ms("--dur-open"), ease = MO.curve("--ease-open");
  sheetIs(id);
  cancelAnimationFrame(sheetAnim);
  if (MO.still()){ sheetAnim = 0; sheetPlace(boxOf(id)); unclip(); if (done) done(); return; }
  (function step(now){
    var k = Math.min(1, (now - t0) / dur), e = ease(k), to = boxOf(id);
    sheetPlace({l:from.l + (to.l - from.l) * e, t:from.t + (to.t - from.t) * e,
                w:from.w + (to.w - from.w) * e, h:from.h + (to.h - from.h) * e});
    clipToSheet();
    if (k < 1){ sheetAnim = requestAnimationFrame(step); return; }
    sheetAnim = 0; unclip(); if (done) done();
  })(t0);
}
/* a dialog that changes height under it: the sheet goes with it */
function sheetFollow(id){
  if (sheetFor !== id || id === "ovDetail" || sheetAnim) return;
  sheetPlace(boxOf(id));
}
function watchSheet(){
  document.querySelectorAll(".ov:not(.lift) > .mo").forEach(function(m){
    var id = m.parentNode.id;
    try { new ResizeObserver(function(){ sheetFollow(id); }).observe(m); } catch(e){}
  });
  window.addEventListener("resize", function(){ if (sheetFor) sheetFollow(sheetFor); });
}
/* the parts of a dialog that move when it hands off: its content, never its box */
function partsOf(id){
  return Array.prototype.slice.call(moOf(id).children);
}
function animParts(id, frames, opt){
  var last = null;
  partsOf(id).forEach(function(p){ last = p.animate(frames, opt); });
  return last;
}
/* The scrim is one surface shared by every dialog, so moving between layers
   changes the content, never the dim. Forward: the old content leaves to the
   left as the new arrives from the right. Back: the other way. */
function panelIn(id, dir, delay){
  var ov = $(id), mo = moOf(id);
  if (ov._leaving){
    ov._leaving = null;
    partsOf(id).concat([mo]).forEach(function(p){ p.getAnimations().forEach(function(x){ x.cancel(); }); });
  }
  ov.classList.add("show");
  if (id === "ovDetail" && !dir) return;          /* it grows out of its card instead */
  if (mo._fit) mo._fit(true);
  var r = MO.still() ? 0 : MO.px("--rise");
  if (!dir){
    /* the first dialog: the sheet and its content arrive together, as one */
    Array.prototype.forEach.call(sheet.children, function(l){ l.getAnimations().forEach(function(x){ x.cancel(); }); });
    sheetIs(id); sheetPlace(boxOf(id));
    var o0 = {duration:MO.ms("--dur-enter"), delay:delay || 0, easing:MO.tok("--ease-out"), fill:"backwards"};
    sheet.classList.add("on");
    sheetFade(true, o0); mo.animate([{opacity:0}, {opacity:1}], o0);
    return;
  }
  var opt = {duration:MO.ms("--dur-enter"), delay:delay || 0, easing:MO.tok("--ease-out"), fill:"backwards"};
  animParts(id, [{opacity:0, transform:"translate3d(" + (dir * r) + "px,0,0)"}, {opacity:1, transform:"none"}], opt);
  if (id === "ovDetail"){
    /* back to the card: the sheet reshapes onto it, then the card is its own surface again */
    mo.classList.add("skinless");
    sheetTo(id, function(){ mo.classList.remove("skinless"); sheetOff(); });
  } else sheetTo(id);
}
function panelOut(id, dir){
  var ov = $(id), mo = moOf(id);
  if (!ov.classList.contains("show")) return;
  if (id === "ovDetail" && !dir) return;          /* it shrinks back into its slot instead */
  var k = MO.still() ? 0 : MO.px("--sink"), a;
  if (!dir){
    /* the last dialog: the sheet and its content leave together */
    var f1 = [{opacity:1}, {opacity:0}];
    var o1 = {duration:MO.ms("--dur-exit"), easing:MO.tok("--ease-in"), fill:"forwards"};
    a = mo.animate(f1, o1);
    if (!panels.length){
      var sa = sheetFade(false, o1), off = function(){
        sheetOff();
        Array.prototype.forEach.call(sheet.children, function(l){ l.getAnimations().forEach(function(x){ x.cancel(); }); });
      };
      if (sa) sa.onfinish = off; else off();
    }
  } else {
    if (id === "ovDetail"){
      /* the sheet takes over the card's outline exactly, so the card can stop being a surface */
      sheetPlace(boxOf(id)); sheetIs(id); sheet.classList.add("on");
      mo.classList.add("skinless");
    }
    a = animParts(id, [{opacity:1, transform:"none"}, {opacity:0, transform:"translate3d(" + (dir * k) + "px,0,0)"}],
                  {duration:MO.ms("--dur-exit"), easing:MO.tok("--ease-in"), fill:"forwards"});
  }
  ov._leaving = a;
  ov.classList.add("leaving");
  a.onfinish = function(){
    ov.classList.remove("show", "leaving"); ov._leaving = null;
    if (dir) partsOf(id).forEach(function(p){ p.getAnimations().forEach(function(x){ x.cancel(); }); });
    else a.cancel();
  };
  a.oncancel = function(){ ov.classList.remove("leaving"); };
}
/* ---- the dark behind a window, blurred once ----
   Opening a window darkens and softens everything behind it. That dark is a
   picture: the page is taken small a moment before, when the pointer comes
   onto something that opens a window, softened and darkened once, and it
   fades in while the window opens and stays while it is open, so nothing is
   blurred while anything moves. Closing fades the picture out again unless
   the board has changed shape since. */
var VEILQ = 0.5, veil = {base:null, at:0, key:"", busy:false, used:"", plate:"", urls:{}};
function veilKey(){
  var b = document.body.classList;
  return [innerWidth, innerHeight, skinNow(), gtheme, b.contains("pinned"), b.contains("rows"), b.contains("paused"), b.contains("offline"), b.contains("posterview"),
          /* the board's shape only: a watch changing colour is lost in the dark's blur */
          order.map(function(k){ return k + (els[k] ? els[k].card.className.replace(/\b(lifted|growing|open|gshell|moving|skinless|quiet|[sk]-[\w-]+)\b|\s+/g, "") : ""); }).join("|"),
          Array.prototype.map.call(document.querySelectorAll(".panel"), function(p){ return p.className; }).join("|")].join(";");
}
function veilTake(){
  if (!WIN.framed || veil.busy || sizing || MO.still() || document.body.classList.contains("modal")) return;
  /* taken again only when the board changed shape, or before it is too old to use (veilBuild) */
  if (veil.base && performance.now() - veil.at < 12000 && veil.key === veilKey()) return;
  veil.busy = true;
  var key = veilKey(), W = innerWidth, H = innerHeight;
  var hide = Array.prototype.map.call(document.querySelectorAll(".wctl, .notice.on"), function(x){ var r = x.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  api("/win", {action:"snap", w:Math.round(W * VEILQ), h:Math.round(H * VEILQ)}).then(function(d){
    if (!d || !d.img) throw 0;
    /* decoded into a bitmap that is let go once drawn, so no copy of it stays in the image cache */
    return fetch(d.img).then(function(r){ return r.blob(); }).then(function(b){ return createImageBitmap(b); }).then(function(im){
      veil.busy = false;
      if (W !== innerWidth || H !== innerHeight) return;
      var q = VEILQ, w = Math.round(W * q), h = Math.round(H * q);
      var c = pic(); c.width = w; c.height = h;
      var x = c.getContext("2d", PIC2D), raw = backRaw(q);
      x.drawImage(im, 0, 0, w, h);
      im.close();
      /* what draws over the dark is not under it */
      hide.forEach(function(r){ x.drawImage(raw, r[0] * q, r[1] * q, r[2] * q, r[3] * q, r[0] * q, r[1] * q, r[2] * q, r[3] * q); });
      veil.base = c; veil.raw = raw; veil.at = performance.now(); veil.key = key;
      veilReady();
    });
  }).catch(function(){ veil.busy = false; });
}
/* the dark over a picture of the page at VEILQ: soften, then darken */
function veilDark(src){
  var out = frostOf(src, MO.px("--ov-blur") * VEILQ), x = out.getContext("2d", PIC2D);
  var pr = document.createElement("i"); $("scrim").appendChild(pr); pr.style.color = "var(--ovBg)";
  x.fillStyle = getComputedStyle(pr).color; pr.remove(); x.fillRect(0, 0, out.width, out.height);
  return out;
}
/* made once the page has been taken: the dark, and in Iris Valmont the open card's plate from it */
function veilReady(){
  veil.dark = veilDark(veil.base);
  if (skinNow() !== "glass") return;
  var qc = pic(); qc.width = Math.round(veil.dark.width / 2); qc.height = Math.round(veil.dark.height / 2);
  qc.getContext("2d", PIC2D).drawImage(veil.dark, 0, 0, qc.width, qc.height);
  /* and the dialog window's layers, each as its own backdrop filter frosts it */
  var gb = MO.px("--glass-blur"), gf = MO.px("--glass-frost"), q = VEILQ / 2;
  [["--gopen", gb, glassFilter()], ["--gsf1", gf / 2, ""], ["--gsf2", gf, ""],
   ["--gslens", gb, " brightness(" + MO.tok("--glass-lens") + ") saturate(" + MO.tok("--glass-sat") + ")"]].forEach(function(p){
    try {
      frostOf(qc, p[1] * q, p[2]).toBlob(function(bl){
        if (!bl) return;
        var was = veil.urls[p[0]], u = veil.urls[p[0]] = URL.createObjectURL(bl);
        if (p[0] === "--gopen") veil.plate = u;
        document.documentElement.style.setProperty(p[0], 'url("' + u + '")');
        if (was) setTimeout(function(){ URL.revokeObjectURL(was); }, 2000);
        sheetPic();
      });
    } catch(e){}
  });
}
/* Iris Valmont's dialog window over the dark picture: its glass is that picture frosted once, not the live backdrop */
function sheetPic(){
  var on = skinNow() === "glass" && $("scrim").classList.contains("pic") && ["--gopen", "--gsf1", "--gsf2", "--gslens"].every(function(k){ return veil.urls[k]; });
  sheet.classList.toggle("gpic", on);
}
/* the picture for this opening, with the open card's slot left empty; false if there is none fresh enough */
function veilBuild(slot){
  veil.used = ""; veil.patch = null;
  if (!veil.dark || veil.key !== veilKey() || performance.now() - veil.at > 15000) return false;
  var q = VEILQ, b = veil.dark, w = b.width, h = b.height, sc = $("scrim");
  var cv = sc.querySelector("canvas");
  if (!cv){ cv = pic(); sc.appendChild(cv); }
  cv.width = w; cv.height = h;
  var x = cv.getContext("2d", PIC2D);
  x.drawImage(b, 0, 0);
  if (slot){
    /* only round the slot does it change: that much is softened again, with the slot empty */
    var m = Math.ceil(MO.px("--ov-blur") * q * 3) + 2;
    var l = Math.floor(slot.l * q) - 2 * m, t = Math.floor(slot.t * q) - 2 * m;
    var rw = Math.ceil(slot.w * q) + 4 * m, rh = Math.ceil(slot.h * q) + 4 * m;
    var R = pic(); R.width = rw; R.height = rh;
    var y = R.getContext("2d", PIC2D);
    y.drawImage(veil.base, l, t, rw, rh, 0, 0, rw, rh);
    y.drawImage(veil.raw, l + 2 * m, t + 2 * m, rw - 4 * m, rh - 4 * m, 2 * m, 2 * m, rw - 4 * m, rh - 4 * m);
    var D = veilDark(R);
    x.drawImage(D, m, m, rw - 2 * m, rh - 2 * m, l + m, t + m, rw - 2 * m, rh - 2 * m);
    R.width = D.width = 0;
    veil.patch = {x:l + m, y:t + m, pw:rw - 2 * m, ph:rh - 2 * m};
  }
  veil.used = veil.key;
  sc.classList.add("pic");
  sheetPic();
  return true;
}
/* the open card's plate: the dark, frosted as its glass frosts what is behind it */
function veilPlate(c, r){
  if (skinNow() !== "glass" || !veil.used || !veil.plate) return;
  c.style.setProperty("--gopos", (-r.l) + "px " + (-r.t) + "px");
  var p = veil.patch, img = "none", at = "0 0", sz = "0 0";
  if (p){
    /* round the slot, the plate made again from the mended dark, small enough to write at once */
    var cv = $("scrim").querySelector("canvas"), m = Math.ceil(MO.px("--glass-blur") * VEILQ * 3);
    var sx = Math.max(0, p.x - 2 * m), sy = Math.max(0, p.y - 2 * m);
    var sw = Math.min(cv.width - sx, p.pw + 4 * m), sh = Math.min(cv.height - sy, p.ph + 4 * m);
    var R = pic(); R.width = Math.round(sw / 2); R.height = Math.round(sh / 2);
    R.getContext("2d", PIC2D).drawImage(cv, sx, sy, sw, sh, 0, 0, R.width, R.height);
    var F = frostOf(R, MO.px("--glass-blur") * VEILQ / 2, glassFilter()), e2 = m;
    var C = pic(); C.width = Math.max(1, F.width - e2); C.height = Math.max(1, F.height - e2);
    C.getContext("2d", PIC2D).drawImage(F, e2 / 2, e2 / 2, C.width, C.height, 0, 0, C.width, C.height);
    img = 'url("' + C.toDataURL() + '")';
    at = ((sx + m) / VEILQ - r.l) + "px " + ((sy + m) / VEILQ - r.t) + "px";
    sz = (C.width * 2 / VEILQ) + "px " + (C.height * 2 / VEILQ) + "px";
  }
  c.style.setProperty("--gpatch", img); c.style.setProperty("--gppos", at); c.style.setProperty("--gpsize", sz);
  c.classList.add("gshell");
}
/* open, the picture stays: nothing behind is blurred again. Closed: put away */
function veilLive(){
  $("scrim").classList.remove("pic"); sheetPic();
  var c = detailKey && els[detailKey] && els[detailKey].card;
  if (c && !c.classList.contains("growing")) c.classList.remove("gshell");
}
$("scrim").addEventListener("transitionend", function(ev){
  if (ev.propertyName === "opacity" && !document.body.classList.contains("modal")) veilLive();
});
/* a picture taken at another size no longer fits */
window.addEventListener("resize", function(){ if (document.body.classList.contains("modal") && $("scrim").classList.contains("pic")) veilLive(); });
function scrim(on){
  if (on){ if (!$("scrim").classList.contains("pic")) veilBuild(null); }
  else if ($("scrim").classList.contains("pic") && veil.used === veilKey()) {}
  else if (veil.used && veil.used === veilKey() && performance.now() - veil.at < 4000) $("scrim").classList.add("pic");
  else $("scrim").classList.remove("pic");
  sheetPic();
  document.body.classList.toggle("modal", on);
}
/* taken a moment before anything opens */
document.addEventListener("pointerover", function(ev){
  var t = ev.target;
  if (t.closest && t.closest("#cards > .card, .rail .ri, header .hicon, header .hsplit button")) veilTake();
}, {passive:true});
function showPanel(id){
  var i = panels.indexOf(id);
  if (i >= 0 && i === panels.length - 1){ paintBack(); return; }
  if (i >= 0) panels.length = i;
  var under = panels[panels.length - 1];
  panels.push(id);
  paintBack();
  if (under && under !== id){
    panelOut(under, -1);
    panelIn(id, 1, MO.ms("--dur-exit") * parseFloat(MO.tok("--overlap")));
  } else {
    scrim(true);
    panelIn(id, 0, 0);
    if (id !== "ovDetail") sfx("open");
  }
}
function hidePanel(id){
  if (id === "ovAbout") stopAbout();
  var i = panels.indexOf(id);
  if (i < 0){ panelOut(id, 0); paintBack(); return; }
  var wasTop = i === panels.length - 1;
  panels.splice(i, 1);
  var under = panels[panels.length - 1];
  paintBack();
  if (under && wasTop){
    panelOut(id, 1);
    panelIn(under, -1, MO.ms("--dur-exit") * parseFloat(MO.tok("--overlap")));
  } else if (!under){
    panelOut(id, 0);
    scrim(false);
    if (id !== "ovDetail") sfx("close");
  } else {
    panelOut(id, 0);
  }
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
/* ---- number fields: a drum to pick from ----
   A handle sits in the field's corner. Held, it opens a drum of values over
   the field, like a phone's clock: drag up and down while holding and the
   drum turns under a fixed band; let go and the number in the band is the
   field's. The faster the drag, the further it turns. Typing still works. */
var DRUMS = {
  slow: function(){ var v = [], i; for (i = 1; i <= 100; i++) v.push(i); for (i = 105; i <= 300; i += 5) v.push(i);
                    for (i = 310; i <= 1000; i += 10) v.push(i); for (i = 1100; i <= 5000; i += 100) v.push(i);
                    return v.map(function(n){ return {v:n}; }); },
  /* the doors games actually knock on, each named, rather than sixty thousand numbers */
  port: function(){ return [[80, "ordinary web"], [443, "secure web"], [1119, "Battle.net"], [1935, "video streams"], [3074, "Xbox and Call of Duty"],
                     [3478, "voice and matchmaking"], [3659, "EA games"], [5222, "chat"], [6112, "Blizzard games"], [7777, "many game servers"],
                     [8080, "web, again"], [8443, "secure web, again"], [9000, "many game servers"], [25565, "Minecraft"],
                     [27015, "Steam games"], [27016, "Steam games"], [27036, "Steam streaming"], [28015, "Rust"], [30000, "many game servers"]]
                    .map(function(p){ return {v:p[0], say:p[1]}; }); }
};
function enhanceNumbers(){
  document.querySelectorAll(".form input[type=number]").forEach(function(inp){
    if (inp.parentNode.classList.contains("num")) return;
    var w = document.createElement("span"); w.className = "num";
    inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
    w.insertAdjacentHTML("beforeend", '<button type="button" class="ndrum" tabindex="-1" aria-label="Hold and drag to pick a number" title="Hold and drag up or down">' + icon("updown", 16) + '</button>');
    var h = w.querySelector(".ndrum");
    h.addEventListener("pointerdown", function(e){ if (e.button === 0 && !inp.closest(".off")){ e.preventDefault(); drum(inp, h, e); } });
  });
}
function drum(inp, handle, e){
  var kind = inp.dataset.drum, list = DRUMS[kind] ? DRUMS[kind]() : null;
  if (!list){
    var lo = inp.min !== "" ? +inp.min : 0, hi = inp.max !== "" ? Math.min(+inp.max, lo + 2000) : lo + 1000, st = parseFloat(inp.step) || 1;
    list = []; for (var x = lo; x <= hi; x += st) list.push({v:x});
  }
  var cur = parseFloat(inp.value);
  if (!isNaN(cur) && !list.some(function(o){ return o.v === cur; })){ list.push({v:cur, say:"what it is now"}); list.sort(function(a, b){ return a.v - b.v; }); }
  var at = 0, best = Infinity;
  list.forEach(function(o, i){ var d = Math.abs(o.v - (isNaN(cur) ? 300 : cur)); if (d < best){ best = d; at = i; } });
  var ROW = 32, SHOW = 4, fr = inp.getBoundingClientRect();
  var el = document.createElement("div"); el.className = "drum";
  el.innerHTML = '<i class="dband"></i>' + list.map(function(o){ return '<div class="dv"><b>' + o.v + '</b>' + (o.say ? '<span>' + esc(o.say) + '</span>' : '') + '</div>'; }).join("");
  document.body.appendChild(el);
  var H = ROW * (SHOW * 2 + 1), top = Math.max(MO.px("--sp-8"), Math.min(window.innerHeight - H - MO.px("--sp-8"), fr.top + fr.height / 2 - H / 2));
  el.style.left = fr.left + "px"; el.style.top = top + "px"; el.style.width = fr.width + "px"; el.style.height = H + "px";
  var rows = el.querySelectorAll(".dv"), pos = at, shown = -1;
  /* each row sits on the drum's curve: turned away and dimmer the further it is from the band */
  var paint = function(){
    var mid = Math.round(pos);
    for (var i = Math.max(0, mid - SHOW - 2); i <= Math.min(rows.length - 1, mid + SHOW + 2); i++){
      var d = i - pos, a = Math.max(-80, Math.min(80, d * 18));
      rows[i].style.transform = "translate3d(0," + (Math.sin(a * Math.PI / 180) * ROW * 3.2).toFixed(2) + "px,0) rotateX(" + (-a).toFixed(2) + "deg)";
      rows[i].style.opacity = Math.max(0, Math.cos(a * Math.PI / 180)).toFixed(3);
      rows[i].classList.toggle("on", i === mid);
    }
    for (var j = 0; j < rows.length; j++) if (j < mid - SHOW - 2 || j > mid + SHOW + 2) rows[j].style.opacity = "0";
    if (mid !== shown){ if (shown >= 0) sfx("hover", true); shown = mid; }
  };
  paint();
  /* it opens out of the field: the band is the field, the drum grows above and below it */
  var inset = ((H - fr.height) / 2).toFixed(1) + "px";
  if (!MO.still()) el.animate([{clipPath:"inset(" + inset + " 0 " + inset + " 0 round " + cssVar("--r-md") + ")", opacity:.6},
                               {clipPath:"inset(0 0 0 0 round " + cssVar("--r-md") + ")", opacity:1}],
                              {duration:MO.ms("--dur-quick"), easing:MO.tok("--ease-out")});
  try { handle.setPointerCapture(e.pointerId); } catch(err){}
  document.body.classList.add("drumming");
  var lastY = e.clientY, lastT = performance.now();
  var move = function(ev){
    var dy = ev.clientY - lastY, now = performance.now(), v = Math.abs(dy) / Math.max(1, now - lastT);
    lastY = ev.clientY; lastT = now;
    /* a slow drag is one row at a time; a quick one carries further */
    pos = Math.max(0, Math.min(list.length - 1, pos - dy / ROW * (1 + Math.min(5, v * 2.2))));
    paint();
  };
  var up = function(){
    handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", up); handle.removeEventListener("pointercancel", up);
    document.body.classList.remove("drumming");
    var to = Math.round(pos), from = pos, t0 = performance.now(), dur = MO.ms("--dur-quick");
    var done = function(){
      inp.value = list[to].v;
      inp.dispatchEvent(new Event("input", {bubbles:true})); inp.dispatchEvent(new Event("change", {bubbles:true}));
      sfx("select");
      var a = el.animate([{opacity:1}, {opacity:0}], {duration:MO.ms("--dur-quick-exit"), easing:MO.tok("--ease-in"), fill:"forwards"});
      a.onfinish = function(){ el.remove(); };
    };
    if (MO.still() || Math.abs(to - from) < 0.01){ pos = to; paint(); return done(); }
    (function settleDrum(now){
      var k = Math.min(1, (now - t0) / dur), ez = 1 - Math.pow(1 - k, 3);
      pos = from + (to - from) * ez; paint();
      if (k < 1) requestAnimationFrame(settleDrum); else done();
    })(t0);
  };
  handle.addEventListener("pointermove", move); handle.addEventListener("pointerup", up); handle.addEventListener("pointercancel", up);
}
/* ---- dropdowns: the control grows into its menu (morphMenu) ----
   The <select> stays as the value's home and is hidden; a button in its
   place shows the value and opens the menu. */
function syncSelect(sel){ if (!sel._btn) return; var o = sel.options[sel.selectedIndex]; sel._btn.querySelector("[data-val]").textContent = o ? o.textContent : ""; }
function syncSelects(){ document.querySelectorAll(".form select").forEach(syncSelect); }
function enhanceSelects(){
  document.querySelectorAll(".form select").forEach(function(sel){
    if (sel._btn) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "selbtn";
    b.setAttribute("aria-haspopup", "listbox");
    b.innerHTML = '<span data-val></span>' + icon("chevronDown", 16);
    sel.parentNode.insertBefore(b, sel); sel.classList.add("selhid"); sel.tabIndex = -1; sel._btn = b;
    var open = function(){
      morphMenu(b, Array.prototype.map.call(sel.options, function(o){ return {html:esc(o.textContent), value:o.value, on:o.value === sel.value}; }),
        function(v){ sel.value = v; syncSelect(sel); sel.dispatchEvent(new Event("change", {bubbles:true})); }, "selmenu");
    };
    b.addEventListener("click", open);
    b.addEventListener("keydown", function(e){ if (e.key === "ArrowDown" || e.key === "ArrowUp"){ e.preventDefault(); open(); } });
    syncSelect(sel);
  });
}
/* every dialog: a fixed title row and one scrolling body inside the
   rounded edge, so the scrollbar never runs past the corners */
function shapeModals(){
  document.querySelectorAll(".mo").forEach(function(mo){
    if (mo.querySelector(":scope > .mb")) return;
    if (mo.classList.contains("fixed")) return;      /* one height, set by its stylesheet */
    if (mo.classList.contains("set")) return;       /* the shared shape; its groups scroll inside it */
    var mb = document.createElement("div"); mb.className = "mb"; mb.dataset.fit = "";
    var mbi = document.createElement("div"); mbi.className = "mbi";
    Array.prototype.slice.call(mo.children).forEach(function(c){ if (c.tagName !== "H2" && !c.classList.contains("mokeep")) mbi.appendChild(c); });
    mb.appendChild(mbi); mo.appendChild(mb);
    var h2 = mo.querySelector("h2");
    mo._extra = function(){
      var cs = getComputedStyle(mb);
      return h2.offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 2 * MO.px("--bw-1");
    };
    mo._fit = followHeight(mo, mbi, function(){ return window.innerHeight * 0.92; });
  });
  document.querySelectorAll(".mo .x,.dclose").forEach(function(x){ x.innerHTML = icon("close", 18); });
}
/* one step back, whatever is on top */
function closeTopPanel(){
  var id = topPanel(); if (!id) return;
  if (id === "ovTool") return closeTool();
  if (id === "ovDetail") return closeDetail();
  if (id === "ovEdit") return closeEdit();
  if (id === "ovAdd") return closeAdd();
  if (id === "ovSpeed") return closeSpeed();
  hidePanel(id);
}

/* a tool whose content arrives later keeps one height from the start (h),
   so the window never moves when its results land */
/* kind: the tool's own shape (its width, set in style.css). head: what stays
   fixed in the title row while the body scrolls, such as its tabs. */
/* size: "side" for a window the sidebar opens, one shape for all of them;
   "box" for a page an open box opens, exactly the box's own size, so the
   window never changes size, only what is in it */
function openTool(title, html, h, kind, head, size){
  var b = $("tBody"), open = topPanel() === "ovTool", mo = $("ovTool").querySelector(".mo");
  mo.dataset.kind = kind || "";
  $("tHead").innerHTML = head || "";
  mo.classList.toggle("side", size === "side");
  mo.classList.toggle("boxsize", size === "box");
  mo.classList.toggle("fixedh", !!h || !!size);
  if (size === "box"){ var r = detailRect(); mo.style.width = r.w + "px"; mo.style.height = r.h + "px"; }
  else { mo.style.width = ""; mo.style.height = h && !size ? Math.round(Math.min(h, window.innerHeight * 0.92)) + "px" : ""; }
  if (!h && !size && mo._fit) mo._fit(true);
  toolMode = title; swapText($("tTitle"), titleCase(title));
  b.dataset.k = ""; b.dataset.sk = "";
  if (open) setBody(b, html); else { b.innerHTML = html; b.dataset.k = html; }
  b.dataset.sk = "1";
  showPanel("ovTool");
}
function closeTool(){
  hidePanel("ovTool");
  if (toolMode === PATHTITLE) api("/path", {host:"stop"});
  toolMode = null;
}
function openPath(){
  var t = cfg[detailKey]; if (!t) return;
  var host = t.host;
  openTool(PATHTITLE, routeSkeleton("path", host), 0, "path", "", "box");
  api("/path", {host:host});
}
function pathPoll(){
  if (toolMode !== PATHTITLE) return;
  fetch("/path.json?t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(p){
    if (toolMode !== PATHTITLE) return;
    if (p.status === "discovering") return;
    if ((p.hops || []).length) traceHops[p.host] = traceHops[""] = p.hops.length;
    setBody($("tBody"), '<p class="fnote">' + PATHSAY + '</p>' + renderPath(p, false));
  }).catch(function(){});
}
/* ---- the packet size test ----
   What it found first: the biggest packet that gets through, large, with
   what that means and where it was tested. Under it, where that sits between
   squeezed and full size. Then the four sizes a line usually has, each a
   real control: press one and a single packet of exactly that size is sent,
   and the control says whether it got through. The page is laid out in full
   from the moment it opens; what arrives fills it in place. */
var MTUSIZES = [[1500, "Full Size", "Nothing in the way. The normal size for a cable or fibre line."],
                [1492, "PPPoE", "Some DSL and fibre lines wrap every packet in a little extra. Usually harmless."],
                [1420, "A VPN", "A VPN wraps every packet in its own envelope, so less of it is left for you."],
                [1280, "Squeezed Hard", "Something in the way cuts packets down a lot. Games can stutter, or fail to connect."]];
var MTULO = 1200, mtuHost = "", mtuPoll = 0;
function mtuPos(v){ return Math.max(0, Math.min(100, (v - MTULO) / (1500 - MTULO) * 100)); }
function mtuView(host){
  return '<div class="mtu" id="mtuPage">' +
    '<div class="mtuhero">' +
      '<div class="mtures"><span class="splab">Biggest Packet That Gets Through</span>' +
        '<div class="mtunum"><b id="mtuNum">—</b><i>bytes</i></div>' +
        '<p class="mtusay" id="mtuSay">Trying packet sizes on the way to ' + esc(host) + '.</p></div>' +
      '<div class="mtuside"><dl class="mtufacts"><div><dt>Tested Against</dt><dd class="copy"><span class="cp">' + esc(host) + '</span></dd></div>' +
        '<div><dt>How</dt><dd>Packets marked never to be split, from 1200 bytes up</dd></div></dl>' +
        '<button class="btn" id="mtuAgain" disabled>Test Again</button></div>' +
    '</div>' +
    '<div class="mtuscale"><div class="mtutrack"><i class="mtufill" id="mtuFill"></i>' +
      MTUSIZES.map(function(s){ return '<u style="left:' + mtuPos(s[0]).toFixed(2) + '%"></u>'; }).join("") +
      '<em class="mtumark" id="mtuMark"></em></div>' +
      '<div class="mtuticks">' + MTUSIZES.map(function(s){ return '<span style="left:' + mtuPos(s[0]).toFixed(2) + '%">' + s[0] + '</span>'; }).join("") +
      '<span class="mtulo" style="left:0">' + MTULO + '</span></div></div>' +
    '<div class="mtupick"><div class="mtutry"><span class="splab">Try One Size</span><span class="mtutrysay">Press a size and one packet of exactly that size is sent, never split on the way.</span></div>' +
    '<div class="mtusizes">' + MTUSIZES.map(function(s){
      return '<button class="mtusz" type="button" data-size="' + s[0] + '"><span class="mtuszt"><b class="mtuszn">' + s[0] + '</b><i>bytes</i></span>' +
        '<span class="mtuszname">' + s[1] + '</span><span class="mtuszp">' + s[2] + '</span>' +
        '<span class="mtuszres"><i class="mark idle">' + ico(GLYPH.dots, 12) + '</i><span>Press to test this size</span></span>' +
        '<em class="mtunear">Closest To Yours</em></button>';
    }).join("") + '</div></div>' +
    '<p class="mtuwhy">A packet too big for the line is chopped up or dropped on the way. Games feel that as stutter, or as a server that never connects.</p>' +
  '</div>';
}
/* what the engine has found so far, painted into the page where it already stands */
function mtuPaint(m){
  var page = $("mtuPage"); if (!page || !m) return;
  var testing = m.status === "testing" || m.status === "idle", v = !testing && m.value > 0 ? m.value : 0;
  var lvl = testing ? "idle" : v >= 1500 ? "ok" : v > 0 ? "warn" : "bad";
  var num = $("mtuNum");
  num.textContent = testing ? "—" : v ? v : "--";
  num.className = "k-" + lvl;
  $("mtuSay").textContent = testing ? "Trying packet sizes on the way to " + mtuHost + "." : m.text;
  $("mtuSay").className = "mtusay " + lvl;
  $("mtuAgain").disabled = testing;
  $("mtuFill").style.width = (v ? mtuPos(v) : 0).toFixed(2) + "%";
  $("mtuFill").className = "mtufill k-" + lvl;
  $("mtuMark").style.left = (v ? mtuPos(v) : 0).toFixed(2) + "%";
  $("mtuMark").classList.toggle("on", !!v);
  var near = -1;
  if (v) MTUSIZES.forEach(function(s, i){ if (near < 0 && v >= s[0] - 30) near = i; });
  if (v && near < 0) near = MTUSIZES.length - 1;
  var sizes = m.sizes || {};
  page.querySelectorAll(".mtusz").forEach(function(b, i){
    var r = sizes[b.dataset.size], st = !r ? "" : r.status === "testing" ? "testing" : r.ok ? "ok" : "no";
    /* just pressed: testing until the engine says otherwise */
    if (b._want && Date.now() - b._want < 900 && st !== "testing") st = "testing"; else if (st === "testing") b._want = 0;
    b.classList.toggle("near", i === near);
    mtuSz(b, st);
  });
}
function mtuSz(b, st){
    if (b.dataset.st === st) return;
    b.dataset.st = st;
    var res = b.querySelector(".mtuszres");
    res.innerHTML = st === "testing" ? '<i class="mark idle">' + ico(GLYPH.dots, 12) + '</i><span>Sending one packet…</span>'
      : st === "ok" ? mark("ok") + '<span>Gets through whole</span>'
      : st === "no" ? mark("bad") + '<span>Too big for this line</span>'
      : '<i class="mark idle">' + ico(GLYPH.dots, 12) + '</i><span>Press to test this size</span>';
    res.className = "mtuszres " + st;
}
function mtuFetch(){
  if (toolMode !== MTUTITLE){ clearInterval(mtuPoll); mtuPoll = 0; return; }
  fetch("/mtu.json?t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(m){
    if (toolMode === MTUTITLE && m.host === mtuHost) mtuPaint(m);
  }).catch(function(){});
}
/* the sidebar's shared window size, whether opened there or from a watch */
function openMtu(fromSide){
  var t = (!fromSide && cfg[detailKey]) || (lastData && lastData.targets.length ? lastData.targets[0] : null);
  if (!t) return;
  mtuHost = t.host;
  openTool(MTUTITLE, mtuView(mtuHost), 0, "mtu", "", "side");
  mtuStart();
  if (!$("tBody")._mtu){ $("tBody")._mtu = true; $("tBody").addEventListener("click", mtuClick); }
}
function mtuStart(){
  api("/mtu", {host:mtuHost});
  mtuPaint({status:"testing", sizes:{}});
  clearInterval(mtuPoll); mtuPoll = setInterval(mtuFetch, 700);
}
function mtuClick(ev){
  if (toolMode !== MTUTITLE) return;
  var b = ev.target.closest && ev.target.closest(".mtusz, #mtuAgain"); if (!b || b.disabled) return;
  sfx("select");
  if (b.id === "mtuAgain"){ $("tBody").querySelectorAll(".mtusz").forEach(function(x){ x._want = 0; mtuSz(x, ""); }); mtuStart(); return; }
  if (b.dataset.st === "testing") return;
  b._want = Date.now(); mtuSz(b, "testing");
  api("/mtu", {host:mtuHost, size:+b.dataset.size}).then(mtuFetch);
}
var connFilter = "games";       /* games and game services, or everything */

var CONNTITLE = "Programs Using Your Internet";
/* the filter is the page's tabs: it sits in the title row and stays put */
function connHead(){
  return '<div class="seg connseg" id="connSeg">' +
    '<button class="' + (connFilter === "games" ? "on" : "") + '" data-f="games">Games And Game Services</button>' +
    '<button class="' + (connFilter === "all" ? "on" : "") + '" data-f="all">Everything On This PC</button></div>';
}
/* the page's groups and notes, from the rows: shared by the page and its placeholder */
function connShape(c){
  var rows = (c && c.rows) || [], show = connFilter === "all" ? rows : rows.filter(function(r){ return !r.system; });
  var groups = {}, list = [];
  show.forEach(function(r){
    var g = groups[r.app];
    if (!g){ g = groups[r.app] = {app:r.app, system:r.system, rows:[]}; list.push(g); }
    g.rows.push(r);
  });
  list.sort(function(a, b){ return (b.rows.length - a.rows.length) || a.app.localeCompare(b.app); });
  var hidden = rows.length - show.length, notes = [];
  if (hidden > 0) notes.push(hidden + (hidden === 1 ? " connection" : " connections") + " from Windows and your browser " +
    (hidden === 1 ? "is" : "are") + " hidden; Everything On This PC shows them.");
  if (c && c.udp && c.udp.length) notes.push("Your games also use " + c.udp.length + " direct connections Windows does not name. That is normal for multiplayer.");
  notes.push("Most multiplayer traffic goes through Valve's relays, so other players do not appear here. Steam Routes, Under The Hood, has those.");
  return {rows:rows, show:show, list:list, notes:notes};
}
/* a placeholder in the finished page's own shape: its line, the programs it
   last found with their connections, and its notes, so nothing moves when they land */
function connSkeleton(){
  var sh = connShape(lastData && lastData.conns), list = sh.list.length ? sh.list : [{rows:[1, 2, 3]}, {rows:[1, 2]}, {rows:[1, 2]}];
  var row = function(i){ return '<div class="crow"><div class="cwho"><b><span class="sk skt" style="width:' + (40 + i * 13 % 30) + '%"></span></b>' +
    '<em><span class="sk skt" style="width:' + (55 + i * 7 % 25) + '%"></span></em></div><span class="ckind"><span class="sk skt" style="width:9em"></span></span><span class="addbtn sk-btn"></span></div>'; };
  var h = '<p class="fnote">Looking at what is connected right now.</p>';
  list.forEach(function(g, gi){
    h += '<section class="cgrp"><div class="cgh"><span class="cav"></span><b><span class="sk skt" style="width:' + (6 + gi * 2 % 5) + 'em"></span></b><span class="cgn"><span class="sk skt" style="width:6em"></span></span></div>';
    g.rows.forEach(function(r, i){ h += row(i + gi); });
    h += '</section>';
  });
  return h + '<div class="cnotes">' + sh.notes.map(function(){ return '<p><span class="sk skt" style="width:60%"></span></p>'; }).join("") + '</div>';
}
function openConns(){
  openTool(CONNTITLE, connSkeleton(), 0, "conns", connHead(), "side");
  $("connSeg").addEventListener("click", function(ev){
    var b = ev.target.closest("button"); if (!b) return;
    $("connSeg").querySelectorAll("button").forEach(function(x){ x.classList.toggle("on", x === b); });
    setConnFilter(b.dataset.f);
  });
  indicator($("connSeg"), "button.on");
  if (lastData && lastData.conns) lastData.conns.updated = "";
  api("/conns", {});
}
function setConnFilter(f){ connFilter = f; if (lastData && lastData.conns && lastData.conns.updated) renderConns(lastData.conns); }
/* the mark of a program or service we know, else its first letter */
var APPBRAND = {"Steam":"steam", "Discord":"discord", "Epic Games":"epicgames", "Battle.net":"battledotnet",
                "Riot Games":"riotgames", "EA app":"ea", "Ubisoft Connect":"ubisoft"};
function brandMark(slug, name, size){
  var n = size || 18;
  if (slug && window.BRANDPATH && BRANDPATH[slug])
    return '<svg viewBox="0 0 24 24" width="' + n + '" height="' + n + '" aria-hidden="true"><path fill="currentColor" d="' + BRANDPATH[slug] + '"/></svg>';
  return '<i>' + esc(String(name || "?").charAt(0).toUpperCase()) + '</i>';
}

function renderConns(c){
  if (toolMode !== CONNTITLE) return;
  var sh = connShape(c), rows = sh.rows, show = sh.show, list = sh.list;
  var html = '<p class="fnote">' + (show.length
    ? list.length + (list.length === 1 ? " program is" : " programs are") + " talking to the internet right now, over " +
      show.length + (show.length === 1 ? " connection." : " connections.") + " <b>Watch</b> puts any of them on the board."
    : rows.length ? "Nothing here but Windows and your browser. Start a game, then open this again."
                  : "Nothing is connected out right now. Start a game, then open this again.") + '</p>';
  list.forEach(function(g){
    html += '<section class="cgrp"><div class="cgh"><span class="cav">' + brandMark(APPBRAND[g.app], g.app) + '</span>' +
      '<b>' + esc(g.app) + '</b>' + (g.system ? '<span class="tag">Windows or your browser</span>' : '') +
      '<span class="cgn">' + g.rows.length + (g.rows.length === 1 ? " connection" : " connections") + '</span></div>';
    g.rows.forEach(function(r){
      var who = r.who || (r.host ? r.host : "Not sure who this is");
      var sub = r.who && r.host ? r.ip + " \u00b7 " + r.host : r.ip;
      html += '<div class="crow"><div class="cwho"><b>' + esc(who) + '</b><em class="copy">' + addrs(sub) + '</em></div>' +
        '<span class="ckind">' + esc(r.what) + ' <i>on ' + r.port + '</i></span>' +
        '<button class="addbtn" data-ip="' + esc(r.ip) + '" data-port="' + r.port + '" title="Watch this address on the board">' + icon("add", 16) + 'Watch</button></div>';
    });
    html += '</section>';
  });
  var notes = sh.notes;
  html += '<div class="cnotes">' + notes.map(function(n){ return '<p>' + esc(n) + '</p>'; }).join("") + '</div>';

  setBody($("tBody"), html);
  $("tBody").querySelectorAll(".crow .addbtn").forEach(function(b){
    b.addEventListener("click", function(){ addConn(b.dataset.ip, +b.dataset.port); });
  });
}
function addConn(ip, port){
  addBoxes([{name:ip, host:ip, group:"STEAM", highMs:300, probe:"tcp", port:port}]).then(function(got){
    if (got.length){ closeTool(); notifyConfirm("Watching " + ip + " now.", "It is on the main screen, tested once a second alongside everything else.", "add"); }
  });
}
/* ============ game servers worldwide ============
   The big game services, each asked from this PC, and Valve's game relays
   around the world with the ping to each. Live while the window is open:
   asked again a few seconds after each answer lands. Closed, nothing is
   asked at all. */
var PATHTITLE = "Each Step, Live", MTUTITLE = "Packet Size Test";
var PATHSAY = "Every step is checked once a second, live. A step that loses checks while the steps after it are fine is only ignoring them.";
var WORLDTITLE = "Game Servers Worldwide", worldTimer = 0, WORLDEVERY = 4000;
var CONTINENT = [
  ["Europe", /England|France|Germany|Netherlands|Spain|Sweden|Poland|Austria|Finland|Italy|Romania|Czech|Denmark|Ireland|Portugal|Norway|Switzerland|Belgium/],
  ["North America", /Georgia|Illinois|Texas|California|Washington|Virginia|New York|Oklahoma|Florida|Canada/],
  ["South America", /Brazil|Chile|Peru|Argentina|Colombia/],
  ["Middle East And Africa", /Emirates|Bahrain|Israel|Turkey|Saudi|South Africa/],
  ["Asia", /Japan|Korea|Singapore|Hong Kong|India|China|Taiwan|Philippines|Malaysia|Thailand|Indonesia|Vietnam/],
  ["Oceania", /Australia|New Zealand|Guam/]
];
/* the finished page's own shape, with nothing in it yet: its two lines at
   the top, a tile for every service, and Valve's relays as they will stand */
var WORLDLIVE = "Live while this is open: each one is asked again every few seconds, three times, and the middle time is shown. ";
function worldSkeleton(w){
  var n = (w && w.rows && w.rows.length) || 20, cells = "";
  for (var i = 0; i < n; i++)
    cells += '<div class="wsvc"><span class="wlogo"></span><em class="wms"><span class="sk skt skfit">' + ((w && w.rows && w.rows[i] && w.rows[i].ms > 0) ? w.rows[i].ms : 100) + '<i>ms</i></span></em><div class="wsn"><b><span class="sk skt" style="width:' + (45 + i * 17 % 40) + '%"></span></b>' +
      '<span><span class="sk skt" style="width:' + (30 + i * 11 % 25) + '%"></span></span></div></div>';
  return '<div class="wohead"><div class="tverd top">' + ico(GLYPH.dots, 16) + '<div>Asking each service from your PC now. This takes a few seconds.</div></div>' +
    '<p class="wlive">' + WORLDLIVE + 'Asking now.</p></div>' +
    '<div class="wgrid">' + cells + '</div>' + worldRelays(w && w.relays, true);
}
/* Valve's relays, a column per part of the world; sk draws their places only */
function worldRelays(all, sk){
  var rl = (all || []).filter(function(r){ return r.ms >= 0; });
  if (!rl.length) return '<p class="fnote dim">Valve\'s relays are still being measured; they appear here once they have been.</p>';
  var html = '<div class="sechead">Valve\'s Game Relays Around The World</div><div class="wrelays">';
  CONTINENT.forEach(function(c){
    var mine = rl.filter(function(r){ return c[1].test(r.desc); }).sort(function(a, b){ return a.ms - b.ms; });
    if (!mine.length) return;
    html += '<div class="wcont"><span class="splab">' + c[0] + '</span><ol>' + mine.slice(0, 5).map(function(r, i){
      return sk ? '<li><span><span class="sk skt" style="width:' + (40 + i * 13 % 35) + '%"></span></span><b><span class="sk skt" style="width:2.6em"></span></b></li>'
                : '<li><span>' + esc(r.desc.replace(/\s*\(.*\)$/, "")) + '</span><b style="color:' + msInk(r.ms) + '">' + r.ms + 'ms</b></li>';
    }).join("") + '</ol></div>';
  });
  return html + '</div>';
}
function openWorld(){
  clearTimeout(worldTimer);
  /* what the engine already knows sets the page's shape before anything is asked */
  fetch("/world.json?t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).catch(function(){ return null; }).then(function(w0){
    openTool(WORLDTITLE, worldSkeleton(w0), 0, "world", "", "side");
    var asked = "";
    var poll = function(){
      if (toolMode !== WORLDTITLE) return;
      fetch("/world.json?t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(w){
        if (toolMode !== WORLDTITLE) return;
        if (w.rows && w.rows.length && (!w.busy || asked)) renderWorld(w);
        /* each answer, once it lands, is asked again a moment later */
        if (!w.busy && w.updated !== asked){ asked = w.updated; worldTimer = setTimeout(function(){ if (toolMode === WORLDTITLE){ api("/world", {}); poll(); } }, WORLDEVERY); return; }
        worldTimer = setTimeout(poll, 600);
      }).catch(function(){ worldTimer = setTimeout(poll, 2000); });
    };
    api("/world", {}).then(function(){ setTimeout(poll, 400); });
  });
}
function renderWorld(w){
  var rows = w.rows || [];
  var down = rows.filter(function(r){ return r.ms < 0; });
  var level = !down.length ? "ok" : down.length === rows.length ? "bad" : "warn";
  var say = !down.length ? "All " + rows.length + " answer you right now." :
    down.length === rows.length ? "None of them answer. That is your connection, not the games." :
    down.length + " of " + rows.length + " do not answer you: " + nameList(down) + ". The rest do, so your connection is working; those services are down or blocked where you are.";
  /* quickest first within each state, so the board reads top to bottom */
  var sorted = rows.slice().sort(function(a, b){ return (a.ms < 0) - (b.ms < 0) || a.ms - b.ms; });
  var html = '<div class="wohead">' + verdict(level, esc(say)).replace('class="tverd', 'class="tverd top') +
    '<p class="wlive">' + WORLDLIVE + 'Last asked at ' + esc(w.updated) + '.</p></div>' +
    '<div class="wgrid">' + sorted.map(function(r){
      var lvl = r.ms < 0 ? "bad" : r.ms < 120 ? "ok" : r.ms < 260 ? "warn" : "bad";
      return '<div class="wsvc ' + lvl + '"><span class="wlogo">' + brandMark(window.BRANDOF && BRANDOF[r.name], r.name, 34) + '</span>' +
        (r.ms < 0 ? '<em class="wms down">' + (r.state === "name" ? "Cannot be found" : "No answer") + '</em>'
                  : '<em class="wms" style="color:' + msInk(r.ms) + '">' + r.ms + '<i>ms</i></em>') +
        '<div class="wsn"><b>' + esc(r.name) + '</b><span>' + esc(r.who) + '</span></div></div>';
    }).join("") + '</div>';
  html += worldRelays(w.relays, false);
  setBody($("tBody"), html);
}
/* ---- your last 24 hours ----
   What happened to the connection over the last day, answered first in three
   numbers and a sentence. Under them the day itself: one row per watch and
   one for every watch together, an hour to a column, oldest on the left and
   this hour on the right, each column named by its time of day. The pointer
   on any hour reads it out: its average, its worst, what was lost and how
   many checks that was. h is the map, or null while it loads: the page is
   the same page then, with nothing in it, so nothing moves when it lands. */
var HEATTITLE = "Your Last 24 Hours", heatData = null;
function hhmm(h){ return (h < 10 ? "0" : "") + h + ":00"; }
/* how an hour went for one watch: fast, slow, bad, or nothing measured */
function hourKind(c, high){
  if (!c || !c.n) return "";
  if (c.loss >= 5 || c.avg >= high) return "bad";
  if (c.avg >= high * 0.5) return "slow";
  return "fast";
}
function heatCols(now){ var out = []; for (var k = 0; k < 24; k++) out.push((now + 1 + k) % 24); return out; }
function heatView(h){
  var now = h && h.hour != null ? h.hour : new Date().getHours(), cols = heatCols(now);
  var rows = h ? h.rows : order.map(function(k){ return cfg[k]; }).filter(Boolean).map(function(t){ return {name:t.name}; });
  var bad = {}, seen = {}, n = rows.length;
  cols.forEach(function(c){ bad[c] = 0; seen[c] = 0; });
  if (h) rows.forEach(function(r){ cols.forEach(function(c){ var k = hourKind(r.hours[c], r.high); if (k) seen[c]++; if (k === "bad") bad[c]++; }); });
  var measured = cols.filter(function(c){ return seen[c]; }).length;
  /* only the hour still running: nothing finished to show yet */
  if (h && !cols.slice(0, 23).some(function(c){ return seen[c]; }))
    return tempty(GLYPH.clock, "Still Collecting", "Nitpick fills in your day hour by hour while it runs. Check back in an hour and the first one will be here.");
  var lineBad = cols.filter(function(c){ return seen[c] && bad[c] * 2 >= n; }).length;
  var worst = -1; cols.forEach(function(c){ if (bad[c] && (worst < 0 || bad[c] > bad[worst])) worst = c; });
  var stat = function(lab, val, sub, k){ return '<div class="hdstat"><span class="splab">' + lab + '</span><b class="' + (k || "") + '">' + val + '</b><small>' + sub + '</small></div>'; };
  var html = '<div class="hday' + (h ? "" : " loading") + '"><div class="hdtop">' +
    stat("Hours Measured", h ? measured + '<i>of 24</i>' : '—', h ? (measured < 24 ? "It fills in as Nitpick runs." : "The whole day is in.") : "Putting the day together.") +
    stat("Hours The Whole Line Was Bad", h ? lineBad : '—', h ? (lineBad ? "Half or more of your watches bad at once." : "Never half your watches at once.") : "&nbsp;", h ? (lineBad ? "k-bad" : "k-ok") : "") +
    stat("Worst Hour", h && worst >= 0 ? hhmm(worst) + '<i>to ' + hhmm((worst + 1) % 24) + '</i>' : '—',
         h ? (worst >= 0 ? "Bad on " + bad[worst] + " of " + n + (n === 1 ? " watch." : " watches.") : "No hour was bad on any watch.") : "&nbsp;", h && worst >= 0 ? "k-warn" : "") +
    '</div>';
  var say = !h ? "" : !measured ? "Nothing measured yet. It fills in hour by hour as Nitpick runs."
    : lineBad ? "At " + hhmm(worst) + " the whole line went bad: that is your connection, not a single server. Worth showing your internet provider."
    : worst >= 0 ? "Some watches had a bad hour, but never most of them at once, so the line itself held up."
    : "Every hour measured was fine on every watch.";
  html += '<p class="hdsay' + (h ? (lineBad ? " bad" : worst >= 0 ? " warn" : measured ? " ok" : "") : "") + '">' + (say || "&nbsp;") + '</p>';
  html += '<div class="hdkey">' + [["fast", "Fast"], ["slow", "Slow"], ["bad", "Too Slow, Or Losing Checks"], ["", "Not Measured"]].map(function(k){
    return '<span><i class="hk ' + (k[0] || "none") + '"></i>' + k[1] + '</span>'; }).join("") + '<span class="hdkeytip">Point at any hour to read it.</span></div>';
  /* the hours along the top, as times of day, yesterday's then today's */
  var mid = cols.indexOf(0);
  html += '<div class="hdgrid" style="--hcols:24">';
  if (mid > 0) html += '<div class="hdrow hddays"><span class="hdlab"></span><span class="hdday" style="grid-column:2 / span ' + mid + '">Yesterday</span>' +
    '<span class="hdday" style="grid-column:' + (mid + 2) + ' / span ' + (24 - mid) + '">Today</span></div>';
  html += '<div class="hdrow hdaxis"><span class="hdlab">Hour Of The Day</span>' + cols.map(function(c, i){
    var cls = "hdh" + (i === 23 ? " cur" : "") + (i === mid && mid > 0 ? " mid" : "");
    return '<span class="' + cls + '">' + (i === 23 ? "Now" : c % 3 === 0 ? hhmm(c) : "") + '</span>'; }).join("") + '</div>';
  /* every watch together: how many were bad that hour */
  html += '<div class="hdrow hdall"><span class="hdlab"><b>Every Watch</b><small>How many were bad</small></span>' + cols.map(function(c, i){
    var k = !h || !seen[c] ? "" : bad[c] * 2 >= n ? "bad" : bad[c] ? "slow" : "fast";
    return '<i class="hc ' + (h ? (k || "none") : "sk") + (i === mid && mid > 0 ? " mid" : "") + (i === 23 ? " cur" : "") + '" data-a="' + c + '">' + (h && bad[c] ? bad[c] : "") + '</i>'; }).join("") + '</div>';
  rows.forEach(function(r, ri){
    html += '<div class="hdrow"><span class="hdlab">' + esc(r.name) + '</span>' + cols.map(function(c, i){
      var k = h ? hourKind(r.hours[c], r.high) : "";
      return '<i class="hc ' + (h ? (k || "none") : "sk") + (i === mid && mid > 0 ? " mid" : "") + (i === 23 ? " cur" : "") + '" data-r="' + ri + '" data-h="' + c + '"></i>'; }).join("") + '</div>';
  });
  return html + '</div></div>';
}
/* the pointer on an hour: that hour, read out beside it */
var heatTip = null;
function heatRead(ev){
  var cell = ev.target.closest ? ev.target.closest(".hday .hc") : null;
  if (!cell || !heatData || toolMode !== HEATTITLE){
    if (heatTip && heatTip.classList.contains("on")){ heatTip.classList.remove("on"); document.querySelectorAll(".hday .hc.hot").forEach(function(x){ x.classList.remove("hot"); }); }
    return;
  }
  if (!heatTip){ heatTip = document.createElement("div"); heatTip.className = "heattip"; heatTip.setAttribute("aria-hidden", "true"); document.body.appendChild(heatTip); }
  var now = heatData.hour, rows = heatData.rows, html = "";
  var when = function(c){ return hhmm(c) + " to " + hhmm((c + 1) % 24) + (c > now ? ", yesterday" : ", today"); };
  if (cell.dataset.a != null){
    var c = +cell.dataset.a, badN = rows.filter(function(r){ return hourKind(r.hours[c], r.high) === "bad"; });
    var any = rows.some(function(r){ return r.hours[c] && r.hours[c].n; });
    html = '<b>Every Watch</b><span class="htw">' + when(c) + '</span>' +
      (!any ? '<p>Nothing was measured in this hour.</p>'
            : '<p>' + (badN.length ? "Bad on " + badN.length + " of " + rows.length + ": " + esc(badN.map(function(r){ return r.name; }).join(", ")) + "."
                                   : "Fine on all " + rows.length + ".") + '</p>');
  } else {
    var r = rows[+cell.dataset.r], hc = +cell.dataset.h, d = r && r.hours[hc];
    if (!r) return;
    var k = hourKind(d, r.high);
    html = '<b>' + esc(r.name) + '</b><span class="htw">' + when(hc) + '</span>' +
      (!k ? '<p>Not measured in this hour.</p>'
          : '<dl><div><dt>Average</dt><dd class="' + k + '">' + msNum(d.avg) + ' ms</dd></div><div><dt>Worst</dt><dd>' + msNum(d.max) + ' ms</dd></div>' +
            '<div><dt>Lost</dt><dd>' + d.loss + '%</dd></div><div><dt>Checks</dt><dd>' + d.n.toLocaleString() + '</dd></div></dl>' +
            '<p>' + (k === "bad" ? (d.loss >= 5 ? "Too many checks got nothing back." : "Slower than this watch's slow line of " + r.high + " ms.") : k === "slow" ? "Slower than usual, but under its slow line of " + r.high + " ms." : "Fast and steady.") + '</p>');
  }
  heatTip.innerHTML = html; heatTip.classList.add("on");
  var cr = cell.getBoundingClientRect(), w = heatTip.offsetWidth, th = heatTip.offsetHeight, gap = MO.px("--sp-8");
  var x = Math.max(gap, Math.min(window.innerWidth - w - gap, cr.left + cr.width / 2 - w / 2)), y = cr.top - th - gap;
  if (y < gap) y = cr.bottom + gap;
  heatTip.style.transform = "translate3d(" + Math.round(x) + "px," + Math.round(y) + "px,0)";
  document.querySelectorAll(".hday .hc.hot").forEach(function(x2){ if (x2 !== cell) x2.classList.remove("hot"); });
  cell.classList.add("hot");
}
document.addEventListener("pointermove", heatRead, {passive:true});
function openHeat(){
  heatData = null;
  openTool(HEATTITLE, heatView(null), 0, "heat", "", "side");
  fetch("/heatmap.json?t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(h){
    if (toolMode !== HEATTITLE) return;
    heatData = h;
    setBody($("tBody"), heatView(h));
  }).catch(function(){});
}
/* ============ stopping ============ */
/* asked at the top of the window, rather than a dialog appearing over the app */
function askReset(){
  ask("Reset the stats for all " + order.length + " watches?",
         [{label:"Reset Stats", value:true, go:true}, {label:"Leave Them", value:false}],
         STATSGONE)
    .then(function(yes){ if (yes) resetStats(); });
}

var STATSGONE = "Every average, best, worst, spike count, loss figure and graph goes back to zero, and the last 24 hours start again. Your watches and their order stay exactly as they are.";
/* ---- reset stats, from the header ----
   Nothing happens on the icon itself: a small box opens right under the
   pointer saying what a reset does, with the button that does it. Confirmed,
   every box freezes and burns at once; once the fire has left the right edge
   and a beat has passed, the new readings slide in from that edge, every box
   back on the one-minute zoom it started on. */
var REVEAL = 2500, rsAsk = null;
function askResetHere(ev){
  if (rsAsk){ rsAsk.close(); return; }
  var box = document.createElement("div"); box.className = "rsask"; box.setAttribute("role", "alertdialog");
  box.innerHTML = '<div class="askq"><b>Reset the stats of every watch?</b><small>Every average, best, worst, spike count, loss figure and chart starts again from zero, and every chart goes back to showing the last minute. Your watches and their order stay as they are.</small></div>' +
    '<button class="btn primary" type="button">Reset Stats</button>';
  document.body.appendChild(box);
  /* from the keyboard there is no pointer: under the icon instead */
  var br = $("bReset").getBoundingClientRect(), px = ev.detail ? ev.clientX : br.left + br.width / 2, py = ev.detail ? ev.clientY : br.bottom;
  var edge = MO.px("--sp-8"), w = box.offsetWidth, h = box.offsetHeight;
  var x = Math.max(edge, Math.min(window.innerWidth - w - edge, px - w / 2));
  var y = Math.max(edge, Math.min(window.innerHeight - h - edge, py + MO.px("--sp-8")));
  box.style.left = x + "px"; box.style.top = y + "px";
  if (!MO.still()) box.animate([{opacity:0, transform:"translate3d(0," + (-MO.px("--sink")) + "px,0)"}, {opacity:1, transform:"none"}],
                               {duration:MO.ms("--dur-quick"), easing:MO.tok("--ease-out")});
  var me = {close:function(){
    if (rsAsk !== me) return;
    rsAsk = null;
    document.removeEventListener("pointerdown", away, true); document.removeEventListener("keydown", key, true);
    $("bReset").classList.remove("on");
    if (MO.still()){ box.remove(); return; }
    box.animate([{opacity:1}, {opacity:0}], {duration:MO.ms("--dur-quick-exit"), easing:MO.tok("--ease-in"), fill:"forwards"}).onfinish = function(){ box.remove(); };
  }};
  var away = function(e2){ if (!box.contains(e2.target) && !$("bReset").contains(e2.target)) me.close(); };
  var key = function(e2){ if (e2.key === "Escape"){ e2.stopPropagation(); me.close(); } };
  rsAsk = me;
  $("bReset").classList.add("on");
  setTimeout(function(){ document.addEventListener("pointerdown", away, true); document.addEventListener("keydown", key, true); }, 0);
  var go = box.querySelector("button");
  go.addEventListener("click", function(){ me.close(); burnReset(); });
  setTimeout(function(){ if (rsAsk === me) Burn.prepare(burnBoxes()); }, MO.ms("--dur-quick"));
  try { go.focus({preventScroll:true}); } catch(e){}
}
var burning = false;
/* each box's chart as it is drawn now */
function burnBoxes(){
  var out = [];
  order.forEach(function(k){
    var e = els[k]; if (!e) return;
    var w = e.spark.clientWidth, h = e.spark.clientHeight;
    if (w && h && e.cv.width) out.push({cv:e.cv, w:w, h:h});
  });
  return out;
}
function burnReset(){
  if (burning) return;
  burning = true;
  sfx("delete");
  zoomRun++;
  /* every box starts again on one minute */
  RANGEKEEP = {}; lastZoom = 0;
  try { localStorage.setItem("nit.ranges", "{}"); localStorage.removeItem("nit.lastzoom"); } catch(e){}
  var boxes = burnBoxes();
  order.forEach(function(k){ var e = els[k]; if (e){ e.burn = true; e.zoomM = 0; e.long = null; e.revealAt = 0; } });
  api("/control", {action:"reset"});
  var done = function(){
    burning = false;
    var now = performance.now();
    order.forEach(function(k){ var e = els[k]; if (!e) return; e.burn = false; e.buf = []; e.lastSample = -1; e.revealAt = MO.still() ? 0 : now; });
    tick();
    /* the new line glides in, one redraw a frame, until it is in place */
    (function frame(){
      var any = false;
      order.forEach(function(k){ var e = els[k]; if (e && e.revealAt){ any = true; paintLine(e, 0); } });
      if (any) requestAnimationFrame(frame);
    })();
  };
  if (MO.still() || !boxes.length){ boxes.forEach(function(b){ b.cv.getContext("2d").clearRect(0, 0, b.cv.width, b.cv.height); }); setTimeout(done, 400); }
  else Burn.run(boxes, done);
}
function resetStats(){
  return api("/control", {action:"reset"}).then(function(){
    Object.keys(els).forEach(function(k){ els[k].lastSample = -1; });
    notifyConfirm("Stats reset.", "The averages start meaning something again after a minute or two.", "reset"); setTimeout(tick, 1100);
  });
}

/* ============ reset and remove ============
   Four separate things, each named for what it does. Each one, when pressed,
   turns its own row into the question: exactly what goes, by name and count,
   and a button that says the same thing. Nothing happens on the first click. */
function nameList(ts){
  var n = ts.map(function(t){ return t.name; });
  if (n.length <= 1) return n.join("");
  if (n.length > 6) return n.slice(0, 5).join(", ") + " and " + (n.length - 5) + " more";
  return n.slice(0, -1).join(", ") + " and " + n[n.length - 1];
}
var DANGER = [
  {id:"stats", title:"Reset Stats", say:"Starts every number again from zero. Watches stay.",
   gone:function(){ return "For all " + order.length + " watches: " + STATSGONE; }, go:"Reset Stats",
   act:function(){ return resetStats(); }},
  {id:"remove", title:"Remove Watches", say:"Choose which watches to stop, or all of them.", pick:true, go:"Remove",
   gone:function(sel){ var all = sel.length && sel.length === order.length;
     return !sel.length ? "Choose at least one watch." : all ? "Every watch is removed and the board is empty until you add something. Their history goes with them."
       : nameList(sel) + (sel.length === 1 ? " stops" : " stop") + " being tested, and " + (sel.length === 1 ? "its" : "their") + " history goes too. Every other watch stays."; },
   act:function(sel){ var keys = sel.map(function(t){ return t.key; });
     return api("/targets", {targets:boardList().filter(function(t){ return keys.indexOf(tkey(t.host, t.probe, t.port, t.dyn)) < 0; })})
       .then(function(){ notifyConfirm("Removed " + nameList(sel) + ".", "Their history went with them.", "trash"); setTimeout(tick, 400); }); }},
];
function buildDanger(){
  var box = $("dangerList");
  box.innerHTML = DANGER.map(function(d){
    return '<div class="drow" data-d="' + d.id + '"><div class="dhead"><div class="dtx"><b>' + esc(d.title) + '</b><small>' + esc(d.say) + '</small></div>' +
      '<button class="btn danger dgo">' + esc(d.title) + '</button></div><div class="dask"><div class="daski"></div></div></div>';
  }).join("");
  box.querySelectorAll(".drow").forEach(function(row){
    var d = DANGER.filter(function(x){ return x.id === row.dataset.d; })[0];
    row.querySelector(".dgo").addEventListener("click", function(){ openDanger(row, d); });
  });
}
function openDanger(row, d){
  $("dangerList").querySelectorAll(".drow.open").forEach(function(r){ if (r !== row) r.classList.remove("open"); });
  var inner = row.querySelector(".daski"), sel = [];
  var paint = function(){
    var list = order.map(function(k){ return cfg[k]; }).filter(Boolean);
    var every = sel.length && sel.length === list.length;
    inner.innerHTML = (d.pick ? '<button class="dbox dall' + (every ? " on" : "") + '" role="checkbox" aria-checked="' + !!every + '"><i class="dtick">' + ico(GLYPH.check, 12) + '</i><span>Select all ' + list.length + '</span></button>' +
      '<div class="dpick">' + list.map(function(t){
        var on = sel.some(function(x){ return x.key === t.key; });
        return '<button class="dbox' + (on ? " on" : "") + '" data-k="' + esc(t.key) + '" role="checkbox" aria-checked="' + on + '"><i class="dtick">' + ico(GLYPH.check, 12) + '</i><span>' + esc(t.name) + '</span><em>' + esc(t.host || "finding its address") + '</em></button>';
      }).join("") + '</div>' : '') +
      '<p class="dgone">' + esc(d.gone(sel)) + '</p>' +
      '<div class="dbtns"><button class="btn danger dyes"' + (d.pick && !sel.length ? " disabled" : "") + '>' +
        esc(d.pick ? (sel.length ? d.go + " " + sel.length + (sel.length === 1 ? " watch" : " watches") : d.go) : d.go) + '</button>' +
      '<button class="btn dno">Keep Everything</button></div>';
    var all = inner.querySelector(".dall");
    if (all) all.addEventListener("click", function(){ sel = every ? [] : list.slice(); paint(); });
    inner.querySelectorAll(".dbox[data-k]").forEach(function(b){
      b.addEventListener("click", function(){
        var t = cfg[b.dataset.k]; if (!t) return;
        var i = -1; sel.forEach(function(x, j){ if (x.key === t.key) i = j; });
        if (i >= 0) sel.splice(i, 1); else sel.push(t);
        paint();
      });
    });
    inner.querySelector(".dno").addEventListener("click", function(){ row.classList.remove("open"); });
    inner.querySelector(".dyes").addEventListener("click", function(){
      var b = this; b.disabled = true;
      d.act(sel.slice()).then(function(){ row.classList.remove("open"); });
    });
  };
  paint();
  row.classList.add("open");
}

var quitting = false;
function askQuit(){
  openTool("Quit Nitpick",
    '<p class="fnote">This stops the background engine and closes this window. ' +
    'Nothing keeps running afterwards.</p>' +
    '<div class="actions"><button class="btn danger" id="qYes">Quit Nitpick</button>' +
    '<button class="btn" id="qNo">Cancel</button></div>');
  $("qYes").addEventListener("click", doQuit);
  $("qNo").addEventListener("click", closeTool);
}
function doQuit(){
  quitting = true;
  setBody($("tBody"), '<p class="fnote">Stopping...</p>');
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

/* ============ the watches window ============
   Everything about the watches as a set, in one place: every one in the
   board's order with its address, group, how it is tested, where slow starts,
   its ping now and whether it may alert you; edit or remove any of them, drag
   them into a new order, add another, and the things that act on every watch
   at once. The header's Watches button opens it; its plus adds one directly. */
var wDrag = null, wOrder = null;
function openWatches(){
  paintWatches(true);
  buildDanger();
  showPanel("ovWatches");
}
function closeWatches(){ hidePanel("ovWatches"); }
/* the list, built once when it opens or the board changes; then each second
   only its numbers are set, so nothing under the pointer is ever rebuilt */
function paintWatches(full){
  if (wOrder && wOrder.join("|") === order.join("|")) wOrder = null;
  var box = $("wList"), list = (wOrder || order).map(function(k){ return cfg[k]; }).filter(Boolean);
  var n = list.length;
  $("wCount").textContent = n + " of " + MAXBOXES;
  $("wAdd").disabled = !boxRoom();
  $("wAdd").title = boxRoom() ? "Add a watch" : BOARDFULL;
  var sig = list.map(function(t){ return t.key + ":" + t.name + ":" + t.group + ":" + t.highMs; }).join("|");
  if (full || box.dataset.sig !== sig){
    if (wDrag) return;
    box.dataset.sig = sig;
    if (!n){ box.innerHTML = '<div class="tempty"><b>No Watches Yet</b><p>Add an address and it is tested every second from then on.</p></div>'; return; }
    box.innerHTML = list.map(function(t){
      return '<div class="wrow" data-k="' + esc(t.key) + '">' +
        '<button class="whandle" title="Drag to move it" aria-label="Move ' + esc(t.name) + '">' + icon("updown", 16) + '</button>' +
        '<div class="wwho"><b>' + esc(t.name) + '</b><span class="copy' + (t.host ? " cp" : "") + '">' + esc(t.host || "finding its address on this PC") + '</span></div>' +
        '<span class="wcell">' + esc(groupWord(t.group)) + '</span>' +
        '<span class="wcell">' + (t.probe === "tcp" ? "TCP " + t.port : "Ping") + '</span>' +
        '<span class="wcell">' + t.highMs + ' ms</span>' +
        '<span class="wnow"></span>' +
        '<button class="wbell"></button>' +
        '<button class="wedit" title="Edit ' + esc(t.name) + '" aria-label="Edit ' + esc(t.name) + '">' + icon("edit", 16) + '</button>' +
        '<button class="wrm" title="Remove ' + esc(t.name) + '" aria-label="Remove ' + esc(t.name) + '">' + icon("trash", 16) + '</button>' +
        '</div>';
    }).join("");
  }
  box.querySelectorAll(".wrow").forEach(function(r){
    var t = cfg[r.dataset.k]; if (!t) return;
    var nw = r.querySelector(".wnow"), k = statusKind(t.status);
    nw.textContent = t.now == null ? "--" : msNum(t.now) + " ms";
    nw.className = "wnow k-" + k;
    var on = boxAlerts(t.key), b = r.querySelector(".wbell"), want = on ? "bell" : "bellOff";
    if (b.dataset.ic !== want){ b.dataset.ic = want; b.innerHTML = icon(want, 16); }
    b.classList.toggle("off", !on);
    iconLabel(b, on ? t.name + " can alert you. Click to keep it quiet" : t.name + " is kept quiet. Click to let it alert you");
  });
}
$("wList").addEventListener("click", function(ev){
  var r = ev.target.closest(".wrow"); if (!r || r.classList.contains("asking")) return;
  var k = r.dataset.k;
  if (ev.target.closest(".wbell")){ setBoxAlerts(k, !boxAlerts(k)); paintWatches(); }
  else if (ev.target.closest(".wedit")) openEdit(k);
  else if (ev.target.closest(".wrm")) askRemoveRow(r, k);
});
/* removing, asked in the row itself */
function askRemoveRow(r, key){
  var t = cfg[key]; if (!t) return;
  r.classList.add("asking");
  var q = document.createElement("div"); q.className = "wask";
  q.innerHTML = '<span>Remove <b>' + esc(t.name) + '</b>? Its history goes with it.</span>' +
    '<button class="btn danger" data-a="yes">Remove</button><button class="btn" data-a="no">Keep It</button>';
  r.appendChild(q);
  if (!MO.still()) q.animate([{opacity:0}, {opacity:1}], {duration:MO.ms("--dur-quick"), easing:MO.tok("--ease-out")});
  q.querySelector('[data-a="no"]').addEventListener("click", function(){ q.remove(); r.classList.remove("asking"); });
  q.querySelector('[data-a="yes"]').addEventListener("click", function(){
    q.querySelectorAll("button").forEach(function(b){ b.disabled = true; });
    sfx("delete");
    api("/targets", {targets:boardList().filter(function(x){ return tkey(x.host, x.probe, x.port, x.dyn) !== key; })}).then(function(){
      notifyConfirm("Removed " + t.name + ".", "Its history went with it. Nothing else was touched.", "trash");
      tick();
    });
  });
}
/* dragging a row by its handle: the others slide out of its way, and letting
   go puts the board in that order */
$("wList").addEventListener("pointerdown", function(ev){
  var h = ev.target.closest(".whandle"); if (!h || ev.button !== 0) return;
  ev.preventDefault();
  var row = h.closest(".wrow"), box = $("wList"), y0 = ev.clientY, start = row.offsetTop;
  try { h.setPointerCapture(ev.pointerId); } catch(e){}
  wDrag = row; row.classList.add("lifted"); sfx("drag-start");
  var move = function(e2){
    var y = start + e2.clientY - y0, rows = Array.prototype.slice.call(box.querySelectorAll(".wrow"));
    row.style.transform = "translate3d(0," + (y - row.offsetTop).toFixed(1) + "px,0)";
    var mid = y + row.offsetHeight / 2, target = null;
    rows.forEach(function(o){ if (o !== row && mid > o.offsetTop + o.offsetHeight / 2) target = o; });
    var want = target ? target.nextSibling : rows[0];
    if (want === row || (target === null && rows[0] === row)) return;
    var before = {}; rows.forEach(function(o){ before[o.dataset.k] = o.offsetTop; });
    box.insertBefore(row, want);
    rows.forEach(function(o){
      if (o === row) return;
      var dy = before[o.dataset.k] - o.offsetTop;
      if (dy && !MO.still()) o.animate([{transform:"translate3d(0," + dy + "px,0)"}, {transform:"none"}], {duration:MO.ms("--dur-move"), easing:MO.tok("--ease-out")});
    });
    row.style.transform = "translate3d(0," + (y - row.offsetTop).toFixed(1) + "px,0)";
  };
  var up = function(){
    h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up);
    var from = row.style.transform || "none";
    row.style.transform = ""; row.classList.remove("lifted");
    if (!MO.still()) row.animate([{transform:from}, {transform:"none"}], {duration:MO.ms("--dur-quick"), easing:MO.tok("--ease-out")});
    sfx("drop");
    var keys = Array.prototype.map.call(box.querySelectorAll(".wrow"), function(o){ return o.dataset.k; });
    wDrag = null;
    if (keys.join("|") === order.join("|")) return;
    wOrder = keys; orderSavedAt = Infinity;
    api("/targets", {targets:keys.map(function(k){ return cfg[k]; }).filter(Boolean).map(slim)})
      .then(function(){ orderSavedAt = Date.now(); notifyConfirm("Order saved.", "The board shows them in this order now.", "nOrder"); tick(); },
            function(){ orderSavedAt = Date.now(); });
  };
  h.addEventListener("pointermove", move); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
});
$("bWatches").addEventListener("click", openWatches);
$("wAdd").addEventListener("click", function(){ if (boxRoom()) openAdd(); });
$("wClose").addEventListener("click", closeWatches);
$("ovWatches").addEventListener("click", function(ev){ if (ev.target === this) closeWatches(); });

/* ============ settings ============ */
function buildSettings(){
  if (window.SKINS) askSkin(skinNow());
  var gl = $("gthemeList"); gl.innerHTML = "";
  GTHEMES.forEach(function(t){
    var b = document.createElement("button");
    b.className = "gtheme" + (t.id === gtheme ? " on" : ""); b.dataset.id = t.id;
    b.innerHTML = '<span class="gtswatch"' + (t.id ? ' data-gtheme="' + t.id + '" style="--poster:url(&quot;' + posterUrl(t.app) + '&quot;)"' : '') + '></span><b>' + esc(t.name) + '</b><small>' + esc(t.say) + '</small>';
    b.addEventListener("click", function(){ setGTheme(t.id); });
    gl.appendChild(b);
  });
  if (typeof paintSkins === "function") paintSkins();
  buildAlerts();
  buildBoxAlerts();
  paintSound();
  paintEggs();
}

function paintSound(){
  $("swMuteAll").classList.toggle("on", muted);
  $("aSubs").classList.toggle("shut", muted);
  if ($("aSum")) paintAlertSum();
  $("swSfx").classList.toggle("on", sfxOn);
  $("sfxSeg").querySelectorAll("button").forEach(function(b){ b.classList.toggle("on", b.dataset.l === sfxLevel); });
}
$("swMuteAll").addEventListener("click", function(){ setMute(!muted); buildAlerts(); paintSound(); });
$("swSfx").addEventListener("click", function(){
  sfxOn = !sfxOn; try { localStorage.setItem("nit.sfx", sfxOn ? "1" : "0"); } catch(e){}
  paintSound(); sfx(sfxOn ? "toggle-on" : "toggle-off", false, true);
});
$("sfxSeg").addEventListener("click", function(ev){
  var b = ev.target.closest("button"); if (!b) return;
  sfxLevel = b.dataset.l; try { localStorage.setItem("nit.sfxlevel", sfxLevel); } catch(e){}
  paintSound(); sfx("select", false, true);
});
$("sfxTry").addEventListener("click", function(){ sfx("expand", false, true); });

/* ============ Live events, the one column ============
   Live events stands as a tall column beside the boxes, on the left of them
   or the right. It folds sideways to a strip that still says what is going
   on inside, and opens again from it; it cannot be hidden. Held for a
   moment, it lifts and can be carried to the other side; it only ever lands
   to the left of every box or to the right of every box. */
var PANES = {events:$("panelEvents")}, PKEYS = ["events"];
var pstate = {events:{c:0, side:"right"}};
try {
  var ps0 = JSON.parse(localStorage.getItem("nit.panes") || "null");
  if (ps0 && ps0.events) pstate = {events:{c:ps0.events.c ? 1 : 0, side:ps0.events.side === "left" ? "left" : "right"}};
  localStorage.removeItem("nit.panels");
} catch(e){}
function savePanels(){ try { localStorage.setItem("nit.panes", JSON.stringify(pstate)); } catch(e){} }
/* lay the column out as pstate says: on its side, open or folded */
function placePanels(){
  /* it is only moved when its side changes: moving it in the page, even to
     where it already is, cuts its fold short and nothing reflows */
  var p = PANES.events, s = pstate.events, dock = $(s.side === "left" ? "dockL" : "dockR");
  if (p.parentNode !== dock) dock.appendChild(p);
  p.classList.toggle("collapsed", !!s.c);
  p.classList.toggle("side-left", s.side === "left");
  p.classList.toggle("side-right", s.side !== "left");
  paintFold("events");
}
/* the boxes take the room a column gives up or asks for: once it has
   finished, they ease to the grid that suits their new size */
function reflowBoard(before){
  if (!built) return;
  /* gathered: the grid changes under the pile, and the pile keeps its order */
  if (piled || pileBack.length){
    layout(order.length);
    relayPiles();
    return;
  }
  var b = before || cardRects();
  layout(order.length);
  morphCards(b, cardRects(), [], 0);
}
function paintFold(key){
  var b = $("colEvents"), c = !!pstate[key].c, left = pstate[key].side === "left";
  /* the chevron points the way the column will go */
  b.innerHTML = icon(c === left ? "chevronRight" : "chevronLeft", 18);
  iconLabel(b, c ? "Open Live Events" : "Fold this column to a strip");
  b.setAttribute("aria-expanded", c ? "false" : "true");
}
function foldPanel(key, on, quiet){
  if (!!pstate[key].c === !!on) return;
  if (!quiet) sfx(on ? "collapse" : "expand");
  pstate[key].c = on ? 1 : 0;
  savePanels(); placePanels();
  var p = PANES[key];
  /* the grid is re-picked once the column has finished moving */
  var done = function(ev){
    if (ev && (ev.target !== p || ev.propertyName !== "width")) return;
    p.removeEventListener("transitionend", done);
    reflowBoard();
  };
  if (MO.still()) return reflowBoard();
  p.addEventListener("transitionend", done);
}
/* folded: Live events says how many of each, then its newest moments */
var EVGLYPH = {bad:"cross", good:"check", info:"dots"};
function paintEvMini(){
  var box = $("evStrip"), rows = Array.prototype.slice.call($("events").querySelectorAll("li:not(.empty)"));
  var n = {bad:0, good:0, info:0};
  rows.forEach(function(li){ var k = li.dataset.k || "info"; n[k] = (n[k] || 0) + (+li.dataset.n || 1); });
  var word = {bad:["problem", "problems"], good:["recovery", "recoveries"], info:["note", "notes"]};
  var h = '<div class="esum">' + ["bad", "good", "info"].map(function(k){
    return '<span class="ek ' + k + (n[k] ? "" : " zero") + '" title="' + n[k] + " " + word[k][n[k] === 1 ? 0 : 1] + ' in the list">' +
      ico(GLYPH[EVGLYPH[k]], 14) + '<b>' + n[k] + '</b></span>';
  }).join("") + '</div><ol class="etl">' + rows.slice(0, 24).map(function(li){
    var m = li.querySelector(".msg").textContent, t = li.querySelector("time").textContent, k = li.dataset.k || "info";
    return '<li class="' + k + '" data-id="' + li.dataset.id + '" title="' + esc(t + "  " + m) + '">' + ico(GLYPH[EVGLYPH[k]], 14) +
      '<time><span>' + esc(t.slice(0, 2)) + '</span><span>' + esc(t.slice(3, 5)) + '</span></time>' + ((+li.dataset.n || 1) > 1 ? '<em class="etn">×' + li.dataset.n + '</em>' : '') + '</li>';
  }).join("") + '</ol>';
  if (box.dataset.h === h) return;
  /* folded, a new moment slides in at the top and the others slide down to make room */
  var was = {}, moving = PANES.events.classList.contains("collapsed") && !MO.still() && box.dataset.h;
  if (moving) box.querySelectorAll(".etl li").forEach(function(e){ was[e.dataset.id] = e.getBoundingClientRect().top; });
  box.dataset.h = h; box.innerHTML = h;
  if (!moving) return;
  var o = {duration:MO.ms("--dur-move"), easing:MO.tok("--ease-out")}, r = MO.px("--rise");
  box.querySelectorAll(".etl li").forEach(function(e){
    var y = was[e.dataset.id];
    if (y == null) e.animate([{opacity:0, transform:"translate3d(0," + (-r) + "px,0)"}, {opacity:1, transform:"none"}], o);
    else if (Math.abs(y - e.getBoundingClientRect().top) >= 1) e.animate([{transform:"translate3d(0," + (y - e.getBoundingClientRect().top) + "px,0)"}, {transform:"none"}], o);
  });
}

/* ---- carrying a column ----
   Held, it grows a little for a second and then lifts, as a box does; a
   wobble of the hand does not stop it, a real pull does. Carried, it moves
   sideways only, as a column, and the room for it opens wherever it would
   land: to the left of every box or to the right of them. A short press is
   still a click on whatever was pressed. */
var pcarry = null;
function panelPointer(key){
  var p = PANES[key];
  p.addEventListener("pointerdown", function(e){
    if (e.button !== 0 || pcarry || carrying || piled) return;
    if (onScrollbar(e) || (e.target.closest && e.target.closest("button,a,input,select,textarea,.copy"))) return;
    var sx = e.clientX, sy = e.clientY, last = e;
    var grow = MO.still() ? null : p.animate([{transform:"none"}, {transform:"scale(" + MO.tok("--pane-hold-grow") + ")"}],
                                             {duration:MO.ms("--pane-hold"), easing:MO.tok("--ease-hold"), fill:"forwards"});
    p.classList.add("held");
    var hold = setTimeout(function(){ off(); liftPanel(key, e, grow, last); }, MO.ms("--pane-hold"));
    function off(){
      document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
    }
    function move(ev){
      last = ev;
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < HOLDSLOP) return;
      clearTimeout(hold); off(); if (grow) grow.cancel(); p.classList.remove("held");
    }
    function up(){ clearTimeout(hold); off(); if (grow) grow.cancel(); p.classList.remove("held"); }
    document.addEventListener("pointermove", move); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
  });
}
function liftPanel(key, e, grow, at){
  var p = PANES[key], app = document.querySelector(".app");
  var big = "scale(" + MO.tok("--pane-lifted") + ")", s = parseFloat(MO.tok("--pane-lifted")) || 1;
  var k0 = scaleOf(p), r0 = p.getBoundingClientRect();
  /* where it was taken, across the column at its own size */
  var gx = (e.clientX - r0.left) / k0;
  pcarry = {key:key};
  sfx("drag-start");
  app.classList.add("carrying");
  p.classList.remove("held"); p.classList.add("lifted");
  if (grow) grow.cancel();
  var shift = function(ev){
    var base = p.offsetLeft + p.parentNode.getBoundingClientRect().left - p.parentNode.offsetLeft;
    return ev.clientX - gx * s - base - p.offsetWidth / 2 * (1 - s);
  };
  var put = function(ev){ p.style.transform = "translate3d(" + shift(ev).toFixed(1) + "px,0,0) " + big; };
  var to0 = "translate3d(" + shift(at || e).toFixed(1) + "px,0,0) " + big;
  p.style.transform = to0;
  if (!MO.still()) p.animate([{transform:"scale(" + k0.toFixed(4) + ")"}, {transform:to0}], {duration:MO.ms("--dur-move"), easing:MO.tok("--ease-out")});
  function move(ev){
    if (ev.buttons === 0){ up(ev); return; }
    var c = $("cards").getBoundingClientRect(), side = ev.clientX < c.left + c.width / 2 ? "left" : "right";
    if (side !== pstate[key].side){
      /* the room opens where it would land: the boxes ease across */
      var before = c.left, cw = $("cards").offsetWidth;
      pstate[key].side = side;
      placePanels();
      var after = $("cards").getBoundingClientRect().left;
      if (!MO.still() && Math.abs(before - after) >= 1)
        $("cards").animate([{transform:"translate3d(" + (before - after) + "px,0,0)"}, {transform:"none"}], {duration:MO.ms("--dur-move"), easing:MO.tok("--ease-out")});
      if ($("cards").offsetWidth !== cw) layout(order.length);
    }
    put(ev);
  }
  function up(){
    document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up);
    document.removeEventListener("pointercancel", up); window.removeEventListener("blur", up);
    /* the press that lifted it is not also a click on what was under it */
    var eat = function(ce){ ce.stopPropagation(); ce.preventDefault(); };
    document.addEventListener("click", eat, true); setTimeout(function(){ document.removeEventListener("click", eat, true); }, 0);
    app.classList.remove("carrying");
    var from = getComputedStyle(p).transform;
    p.style.transform = ""; p.classList.remove("lifted");
    if (!MO.still()) p.animate([{transform:from}, {transform:"none"}], {duration:MO.ms("--dur-quick"), easing:MO.tok("--ease-out")});
    savePanels(); paintFold(key);
    sfx("drop");
    pcarry = null;
  }
  document.addEventListener("pointermove", move); document.addEventListener("pointerup", up);
  document.addEventListener("pointercancel", up); window.addEventListener("blur", up);
}
PKEYS.forEach(panelPointer);
$("colEvents").addEventListener("click", function(){ foldPanel("events", !pstate.events.c); });
$("evStrip").addEventListener("click", function(){ foldPanel("events", false); });
placePanels();

/* ============ wiring ============ */
var wasOffline = false;
function engineOffline(off){
  if (quitting || off === wasOffline) return;
  wasOffline = off;
  notify(off ? "The engine stopped answering." : "The engine is back.", "sys",
         off ? "Nothing is being measured until it comes back. Nothing you have set up is lost."
             : "Measuring again from here. The gap in the graphs is the outage, not your connection.", null, "nEngine");
}
$("bPause").addEventListener("click", clickPause);
$("bZoom").addEventListener("click", askZoomHere);
$("bReset").addEventListener("click", askResetHere);
$("bMute").addEventListener("click", function(){ setMute(!muted); if ($("ovSet").classList.contains("show")) buildAlerts(); });
$("bAdd").addEventListener("click", function(){ if (boxRoom()) openAdd(); else notify("The board is full.", "info", BOARDFULL, null, "nFull"); });
function paintPin(){
  /* a padlock: it shows what a click will do, and the real state once clicked (style.css, .rchev) */
  if (!$("bPin").querySelector(".pk")) $("bPin").innerHTML = '<span class="pk pk-shut">' + icon("lock") + '</span><span class="pk pk-open">' + icon("unlock") + '</span>';
  iconLabel($("bPin"), pinned ? "Unlock the sidebar" : "Lock the sidebar open");
}
function setPinned(on){
  pinned = on; localStorage.setItem("nit.pin", pinned ? "1" : "0");
  document.body.classList.toggle("pinned", pinned);
  paintPin();
  Object.keys(els).forEach(function(k){ els[k].lastSample = -1; });
}
$("bPin").addEventListener("click", function(){ setPinned(!pinned); $("bPin").classList.add("settled"); });
$("bPin").addEventListener("pointerleave", function(){ $("bPin").classList.remove("settled"); });
/* ---- the sidebar's edge ----
   Its right edge is a handle: held and pulled left, the sidebar follows the
   pointer, and let go it folds away the rest of the way. Let go after only a
   nudge and it settles back open. */
(function railEdge(){
  var edge = $("railEdge"), rail = $("rail");
  edge.addEventListener("pointerdown", function(e){
    if (e.button !== 0 || !pinned) return;
    e.preventDefault();
    try { edge.setPointerCapture(e.pointerId); } catch(err){}
    var open = MO.px("--railOpen") || rail.offsetWidth, shut = MO.px("--railw"), x0 = e.clientX, w = open;
    var set = function(v){ document.body.style.setProperty("--railLive", v + "px"); };
    set(open); document.body.classList.add("raildrag");
    var move = function(ev){ w = Math.max(shut, Math.min(open, open + ev.clientX - x0)); set(w); };
    var up = function(){
      edge.removeEventListener("pointermove", move); edge.removeEventListener("pointerup", up); edge.removeEventListener("pointercancel", up);
      var fold = open - w > MO.px("--sp-24");
      /* the rest of the way, from where it was let go, on the same curve the sidebar always moves on */
      var from = w + "px", to = (fold ? shut : open) + "px", dur = MO.ms("--dur-expand"), ease = MO.tok("--ease");
      document.body.classList.remove("raildrag");
      document.body.style.removeProperty("--railLive");
      if (fold){
        /* the pointer is still over it: it must not open again under the pointer */
        rail.classList.add("nohover");
        var leave = function(){ rail.classList.remove("nohover"); rail.removeEventListener("pointerleave", leave); };
        rail.addEventListener("pointerleave", leave);
        setPinned(false); sfx("collapse");
      }
      if (!MO.still() && from !== to){
        rail.animate([{width:from}, {width:to}], {duration:dur, easing:ease});
        document.querySelector(".app").animate([{marginLeft:from}, {marginLeft:to}], {duration:dur, easing:ease});
        $("poster").animate([{left:from}, {left:to}], {duration:dur, easing:ease});
      }
    };
    edge.addEventListener("pointermove", move); edge.addEventListener("pointerup", up); edge.addEventListener("pointercancel", up);
  });
})();
$("rail").addEventListener("click", function(ev){
  var btn = ev.target.closest ? ev.target.closest("[data-a]") : null; if (!btn) return;
  var a = btn.dataset.a;
  if (a === "speed") openSpeed();
  else if (a === "mtu") openMtu(true);
  else if (a === "heat") openHeat();
  else if (a === "conns") openConns();
  else if (a === "world") openWorld();
  else if (a === "hood") openHood();
  else if (a === "settings") openSettings();
  else if (a === "about") openAbout();
  else if (a === "notes"){ showNotes(UPD && UPD.version); notesRead(); }
  else if (a === "reset") askReset();
  else if (a === "quit") askQuit();
});
function setDetail(on){
  detail = on;
  try { localStorage.setItem("nit.detail", on ? "1" : "0"); } catch(e){}
  document.body.classList.toggle("detail", on);
  var b = $("bDetail");
  b.innerHTML = icon(on ? "compact" : "details");
  b.className = "hicon" + (on ? " on" : "");
  iconLabel(b, on ? "Showing more on each watch. Click to show only the ping" : "Show more on each watch");
}
$("bDetail").addEventListener("click", function(){ setDetail(!detail); sfx(detail ? "toggle-on" : "toggle-off"); });
$("sNotes").addEventListener("click", function(){ showNotes(); });   /* layers over About */
/* ---- click any address to copy it ----
   Anything marked .cp (an address, an IP, a link) copies itself on a click,
   wherever it is, and [data-copy] copies what it names. A small note says so
   right beside what was copied and goes by itself. A click that ends a drag
   to select text is left alone. */
var cpTip = null;
function copied(el){
  if (cpTip) cpTip.remove();
  var t = document.createElement("div"); t.className = "cptip"; t.setAttribute("role", "status");
  t.innerHTML = icon("copy", 14) + '<span>Copied</span>';
  document.body.appendChild(t); cpTip = t;
  var r = el.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight, edge = MO.px("--sp-8");
  var y = r.top - h - MO.px("--sp-4");
  if (y < edge) y = r.bottom + MO.px("--sp-4");
  t.style.left = Math.max(edge, Math.min(window.innerWidth - w - edge, r.left + r.width / 2 - w / 2)) + "px";
  t.style.top = y + "px";
  if (!MO.still()) t.animate([{opacity:0, transform:"translate3d(0,4px,0)"}, {opacity:1, transform:"none"}], {duration:MO.ms("--dur-quick"), easing:MO.tok("--ease-out")});
  setTimeout(function(){
    if (cpTip !== t) return;
    var a = t.animate([{opacity:1}, {opacity:0}], {duration:MO.ms("--dur-quick-exit"), easing:MO.tok("--ease-in"), fill:"forwards"});
    a.onfinish = function(){ t.remove(); if (cpTip === t) cpTip = null; };
  }, 1300);
}
function copyText(text, el){
  var done = function(){ copied(el); sfx("select"); };
  var old = function(){
    var t = document.createElement("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0";
    document.body.appendChild(t); t.select();
    try { document.execCommand("copy"); done(); } catch(e){}
    t.remove();
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, old); else old();
}
document.addEventListener("click", function(ev){
  var el = ev.target.closest ? ev.target.closest(".cp,[data-copy]") : null;
  if (!el || el.closest(".card.piled")) return;
  var sel = window.getSelection && String(window.getSelection());
  if (sel && !el.dataset.copy) return;
  ev.preventDefault(); ev.stopPropagation();
  var text = (el.dataset.copy || el.textContent || "").trim();
  if (text) copyText(text, el);
}, true);
/* a press on an address is a copy, never the start of picking its watch up */
document.addEventListener("pointerdown", function(ev){ if (ev.target.closest && ev.target.closest(".card .cp")) ev.stopPropagation(); }, true);
/* A window or panel closes on a click outside it only when the press began
   outside it. A press that began inside and was let go outside is not one. */
var pressOn = null;
window.addEventListener("pointerdown", function(ev){ pressOn = ev.target; }, true);
window.addEventListener("click", function(ev){
  var t = ev.target;
  if (t && t.classList && t.classList.contains("ov") && pressOn !== t) ev.stopPropagation();
}, true);
$("nClose").addEventListener("click", function(){ hidePanel("ovNotes"); });
$("hClose").addEventListener("click", function(){ hidePanel("ovHood"); });
$("ovHood").addEventListener("click", function(ev){ if (ev.target === this) hidePanel("ovHood"); });
$("ovNotes").addEventListener("click", function(ev){ if (ev.target === this) hidePanel("ovNotes"); });
$("abClose").addEventListener("click", function(){ hidePanel("ovAbout"); });
$("ovAbout").addEventListener("click", function(ev){ if (ev.target === this) hidePanel("ovAbout"); });

$("sClose").addEventListener("click", function(){ hidePanel("ovSet"); });
/* the welcome, again, from About; every window closes first */
$("sWelcome").addEventListener("click", function(){
  panels.slice().reverse().forEach(function(id){ hidePanel(id); });
  setTimeout(function(){ openWelcome(true); }, MO.ms("--dur-exit"));
});
$("setNav").addEventListener("click", function(ev){
  var b = ev.target.closest ? ev.target.closest("button[data-page]") : null;
  if (b) setPage(b.dataset.page);
});
$("sTry").addEventListener("click", function(){
  showNotice("Example: Steam is down (3 in a row)", "bad", "This is what an alert looks like.", "example", "nDown");
  beep("bad");
});
$("ovSet").addEventListener("click", function(ev){ if (ev.target === this) hidePanel("ovSet"); });
/* Under The Hood: a window of its own, opened from the sidebar like the others */
function openHood(){
  showPanel("ovHood");
  if (lastData){ $("tabbody").dataset.k = ""; $("tabbody").dataset.tab = ""; renderTab(lastData); }
}
function pickTab(t){
  if (!t || t === tab) return;
  sfx("select");
  tab = t; localStorage.setItem("nit.tab", t);
  Array.prototype.forEach.call($("tabs").querySelectorAll(":scope > button[data-t]"), function(b){ b.classList.toggle("on", b.dataset.t === t); });
  if (lastData){ $("tabbody").dataset.k = ""; renderTab(lastData); }
}
$("tabs").addEventListener("click", function(ev){
  var b = ev.target.closest ? ev.target.closest("button[data-t]") : null; if (!b) return;
  pickTab(b.dataset.t);
});
$("dClose").addEventListener("click", function(){ closeDetail(); });
$("dEdit").addEventListener("click", function(ev){ ev.stopPropagation(); if (detailKey) openEdit(detailKey); });
$("dBell").addEventListener("click", function(ev){ ev.stopPropagation(); if (detailKey) setBoxAlerts(detailKey, !boxAlerts(detailKey)); });
$("dRm").addEventListener("click", function(ev){ ev.stopPropagation(); if (detailKey && els[detailKey]) askRemove(els[detailKey].card, detailKey); }); $("eClose").addEventListener("click", closeEdit); $("eCancel").addEventListener("click", closeEdit);
$("eSave").addEventListener("click", saveEdit); $("eDelete").addEventListener("click", deleteEdit);
$("dRaw").addEventListener("click", openRaw);
$("dTrace").addEventListener("click", runTrace); $("dPath").addEventListener("click", openPath); $("dMtu").addEventListener("click", function(){ openMtu(false); });
$("tClose").addEventListener("click", closeTool);
$("spClose").addEventListener("click", function(){ closeSpeed(); });
$("ovSpeed").addEventListener("click", function(ev){ if (ev.target === this) closeSpeed(); });
$("ovDetail").addEventListener("click", function(ev){ if (ev.target === this) closeDetail(); });
$("ovEdit").addEventListener("click", function(ev){ if (ev.target === this) closeEdit(); });
$("aClose").addEventListener("click", closeAdd);
$("ovAdd").addEventListener("click", function(ev){ if (ev.target === this) closeAdd(); });
Array.prototype.forEach.call($("aTabs").querySelectorAll("button"), function(b){
  b.addEventListener("click", function(){ setAddPane(b.dataset.p); });
});
$("aQ").addEventListener("input", renderFind);
$("aHq").addEventListener("input", renderHistory);
$("aProbe").addEventListener("change", function(){ $("aPortLabel").className = $("aProbe").value === "tcp" ? "" : "off"; });
$("aPasteAdd").addEventListener("click", function(){
  var host = $("aHost").value.trim(); if (!host){ $("aHost").focus(); return; }
  var probe = $("aProbe").value;
  addTarget($("aName").value.trim() || host, host, $("aGroup").value,
            parseInt($("aHigh").value, 10) || 300, probe, parseInt($("aPort").value, 10) || 443)
    .then(function(ok){ if (ok){ $("aHost").value = ""; $("aName").value = ""; } });
});
$("fClose").addEventListener("click", function(){ hidePanel("ovFrames"); });
$("fNo").addEventListener("click", function(){ hidePanel("ovFrames"); });
$("fOk").addEventListener("click", function(){ hidePanel("ovFrames"); });
$("fGo").addEventListener("click", confirmFrames);
$("ovFrames").addEventListener("click", function(ev){ if (ev.target === this) hidePanel("ovFrames"); });
$("rpClose").addEventListener("click", function(){ hidePanel("ovReport"); });
$("ovReport").addEventListener("click", function(ev){ if (ev.target === this) hidePanel("ovReport"); });
$("ovTool").addEventListener("click", function(ev){ if (ev.target === this) closeTool(); });
$("eProbe").addEventListener("change", syncProbe);
document.addEventListener("keydown", function(ev){
  if (ev.key === "Escape"){
    /* while a question is up, Escape dismisses it first */
    if (asking){ asking.settle(null); return; }
    closeTopPanel();                             /* one step back, not everything */
  }
  /* Enter saves once: not on key repeat, and not on a button, which clicks itself */
  if (ev.key === "Enter" && !ev.repeat && topPanel() === "ovEdit" &&
      !(ev.target.closest && ev.target.closest("button,select"))) saveEdit();
});
window.addEventListener("resize", function(){ whenSized("layout", function(){ Object.keys(els).forEach(function(k){ els[k].lastSample = -1; }); if (built) layout(order.length); }); });
window.addEventListener("resize", function(){ whenSized("poster", bakePoster); });

fillIcons(); enhanceNumbers(); enhanceSelects(); shapeModals(); fitScrolls(); watchSheet();
indicator($("tabs"), "button.on");
var setNavInd = indicator($("setNav"), "button.on", true);
indicator($("aTabs"), "button.on");
indicator($("sfxSeg"), "button.on");
loadSfx();
document.documentElement.dataset.theme = "dark";
try { ["nit.theme", "nit.down", "nit.idleorb", "nit.still", "nit.motion"].forEach(function(k){ localStorage.removeItem(k); }); } catch(e){}
setFont();
setGTheme(gtheme);
setDetail(detail);
document.body.classList.toggle("pinned", pinned);
paintPin();
setMute(muted, true);
setInterval(rawPoll, 1000);
fetch("/monitor.json").then(function(r){ return r.json(); }).then(function(m){ paintMonDot(m.on); }).catch(function(){});

/* ============ what was typed before ============
   The engine's own form memory is off. Each text field remembers what was
   typed into it and offers it back, newest first, under the field when it is
   clicked into, filtered by what is in it now. Arrows move, Enter takes one,
   Escape puts the list away. */
var TYPED = {}, TYPEDMAX = 8, typedFor = null, typedHi = -1;
try { TYPED = JSON.parse(localStorage.getItem("nit.typed") || "{}") || {}; } catch(e){ TYPED = {}; }
var typedList = document.createElement("div");
typedList.className = "typed"; typedList.setAttribute("role", "listbox"); typedList.hidden = true;
document.body.appendChild(typedList);
function typedKey(inp){ return inp.id || inp.name || ""; }
/* every plain text field but the welcome's, which picks from its own lists */
function remembers(inp){
  return !!inp && inp.tagName === "INPUT" && (!inp.getAttribute("type") || inp.type === "text" || inp.type === "search") &&
         !!typedKey(inp) && !(inp.closest && inp.closest(".welcome"));
}
function rememberTyped(inp){
  var v = inp.value.trim(), k = typedKey(inp); if (!v || !k) return;
  var low = v.toLowerCase();
  TYPED[k] = [v].concat((TYPED[k] || []).filter(function(x){ return x.toLowerCase() !== low; })).slice(0, TYPEDMAX);
  try { localStorage.setItem("nit.typed", JSON.stringify(TYPED)); } catch(e){}
}
function typedHide(){ typedList.hidden = true; typedFor = null; typedHi = -1; }
function typedShow(inp){
  var cur = inp.value.trim().toLowerCase();
  var hits = (TYPED[typedKey(inp)] || []).filter(function(x){ var l = x.toLowerCase(); return l !== cur && (!cur || l.indexOf(cur) >= 0); });
  if (!hits.length){ typedHide(); return; }
  var was = typedList.hidden || typedFor !== inp;
  typedFor = inp; typedHi = -1;
  typedList.innerHTML = hits.map(function(x, i){ return '<button type="button" role="option" class="mopt" tabindex="-1" data-i="' + i + '">' + esc(x) + '</button>'; }).join("");
  typedList.hidden = false;
  var r = inp.getBoundingClientRect(), gap = MO.px("--sp-4"), edge = MO.px("--sp-8"), h = typedList.offsetHeight;
  var top = r.bottom + gap;
  if (top + h > window.innerHeight - edge) top = Math.max(edge, r.top - gap - h);
  typedList.style.left = r.left + "px"; typedList.style.top = top + "px"; typedList.style.width = r.width + "px";
  if (was && !MO.still()) typedList.animate([{opacity:0}, {opacity:1}], {duration:MO.ms("--dur-quick"), easing:MO.tok("--ease-out")});
}
function typedPick(i){
  var inp = typedFor, b = typedList.querySelector('[data-i="' + i + '"]'); if (!inp || !b) return;
  inp.value = b.textContent;
  typedHide();
  inp.dispatchEvent(new Event("input", {bubbles:true}));
  rememberTyped(inp);
}
function typedMark(i){
  var bs = typedList.querySelectorAll(".mopt"); if (!bs.length) return;
  typedHi = (i + bs.length) % bs.length;
  bs.forEach(function(b, j){ b.classList.toggle("hi", j === typedHi); b.setAttribute("aria-selected", j === typedHi ? "true" : "false"); });
}
function typedFields(){
  document.querySelectorAll("input").forEach(function(inp){ inp.setAttribute("autocomplete", "off"); });
  document.addEventListener("focusin", function(ev){
    var t = ev.target;
    if (t && t.tagName === "INPUT") t.setAttribute("autocomplete", "off");
    if (remembers(t)) typedShow(t); else typedHide();
  });
  document.addEventListener("focusout", function(ev){ if (ev.target === typedFor) typedHide(); });
  document.addEventListener("pointerdown", function(ev){ if (remembers(ev.target) && ev.target === document.activeElement && typedList.hidden) typedShow(ev.target); });
  document.addEventListener("input", function(ev){ if (remembers(ev.target) && ev.target === document.activeElement) typedShow(ev.target); });
  document.addEventListener("change", function(ev){ if (remembers(ev.target)) rememberTyped(ev.target); }, true);
  /* first, so Enter and Escape mean the list while it is up, not the window under it */
  window.addEventListener("keydown", function(ev){
    if (ev.key === "Enter" && remembers(ev.target)) rememberTyped(ev.target);
    if (typedList.hidden || ev.target !== typedFor) return;
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp"){ ev.preventDefault(); typedMark(typedHi + (ev.key === "ArrowDown" ? 1 : typedHi < 0 ? 0 : -1)); }
    else if (ev.key === "Enter" && typedHi >= 0){ ev.preventDefault(); ev.stopPropagation(); typedPick(typedHi); }
    else if (ev.key === "Escape"){ ev.preventDefault(); ev.stopPropagation(); typedHide(); }
  }, true);
  /* the field keeps its focus while an entry is taken */
  typedList.addEventListener("pointerdown", function(ev){ ev.preventDefault(); });
  typedList.addEventListener("click", function(ev){ var b = ev.target.closest(".mopt"); if (b) typedPick(+b.dataset.i); });
  window.addEventListener("resize", typedHide);
  window.addEventListener("scroll", function(ev){ if (typedFor && ev.target !== typedList) typedHide(); }, true);
}
typedFields();

/* Right click explains nothing; text fields and copyable text keep the
   system menu, for copy. */
document.addEventListener("contextmenu", function(e){
  if (e.target.closest && e.target.closest("input,textarea,.copy")) return;
  e.preventDefault();
});

/* ---- the window's own bar ----
   Windows draws no bar (nitpick.py, "the frame"); the header is it. Pressed on
   a bare part it hands the mouse to Windows' own move loop, so the window
   drags and snaps as ever; twice maximises, and a right click opens the
   system menu. The top edge resizes the same way. The three buttons sit in
   the header's row but above anything that opens, so the window can always be
   closed, whatever is in front. */
var WIN = {framed:false, max:false, glass:false};
function winPaint(s){
  if (!s) return;
  var was = WIN.max;
  WIN = s;
  document.body.classList.toggle("framed", !!s.framed);
  document.body.classList.toggle("winmax", !!s.max);
  var had = document.documentElement.hasAttribute("data-winglass");
  if (s.glass) document.documentElement.dataset.winglass = ""; else delete document.documentElement.dataset.winglass;
  if (had !== !!s.glass && window.SKINS) glassBake();
  $("wctl").hidden = !s.framed;
  if (was !== !!s.max || !$("wcMax").dataset.set){
    $("wcMax").dataset.set = "1";
    $("wcMax").innerHTML = icon(s.max ? "winRestore" : "winMax");
    iconLabel($("wcMax"), s.max ? "Restore" : "Maximise");
  }
  winPlace();
}
function winApi(action, extra){
  return api("/win", Object.assign({action:action}, extra || {})).then(winPaint).catch(function(){});
}
/* in the header's row, measured, and the header keeps their room */
function winPlace(){
  var h = document.querySelector(".app header"), w = $("wctl");
  if (w.hidden) return;
  h.style.paddingRight = (w.offsetWidth + MO.px("--sp-4")) + "px";
  document.documentElement.style.setProperty("--barh", (h.offsetTop + h.offsetHeight) + "px");
  document.documentElement.style.setProperty("--wctlw", w.offsetWidth + "px");
  w.style.top = Math.round(h.offsetTop + (h.offsetHeight - w.offsetHeight) / 2) + "px";
  var r = $("wcMax").getBoundingClientRect(), k = devicePixelRatio;
  api("/win", {action:"hole", rect:[r.left * k, r.top * k, r.width * k, r.height * k]}).catch(function(){});
}
/* Windows answers for the maximise button (its snap layouts), so the page is
   told when the pointer is on it */
window.maxHover = function(on){ $("wcMax").classList.toggle("hov", !!on); };
/* the window under the page: glass in Iris Valmont, the look's own background colour in any other */
function winGlass(){
  var hex = "#" + rgbOf(getComputedStyle(document.body).backgroundColor).slice(0, 3).map(function(v){ return ("0" + v.toString(16)).slice(-2); }).join("");
  return winApi("glass", {on:skinNow() === "glass", bg:hex});
}
$("wcMin").addEventListener("click", function(){ winApi("min"); });
$("wcMax").addEventListener("click", function(){ winApi("max"); });
$("wcClose").addEventListener("click", function(){ winApi("close"); });
document.querySelectorAll("#wedge [data-edge]").forEach(function(el){
  el.addEventListener("pointerdown", function(ev){
    if (ev.button !== 0) return;
    ev.preventDefault();
    api("/win", {action:"size", edge:el.dataset.edge}).catch(function(){});
  });
});
document.addEventListener("pointermove", function(){ if ($("wcMax").classList.contains("hov")) maxHover(false); }, {passive:true});
/* the bar's bare parts: the header and the padding round it, the top of the
   sidebar, and the welcome's own top row */
var BARE = "header,.app,.rail,.brandmini,.brandmini > .logo,.brandmini > span,.wtop,.wbrand,.wbrand *,body,.poster,.scrim,.ov";
/* in the header, its words too: everything but its controls */
var BARCTL = "button,a,input,select,textarea,[role=button],.hsplit,.wctl";
function onBar(ev){
  if (!WIN.framed || ev.clientY >= barBottom()) return false;
  var t = ev.target;
  if (!t.closest || document.body.classList.contains("welcoming") && !t.closest(".wtop")) return false;
  return t.matches(BARE) || !!t.closest(".app header") && !t.closest(BARCTL);
}
function barBottom(){ var h = document.querySelector(".app header"); return document.body.classList.contains("welcoming") ? MO.px("--sp-64") : h.offsetTop + h.offsetHeight + MO.px("--sp-8"); }
/* the window moves once the pointer does, so a click, and a double click,
   stay the page's own */
var barDown = null;
document.addEventListener("pointerdown", function(ev){
  if (ev.button !== 0 || !onBar(ev)) return;
  ev.preventDefault();
  barDown = {x:ev.clientX, y:ev.clientY};
}, true);
document.addEventListener("pointermove", function(ev){
  if (!barDown || !(ev.buttons & 1)) { barDown = null; return; }
  if (Math.abs(ev.clientX - barDown.x) + Math.abs(ev.clientY - barDown.y) < 3) return;
  var k = devicePixelRatio, at = [Math.round(barDown.x * k), Math.round(barDown.y * k)];
  barDown = null;
  api("/win", {action:"size", edge:"caption", at:at}).catch(function(){});
}, true);
document.addEventListener("pointerup", function(){ barDown = null; }, true);
document.addEventListener("dblclick", function(ev){
  if (!onBar(ev)) return;
  ev.preventDefault(); ev.stopPropagation();
  winApi("max");
}, true);
document.addEventListener("contextmenu", function(ev){
  if (!onBar(ev)) return;
  ev.preventDefault(); ev.stopPropagation();
  api("/win", {action:"menu"}).catch(function(){});
}, true);
/* ---- the window being moved or resized ----
   Windows says when its move or size loop starts and ends (nitpick.py). In
   between, the never-ending animations hold still and the charts, the
   board's layout and the background are not redrawn to every size on the
   way: they catch up once, the moment the mouse is let go. */
var sizing = false, sizedJobs = new Map();
function whenSized(key, fn){ if (sizing) sizedJobs.set(key, fn); else fn(); }
window.winSizing = function(on){
  on = !!on;
  if (on === sizing) return;
  sizing = on;
  /* the background keeps the size it had, so it is not drawn again at every size on the way */
  document.documentElement.style.setProperty("--szw", innerWidth + "px");
  document.documentElement.style.setProperty("--szh", innerHeight + "px");
  document.body.classList.toggle("sizing", on);
  if (on) return;
  var jobs = sizedJobs; sizedJobs = new Map();
  jobs.forEach(function(fn){ try { fn(); } catch(e){} });
  glassPlace();
};
var winT = 0;
window.addEventListener("resize", function(){ clearTimeout(winT); winT = setTimeout(function(){ winApi("state"); }, 60); });
/* a window not in front dims its bar, as Windows' own does */
window.addEventListener("blur", function(){ document.body.classList.add("winidle"); });
window.addEventListener("focus", function(){ document.body.classList.remove("winidle"); });

/* ---- heartbeat ----
   The engine stays up for as long as this page keeps asking for data, and
   is told directly when the window goes away. */
var PAGEID = Math.random().toString(36).slice(2) + Date.now().toString(36);
function beacon(path, extra){
  var body = JSON.stringify(Object.assign({id:PAGEID}, extra || {}));
  try { if (navigator.sendBeacon && navigator.sendBeacon(path, new Blob([body], {type:"application/json"}))) return; } catch(e){}
  try { fetch(path, {method:"POST", headers:{"Content-Type":"application/json"}, body:body, keepalive:true}); } catch(e2){}
}
/* while a card grows or shrinks, the newest numbers wait for it to land */
var heldData = null;
function tick(){
  var at = Date.now();
  fetch("/data.json?id=" + PAGEID + "&t=" + at, {cache:"no-store"}).then(function(r){ return r.json(); })
    .then(function(d){ d._at = at; document.body.classList.remove("offline"); engineOffline(false); if (detailGrow) heldData = d; else render(d); })
    .catch(function(){ revealBoard(); document.body.classList.add("offline"); engineOffline(true); });
}
window.addEventListener("pagehide", function(){ beacon("/bye"); });
document.addEventListener("visibilitychange", function(){
  beacon("/away", {hidden: document.hidden});
  if (!document.hidden) tick();          /* fresh numbers the moment you come back */
});
setInterval(tick, 1000); tick();
setInterval(function(){ if (detailKey) loadHistory(); }, 5000);
setInterval(pathPoll, 1000);
