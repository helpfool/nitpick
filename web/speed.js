/* ===========================================================================
   SPEED TEST
   One window, two halves. Test now: a one-shot test the person starts and
   watches to the end. Keep watching: a monitor that measures quietly, on
   almost nothing, for as long as it is left on. The engine does the
   measuring (nitpick.py, SpeedTest and Monitor); this draws it.
   Every part has its place from the moment the window opens, so nothing
   moves when the test starts or the results land.
   =========================================================================== */
var SPD = {view:"test", secs:10, st:null, mon:null, poll:0, mpoll:0, span:600};
try { SPD.secs = +localStorage.getItem("nit.speedSecs") || 10; SPD.span = +localStorage.getItem("nit.monSpan") || 600; } catch(e){}

/* Cloudflare's AIM bands (speed.cloudflare.com), so a grade here means what it
   means there */
var AIM = {
  loss: [[0.01, 10], [0.05, 5], [0.25, 0], [0.5, -10], [Infinity, -20]],
  lat:  [[10, 20], [20, 10], [50, 5], [100, 0], [500, -10], [Infinity, -20]],
  rise: [[10, 20], [20, 10], [50, 5], [100, 0], [500, -10], [Infinity, -20]],
  jit:  [[10, 10], [20, 5], [100, 0], [500, -10], [Infinity, -20]],
  down: [[1e6, 0], [1e7, 5], [5e7, 10], [1e8, 20], [Infinity, 30]]
};
function aim(band, v){ for (var i = 0; i < AIM[band].length; i++) if (v < AIM[band][i][0]) return AIM[band][i][1]; return 0; }
var GRADES = ["bad", "poor", "average", "good", "great"];
function gradeOf(points, edges){ var g = 0; edges.forEach(function(e){ if (points >= e) g++; }); return GRADES[g]; }
function speedGrades(r){
  var lossP = r.loss >= 0 ? aim("loss", r.loss / 100) : 0;
  var rise = Math.max(0, Math.max(r.pingDownMs, r.pingUpMs) - r.pingIdle);
  var lat = aim("lat", r.pingIdle), up = aim("rise", rise);
  return {
    gaming:   gradeOf(Math.max(0, lat + lossP + up), [5, 15, 25, 30]),
    streaming:gradeOf(Math.max(0, lat + lossP + up + aim("down", r.downMbps * 1e6)), [15, 20, 40, 60]),
    calls:    gradeOf(Math.max(0, lat + lossP + up + aim("jit", r.jitterIdle)), [5, 15, 25, 40]),
    rise: rise
  };
}
/* what each grade means for the thing the person is doing, not the number */
var GRADESAY = {
  gaming:{great:"Fights feel instant. Nothing about this line will cost you a round.",
          good:"Smooth for any online game. You will not notice the connection.",
          average:"Fine for most games. In fast shooters a shot may land a moment late now and then.",
          poor:"Expect lag in fast games: shots that land late, players that jump.",
          bad:"Online games will feel broken: rubber-banding, late shots, dropped matches."},
  streaming:{great:"4K video starts at once and never stops to load.",
          good:"HD video plays smoothly. 4K may take a moment to sharpen.",
          average:"HD plays, but the picture may drop to blurry when someone else is online.",
          poor:"Video will often drop to blurry or pause to load.",
          bad:"Video will keep stopping to load."},
  calls:{great:"Calls are clear and in sync, even with video on.",
          good:"Calls work well, with a rare stutter at most.",
          average:"Voice is fine; video may freeze for a moment now and then.",
          poor:"Expect talking over each other, frozen video and a robotic voice.",
          bad:"Calls will cut out. Voice only, if at all."}
};
var GRADEWORD = {great:"Great", good:"Good", average:"Average", poor:"Poor", bad:"Bad"};
function gradeKind(g){ return g === "great" || g === "good" ? "ok" : g === "bad" ? "bad" : "warn"; }
function riseSay(rise){
  if (rise < 20) return ["ok", "Yes. When someone else downloads, your game barely notices."];
  if (rise < 60) return ["warn", "Mostly. A big download elsewhere adds a little delay you might feel in fast games."];
  if (rise < 150) return ["warn", "Not really. When something else downloads, your ping climbs enough to lag. A router setting called Smart Queue (SQM) fixes this."];
  return ["bad", "No. Any download on your network makes games lag badly. Turn on Smart Queue (SQM) in your router, or pause downloads while you play."];
}
function fmtMbps(v){ return v == null || v < 0 ? "—" : v >= 100 ? Math.round(v) : v.toFixed(1); }
function fmtMs(v){ return v == null || v < 0 ? "—" : Math.round(v); }

