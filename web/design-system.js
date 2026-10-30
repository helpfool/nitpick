/* The design system page. Every value on it is read from the live CSS at runtime -
   nothing here writes a colour, size, radius or duration down.

   Two ways in. Served, it parses tokens.css and style.css through
   document.styleSheets. Opened from disk, the stylesheet API is not available,
   so tools/build_design_system.py bakes the same parse in as window.BAKED. Either
   way the rendered previews still read getComputedStyle. */

var root = document.documentElement;
var BAKED = window.BAKED || null;

/* localStorage throws on a file:// page in some browsers. */
function store(k, val){
  try {
    if (val === undefined) return localStorage.getItem(k);
    localStorage.setItem(k, val);
  } catch (e) {}
  return null;
}
var claimed = {};                       /* token names a section has shown */
function claim(n){ claimed[n] = true; return n; }
function v(n){ return getComputedStyle(root).getPropertyValue(n).trim(); }
function el(tag, cls, txt){
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  return e;
}
function tokName(n){ var e = el("span", "tok", n); e.dataset.token = n; return e; }

/* ---------- read tokens.css itself ---------- */
/* declared: every token name. base: the plain :root values, so the arc radii
   are still readable on a browser where @supports has swapped them. */
var SHEET = { declared: {}, base: {}, fonts: [] };

function readSheet(){
  if (BAKED){ SHEET = BAKED.sheet; return; }
  var sheets = document.styleSheets;
  for (var i = 0; i < sheets.length; i++){
    var href = sheets[i].href || "";
    if (href.indexOf("tokens.css") < 0) continue;
    var rules;
    try { rules = sheets[i].cssRules; } catch (e) { continue; }
    walk(rules, false);
  }
}
function walk(rules, inSupports){
  for (var i = 0; i < rules.length; i++){
    var r = rules[i];
    if (!r.selectorText){
      if (r.cssRules) walk(r.cssRules, true);
      continue;
    }
    if (!r.style) continue;
    var m = /\[data-font="([^"]+)"\]/.exec(r.selectorText);
    for (var j = 0; j < r.style.length; j++){
      var name = r.style[j];
      if (name.slice(0, 2) !== "--") continue;
      SHEET.declared[name] = true;
      if (!inSupports && /(^|,)\s*:root\s*(,|$)/.test(r.selectorText))
        SHEET.base[name] = r.style.getPropertyValue(name).trim();
    }
    if (m && SHEET.fonts.indexOf(m[1]) < 0 && r.style.getPropertyValue("--font"))
      SHEET.fonts.push(m[1]);
  }
}

/* Every rule in style.css, so a component can be asked which tokens it uses. */
var APPRULES = [];
function readApp(){
  if (BAKED){ APPRULES = BAKED.rules; return; }
  var sheets = document.styleSheets;
  for (var i = 0; i < sheets.length; i++){
    if ((sheets[i].href || "").indexOf("style.css") < 0) continue;
    var rules; try { rules = sheets[i].cssRules; } catch (e) { continue; }
    collect(rules);
  }
}
function collect(rules){
  for (var i = 0; i < rules.length; i++){
    var r = rules[i];
    /* a style rule also exposes an (empty) cssRules, so test the selector first */
    if (r.selectorText){
      var m = r.cssText.match(/var\(\s*(--[\w-]+)/g) || [];
      APPRULES.push({ sel: r.selectorText,
                      toks: m.map(function(x){ return x.replace(/var\(\s*/, ""); }) });
      continue;
    }
    if (r.cssRules) collect(r.cssRules);
  }
}
function tokensFor(classes){
  var out = {};
  APPRULES.forEach(function(r){
    var hit = classes.some(function(c){ return r.sel.indexOf("." + c) >= 0; });
    if (!hit) return;
    r.toks.forEach(function(t){ out[t] = true; });
  });
  return Object.keys(out).sort();
}

/* ---------- the two switches, exactly as the app does them ---------- */
var themeId = "dark";            /* dark only for now */

function setTheme(id){
  themeId = id; store("nit.theme", id);
  root.dataset.theme = id; paint();
}
function seg(host, items, current, pick){
  host.innerHTML = "";
  items.forEach(function(it){
    var b = el("button", it.id === current ? "on" : "", it.label);
    b.onclick = function(){ pick(it.id); };
    host.appendChild(b);
  });
}
function buildSwitches(){
  seg($("themeSeg"), [{id:"dark",label:"Dark"}], themeId, setTheme);
}
function $(id){ return document.getElementById(id); }

/* ---------- colour ---------- */
/* The job each step does, quoted from the tables in DESIGN.md. Prose, not a
   value - tools/check_design_system.py checks it still matches. */
var JOBS = {
  "gray-0":"Full-strength text. Headings, numbers, primary copy, and the fill of primary buttons.",
  "gray-1":"Secondary text. Values beside a label, body copy in panels.",
  "gray-2":"Not used yet. Kept as the step between the two text steps.",
  "gray-3":"Muted text. Labels, captions, units, timestamps.",
  "gray-4":"Disabled controls only. Never text that has to be read.",
  "gray-5":"Secondary text on a Gray 0 fill.",
  "gray-6":"Strong border. Dialog edges, inputs, hover edges.",
  "gray-7":"Subtle border and control surface. Card edges, separators, chips, buttons.",
  "gray-8":"Raised surface. Dialogs and Nit's bubble.",
  "gray-9":"Card surface. Cards and panels.",
  "cyan-2":"Good text: a status word, a number that is fine. Cyan 3 lifted toward Gray 0.",
  "cyan-3":"Good fill: status dots, graph lines, meters. The source.",
  "cyan-9":"Good badge and pill background. Cyan 3 sunk into Gray 9.",
  "blue-3":"Informational text: an event that is news, not a problem.",
  "blue-4":"Informational fill.",
  "blue-9":"Informational badge and pill background.",
  "gold-2":"Slow text. Gold 3 lifted toward Gray 0.",
  "gold-3":"Slow fill: dots, graph lines, meters. The source.",
  "gold-9":"Slow badge background, and the tint on a slow card. Gold 3 sunk into Gray 9.",
  "crimson-2":"Broken text, and the ping number of a box that is down. Crimson 3 lifted toward Gray 0.",
  "crimson-3":"Broken fill: dots, a lost check on a graph. The source.",
  "crimson-9":"Broken badge background, and the tint on a down card. Crimson 3 sunk into Gray 9."
};
/* Tokens shown outside the scales: the inset black, and the names the
   download page still reads. */
var VIA = {};
var EXTRA = ["--black", "--slate-1", "--slate-2", "--slate-3", "--slate-5", "--slate-6", "--slate-7",
             "--slate-8", "--slate-9", "--slate-11", "--slate-12", "--jade-9", "--jade-11",
             "--amber-9", "--amber-11", "--red-9", "--red-11"];
var SCALES = [
  ["gray",   "Gray",   "neutral",          [0,1,2,3,4,5,6,7,8,9]],
  ["cyan",    "Cyan",    "good",             [2,3,9]],
  ["blue",    "Blue",    "informational",    [3,4,9]],
  ["gold",    "Gold",    "slow or degraded", [2,3,9]],
  ["crimson", "Crimson", "broken",           [2,3,9]]
];
var PRODUCT = [
  ["Roles: the colours that carry the most weight, by name", ["--canvas","--surface","--raised","--primary","--primaryInk","--secondary","--accent"]],
  ["Surfaces, darkest to lightest", ["--bg","--panel","--elev","--ctl"]],
  ["Hairlines",             ["--line","--line2"]],
  ["Text",                  ["--txt","--mute","--dim","--off","--fg","--fg-dim","--fg-faint",
                             "--muteInk"]],
  ["The four meanings",     ["--fast","--fastInk","--fastBg","--info","--infoInk","--infoBg",
                             "--slow","--slowInk","--slowBg","--slowWash",
                             "--bad","--badInk","--badBg","--badWash",
                             "--mid","--midInk","--hot","--hotInk","--ok","--warn","--green"]],
  ["Action",                ["--btnFill","--btnTxt","--new","--blue"]],
  ["Text on a primary fill",["--invTxt","--invMute"]],
  ["Brand",                 ["--logoInk"]],
  ["Scrim",                 ["--ovBg","--ovDeep","--ovBack"]],
  ["Clickable or not",      ["--actEdge","--hoverLayer","--rowBg"]],
  ["The inset black, and the download page's old names", EXTRA]
];

function stepIndex(){
  var by = {};
  SCALES.forEach(function(s){
    s[3].forEach(function(n){
      var t = "--" + s[0] + "-" + n;
      var val = v(t);
      if (val) (by[val] = by[val] || []).push(t);
    });
  });
  return by;
}

function drawScales(){
  var host = $("scales"); host.innerHTML = "";
  SCALES.forEach(function(s){
    var wrap = el("div");
    wrap.appendChild(el("h3", "sechead", s[1] + " — " + s[2]));
    var g = el("div", "scale");
    s[3].forEach(function(n){
      var t = claim("--" + s[0] + "-" + n);
      var key = s[0] + "-" + n;
      var c = el("div", "cell");
      var sw = el("div", "sw"); sw.style.background = "var(" + t + ")";
      c.appendChild(sw);
      c.appendChild(tokName(t));
      c.appendChild(el("span", "val", v(t)));
      c.appendChild(el("span", "job", JOBS[key] || VIA[key] || ""));
      g.appendChild(c);
    });
    wrap.appendChild(g);
    host.appendChild(wrap);
  });
}

function drawProduct(){
  var host = $("product"); host.innerHTML = "";
  var index = stepIndex();
  PRODUCT.forEach(function(group){
    var wrap = el("div");
    wrap.appendChild(el("h3", "sechead", group[0]));
    var tbl = el("table", "ref");
    var head = el("tr");
    ["", "Token", "Resolves to", "Value"].forEach(function(h){ head.appendChild(el("th", null, h)); });
    tbl.appendChild(head);
    group[1].forEach(function(t){
      claim(t);
      var val = v(t);
      var tr = el("tr");
      var td0 = el("td");
      var sw = el("div", "sw"); sw.style.background = "var(" + t + ")";
      sw.style.width = "var(--sp-48)"; sw.style.height = "var(--sp-24)";
      td0.appendChild(sw); tr.appendChild(td0);
      var td1 = el("td"); td1.appendChild(tokName(t)); tr.appendChild(td1);
      var hit = index[val];
      tr.appendChild(el("td", "val", hit ? hit.join(" / ") : "—"));
      tr.appendChild(el("td", "val", val));
      tbl.appendChild(tr);
    });
    var w = el("div", "tblwrap"); w.appendChild(tbl);
    wrap.appendChild(w);
    host.appendChild(wrap);
  });
}

/* ---------- typography ---------- */
/* Each role is sampled twice: once with the tokens applied, which is what the
   numbers are read off, and once against a class the product actually uses,
   which is where tabular figures come from. */
var ROLES = [
  ["wordmark",    "Wordmark",       "Nit",                      null],
  ["metric-xl",   "Hero metric",    "81",                       ".now"],
  ["display",     "Display number", "0.42",                     ".spval b"],
  ["metric-lg",   "Large metric",   "148",                      ".now"],
  ["verdict",     "Verdict",        "Your router is the problem", ".mbub .lead"],
  ["heading",     "Heading",        "Steam CM #1",              ".nm"],
  ["subheading",  "Subheading",     "Live path",                ".an"],
  ["body",        "Body / tagline", "Something is ruining your game. Nit finds out what.", ".blame"],
  ["button",      "Button",         "Check again",              ".btn"],
  ["body-sm",     "Secondary body", "steady · no loss in the last hour", ".note"],
  ["metric",      "Inline metric",  "24ms",                     ".unit"],
  ["label",       "Label",          "Live Events",              ".sechead"],
  ["label-micro", "Micro label",    "ONLINE",                   ".badge"]
];
function roleStyle(slug){
  return "font-size:calc(var(--t-" + slug + "-size) * var(--fontSize));" +
         "font-weight:var(--t-" + slug + "-weight);" +
         "line-height:calc(var(--t-" + slug + "-line) * var(--fontLine));" +
         "letter-spacing:calc(var(--t-" + slug + "-track) + var(--fontTrack))";
}
function probeFigures(sel){
  if (!sel) return "";
  var parts = sel.split(" ");
  var outer = el("div"), node = outer;
  parts.forEach(function(p){
    var n = el("div", p.replace(".", ""));
    node.appendChild(n); node = n;
  });
  outer.style.position = "fixed"; outer.style.visibility = "hidden";
  document.body.appendChild(outer);
  var fv = getComputedStyle(node).fontVariantNumeric;
  outer.remove();
  return fv;
}
function drawFaceTokens(){
  var host = $("faceTokens"); host.innerHTML = "";
  var tbl = el("table", "ref");
  var head = el("tr");
  ["Token", "Value", "Job"].forEach(function(h){ head.appendChild(el("th", null, h)); });
  tbl.appendChild(head);
  [["--font", "The active face."],
   ["--fontSize", "x-height correction against Figtree."],
   ["--fontTrack", "Tracking correction for the same face."],
   ["--fontLine", "Line height correction: in a window in Doodle and Ink, lines as tall as the scale's."],
   ["--fontCh", "Makes a measure in ch hold what it does in Saira."],
   ["--t-floor", "Nothing renders smaller: the two label roles never go under it, whatever the correction."]].forEach(function(r){
    claim(r[0]);
    var tr = el("tr");
    var td = el("td"); td.appendChild(tokName(r[0])); tr.appendChild(td);
    tr.appendChild(el("td", "val", v(r[0])));
    tr.appendChild(el("td", "job", r[1]));
    tbl.appendChild(tr);
  });
  var w = el("div", "tblwrap"); w.appendChild(tbl); host.appendChild(w);
}
function drawRoles(){
  var host = $("roles"); host.innerHTML = "";
  var tbl = el("table", "ref");
  var head = el("tr");
  ["Role", "Sample", "Declared size \u00b7 tracking", "Rendered", "Weight", "Line height", "Tracking", "Figures"]
    .forEach(function(h){ head.appendChild(el("th", null, h)); });
  tbl.appendChild(head);
  var pending = [];
  ROLES.forEach(function(r){
    var slug = r[0];
    var tr = el("tr");
    var tdName = el("td");
    tdName.appendChild(el("div", null, r[1]));
    ["size", "weight", "line", "track"].forEach(function(p){
      var t = claim("--t-" + slug + "-" + p);
      var line = el("div");
      line.appendChild(tokName(t));
      tdName.appendChild(line);
    });
    tr.appendChild(tdName);
    var tdS = el("td", "samplecell");
    var sample = el("div", null, r[2]);
    sample.setAttribute("style", roleStyle(slug));
    tdS.appendChild(sample);
    tr.appendChild(tdS);
    tr.appendChild(el("td", "val",
      v("--t-" + slug + "-size") + " \u00b7 " + v("--t-" + slug + "-track")));
    var cells = [el("td", "val"), el("td", "val"), el("td", "val"), el("td", "val")];
    cells.forEach(function(c){ tr.appendChild(c); });
    var fig = probeFigures(r[3]);
    tr.appendChild(el("td", "job",
      fig.indexOf("tabular-nums") >= 0 ? "tabular" : (r[3] ? "proportional" : "\u2014")));
    tbl.appendChild(tr);
    pending.push([sample, cells]);
  });
  var w = el("div", "tblwrap"); w.appendChild(tbl); host.appendChild(w);
  /* computed style only reads once the row is in the document */
  pending.forEach(function(p){
    var cs = getComputedStyle(p[0]);
    p[1][0].textContent = cs.fontSize;
    p[1][1].textContent = cs.fontWeight;
    p[1][2].textContent = cs.lineHeight;
    p[1][3].textContent = cs.letterSpacing;
  });
}

/* ---------- spacing ---------- */
function drawSpacing(){
  var host = $("spacing"); host.innerHTML = "";
  var names = Object.keys(SHEET.declared).filter(function(n){ return /^--sp-\d+$/.test(n); })
    .sort(function(a, b){ return parseInt(a.slice(5), 10) - parseInt(b.slice(5), 10); });
  names.forEach(function(t){
    claim(t);
    var r = el("div", "swrow");
    var left = el("div");
    left.appendChild(tokName(t));
    left.appendChild(el("div", "val", v(t)));
    r.appendChild(left);
    var block = el("div", "spblock");
    block.style.width = "var(" + t + ")";
    r.appendChild(block);
    host.appendChild(r);
  });
}

/* ---------- border and radius ---------- */
function drawBorders(){
  var host = $("borders"); host.innerHTML = "";
  var names = Object.keys(SHEET.declared).filter(function(n){ return /^--bw-\d+$/.test(n); }).sort();
  var row = el("div", "row");
  names.forEach(function(t){
    claim(t);
    var s = el("div", "state");
    var box = el("div", "bwbox");
    box.style.borderWidth = "var(" + t + ")";
    s.appendChild(box);
    s.appendChild(tokName(t));
    s.appendChild(el("span", "val", v(t)));
    row.appendChild(s);
  });
  var ring = el("div", "state");
  var rb = el("div", "bwbox force-focus");
  rb.style.borderWidth = "var(--bw-1)";
  ring.appendChild(rb);
  ring.appendChild(el("span", "job", "--bw-2 again, as the focus ring and its offset"));
  row.appendChild(ring);
  /* no scrollbar: what scrolls fades into the edge that has more past it */
  var sb = el("div", "state");
  var sbox = el("div", "sbbox"); sbox.appendChild(el("div", "sbfill"));
  sb.appendChild(sbox);
  ["--fade"].forEach(function(t){ claim(t); sb.appendChild(tokName(t)); });
  row.appendChild(sb);
  host.appendChild(row);
}
function drawRadii(){
  var host = $("radii"); host.innerHTML = "";
  var squircle = CSS.supports("corner-shape", "squircle");
  $("shapeNote").textContent = squircle
    ? "This browser draws the real superellipse, so the ladder resolves to the squircle set. "
      + "The arc column is the value a browser without corner-shape falls back to."
    : "This browser has no corner-shape, so the ladder resolves to the arc set. "
      + "The squircle column is the curve each rung stands in for.";
  var rungs = [["--r-xs", "--r-xs-sq"], ["--r-sm", "--r-sm-sq"],
               ["--r-md", "--r-md-sq"], ["--r-lg", "--r-lg-sq"],
               ["--r-pill", null], ["--r-circle", null]];
  var tbl = el("table", "ref");
  var head = el("tr");
  ["Arc", "Squircle", "Token", "Arc value", "Squircle token", "Squircle value", "Rendering"]
    .forEach(function(h){ head.appendChild(el("th", null, h)); });
  tbl.appendChild(head);
  rungs.forEach(function(p){
    var t = claim(p[0]), sq = p[1] ? claim(p[1]) : null;
    var tr = el("tr");
    var arcVal = SHEET.base[t] || v(t);
    var a = el("td"); var ab = el("div", "shape");
    ab.style.borderRadius = arcVal; ab.style.setProperty("corner-shape", "round");
    a.appendChild(ab); tr.appendChild(a);
    var b = el("td");
    if (sq){
      var bb = el("div", "shape");
      bb.style.borderRadius = "var(" + sq + ")";
      bb.style.setProperty("corner-shape", "squircle");
      b.appendChild(bb);
    } else { b.appendChild(el("span", "job", "—")); }
    tr.appendChild(b);
    var tdT = el("td"); tdT.appendChild(tokName(t)); tr.appendChild(tdT);
    tr.appendChild(el("td", "val", arcVal));
    var tdQ = el("td"); if (sq) tdQ.appendChild(tokName(sq)); else tdQ.textContent = "—";
    tr.appendChild(tdQ);
    tr.appendChild(el("td", "val", sq ? v(sq) : "—"));
    tr.appendChild(el("td", "val", v(t)));
    tbl.appendChild(tr);
  });
  var w = el("div", "tblwrap"); w.appendChild(tbl); host.appendChild(w);
}

/* ---------- motion ---------- */
function drawMotion(){
  var host = $("motion"); host.innerHTML = "";
  var durs = Object.keys(SHEET.declared).filter(function(n){ return /^--dur-/.test(n); });
  durs.forEach(function(t){
    claim(t);
    var r = el("div", "row");
    var left = el("div", "state");
    left.appendChild(tokName(t));
    left.appendChild(el("span", "val", v(t) + " · var(--ease)"));
    r.appendChild(left);
    var track = el("div", "track");
    var dot = el("i");
    dot.style.transition = "transform var(" + t + ") var(--ease)";
    track.appendChild(dot);
    r.appendChild(track);
    var b = el("button", "minibtn", "Replay");
    b.onclick = function(){
      var run = track.clientWidth - dot.offsetWidth - dot.offsetLeft * 2;
      dot.style.transition = "none"; dot.style.transform = "translateX(0)";
      void dot.offsetWidth;
      dot.style.transition = "transform var(" + t + ") var(--ease)";
      dot.style.transform = "translateX(" + run + "px)";
    };
    r.appendChild(b);
    host.appendChild(r);
  });
}
/* the rest of the motion words: distances, the overlap, the lift */
var MOTIONWORDS = [
  ["--overlap", "an entrance starts when the exit is this far done"],
  ["--rise", "how far something arriving travels into place"],
  ["--sink", "how far something leaving drifts away"],
  ["--stagger", "between the items of one group, top to bottom"],
  ["--press", "something pulled"],
  ["--hold-grow", "a card being held: a slow creep, by the time it pops"],
  ["--lifted", "a card lifted out of the board, ready to move"],
  ["--recede", "an open watch sat back under its own menu"],
  ["--sitback", "the board sat back behind anything open"],
  ["--sidestep", "an open watch stepping aside for its own menu"],
  ["--wiggle", "while one card is held out, how far each of the others trembles either side of upright"],
  ["--pane-hold-grow", "a panel column being held, by the time it lifts"],
  ["--pane-lifted", "a panel column lifted, ready to carry"],
  ["--pile-w", "a box in the pile a game theme gathers, drawn this wide"],
  ["--pile-step", "under the pointer, each box in that pile shows this much more of itself"],
  ["--pile-shade", "a box in that pile, on the one in front of it: a barely-there shadow"],
  ["--planet-hover", "a planet under the pointer in the welcome"],
  ["--lift", "its very soft shadow"]
];
function drawMotionWords(host){
  MOTIONWORDS.forEach(function(m){
    claim(m[0]);
    var r = el("div", "row"), left = el("div", "state");
    left.appendChild(tokName(m[0]));
    left.appendChild(el("span", "val", v(m[0]) + " · " + m[1]));
    r.appendChild(left); host.appendChild(r);
  });
}
function drawEasing(){
  var host = $("easing"); host.innerHTML = "";
  ["--ease", "--ease-out", "--ease-in", "--ease-open", "--ease-hold", "--ease-swing", "--ease-snap", "--ease-lift"].forEach(function(t){ drawCurve(host, t); });
  drawMotionWords(host);
}
function drawCurve(host, tok){
  claim(tok);
  var raw = v(tok);
  var nums = (raw.match(/-?\d*\.?\d+/g) || []).map(Number);
  var wrap = el("div", "row");
  var left = el("div", "state");
  left.appendChild(tokName(tok));
  left.appendChild(el("span", "val", raw));
  wrap.appendChild(left);
  if (nums.length === 4){
    var S = 160, P = 16, N = 60, d = "";
    for (var i = 0; i <= N; i++){
      var tt = i / N;
      var u = 1 - tt;
      var x = 3 * u * u * tt * nums[0] + 3 * u * tt * tt * nums[2] + tt * tt * tt;
      var y = 3 * u * u * tt * nums[1] + 3 * u * tt * tt * nums[3] + tt * tt * tt;
      d += (i ? "L" : "M") + (P + x * S).toFixed(2) + "," + (P + (1 - y) * S).toFixed(2);
    }
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", S + P * 2); svg.setAttribute("height", S + P * 2);
    var box = document.createElementNS(ns, "rect");
    box.setAttribute("x", P); box.setAttribute("y", P);
    box.setAttribute("width", S); box.setAttribute("height", S);
    box.setAttribute("fill", "var(--panel)");
    box.setAttribute("stroke", "var(--line)");
    svg.appendChild(box);
    var path = document.createElementNS(ns, "path");
    path.setAttribute("d", d);
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "var(--txt)");
    path.setAttribute("stroke-width", "var(--bw-2)");
    svg.appendChild(path);
    wrap.appendChild(svg);
  }
  host.appendChild(wrap);
}

/* ---------- components ---------- */
/* Each entry is html per state. Hover has to be hovered; the label says so. */
var COMPONENTS = [
  ["Button", ["btn"], [
    ["default",  '<button class="btn">Check again</button>'],
    ["hover",    '<button class="btn">Hover me</button>'],
    ["focus",    '<button class="btn force-focus">Focus ring</button>'],
    ["primary",  '<button class="btn primary">Download</button>'],
    ["danger",   '<button class="btn danger">Clear everything</button>']
  ]],
  ["Small button", ["minibtn"], [
    ["default",  '<button class="minibtn">Open</button>'],
    ["hover",    '<button class="minibtn">Hover me</button>'],
    ["focus",    '<button class="minibtn force-focus">Focus ring</button>']
  ]],
  ["Tool button", ["tb"], [
    ["default",  '<button class="tb">Run it</button>'],
    ["hover",    '<button class="tb">Hover me</button>'],
    ["focus",    '<button class="tb force-focus">Focus ring</button>'],
    ["disabled", '<button class="tb" disabled>Not now</button>']
  ]],
  ["Segmented", ["seg"], [
    ["default",  '<div class="seg"><button>One</button><button class="on">Two</button><button>Three</button></div>'],
    ["selected", '<div class="seg"><button class="on">Selected</button><button>Other</button></div>']
  ]],
  ["Tabs", ["htabs"], [
    ["default",  '<nav class="tabs htabs" style="margin:0;width:100%"><button class="on"><span class="tic"><i class="tdot ok"></i></span><span class="tlab">Address Book</span><em class="tcount ok"></em></button><button><span class="tic"><i class="tdot warn"></i></span><span class="tlab">Spikes</span><em class="tcount warn">2</em></button><button><span class="tic"><i class="tdot idle"></i></span><span class="tlab">FPS</span><em class="tcount idle"></em></button></nav>']
  ]],
  ["Pill", ["pill"], [
    ["all clear", '<div class="pill ok"><span class="dot"></span>Online</div>'],
    ["degraded",  '<div class="pill warn"><span class="dot"></span>Unstable</div>'],
    ["critical",  '<div class="pill bad"><span class="dot"></span>Outage</div>'],
    ["neutral",   '<div class="pill info"><span class="dot"></span>Checking</div>']
  ]],
  ["Badge", ["badge"], [
    ["all clear", '<div class="badge" style="color:var(--fastInk);background:var(--fastBg)"><i></i><span>UP</span></div>'],
    ["degraded",  '<div class="badge" style="color:var(--slowInk);background:var(--slowBg)"><i></i><span>HIGH</span></div>'],
    ["critical",  '<div class="badge" style="color:var(--badInk);background:var(--badBg)"><i></i><span>DOWN</span></div>']
  ]],
  ["Chip", ["chip"], [
    ["default",   '<span class="chip">162.254.193.6</span>'],
    ["all clear", '<span class="chip ok">resolved</span>'],
    ["critical",  '<span class="chip bad">no answer</span>']
  ]],
  ["Input", ["form"], [
    ["default",  '<div class="form" style="grid-template-columns:1fr;margin:0"><label><span>Host</span><input value="1.1.1.1"></label></div>'],
    ["focus",    '<div class="form" style="grid-template-columns:1fr;margin:0"><label><span>Host</span><input class="force-focus" value="focused"></label></div>'],
    ["disabled", '<div class="form" style="grid-template-columns:1fr;margin:0"><label class="off"><span>Host</span><input value="off" disabled></label></div>']
  ]],
  ["Toggle", ["sw2"], [
    ["off", '<div class="sw2"><div class="tg"></div><div>Cards give when you pull them</div></div>'],
    ["on",  '<div class="sw2 on"><div class="tg"></div><div>Cards give when you pull them</div></div>']
  ]],
  ["Option card", ["opt"], [
    ["default",  '<button class="opt">Falls over<small>The card tips backwards.</small></button>'],
    ["selected", '<button class="opt on">Falls over<small>The card tips backwards.</small></button>']
  ]],
  ["Card", ["card"], [
    ["all clear", '<div class="card" style="padding:var(--sp-8) var(--sp-16);width:240px"><div class="top"><div class="nm">Steam web</div></div><div class="sub">api.steampowered.com</div></div>'],
    ["degraded",  '<div class="card s-high" style="padding:var(--sp-8) var(--sp-16);width:240px"><div class="top"><div class="nm">Gateway</div></div><div class="sub">192.168.0.1</div></div>'],
    ["critical",  '<div class="card s-down" style="padding:var(--sp-8) var(--sp-16);width:240px"><div class="top"><div class="nm">Cloudflare</div></div><div class="sub">1.1.1.1</div></div>']
  ]],
  ["Panel", ["panel"], [
    ["default", '<div class="panel events" style="height:200px"><div class="pmain"><div class="phead"><h3>Live Events</h3></div><div class="note">Nothing yet.</div></div></div>'],
    ["folded",  '<div class="panel events collapsed side-right" style="height:200px"><div class="prail" style="position:static"><div class="evstrip" style="opacity:1"><div class="esum"><span class="ek bad"><b>3</b></span><span class="ek good"><b>2</b></span></div></div></div></div>']
  ]],
  ["Tile", ["tile"], [
    ["default", '<div class="tile"><span>P95</span><b>22ms</b><i>last hour</i></div>']
  ]],
  ["Loading", ["sk", "spin"], [
    ["skeleton", '<div class="sk" style="width:180px"></div>'],
    ["spinner",  '<div class="spin"></div>']
  ]]
];
function drawComponents(){
  var host = $("components"); host.innerHTML = "";
  COMPONENTS.forEach(function(c){
    var box = el("div", "comp");
    box.appendChild(el("h3", "sechead", c[0]));
    var row = el("div", "states");
    c[2].forEach(function(st){
      var s = el("div", "state");
      var holder = el("div");
      holder.innerHTML = st[1];
      s.appendChild(holder);
      s.appendChild(el("span", "job", st[0]));
      row.appendChild(s);
    });
    box.appendChild(row);
    var used = tokensFor(c[1]);
    var tl = el("div", "toklist");
    tl.appendChild(el("span", "job", "tokens"));
    used.forEach(function(t){
      var n = tokName(t);
      if (!SHEET.declared[t]){ n.className = "tok local"; n.title = "declared in style.css, not tokens.css"; }
      tl.appendChild(n);
    });
    box.appendChild(tl);
    host.appendChild(box);
  });
}

/* ---------- everything else ---------- */
var REST = [
  ["Selection", ["--ctl", "--txt"],
   "::selection paints --ctl behind --txt. Select this line to see it."],
  ["Scrim", ["--ovBg", "--ovDeep", "--ovBack"], "The one overlay backdrop, stacked: the board behind anything open, one step darker while an open watch has its menu out, and the watch itself dimmed under that menu."],
  ["Growing", ["--dur-grow", "--dur-shrink"], "A card into its detail and back: it answers the click at once and decelerates into place."],
  ["Grain", ["--grain"], "A 4% monochrome grain over a shallow gradient, so it never bands into lines."],
  ["Holding", ["--hold-grace", "--hold", "--pane-hold"], "A press that moves within the grace is a pull: the card gives a few pixels and springs back. Held past it, the lift is committed: the card creeps larger until the hold is up, then pops out in one burst."],
  ["Glass", ["--r-win", "--glass-body", "--glass-window", "--glass-rim-w", "--rimin", "--glass-rim", "--glass-rim-line", "--glass-sheen", "--glass-shadow", "--glass-raise",
             "--glass-blur", "--glass-frost", "--glass-sat", "--glass-bright", "--glass-contrast", "--glass-mask-1", "--glass-mask-2",
             "--glass-tint-top", "--glass-tint-bottom", "--glass-plate", "--glass-plate-h", "--glass-edge-top", "--glass-bounce", "--glass-ring", "--glass-grain"],
   "Only the desktop shows through, and only behind the whole window: Windows blurs it and --glass-window lays the page's own dark over it, so it is a hint. Every surface inside the window is solid --glass-body with grain, and shows nothing of Nitpick through itself. Its edge is the rim (--glass-rim, --glass-rim-w wide, with its hairline), never a border. A window adds a strong black shadow and a faint sheen that follows the pointer. The rest are the download page's own frosted window."],
  ["Clickable or not", ["--act-border", "--actEdge", "--hoverLayer", "--rowBg"], "Whatever answers a click has --act-border at rest and the pointer over it; the one hover lays --hoverLayer over it at once, with no border change and no motion. Whatever only shows has no edge, only a background (--rowBg for a row) and spacing, and nothing about it changes under the pointer."],
  ["Hover edge", ["--lineHover"], "A picked tile or field in focus: its edge goes one step up, never to a bright outline."],
  ["Game themes", ["--gt"],
   "One hue per game theme, used only to tint the dark fade over that game's poster behind the board. A game theme changes the background and nothing else."],
  ["Nit", ["--robot", "--robotEdge","--robotEdge", "--robotEye", "--eye",
           "--robotGlowIn", "--robotGlowOut", "--robotGlow", "--shadow"],
   "Nit's own tokens, kept exactly as they were, and --shadow is the "
   + "one shadow in the product: robot.js paints it on his canvas."]
];
function drawRest(){
  var host = $("rest"); host.innerHTML = "";
  REST.forEach(function(r){
    var box = el("div", "comp");
    box.appendChild(el("h3", "sechead", r[0]));
    box.appendChild(el("p", "lede", r[2]));
    if (r[0] === "Scrim"){
      var sb = el("div", "scrimbox");
      sb.appendChild(el("div", null, "Behind the scrim"));
      sb.appendChild(el("i"));
      box.appendChild(sb);
    }
    var tbl = el("table", "ref");
    var head = el("tr");
    ["", "Token", "Value"].forEach(function(h){ head.appendChild(el("th", null, h)); });
    tbl.appendChild(head);
    r[1].forEach(function(t){
      claim(t);
      var val = v(t);
      var tr = el("tr");
      var td0 = el("td");
      if (/^(#|rgb|color-mix)/.test(val)){
        var sw = el("div", "sw");
        sw.style.background = "var(" + t + ")";
        sw.style.width = "var(--sp-48)"; sw.style.height = "var(--sp-24)";
        td0.appendChild(sw);
      }
      tr.appendChild(td0);
      var td1 = el("td"); td1.appendChild(tokName(t)); tr.appendChild(td1);
      tr.appendChild(el("td", "val", val));
      tbl.appendChild(tr);
    });
    var w = el("div", "tblwrap"); w.appendChild(tbl);
    box.appendChild(w);
    host.appendChild(box);
  });
}

/* ---------- anything the sections above missed ---------- */
function drawUnclaimed(){
  var host = $("unclaimed"); host.innerHTML = "";
  var left = Object.keys(SHEET.declared).filter(function(n){ return !claimed[n]; }).sort();
  if (!left.length){
    host.appendChild(el("div", "okbox",
      Object.keys(SHEET.declared).length + " tokens in web/tokens.css, all of them shown above."));
    return;
  }
  var box = el("div", "warnbox");
  box.appendChild(el("div", null,
    left.length + " token(s) in web/tokens.css are not shown above. Add them to a section."));
  left.forEach(function(t){
    var r = el("div");
    r.appendChild(tokName(t));
    r.appendChild(el("span", "val", " " + v(t)));
    box.appendChild(r);
  });
  host.appendChild(box);
}

/* ---------- paint ---------- */
function paint(){
  claimed = {};
  buildSwitches();
  drawScales(); drawProduct();
  drawFaceTokens(); drawRoles();
  drawSpacing();
  drawBorders(); drawRadii();
  drawMotion(); drawEasing();
  drawComponents();
  drawRest();
  drawUnclaimed();
  $("renderNote").textContent =
    (BAKED ? "Standalone file, baked from web/tokens.css · " : "Read live from web/tokens.css · ")
    + Object.keys(SHEET.declared).length + " tokens · "
    + (CSS.supports("corner-shape", "squircle") ? "squircle path" : "arc path");
}

readSheet();
readApp();
/* the served copy is not generated, so it has nothing to stamp */
if (!BAKED) $("builtNote").remove();
root.dataset.theme = themeId;
root.dataset.font = "saira";
paint();