function openSpeed(){
  speedBuild();
  showPanel("ovSpeed");
  speedView(SPD.view, true);
  speedPoll(); monPoll();
}
function closeSpeed(){ hidePanel("ovSpeed"); clearTimeout(SPD.poll); clearTimeout(SPD.mpoll); }

function speedBuild(){
  var b = $("spTest");
  if (b.dataset.built) return;
  b.dataset.built = "1";
  b.innerHTML =
    '<div class="sphero">' +
      ['down', 'up', 'ping'].map(function(k){
        return '<div class="spnum" data-k="' + k + '"><span class="splab">' + {down:"DOWNLOAD", up:"UPLOAD", ping:"PING"}[k] + '</span>' +
          '<div class="spval"><b id="spv_' + k + '">—</b><i>' + (k === "ping" ? "ms" : "Mbps") + '</i></div>' +
          '<small id="sps_' + k + '">' + {down:"How fast things reach you", up:"How fast you send", ping:"With nothing else going on"}[k] + '</small></div>';
      }).join("") + '</div>' +
    '<div class="spchart"><canvas id="spCanvas"></canvas></div>' +
    '<div class="splower">' +
      '<div class="spgrades">' + ["gaming", "streaming", "calls"].map(function(k){
        return '<div class="spgrade" id="spg_' + k + '"><span class="splab">' + {gaming:"GAMING", streaming:"WATCHING STREAMS", calls:"VIDEO CALLS"}[k] + '</span>' +
          '<b>—</b><p>Run the test to see what this line is good for.</p></div>';
      }).join("") + '</div>' +
      '<div class="spload"><span class="splab">DOES IT HOLD UP WHEN SOMETHING ELSE DOWNLOADS?</span>' +
        '<div class="sprows">' + [["idle", "Quiet"], ["down", "While downloading"], ["up", "While uploading"]].map(function(r){
          return '<div class="sprow" data-r="' + r[0] + '"><span>' + r[1] + '</span><div class="meter"><i></i></div><b>—</b></div>';
        }).join("") + '</div>' +
        '<p class="spsay" id="spSay">Nitpick compares your ping when the line is quiet with your ping while it is full.</p>' +
        '<dl class="spfacts" id="spFacts">' +
          '<div><dt>Ping varies by</dt><dd id="spf_jit">—</dd></div>' +
          '<div><dt>Packets lost</dt><dd id="spf_loss">—</dd></div>' +
          '<div><dt>Sent again while full</dt><dd id="spf_res">—</dd></div>' +
          '<div><dt>Tested against</dt><dd id="spf_srv">Cloudflare</dd></div></dl>' +
      '</div></div>' +
    '<div class="spfoot"><span class="splab">HOW LONG</span><div class="seg spdur" id="spDur">' +
      [[10, "10 s"], [20, "20 s"], [30, "30 s"], [60, "1 min"]].map(function(d){
        return '<button data-s="' + d[0] + '"' + (SPD.secs === d[0] ? ' class="on"' : '') + '>' + d[1] + '</button>';
      }).join("") + '</div>' +
      '<div class="spprog"><div class="spbar"><i id="spBar"></i></div><span id="spPhase">Uses Cloudflare\'s free speed test. Nothing else is sent anywhere.</span></div>' +
      '<button class="btn primary spgo" id="spGo">Start test</button></div>';
  indicator($("spDur"), "button.on");
  indicator($("spSeg"), "button.on");
  $("spDur").addEventListener("click", function(ev){
    var bt = ev.target.closest("button"); if (!bt || SPD.st && SPD.st.state === "running") return;
    SPD.secs = +bt.dataset.s; try { localStorage.setItem("nit.speedSecs", SPD.secs); } catch(e){}
    $("spDur").querySelectorAll("button").forEach(function(x){ x.classList.toggle("on", x === bt); });
  });
  $("spGo").addEventListener("click", function(){
    if (SPD.st && SPD.st.state === "running") api("/speed", {action:"stop"}).then(speedPaint);
    else api("/speed", {action:"start", seconds:SPD.secs}).then(function(s){ speedPaint(s); speedPoll(); });
  });

  var w = $("spWatch");
  w.innerHTML =
    '<div class="mhead"><button class="tgl" id="monTgl" role="switch" aria-label="Keep watching"><i class="tg"></i></button>' +
      '<div class="mtx"><b>Keep watching quietly</b><small id="monSub">Measures once a second using about 25 kilobits a second each way, too little for any game to notice. Leave it on for hours.</small></div>' +
      '<div class="seg mspan" id="monSpan">' + [[600, "10 min"], [3600, "1 hour"], [14400, "4 hours"]].map(function(x){
        return '<button data-s="' + x[0] + '"' + (SPD.span === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join("") + '</div></div>' +
    '<div class="mscore"><div class="mnow"><span class="splab">QUALITY FOR GAMING</span><div class="spval"><b id="monScore">—</b><i>of 100</i></div>' +
      '<p id="monSay">Turn it on and the line fills in over the next minute.</p></div>' +
      '<div class="mbig"><canvas id="monScoreCv"></canvas></div></div>' +
    '<div class="mgrid">' + [["delay", "DELAY", "ms"], ["jitter", "VARIES BY", "ms"], ["down", "LOST ON THE WAY DOWN", "%"], ["up", "LOST ON THE WAY UP", "%"]].map(function(m){
      return '<div class="mcell" data-m="' + m[0] + '"><div class="mct"><span class="splab">' + m[1] + '</span><b id="monv_' + m[0] + '">—<i>' + m[2] + '</i></b></div><canvas id="moncv_' + m[0] + '"></canvas></div>';
    }).join("") + '</div>' +
    '<p class="mnote">Lost on the way down and up are the share of data that had to be sent again in each direction. A missing answer on its own cannot say which way it was lost, so these come from the connections themselves.</p>';
  indicator($("monSpan"), "button.on");
  $("monTgl").addEventListener("click", function(){
    var on = !(SPD.mon && SPD.mon.on);
    api("/monitor", {on:on}).then(function(){ monPoll(); paintMonDot(on); });
  });
  $("monSpan").addEventListener("click", function(ev){
    var bt = ev.target.closest("button"); if (!bt) return;
    SPD.span = +bt.dataset.s; try { localStorage.setItem("nit.monSpan", SPD.span); } catch(e){}
    $("monSpan").querySelectorAll("button").forEach(function(x){ x.classList.toggle("on", x === bt); });
    monPaint(SPD.mon);
  });
  $("spSeg").addEventListener("click", function(ev){ var bt = ev.target.closest("button"); if (bt) speedView(bt.dataset.v); });
  try { new ResizeObserver(function(){ speedPaint(SPD.st); monPaint(SPD.mon); }).observe($("spBody")); } catch(e){}
}
function speedView(v, instant){
  var was = SPD.view; SPD.view = v;
  $("spSeg").querySelectorAll("button").forEach(function(b){ b.classList.toggle("on", b.dataset.v === v); });
  var out = $(was === "test" ? "spTest" : "spWatch"), inn = $(v === "test" ? "spTest" : "spWatch");
  if (instant || was === v){ out.classList.remove("on"); inn.classList.add("on"); }
  else {
    out._gone = function(){ if ((SPD.view === "test" ? "spTest" : "spWatch") !== out.id) out.classList.remove("on"); out.style.cssText = ""; };
    handoff(out, inn, v === "watch" ? 1 : -1, "x", function(){ speedPaint(SPD.st); monPaint(SPD.mon); }, function(){ inn.classList.add("on"); }, true);
  }
  speedPaint(SPD.st); monPaint(SPD.mon);
}

function speedPoll(){
  clearTimeout(SPD.poll);
  if (topPanel() !== "ovSpeed") return;
  fetch("/speed.json?t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(s){
    speedPaint(s);
    SPD.poll = setTimeout(speedPoll, s.state === "running" ? 250 : 1500);
  }).catch(function(){ SPD.poll = setTimeout(speedPoll, 2000); });
}
function speedPaint(s){
  if (!s || !$("spTest").dataset.built) return;
  SPD.st = s;
  var run = s.state === "running", done = s.state === "done";
  var last = function(a){ return a && a.length ? a[a.length - 1] : null; };
  var live = {down: done ? s.downMbps : last(s.down), up: done ? s.upMbps : last(s.up),
              ping: done ? s.pingIdle : (s.idle && s.idle.length ? med(s.idle) : null)};
  ["down", "up", "ping"].forEach(function(k){
    var v = live[k], el = $("spv_" + k), box = el.closest(".spnum");
    el.textContent = k === "ping" ? fmtMs(v) : fmtMbps(v);
    box.classList.toggle("now", run && (s.phase === (k === "ping" ? "latency" : k === "down" ? "download" : "upload")));
    box.classList.toggle("dim", v == null);
    el.style.color = k === "ping" && v != null ? msInk(v) : "";
  });
  $("spGo").textContent = run ? "Stop" : done ? "Test again" : "Start test";
  $("spGo").classList.toggle("primary", !run);
  $("spDur").classList.toggle("locked", run);
  $("spBar").style.width = ((s.progress || 0) * 100).toFixed(1) + "%";
  $("spPhase").textContent = run ? {latency:"Measuring your ping while the line is quiet", download:"Downloading as fast as the line allows", upload:"Uploading as fast as the line allows"}[s.phase] || "Starting"
    : s.state === "error" ? s.error : done ? "Finished at " + new Date(s.finished * 1000).toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"}) + "." : "Uses Cloudflare's free speed test. Nothing else is sent anywhere.";
  speedChart(s);
  var rows = {idle: done ? s.pingIdle : (s.idle && s.idle.length ? med(s.idle) : null),
              down: done ? s.pingDownMs : (s.pingDown && s.pingDown.length ? med(s.pingDown) : null),
              up: done ? s.pingUpMs : (s.pingUp && s.pingUp.length ? med(s.pingUp) : null)};
  var top = Math.max(60, rows.idle || 0, rows.down || 0, rows.up || 0) * 1.1;
  $("spTest").querySelectorAll(".sprow").forEach(function(r){
    var v = rows[r.dataset.r], i = r.querySelector("i");
    i.style.width = v == null || v < 0 ? "0%" : Math.max(2, v / top * 100).toFixed(1) + "%";
    i.style.background = v == null ? "" : msFill(v);
    r.querySelector("b").textContent = v == null || v < 0 ? "—" : Math.round(v) + "ms";
  });
  if (done){
    var g = speedGrades(s), rs = riseSay(g.rise);
    ["gaming", "streaming", "calls"].forEach(function(k){
      var el = $("spg_" + k), gr = g[k];
      el.className = "spgrade k-" + gradeKind(gr);
      el.querySelector("b").textContent = GRADEWORD[gr];
      el.querySelector("p").textContent = GRADESAY[k][gr];
    });
    var say = $("spSay"); say.className = "spsay " + rs[0]; say.textContent = rs[1];
    $("spf_jit").textContent = Math.round(s.jitterIdle) + "ms quiet, " + Math.round(s.jitterLoaded) + "ms busy";
    $("spf_loss").textContent = s.loss < 0 ? "not measured" : (s.loss === 0 ? "none" : s.loss + "%") + " of " + s.lossSent;
    $("spf_res").textContent = (s.resentDown >= 0 ? s.resentDown.toFixed(1) + "%" : "—") + " down · " + (s.resentUp >= 0 ? s.resentUp.toFixed(1) + "%" : "—") + " up";
    $("spf_srv").textContent = "Cloudflare" + (s.city ? ", " + s.city : "") + (s.colo ? " (" + s.colo + ")" : "");
  } else if (run && s.started !== SPD.shownFor){
    SPD.shownFor = s.started;
    ["gaming", "streaming", "calls"].forEach(function(k){
      var el = $("spg_" + k); el.className = "spgrade"; el.querySelector("b").textContent = "—";
      el.querySelector("p").textContent = "Working it out from the test.";
    });
    $("spSay").className = "spsay"; $("spSay").textContent = "Watching what your ping does while the line fills up.";
  }
}
function med(a){ var b = a.slice().sort(function(x, y){ return x - y; }); return b[Math.floor(b.length / 2)]; }

/* the whole test on one line: quiet, then down, then up, left to right */
function canvasFor(cv){
  var W = cv.clientWidth, H = cv.clientHeight, dpr = window.devicePixelRatio || 1;
  if (!W || !H) return null;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)){ cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  return {g:g, W:W, H:H};
}
function niceTop(v){ var p = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1)))), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
function speedChart(s){
  var c = canvasFor($("spCanvas")); if (!c) return;
  var g = c.g, W = c.W, H = c.H, pad = {l:8, r:48, t:24, b:8}, iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  var down = s.down || [], up = s.up || [];
  var top = niceTop(Math.max(10, Math.max.apply(null, down.concat(up, [0])) * 1.1));
  var cLine = cssVar("--line"), cDim = cssVar("--dim"), cTxt = cssVar("--txt"), cMute = cssVar("--mute");
  g.font = "600 10px " + cssVar("--font"); g.lineWidth = 1;
  /* the three stretches of the test, each named above its own part */
  var parts = [["QUIET", 0, 0.12], ["DOWNLOAD", 0.12, 0.56], ["UPLOAD", 0.56, 1]];
  parts.forEach(function(p, i){
    var x0 = pad.l + p[1] * iw, x1 = pad.l + p[2] * iw;
    var active = s.state === "running" && s.phase === ["latency", "download", "upload"][i];
    g.fillStyle = active ? cTxt : cDim; g.textAlign = "left"; g.fillText(p[0], x0 + 2, 12);
    if (i){ g.strokeStyle = cLine; g.beginPath(); g.moveTo(Math.round(x0) + .5, pad.t); g.lineTo(Math.round(x0) + .5, H - pad.b); g.stroke(); }
  });
  for (var k = 0; k <= 2; k++){
    var y = Math.round(pad.t + ih - ih * k / 2) + .5;
    g.strokeStyle = cLine; g.beginPath(); g.moveTo(pad.l, y); g.lineTo(W - pad.r, y); g.stroke();
    g.fillStyle = cDim; g.textAlign = "left"; g.fillText(Math.round(top * k / 2) + (k === 2 ? " Mbps" : ""), W - pad.r + 6, y + 3);
  }
  var draw = function(vals, from, to, col, secs){
    if (!vals.length) return;
    var span = to - from, n = Math.max(vals.length, Math.round((secs || 0) * 4));
    var xs = function(i){ return pad.l + (from + span * (i + 0.5) / n) * iw; }, ys = function(v){ return pad.t + ih - Math.min(1, v / top) * ih; };
    g.beginPath(); g.moveTo(xs(0), pad.t + ih);
    vals.forEach(function(v, i){ g.lineTo(xs(i), ys(v)); });
    g.lineTo(xs(vals.length - 1), pad.t + ih); g.closePath();
    g.globalAlpha = .08; g.fillStyle = col; g.fill(); g.globalAlpha = 1;
    g.beginPath(); vals.forEach(function(v, i){ if (i) g.lineTo(xs(i), ys(v)); else g.moveTo(xs(i), ys(v)); });
    g.strokeStyle = col; g.lineWidth = 1.75; g.lineJoin = "round"; g.stroke(); g.lineWidth = 1;
  };
  draw(down, 0.12, 0.56, cTxt, s.downloadSecs);
  draw(up, 0.56, 1, cMute, s.uploadSecs);
  /* the quiet pings, as dots along the first stretch, coloured by how they did */
  var idle = s.idle || [], pmax = Math.max(60, Math.max.apply(null, idle.concat([0])) * 1.2);
  idle.forEach(function(v, i){
    g.fillStyle = cssVarOf(msFill(v));
    g.beginPath(); g.arc(pad.l + (0.12 * (i + 0.5) / 20) * iw, pad.t + ih - v / pmax * ih, 2, 0, 7); g.fill();
  });
  if (s.state === "running"){
    var px = Math.round(pad.l + (s.progress || 0) * iw) + .5;
    g.strokeStyle = cMute; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(px, pad.t); g.lineTo(px, H - pad.b); g.stroke(); g.setLineDash([]);
  }
  if (s.state === "idle" || !s.state){
    g.fillStyle = cDim; g.textAlign = "center"; g.font = "400 13px " + cssVar("--font");
    g.fillText("The test draws itself here as it runs.", W / 2, pad.t + ih / 2);
  }
}

/* ---- the quiet monitor ---- */
function monPoll(){
  clearTimeout(SPD.mpoll);
  fetch("/monitor.json?t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(m){
    SPD.mon = m; paintMonDot(m.on);
    if (topPanel() === "ovSpeed") monPaint(m);
    if (topPanel() === "ovSpeed" && SPD.view === "watch") SPD.mpoll = setTimeout(monPoll, 2000);
    else if (topPanel() === "ovSpeed") SPD.mpoll = setTimeout(monPoll, 5000);
  }).catch(function(){});
}
function paintMonDot(on){
  var b = document.querySelector('.ri[data-a="speed"]'); if (!b) return;
  var d = b.querySelector(".mondot");
  if (on && !d){ d = document.createElement("i"); d.className = "mondot"; d.title = "Keep watching is on"; b.appendChild(d); }
  else if (!on && d) d.remove();
}
function scoreWord(v){ return v >= 75 ? "great" : v >= 62.5 ? "good" : v >= 37.5 ? "average" : v >= 12.5 ? "poor" : "bad"; }
function monPaint(m){
  if (!m || !$("spWatch").dataset || !$("monTgl")) return;
  $("monTgl").classList.toggle("on", !!m.on);
  $("monTgl").setAttribute("aria-checked", m.on ? "true" : "false");
  var n = m.now || {};
  if (m.on && m.since){
    var mins = Math.round((Date.now() / 1000 - m.since) / 60);
    $("monSub").textContent = "Watching for " + (mins < 60 ? mins + " min" : Math.floor(mins / 60) + "h " + (mins % 60) + "m") +
      ", on about 25 kilobits a second each way. Too little for any game to notice.";
  } else $("monSub").textContent = "Measures once a second using about 25 kilobits a second each way, too little for any game to notice. Leave it on for hours.";
  var sc = n.score;
  $("monScore").textContent = sc == null || sc < 0 ? "—" : sc;
  $("monScore").style.color = sc == null || sc < 0 ? "" : kindColor(gradeKind(scoreWord(sc)));
  $("monSay").textContent = sc == null || sc < 0 ? (m.on ? "The first minute is filling in." : "Turn it on and the line fills in over the next minute.")
    : GRADEWORD[scoreWord(sc)] + ". " + GRADESAY.gaming[scoreWord(sc)];
  var put = function(k, v, unit){ var b = $("monv_" + k); b.firstChild.textContent = v == null || v < 0 ? "—" : (unit === "%" ? (v === 0 ? "0" : v.toFixed(v < 1 ? 2 : 1)) : Math.round(v)); };
  put("delay", n.delay); put("jitter", n.jitter); put("down", n.down, "%"); put("up", m.win ? n.up : -1, "%");
  /* one point per ten seconds, or per second for the last ten minutes */
  var now = Date.now() / 1000, from = now - SPD.span, series;
  if (SPD.span <= 600){
    var raw = (m.raw || []).filter(function(p){ return p[0] >= from; });
    series = {delay:raw.map(function(p){ return [p[0], p[1]]; })};
  }
  var bk = (m.buckets || []).filter(function(b){ return b.t >= from; });
  var pick = function(f){ return bk.map(function(b){ return [b.t + 5, b[f]]; }); };
  monLine($("monScoreCv"), pick("score"), from, now, {max:100, fill:true, kind:function(v){ return kindFill(gradeKind(scoreWord(v))); }});
  monLine($("moncv_delay"), series ? series.delay : pick("delay"), from, now, {kind:msFill, lost:true});
  monLine($("moncv_jitter"), pick("jitter"), from, now, {kind:function(v){ return v < 20 ? "var(--fast)" : v < 50 ? "var(--slow)" : "var(--bad)"; }});
  monLine($("moncv_down"), pick("down"), from, now, {pct:true, kind:function(v){ return v < 1 ? "var(--fast)" : v < 5 ? "var(--slow)" : "var(--bad)"; }});
  monLine($("moncv_up"), m.win ? pick("up") : [], from, now, {pct:true, empty:m.win ? "" : "Windows only", kind:function(v){ return v < 1 ? "var(--fast)" : v < 5 ? "var(--slow)" : "var(--bad)"; }});
}
function monLine(cv, pts, from, to, o){
  var c = canvasFor(cv); if (!c) return;
  var g = c.g, W = c.W, H = c.H, pad = 4;
  var good = pts.filter(function(p){ return p[1] != null && p[1] >= 0; });
  var top = o.max || (o.pct ? Math.max(5, niceTop(Math.max.apply(null, good.map(function(p){ return p[1]; }).concat([0])) * 1.2))
                            : niceTop(Math.max.apply(null, good.map(function(p){ return p[1]; }).concat([10])) * 1.2));
  var xs = function(t){ return pad + (t - from) / (to - from) * (W - pad * 2); }, ys = function(v){ return H - pad - Math.min(1, v / top) * (H - pad * 2); };
  g.strokeStyle = cssVar("--line"); g.lineWidth = 1;
  g.beginPath(); g.moveTo(pad, Math.round(H - pad) + .5); g.lineTo(W - pad, Math.round(H - pad) + .5); g.stroke();
  g.fillStyle = cssVar("--dim"); g.font = "600 10px " + cssVar("--font"); g.textAlign = "left";
  g.fillText(o.max ? "" : "up to " + top + (o.pct ? "%" : "ms"), pad, 11);
  if (!good.length){
    g.textAlign = "center"; g.fillText(o.empty || "Nothing yet", W / 2, H / 2 + 3);
    return;
  }
  if (o.lost) pts.forEach(function(p){ if (p[1] < 0){ g.fillStyle = cssVar("--bad"); g.globalAlpha = .5; g.fillRect(Math.round(xs(p[0])), pad, 1, H - pad * 2); g.globalAlpha = 1; } });
  if (o.fill){
    g.beginPath(); g.moveTo(xs(good[0][0]), H - pad);
    good.forEach(function(p){ g.lineTo(xs(p[0]), ys(p[1])); });
    g.lineTo(xs(good[good.length - 1][0]), H - pad); g.closePath();
    g.globalAlpha = .1; g.fillStyle = cssVar("--txt"); g.fill(); g.globalAlpha = 1;
  }
  g.lineWidth = 1.5; g.lineJoin = "round";
  for (var i = 1; i < good.length; i++){
    var a = good[i - 1], b = good[i];
    if (b[0] - a[0] > 30) continue;            /* a gap in the measuring is a gap in the line */
    g.strokeStyle = cssVarOf(o.kind(Math.max(a[1], b[1])));
    g.beginPath(); g.moveTo(xs(a[0]), ys(a[1])); g.lineTo(xs(b[0]), ys(b[1])); g.stroke();
  }
}
function cssVarOf(v){ var m = /var\((--[\w-]+)\)/.exec(v); return m ? cssVar(m[1]) : v; }
