/* ===========================================================================
   SPEED TEST
   One window, two halves. Test now: a one-shot test the person starts and
   watches to the end. Keep watching: a monitor that measures quietly, on
   almost nothing, from Start until Stop. The engine does the measuring
   (nitpick.py, SpeedTest and Monitor); this draws it. Every part has its
   place from the moment the window opens, so nothing moves when the test
   starts or the results land.
   =========================================================================== */
var SPD = {view:"test", secs:10, st:null, mon:null, poll:0, mpoll:0, span:10, range:null, stopping:false,
           hist:[], dial:{v:0, to:0, top:100, raf:0, kind:"down"}};
try { SPD.secs = +localStorage.getItem("nit.speedSecs") || 10; SPD.span = +localStorage.getItem("nit.monMins") || 10; } catch(e){}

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
/* What each activity needs, from published figures, so a rating is never made up:
   - gaming, video and calls start from Cloudflare's AIM scores above, which
     weigh latency, its rise under load, jitter and loss together;
   - video is capped by what a stream asks for: Netflix, 3 Mbps for SD, 5 for
     HD, 15 for 4K (help.netflix.com/node/306);
   - calls are capped by Zoom's limits: 150 ms latency, 40 ms jitter, 2% loss,
     and 3.0 Mbps each way for HD video (support.zoom.com, "Zoom system
     requirements: network bandwidth");
   - browsing needs 1 Mbps (FCC Broadband Speed Guide, fcc.gov) and a page
     waits on every round trip, so its latency is scored on AIM's bands too. */
var CAP = {great:4, good:3, average:2, poor:1, bad:0};
function capTo(g, c){ return GRADES[Math.min(CAP[g], c)]; }
function speedGrades(r){
  var lossP = r.loss >= 0 ? aim("loss", r.loss / 100) : 0;
  var busy = Math.max(r.pingDownMs, r.pingUpMs), rise = Math.max(0, busy - r.pingIdle);
  var lat = aim("lat", r.pingIdle), up = aim("rise", rise), jit = Math.max(r.jitterIdle, r.jitterLoaded || 0);
  var video = gradeOf(Math.max(0, lat + lossP + up + aim("down", r.downMbps * 1e6)), [15, 20, 40, 60]);
  video = capTo(video, r.downMbps < 3 ? 0 : r.downMbps < 5 ? 1 : r.downMbps < 15 ? 3 : 4);
  var calls = gradeOf(Math.max(0, lat + lossP + up + aim("jit", jit)), [5, 15, 25, 40]);
  calls = capTo(calls, busy > 300 || r.loss > 5 ? 0 : busy > 150 || jit > 40 || r.loss > 2 ? 1 : Math.min(r.downMbps, r.upMbps) < 3 ? 2 : 4);
  var browse = r.downMbps < 1 ? "bad" : gradeOf(Math.max(0, aim("lat", busy) + lossP + aim("down", r.downMbps * 1e6)), [0, 5, 15, 25]);
  return {
    browsing: browse,
    gaming:   gradeOf(Math.max(0, lat + lossP + up), [5, 15, 25, 30]),
    streaming:video,
    calls:    calls,
    rise: rise
  };
}
/* what each grade means for the thing the person is doing, not the number */
var GRADESAY = {
  browsing:{great:"Pages open the moment you click, even while something else downloads.",
          good:"Pages open quickly. A heavy site may take a beat when the line is busy.",
          average:"Fine for reading and mail. Pages wait a moment before they start to load.",
          poor:"Pages crawl, and stall whenever something else is using the line.",
          bad:"Too slow or too lossy for comfortable browsing."},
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
var ACTS = [["browsing", "Browsing"], ["gaming", "Gaming"], ["streaming", "Watching Video"], ["calls", "Video Calls"]];
/* a rating drawn as five steps, filled to its grade */
function meter5(g){ var n = g ? CAP[g] + 1 : 0, h = ""; for (var i = 0; i < 5; i++) h += '<i' + (i < n ? ' class="on"' : '') + '></i>'; return h; }
function gradeKind(g){ return g === "great" || g === "good" ? "ok" : g === "bad" ? "bad" : "warn"; }
/* the rise in ping under load, on AIM's bands: under 20 ms good, past 100
   ms bad for games; the ratio says how many times worse it gets */
function riseSay(rise, idle){
  var x = idle > 0 ? (idle + rise) / idle : 1, times = x >= 1.5 ? " Busy, your ping is " + (x >= 10 ? Math.round(x) : x.toFixed(1)) + " times what it is quiet." : "";
  if (rise < 20) return ["ok", "Yes. When someone else downloads, your game barely notices." + times];
  if (rise < 60) return ["warn", "Mostly. A big download elsewhere adds a little delay you might feel in fast games." + times];
  if (rise < 150) return ["warn", "Not really. When something else downloads, your ping climbs enough to lag." + times + " A router setting called Smart Queue (SQM) fixes this."];
  return ["bad", "No. Any download on your network makes games lag badly, whatever the download speed says." + times + " Turn on Smart Queue (SQM) in your router, or pause downloads while you play."];
}
function fmtMbps(v){ return v == null || v < 0 ? "—" : v >= 100 ? Math.round(v) : v.toFixed(1); }
function fmtMs(v){ return v == null || v < 0 ? "—" : Math.round(v); }
var PHASESAY = {latency:"Measuring your ping while the line is quiet", download:"Downloading as fast as the line allows", upload:"Uploading as fast as the line allows"};

function openSpeed(){
  speedBuild();
  showPanel("ovSpeed");
  speedView(SPD.view, true);
  speedPoll(); monPoll(); histFetch();
}
/* every test ever run, kept by the engine (nitpick.py, speed_keep) */
function histFetch(){
  return fetch("/speedhist.json?t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(h){
    SPD.hist = (h && h.tests) || [];
    if (SPD.st) speedPaint(SPD.st);
    histPaint();
  }).catch(function(){});
}
/* the best before a given test, so a result can beat it */
function bestBefore(t){
  var b = {down:0, up:0, downAt:0, upAt:0};
  SPD.hist.forEach(function(r){
    if (t && r.finished >= t) return;
    if (r.downMbps > b.down){ b.down = r.downMbps; b.downAt = r.finished; }
    if (r.upMbps > b.up){ b.up = r.upMbps; b.upAt = r.finished; }
  });
  return b;
}
function closeSpeed(){ hidePanel("ovSpeed"); clearTimeout(SPD.poll); clearTimeout(SPD.mpoll); }

function speedBuild(){
  var b = $("spTest");
  if (b.dataset.built) return;
  b.dataset.built = "1";
  b.innerHTML =
    /* the three numbers, and the control on the same line as them */
    '<div class="sptop"><div class="sphero">' +
      ['down', 'up', 'ping'].map(function(k){
        return '<div class="spnum" data-k="' + k + '"><span class="splab">' + {down:"Download", up:"Upload", ping:"Ping"}[k] + '</span>' +
          '<div class="spval"><b id="spv_' + k + '">—</b><i>' + (k === "ping" ? "ms" : "Mbps") + '</i></div>' +
          '<small id="sps_' + k + '">' + {down:"How fast things reach you", up:"How fast you send", ping:"With nothing else going on"}[k] + '</small>' +
          (k === "ping" ? '' : '<em class="spbest" id="spb_' + k + '" hidden></em>') + '</div>';
      }).join("") + '</div>' +
      '<div class="spctl"><div class="spdurrow"><span class="splab">How Long</span><div class="seg spdur" id="spDur">' +
        [[10, "10 s"], [20, "20 s"], [30, "30 s"], [60, "1 min"]].map(function(d){
          return '<button data-s="' + d[0] + '"' + (SPD.secs === d[0] ? ' class="on"' : '') + '>' + d[1] + '</button>';
        }).join("") + '</div></div>' +
        '<div class="spbtns"><button class="btn spsave" id="spSave" hidden>' + icon("download", 16) + 'Save Picture</button></div></div></div>' +
    /* the dial, with the one control under it, beside the whole test as a line */
    '<div class="spmid"><div class="spgauge"><div class="spdial"><canvas id="spDial"></canvas>' +
        '<div class="spdc"><span class="splab" id="spdLab">Ready</span><div class="spval"><b id="spdVal">—</b><i id="spdUnit">Mbps</i></div><small id="spdSub"></small></div></div>' +
        '<button class="btn primary spgo" id="spGo">Start Test</button></div>' +
      '<div class="spchart"><canvas id="spCanvas"></canvas>' +
      '<div class="spstate" id="spState"><div><b id="spPhase">Ready when you are.</b>' +
      '<span id="spSub">Uses Cloudflare\'s free speed test. Nothing else is sent anywhere.</span></div></div>' +
      '<div class="spbar"><i id="spBar"></i></div></div></div>' +
    /* what it means: what the line is good for, then whether it holds up */
    '<div class="splower">' +
      '<div class="spgrades">' + ACTS.map(function(a){
        return '<div class="spgrade" id="spg_' + a[0] + '"><span class="splab">' + a[1] + '</span>' +
          '<div class="spgr"><b>—</b><span class="sp5" aria-hidden="true">' + meter5(null) + '</span></div><p>Run the test to see what this line is good for.</p></div>';
      }).join("") + '</div>' +
      '<div class="spload"><span class="splab">Does It Hold Up When Something Else Downloads?</span>' +
        '<div class="sprows">' + [["idle", "Quiet"], ["down", "While Downloading"], ["up", "While Uploading"]].map(function(r){
          return '<div class="sprow" data-r="' + r[0] + '"><span>' + r[1] + '</span><div class="meter"><i></i></div><b>—</b></div>';
        }).join("") + '</div>' +
        '<p class="spsay" id="spSay">Nitpick compares your ping when the line is quiet with your ping while it is full, the delay a game feels when someone else downloads.</p>' +
        '<dl class="spfacts" id="spFacts">' +
          '<div><dt>Ping Varies By</dt><dd id="spf_jit">—</dd></div>' +
          '<div><dt>Packets Lost</dt><dd id="spf_loss">—</dd></div>' +
          '<div><dt>Sent Again While Full</dt><dd id="spf_res">—</dd></div>' +
          '<div><dt>Tested Against</dt><dd id="spf_srv">Cloudflare</dd></div></dl>' +
      '</div></div>';
  $("spDur").addEventListener("click", function(ev){
    var bt = ev.target.closest("button"); if (!bt || SPD.st && SPD.st.state === "running") return;
    SPD.secs = +bt.dataset.s; try { localStorage.setItem("nit.speedSecs", SPD.secs); } catch(e){}
    $("spDur").querySelectorAll("button").forEach(function(x){ x.classList.toggle("on", x === bt); });
  });
  $("spGo").addEventListener("click", function(){
    if (SPD.st && SPD.st.state === "running"){
      /* stopped means stopped: it says so at once, whatever the engine is still finishing */
      SPD.stopping = true;
      speedPaint({state:"idle", stopped:true});
      api("/speed", {action:"stop"}).then(function(s){ SPD.stopping = false; speedPaint(s); });
    } else api("/speed", {action:"start", seconds:SPD.secs}).then(function(s){ speedPaint(s); speedPoll(); });
  });
  $("spSave").addEventListener("click", function(){ saveMenu($("spSave"), function(){ return speedReport(); }); });

  var w = $("spWatch");
  w.innerHTML =
    '<div class="mhead"><div class="mtx"><b id="monTitle">Keep Watching Your Line Itself</b><small id="monSub">Measures once a second using about 25 kilobits a second each way, too little for any game to notice. Leave it on for hours.</small></div>' +
      '<div class="spbtns"><button class="btn spsave" id="monSave" hidden>' + icon("download", 16) + 'Save Picture</button>' +
      '<button class="btn primary" id="monStart">Start Watching</button><button class="btn" id="monStop">Stop</button></div></div>' +
    /* what this watches, and what makes it different from the watches on the board */
    '<dl class="mwhat">' +
      '<div><dt>What It Watches</dt><dd>Your connection as a whole, out to Cloudflare\'s nearest server. Your watches each ask one server whether it answers; this asks how good the line itself is for playing.</dd></div>' +
      '<div><dt>How</dt><dd>One small UDP packet a second, the kind a game sends, where your watches use ping. And every six seconds a tiny download and upload.</dd></div>' +
      '<div><dt>What Only This Tells You</dt><dd>Whether packets are lost on the way down or on the way up, and one score out of 100 for gaming, kept for four hours.</dd></div>' +
    '</dl>' +
    '<div class="mscore"><div class="mnow"><span class="splab">Quality For Gaming</span><div class="spval"><b id="monScore">—</b><i>of 100</i></div>' +
      '<p id="monSay">Press Start and the line fills in over the next minute.</p></div>' +
      '<div class="mbig"><canvas id="monScoreCv"></canvas><div class="mwait" id="monWait"></div></div></div>' +
    '<div class="mgrid">' + [["delay", "Delay", "ms"], ["jitter", "Varies By", "ms"], ["down", "Lost On The Way Down", "%"], ["up", "Lost On The Way Up", "%"]].map(function(m){
      return '<div class="mcell" data-m="' + m[0] + '"><div class="mct"><span class="splab">' + m[1] + '</span><b id="monv_' + m[0] + '">—<i>' + m[2] + '</i></b></div><canvas id="moncv_' + m[0] + '"></canvas></div>';
    }).join("") + '</div>' +
    '<div class="mzoom"><span class="splab">How Far Back</span><div class="range" id="monRange"></div></div>';
  /* how far back the charts go: the same slider as on a box, and the wheel over any chart */
  SPD.range = rangeSlider($("monRange"), SPD.span, function(m){
    SPD.span = m; try { localStorage.setItem("nit.monMins", Math.round(m * 100) / 100); } catch(e){}
    monPaint(SPD.mon);
  });
  w.querySelectorAll("canvas").forEach(function(cv){ cv.addEventListener("wheel", function(ev){ SPD.range.wheel(ev); }, {passive:false}); });
  $("monStart").addEventListener("click", function(){ monSet(true); });
  $("monStop").addEventListener("click", function(){ monSet(false); });
  $("monSave").addEventListener("click", function(){ var R = monReport(); saveMenu($("monSave"), function(){ return R; }); });
  /* the three halves: the test, the quiet watch, and every test kept */
  $("spViews").addEventListener("click", function(ev){ var bt = ev.target.closest("button"); if (bt) speedView(bt.dataset.v); });
  $("spHist").innerHTML = '<div class="hsum" id="hSum"></div><div class="hchart"><canvas id="hCv"></canvas><div class="hempty" id="hEmpty" hidden></div></div>' +
    '<div class="hlist" id="hList" data-fit></div>';
  $("hList").addEventListener("click", function(ev){
    var bt = ev.target.closest("[data-share]"); if (!bt) return;
    var r = SPD.hist.filter(function(x){ return String(x.finished) === bt.dataset.share; })[0];
    if (r) saveMenu(bt, function(){ return speedReport(histTest(r)); });
  });
  try { new ResizeObserver(function(){ whenSized("speed", function(){ speedPaint(SPD.st); monPaint(SPD.mon); histPaint(); }); }).observe($("spBody")); } catch(e){}
}
function monSet(on){
  if (SPD.mon && !!SPD.mon.on === on) return;
  sfx(on ? "toggle-on" : "toggle-off");
  if (SPD.mon){ SPD.mon.on = on; if (on) SPD.mon.since = Date.now() / 1000; monPaint(SPD.mon); }
  api("/monitor", {on:on}).then(function(){ monPoll(); paintMonDot(on); });
}
var SPVIEWS = {test:"spTest", watch:"spWatch", hist:"spHist"}, SPORDER = ["test", "watch", "hist"];
function speedView(v, instant){
  var was = SPD.view; SPD.view = v;
  $("spViews").querySelectorAll("button").forEach(function(b){ b.classList.toggle("on", b.dataset.v === v); });
  paintSpView();
  var out = $(SPVIEWS[was]), inn = $(SPVIEWS[v]);
  if (instant || was === v){ Object.keys(SPVIEWS).forEach(function(k){ $(SPVIEWS[k]).classList.toggle("on", k === v); }); }
  else {
    out._gone = function(){ if (SPVIEWS[SPD.view] !== out.id) out.classList.remove("on"); out.style.cssText = ""; };
    handoff(out, inn, SPORDER.indexOf(v) > SPORDER.indexOf(was) ? 1 : -1, "x", function(){ speedPaint(SPD.st); monPaint(SPD.mon); histPaint(); }, function(){ inn.classList.add("on"); }, true);
  }
  speedPaint(SPD.st); monPaint(SPD.mon); histPaint();
  if (v === "hist") histFetch();
}

function speedPoll(){
  clearTimeout(SPD.poll);
  if (topPanel() !== "ovSpeed") return;
  fetch("/speed.json?t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(s){
    var finishing = s.state === "done" && SPD.st && SPD.st.state === "running";
    if (!SPD.stopping) speedPaint(s);
    if (finishing) setTimeout(histFetch, 400);
    SPD.poll = setTimeout(speedPoll, s.state === "running" ? 250 : 1500);
  }).catch(function(){ SPD.poll = setTimeout(speedPoll, 2000); });
}
function speedPaint(s){
  if (!s || !$("spTest").dataset.built) return;
  SPD.st = s;
  var run = s.state === "running", done = s.state === "done";
  var last = function(a){ return a && a.length ? a[a.length - 1] : null; };
  var live = {down: done ? s.downMbps : run ? last(s.down) : null, up: done ? s.upMbps : run ? last(s.up) : null,
              ping: done ? s.pingIdle : run && s.idle && s.idle.length ? med(s.idle) : null};
  ["down", "up", "ping"].forEach(function(k){
    var v = live[k], el = $("spv_" + k), box = el.closest(".spnum");
    el.textContent = k === "ping" ? fmtMs(v) : fmtMbps(v);
    box.classList.toggle("now", run && (s.phase === (k === "ping" ? "latency" : k === "down" ? "download" : "upload")));
    box.classList.toggle("dim", v == null);
    el.style.color = k === "ping" && v != null ? msInk(v) : "";
  });
  $("spGo").textContent = run ? "Stop" : done ? "Test Again" : "Start Test";
  $("spGo").classList.toggle("primary", !run);
  $("spDur").classList.toggle("locked", run);
  $("spSave").hidden = !done;
  $("spBar").style.width = (run ? (s.progress || 0) * 100 : 0).toFixed(1) + "%";
  $("spState").classList.toggle("on", !done);
  $("spPhase").textContent = run ? (PHASESAY[s.phase] || "Starting") : s.state === "error" ? "The test did not finish." : s.stopped ? "Stopped." : done ? "" : "Ready when you are.";
  $("spSub").textContent = run ? "Part " + (["latency", "download", "upload"].indexOf(s.phase) + 1) + " of 3. Press Stop to end it now."
    : s.state === "error" ? s.error : s.stopped ? "Nothing was measured to the end, so there is nothing to grade. Start it again whenever you like."
    : "Uses Cloudflare's free speed test. Nothing else is sent anywhere.";
  speedChart(s);
  dialSet(s);
  var best = done ? bestBefore(s.finished) : bestBefore(0);
  ["down", "up"].forEach(function(k){
    var el = $("spb_" + k), mine = done ? s[k + "Mbps"] : null, b = best[k];
    if (done && mine > 0 && mine > b){ el.hidden = false; el.className = "spbest new"; el.innerHTML = icon("sparkle", 14) + (b ? "New best, past " + fmtMbps(b) : "Your first, so your best"); }
    else if (b){ el.hidden = false; el.className = "spbest"; el.textContent = "Your best " + fmtMbps(b) + " Mbps, " + dayShort(best[k + "At"]); }
    else el.hidden = true;
  });
  var rows = {idle: done ? s.pingIdle : run && s.idle && s.idle.length ? med(s.idle) : null,
              down: done ? s.pingDownMs : run && s.pingDown && s.pingDown.length ? med(s.pingDown) : null,
              up: done ? s.pingUpMs : run && s.pingUp && s.pingUp.length ? med(s.pingUp) : null};
  var top = Math.max(60, rows.idle || 0, rows.down || 0, rows.up || 0) * 1.1;
  $("spTest").querySelectorAll(".sprow").forEach(function(r){
    var v = rows[r.dataset.r], i = r.querySelector("i");
    i.style.width = v == null || v < 0 ? "0%" : Math.max(2, v / top * 100).toFixed(1) + "%";
    i.style.background = v == null ? "" : msFill(v);
    r.querySelector("b").textContent = v == null || v < 0 ? "—" : Math.round(v) + "ms";
  });
  if (done){
    var g = speedGrades(s), rs = riseSay(g.rise, s.pingIdle);
    ACTS.forEach(function(a){
      var k = a[0], el = $("spg_" + k), gr = g[k];
      el.className = "spgrade k-" + gradeKind(gr);
      el.querySelector("b").textContent = GRADEWORD[gr];
      el.querySelector(".sp5").innerHTML = meter5(gr);
      el.querySelector("p").textContent = GRADESAY[k][gr];
    });
    var say = $("spSay"); say.className = "spsay " + rs[0]; say.textContent = rs[1];
    $("spf_jit").textContent = Math.round(s.jitterIdle) + "ms quiet, " + Math.round(s.jitterLoaded) + "ms busy";
    $("spf_loss").textContent = s.loss < 0 ? "not measured" : (s.loss === 0 ? "none" : s.loss + "%") + " of " + s.lossSent;
    $("spf_res").textContent = (s.resentDown >= 0 ? s.resentDown.toFixed(1) + "%" : "—") + " down · " + (s.resentUp >= 0 ? s.resentUp.toFixed(1) + "%" : "—") + " up";
    $("spf_srv").textContent = "Cloudflare" + (s.city ? ", " + s.city : "") + (s.colo ? " (" + s.colo + ")" : "");
  } else if (s.started !== SPD.shownFor || !run){
    SPD.shownFor = s.started;
    ACTS.forEach(function(a){
      var el = $("spg_" + a[0]); el.className = "spgrade"; el.querySelector("b").textContent = "—"; el.querySelector(".sp5").innerHTML = meter5(null);
      el.querySelector("p").textContent = run ? "Working it out from the test." : "Run the test to see what this line is good for.";
    });
    $("spSay").className = "spsay";
    $("spSay").textContent = run ? "Watching what your ping does while the line fills up." : "Nitpick compares your ping when the line is quiet with your ping while it is full, the delay a game feels when someone else downloads.";
    ["jit", "loss", "res"].forEach(function(k){ $("spf_" + k).textContent = "—"; });
  }
}
/* ---- the dial ----
   A live gauge while a real test runs, the way a speed test site has one, in
   this product's own drawing. Its scale ends at the first round number past
   this line's best and is spread like a square root, so a line of 80 Mbps
   fills most of a dial to 100 and the needle visibly moves. It comes to rest
   on the download when the test ends, and stays there. */
var DIALTOPS = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
function dialTop(peak){ for (var i = 0; i < DIALTOPS.length; i++) if (DIALTOPS[i] >= peak * 1.02) return DIALTOPS[i]; return 10000; }
/* marks that are round numbers on every scale */
function dialTicks(top){ var m = String(top).charAt(0); return m === "1" ? [0, .1, .25, .5, 1] : m === "2" ? [0, .1, .2, .4, 1] : [0, .1, .2, .5, 1]; }
function dialFrac(v, top){ return Math.sqrt(Math.max(0, Math.min(v, top)) / top); }
function dialSet(s){
  var d = SPD.dial, run = s.state === "running", done = s.state === "done", last = function(a){ return a && a.length ? a[a.length - 1] : 0; };
  var b = bestBefore(0), peak = Math.max(b.down, b.up, run || done ? Math.max.apply(null, (s.down || []).concat(s.up || [], [0])) : 0, 20);
  var top = dialTop(peak);
  if (!run || top > d.top) d.top = top;
  var lab = "Ready", val = "—", unit = "Mbps", sub = "";
  if (run && s.phase === "latency"){ d.to = 0; d.kind = "down"; lab = "Ping, Quiet"; unit = "ms"; val = s.idle && s.idle.length ? fmtMs(med(s.idle)) : "—"; sub = "Then download, then upload"; }
  else if (run){ d.kind = s.phase === "upload" ? "up" : "down"; d.to = last(d.kind === "up" ? s.up : s.down); lab = d.kind === "up" ? "Uploading" : "Downloading"; val = fmtMbps(d.to); }
  else if (done){ d.kind = "down"; d.to = s.downMbps; lab = "Download"; val = fmtMbps(s.downMbps); sub = "Upload " + fmtMbps(s.upMbps) + " Mbps"; }
  else d.to = 0;
  $("spdLab").textContent = lab; $("spdVal").textContent = val; $("spdUnit").textContent = unit; $("spdSub").textContent = sub;
  $("spTest").querySelector(".spgauge").dataset.k = d.kind;
  dialRun();
}
function dialRun(){
  var d = SPD.dial;
  if (d.raf) return;
  var step = function(){
    var gap = d.to - d.v;
    d.v = MO.still() || Math.abs(gap) < d.top / 2000 ? d.to : d.v + gap * .18;
    dialDraw();
    d.raf = d.v === d.to ? 0 : requestAnimationFrame(step);
  };
  d.raf = requestAnimationFrame(step);
}
function dialDraw(){
  var cv = $("spDial"), c = canvasFor(cv); if (!c) return;
  var g = c.g, W = c.W, H = c.H, d = SPD.dial, SK = skinChart(), st = getComputedStyle($("spTest").querySelector(".spgauge"));
  var col = {track:st.getPropertyValue("--dial-track").trim(), arc:st.getPropertyValue(d.kind === "up" ? "--dial-up" : "--dial-down").trim(),
             needle:st.getPropertyValue("--dial-needle").trim(), dim:cssVar("--dim")};
  var R = Math.min(W / 2, H / 1.72) - 6, cx = W / 2, cy = R + 6, w = Math.max(6, R * .085);
  var a0 = Math.PI * 3 / 4, sweep = Math.PI * 3 / 2, ang = function(f){ return a0 + sweep * f; };
  g.lineCap = SK.lnc === "butt" ? "butt" : "round";
  g.lineWidth = w; g.strokeStyle = col.track;
  g.beginPath(); g.arc(cx, cy, R - w / 2, ang(0), ang(1)); g.stroke();
  var f = dialFrac(d.v, d.top);
  if (f > 0.002){
    if (SK.glow){ g.shadowBlur = SK.glow * 3; g.shadowColor = col.arc; }
    g.strokeStyle = col.arc; g.beginPath(); g.arc(cx, cy, R - w / 2, ang(0), ang(f)); g.stroke();
    g.shadowBlur = 0;
  }
  g.font = "600 10px " + cssVar("--font"); g.fillStyle = col.dim; g.textAlign = "center"; g.textBaseline = "middle";
  dialTicks(d.top).forEach(function(t, i){
    var v = d.top * t, a = ang(dialFrac(v, d.top)), r1 = R - w - 4, r2 = R - w - 9;
    g.strokeStyle = col.dim; g.lineWidth = 1; g.beginPath();
    g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); g.stroke();
    /* a skin with a smaller dial leaves the mark at the top, nearest its caption, unnumbered */
    if (!(SK.sparse && i === 2)) g.fillText(v >= 1000 ? v / 1000 + "k" : String(v), cx + Math.cos(a) * (r2 - 12), cy + Math.sin(a) * (r2 - 10));
  });
  /* the needle points from just inside the marks to the scale, so the figure in the middle stays clear */
  var a = ang(f), tip = R - w - 2, tail = R * .62;
  g.strokeStyle = col.needle; g.lineWidth = 3; g.lineCap = "round";
  if (SK.glow){ g.shadowBlur = SK.glow * 2; g.shadowColor = col.needle; }
  g.beginPath(); g.moveTo(cx + Math.cos(a) * tail, cy + Math.sin(a) * tail); g.lineTo(cx + Math.cos(a) * tip, cy + Math.sin(a) * tip); g.stroke();
  g.shadowBlur = 0;
  var dc = $("spTest").querySelector(".spdc"); dc.style.top = Math.round(cy - dc.offsetHeight / 2 - R * .08) + "px";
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
  var cv = $("spCanvas"), c = canvasFor(cv); if (!c) return;
  var empty = s.state !== "done" && s.state !== "running";
  drawSpeed(c.g, s, {txt:cssVar("--txt"), mute:cssVar("--mute"), dim:cssVar("--dim"), line:cssVar("--line"), font:cssVar("--font"), skin:true}, 0, 0, c.W, c.H, empty);
  /* the readings under the pointer: the quiet pings, then each quarter second of download and upload */
  var pad = {l:8, r:56, t:24, b:12}, iw = c.W - pad.l - pad.r, ih = c.H - pad.t - pad.b;
  var down = empty ? [] : s.down || [], up = empty ? [] : s.up || [], idle = empty ? [] : s.idle || [];
  var top = niceTop(Math.max(10, Math.max.apply(null, down.concat(up, [0])) * 1.1)), pmax = Math.max(60, Math.max.apply(null, idle.concat([0])) * 1.2);
  cv._find = function(x){
    var f = (x - pad.l) / iw;
    var part = function(vals, from, to, secs, unit, col, word){
      if (!vals.length) return null;
      var n = Math.max(vals.length, Math.round((secs || 0) * 4)), i = Math.round((f - from) / (to - from) * n - 0.5);
      i = Math.max(0, Math.min(vals.length - 1, i));
      var v = vals[i];
      return {x:pad.l + (from + (to - from) * (i + 0.5) / n) * iw, y:pad.t + ih - Math.min(1, v / top) * ih,
              v:fmtMbps(v) + " " + unit, t:word + ", " + ((i + 1) / 4).toFixed(2).replace(/\.?0+$/, "") + " s in", k:col};
    };
    if (f < 0.12){
      if (!idle.length) return null;
      var j = Math.max(0, Math.min(idle.length - 1, Math.round(f / 0.12 * 20 - 0.5))), p = idle[j];
      return {x:pad.l + (0.12 * (j + 0.5) / 20) * iw, y:pad.t + ih - p / pmax * ih, v:fmtMs(p) + " ms", t:"ping " + (j + 1) + " of 20, quiet", k:cssVarOf(msFill(p))};
    }
    return f < 0.56 ? part(down, 0.12, 0.56, s.downloadSecs, "Mbps", cssVar("--txt"), "download") : part(up, 0.56, 1, s.uploadSecs, "Mbps", cssVar("--mute"), "upload");
  };
  chartHover(cv); chartFresh(cv);
}
/* drawn the same on screen and in a saved picture; col holds the colours */
function drawSpeed(g, s, col, x0, y0, W, H, empty){
  var pad = {l:8, r:56, t:24, b:12}, iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  var down = empty ? [] : s.down || [], up = empty ? [] : s.up || [];
  var top = niceTop(Math.max(10, Math.max.apply(null, down.concat(up, [0])) * 1.1));
  g.save(); g.translate(x0, y0);
  g.font = "600 10px " + col.font; g.lineWidth = 1; g.textBaseline = "alphabetic";
  var parts = [["QUIET", 0, 0.12], ["DOWNLOAD", 0.12, 0.56], ["UPLOAD", 0.56, 1]];
  parts.forEach(function(p, i){
    var x = pad.l + p[1] * iw, active = s.state === "running" && s.phase === ["latency", "download", "upload"][i];
    g.fillStyle = active ? col.txt : col.dim; g.textAlign = "left"; g.fillText(p[0], x + 2, 14);
    if (i){ g.strokeStyle = col.line; g.beginPath(); g.moveTo(Math.round(x) + .5, pad.t); g.lineTo(Math.round(x) + .5, H - pad.b); g.stroke(); }
  });
  for (var k = 0; k <= 2; k++){
    var y = Math.round(pad.t + ih - ih * k / 2) + .5;
    g.strokeStyle = col.line; g.beginPath(); g.moveTo(pad.l, y); g.lineTo(W - pad.r, y); g.stroke();
    g.fillStyle = col.dim; g.textAlign = "left"; g.fillText(Math.round(top * k / 2) + (k === 2 ? " Mbps" : ""), W - pad.r + 6, y + 3);
  }
  var draw = function(vals, from, to, c, secs){
    if (!vals.length) return;
    var span = to - from, n = Math.max(vals.length, Math.round((secs || 0) * 4));
    var xs = function(i){ return pad.l + (from + span * (i + 0.5) / n) * iw; }, ys = function(v){ return pad.t + ih - Math.min(1, v / top) * ih; };
    g.beginPath(); g.moveTo(xs(0), pad.t + ih);
    vals.forEach(function(v, i){ g.lineTo(xs(i), ys(v)); });
    g.lineTo(xs(vals.length - 1), pad.t + ih); g.closePath();
    g.globalAlpha = .08; g.fillStyle = c; g.fill(); g.globalAlpha = 1;
    g.beginPath(); vals.forEach(function(v, i){ if (i) g.lineTo(xs(i), ys(v)); else g.moveTo(xs(i), ys(v)); });
    /* on screen, the skin's own line: its weight, and its glow where it has one; a saved report keeps the plain one */
    var SK = col.skin ? skinChart() : {lnw:1.75, lnj:"round", lnc:"butt", glow:0};
    g.strokeStyle = c; g.lineWidth = Math.max(1.75, SK.lnw); g.lineJoin = SK.lnj; g.lineCap = SK.lnc;
    if (SK.glow){ g.shadowBlur = SK.glow * 2; g.shadowColor = c; }
    g.stroke(); g.lineWidth = 1; g.shadowBlur = 0; g.shadowColor = "transparent";
  };
  draw(down, 0.12, 0.56, col.txt, s.downloadSecs);
  draw(up, 0.56, 1, col.mute, s.uploadSecs);
  var idle = empty ? [] : s.idle || [], pmax = Math.max(60, Math.max.apply(null, idle.concat([0])) * 1.2);
  idle.forEach(function(v, i){
    g.fillStyle = cssVarOf(msFill(v));
    g.beginPath(); g.arc(pad.l + (0.12 * (i + 0.5) / 20) * iw, pad.t + ih - v / pmax * ih, 2, 0, 7); g.fill();
  });
  if (s.state === "running"){
    var px = Math.round(pad.l + (s.progress || 0) * iw) + .5;
    g.strokeStyle = col.mute; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(px, pad.t); g.lineTo(px, H - pad.b); g.stroke(); g.setLineDash([]);
  }
  g.restore();
}
/* the finished test as a file that explains itself */
function speedReport(t){
  var s = t || SPD.st; if (!s || s.state !== "done") return null;
  var g = speedGrades(s), end = new Date(s.finished * 1000), start = new Date(s.started * 1000), lk = (lastData && lastData.link) || {};
  return {name:"speed test", end:end,
    title:"Speed Test From This PC",
    period:"Tested against Cloudflare" + (s.city ? ", " + s.city : "") + ", from " + clockS(start) + " to " + clockS(end) + " on " + dayWords(end) + " (" + zoneWords(end) + "), for " + s.seconds + " seconds.",
    verdict:"Download " + fmtMbps(s.downMbps) + " Mbps, upload " + fmtMbps(s.upMbps) + " Mbps, ping " + fmtMs(s.pingIdle) + " ms with nothing else going on. " +
            "Browsing: " + GRADEWORD[g.browsing] + ". Gaming: " + GRADEWORD[g.gaming] + ". Video: " + GRADEWORD[g.streaming] + ". Calls: " + GRADEWORD[g.calls] + ". " + riseSay(g.rise, s.pingIdle)[1],
    draw:function(gg, C, x0, y0, w, h){
      gg.fillStyle = C.bg.css; gg.fillRect(x0, y0, w, h);
      drawSpeed(gg, s, {txt:C.ink.css, mute:C.mute.css, dim:C.dim.css, line:C.line.css, font:"Saira, Figtree, sans-serif"}, x0, y0, w, h, false);
    },
    stats:[["Download", fmtMbps(s.downMbps) + " Mbps"], ["Upload", fmtMbps(s.upMbps) + " Mbps"], ["Ping, quiet", fmtMs(s.pingIdle) + " ms"],
           ["Ping, downloading", fmtMs(s.pingDownMs) + " ms"], ["Ping, uploading", fmtMs(s.pingUpMs) + " ms"], ["Packets lost", s.loss < 0 ? "-" : s.loss + "%"]],
    read:"How to read this: the bright line is the download speed and the dimmer one the upload, in megabits a second (Mbps); higher is better. " +
         "The dots at the left are the ping while the line was quiet. Ping is how long a small message takes to go and come back, in milliseconds (ms): " +
         "under 60 ms is great for online games. If the ping climbs a lot while downloading or uploading, the line is fine on its own but lags when it is busy.",
    foot:"Connection: " + (lk.type ? lk.type + (lk.speed ? ", link " + lk.speed : "") : "not known") + ".   Nitpick " + (UPD && UPD.version ? UPD.version : "") + ", helpfool.dev/nitpick.   Saved " + new Date().toLocaleString("en-GB") + "."};
}

/* ---- every test, kept ----
   What one result cannot say: whether the line is getting slower, how far a
   good day is from a bad one, and when it was at its best. The tests across
   time, then each one, newest first, any of them saved as a picture. */
function histTest(r){ var t = Object.assign({state:"done", seconds:r.seconds, started:r.finished - (r.seconds || 10)}, r); t.down = r.down || []; t.up = r.up || []; t.idle = r.idle || []; return t; }
function dayShort(t){ return t ? new Date(t * 1000).toLocaleDateString([], {day:"numeric", month:"short"}) : ""; }
function histPaint(){
  if (!$("hSum") || SPD.view !== "hist") return;
  var h = SPD.hist.slice().sort(function(a, b){ return a.finished - b.finished; }), n = h.length;
  $("hEmpty").hidden = n > 0;
  if (!n){
    $("hEmpty").innerHTML = '<b>No tests yet</b><span>Run one from Test Now and it lands here. Every test is kept, for good, on this PC.</span>';
    $("hSum").innerHTML = ""; $("hList").innerHTML = "";
    var c0 = canvasFor($("hCv")); return;
  }
  var b = bestBefore(0), mid = function(a){ return a.length ? med(a) : null; };
  var half = Math.max(1, Math.floor(n / 2)), early = h.slice(0, half), late = h.slice(n - half);
  var dE = mid(early.map(function(r){ return r.downMbps; })), dL = mid(late.map(function(r){ return r.downMbps; }));
  var ch = n >= 4 && dE ? (dL - dE) / dE : 0;
  var trend = n < 4 ? ["", "A trend needs a few more tests."] : ch <= -0.15 ? ["bad", "Slower than it was: your recent tests download " + Math.round(-ch * 100) + "% less than your earlier ones."]
    : ch >= 0.15 ? ["ok", "Faster than it was: up " + Math.round(ch * 100) + "% on your earlier tests."] : ["ok", "Steady: your recent tests match your earlier ones."];
  var busy = mid(late.map(function(r){ return Math.max(r.pingDownMs || 0, r.pingUpMs || 0); })), quiet = mid(late.map(function(r){ return r.pingIdle; }));
  $("hSum").innerHTML =
    '<div class="htile"><span class="splab">Tests Kept</span><b>' + n + '</b><small>Since ' + dayShort(h[0].finished) + '</small></div>' +
    '<div class="htile"><span class="splab">Best Download</span><b>' + fmtMbps(b.down) + '<i>Mbps</i></b><small>' + dayShort(b.downAt) + '</small></div>' +
    '<div class="htile"><span class="splab">Best Upload</span><b>' + fmtMbps(b.up) + '<i>Mbps</i></b><small>' + dayShort(b.upAt) + '</small></div>' +
    '<div class="htile"><span class="splab">Ping, Quiet To Busy</span><b>' + fmtMs(quiet) + '<i>→</i>' + fmtMs(busy) + '<i>ms</i></b><small>Typical, lately</small></div>' +
    '<p class="htrend ' + trend[0] + '">' + trend[1] + '</p>';
  histChart(h);
  $("hList").innerHTML = '<div class="hrow hhead"><span>When</span><span>Download</span><span>Upload</span><span>Ping Quiet → Busy</span><span>Gaming</span><span>Server</span><span></span></div>' +
    h.slice().reverse().map(function(r){
      var g = speedGrades(r), bd = r.downMbps >= b.down && b.down > 0, bu = r.upMbps >= b.up && b.up > 0;
      return '<div class="hrow"><span>' + new Date(r.finished * 1000).toLocaleString([], {day:"numeric", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit"}) + '</span>' +
        '<span><b>' + fmtMbps(r.downMbps) + '</b> Mbps' + (bd ? ' <em class="hbest">Best</em>' : '') + '</span>' +
        '<span><b>' + fmtMbps(r.upMbps) + '</b> Mbps' + (bu ? ' <em class="hbest">Best</em>' : '') + '</span>' +
        '<span><b style="color:' + msInk(r.pingIdle) + '">' + fmtMs(r.pingIdle) + '</b> → <b style="color:' + msInk(Math.max(r.pingDownMs, r.pingUpMs)) + '">' + fmtMs(Math.max(r.pingDownMs, r.pingUpMs)) + '</b> ms</span>' +
        '<span class="hgr k-' + gradeKind(g.gaming) + '">' + GRADEWORD[g.gaming] + '</span>' +
        '<span class="hsrv">' + esc(r.city || r.colo || "Cloudflare") + '</span>' +
        '<button class="minibtn" data-share="' + r.finished + '" title="Save this result as a picture or a PDF">' + icon("download", 14) + 'Save</button></div>';
    }).join("");
  fitScroll && fitScroll($("hList"));
}
/* each test a mark, download bright and upload dim, joined in time order */
function histChart(h){
  var cv = $("hCv"), c = canvasFor(cv); if (!c) return;
  var g = c.g, W = c.W, H = c.H, pad = {l:8, r:56, t:20, b:22}, iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  var t0 = h[0].finished, t1 = h[h.length - 1].finished, span = Math.max(1, t1 - t0);
  var top = niceTop(Math.max(10, Math.max.apply(null, h.map(function(r){ return Math.max(r.downMbps, r.upMbps); }))) * 1.1);
  var xs = function(t){ return pad.l + (h.length === 1 ? iw / 2 : (t - t0) / span * iw); }, ys = function(v){ return pad.t + ih - Math.min(1, v / top) * ih; };
  g.font = "600 10px " + cssVar("--font"); g.lineWidth = 1;
  for (var k = 0; k <= 2; k++){
    var y = Math.round(pad.t + ih - ih * k / 2) + .5;
    g.strokeStyle = cssVar("--line"); g.beginPath(); g.moveTo(pad.l, y); g.lineTo(W - pad.r, y); g.stroke();
    g.fillStyle = cssVar("--dim"); g.textAlign = "left"; g.fillText(Math.round(top * k / 2) + (k === 2 ? " Mbps" : ""), W - pad.r + 6, y + 3);
  }
  g.textAlign = "left"; g.fillText(dayShort(t0), pad.l, H - 6);
  if (h.length > 1){ g.textAlign = "right"; g.fillText(dayShort(t1), W - pad.r, H - 6); }
  var SK = skinChart();
  g.textAlign = "left"; g.fillStyle = cssVar("--txt"); g.fillText("DOWNLOAD", pad.l + 4, 12);
  g.fillStyle = cssVar("--mute"); g.fillText("UPLOAD", pad.l + 4 + g.measureText("DOWNLOAD").width + 16, 12);
  [["downMbps", cssVar("--txt")], ["upMbps", cssVar("--mute")]].forEach(function(s){
    g.strokeStyle = s[1]; g.fillStyle = s[1]; g.lineWidth = Math.max(1.5, SK.lnw); g.lineJoin = "round";
    if (SK.glow){ g.shadowBlur = SK.glow * 2; g.shadowColor = s[1]; }
    g.beginPath(); h.forEach(function(r, i){ if (i) g.lineTo(xs(r.finished), ys(r[s[0]])); else g.moveTo(xs(r.finished), ys(r[s[0]])); }); g.stroke();
    h.forEach(function(r){ g.beginPath(); g.arc(xs(r.finished), ys(r[s[0]]), 3, 0, 7); g.fill(); });
    g.shadowBlur = 0;
  });
  cv._find = function(x){
    var best = h[0]; h.forEach(function(r){ if (Math.abs(xs(r.finished) - x) < Math.abs(xs(best.finished) - x)) best = r; });
    return {x:xs(best.finished), y:ys(best.downMbps), v:fmtMbps(best.downMbps) + " / " + fmtMbps(best.upMbps) + " Mbps", t:new Date(best.finished * 1000).toLocaleString([], {day:"numeric", month:"short", hour:"2-digit", minute:"2-digit"}), k:cssVar("--txt")};
  };
  chartHover(cv); chartFresh(cv);
}

/* ---- the quiet monitor ---- */
function monPoll(){
  clearTimeout(SPD.mpoll);
  fetch("/monitor.json?t=" + Date.now(), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(m){
    SPD.mon = m; paintMonDot(m.on);
    if (topPanel() === "ovSpeed") monPaint(m);
    if (topPanel() === "ovSpeed" && SPD.view === "watch") SPD.mpoll = setTimeout(monPoll, 1000);
    else if (topPanel() === "ovSpeed") SPD.mpoll = setTimeout(monPoll, 5000);
  }).catch(function(){});
}
/* Keep watching is on: a small signal that keeps sending out its waves, on
   Speed test in the sidebar and in front of Keep watching in the panel,
   which opens on the other tab */
/* each wave is an element of its own, so its fade runs on the compositor and
   never repaints what it sits on */
function monIcon(){
  var svg = function(cls, body){ return '<svg class="' + cls + '" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' + body + '</svg>'; };
  return '<span class="mon" role="img" aria-label="Keep watching is on" title="Keep watching is on: your line is being watched right now">' +
    svg("m0", '<circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/>') +
    svg("m1", '<path d="M8.6 8.6a4.8 4.8 0 0 0 0 6.8M15.4 8.6a4.8 4.8 0 0 1 0 6.8"/>') +
    svg("m2", '<path d="M5.5 5.5a9.2 9.2 0 0 0 0 13M18.5 5.5a9.2 9.2 0 0 1 0 13"/>') + '</span>';
}
function paintMonDot(on){
  SPD.live = !!on;
  /* on the sidebar it leads Speed Test's name, and folded it is a live dot on the icon */
  var b = document.querySelector('.ri[data-a="speed"]');
  if (b){
    var d = b.querySelector(".monwatch"), t = b.querySelector(".rt b");
    if (on && !d){ d = document.createElement("i"); d.className = "monwatch"; d.innerHTML = monIcon(); t.insertBefore(d, t.firstChild); }
    else if (!on && d) d.remove();
    b.classList.toggle("watching", !!on);
  }
  paintSpView();
}
function paintSpView(){
  var v = $("spViews") && $("spViews").querySelector('[data-v="watch"]'); if (!v) return;
  v.innerHTML = (SPD.live ? monIcon() : '') + "Keep Watching";
}
function scoreWord(v){ return v >= 75 ? "great" : v >= 62.5 ? "good" : v >= 37.5 ? "average" : v >= 12.5 ? "poor" : "bad"; }
/* the readings in the range showing: one a second for the last ten minutes, then one per ten seconds */
function monSeries(m, f){
  var now = Date.now() / 1000, from = now - SPD.span * 60;
  if (f === "delay" && SPD.span <= 10) return (m.raw || []).filter(function(p){ return p[0] >= from; }).map(function(p){ return [p[0], p[1]]; });
  return (m.buckets || []).filter(function(b){ return b.t >= from; }).map(function(b){ return [b.t + 5, b[f]]; });
}
function monPaint(m){
  if (!m || !$("monStart")) return;
  var on = !!m.on, n = m.now || {}, has = (m.raw || []).length > 0;
  $("monStart").disabled = on; $("monStop").disabled = !on;
  $("monStart").textContent = on ? "Watching" : "Start watching";
  $("monStart").classList.toggle("primary", !on);
  $("monSave").hidden = on || !has;
  if (on && m.since){
    var mins = Math.round((Date.now() / 1000 - m.since) / 60);
    $("monSub").textContent = "Watching for " + (mins < 60 ? mins + " min" : Math.floor(mins / 60) + "h " + (mins % 60) + "m") +
      ", on about 25 kilobits a second each way. Too little for any game to notice.";
  } else $("monSub").textContent = has ? "Stopped. What it saw is kept below until Nitpick closes; save a picture of it if you want to keep it."
    : "Measures once a second using about 25 kilobits a second each way, too little for any game to notice. Leave it on for hours.";
  var sc = n.score, filling = on && (sc == null || sc < 0);
  $("monScore").textContent = sc == null || sc < 0 ? "—" : sc;
  $("monScore").style.color = sc == null || sc < 0 ? "" : kindColor(gradeKind(scoreWord(sc)));
  $("monSay").textContent = sc == null || sc < 0 ? (on ? "The first minute is filling in." : "Press Start and the line fills in over the next minute.")
    : GRADEWORD[scoreWord(sc)] + ". " + GRADESAY.gaming[scoreWord(sc)];
  /* the first minute: something is on its way, and says so */
  var wait = $("monWait");
  wait.classList.toggle("on", filling);
  if (filling && !wait.firstChild) wait.innerHTML = '<span>Listening to your line</span>';
  if (!filling && wait.firstChild) wait.innerHTML = "";
  var put = function(k, v, unit){ var b = $("monv_" + k); b.firstChild.textContent = v == null || v < 0 ? "—" : (unit === "%" ? (v === 0 ? "0" : v.toFixed(v < 1 ? 2 : 1)) : Math.round(v)); };
  put("delay", n.delay); put("jitter", n.jitter); put("down", n.down, "%"); put("up", m.win ? n.up : -1, "%");
  var now = Date.now() / 1000, from = now - SPD.span * 60;
  monLine($("monScoreCv"), monSeries(m, "score"), from, now, {max:100, fill:true, kind:function(v){ return kindFill(gradeKind(scoreWord(v))); }});
  monLine($("moncv_delay"), monSeries(m, "delay"), from, now, {kind:msFill, lost:true});
  monLine($("moncv_jitter"), monSeries(m, "jitter"), from, now, {kind:function(v){ return v < 20 ? "var(--fast)" : v < 50 ? "var(--slow)" : "var(--bad)"; }});
  monLine($("moncv_down"), monSeries(m, "down"), from, now, {pct:true, kind:function(v){ return v < 1 ? "var(--fast)" : v < 5 ? "var(--slow)" : "var(--bad)"; }});
  monLine($("moncv_up"), m.win ? monSeries(m, "up") : [], from, now, {pct:true, empty:m.win ? "" : "Windows only", kind:function(v){ return v < 1 ? "var(--fast)" : v < 5 ? "var(--slow)" : "var(--bad)"; }});
}
function monLine(cv, pts, from, to, o){
  var c = canvasFor(cv); if (!c) return;
  drawMon(c.g, pts, from, to, o, 0, 0, c.W, c.H, null);
  /* the reading nearest the pointer, by its own time */
  var pad = 4, W = c.W, H = c.H, good = pts.filter(function(p){ return p[1] != null; });
  var vals = good.filter(function(p){ return p[1] >= 0; }).map(function(p){ return p[1]; });
  var top = o.max || (o.pct ? Math.max(5, niceTop(Math.max.apply(null, vals.concat([0])) * 1.2)) : niceTop(Math.max.apply(null, vals.concat([10])) * 1.2));
  cv._find = !good.length ? null : function(x){
    var t = from + (x - pad) / (W - pad * 2) * (to - from), best = good[0];
    good.forEach(function(p){ if (Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p; });
    var v = best[1], lost = v < 0;
    return {x:pad + (best[0] - from) / (to - from) * (W - pad * 2), y:lost ? H / 2 : H - pad - Math.min(1, v / top) * (H - pad * 2),
            v:lost ? "No answer" : o.max ? Math.round(v) + " of 100" : o.pct ? (v === 0 ? "0" : v.toFixed(v < 1 ? 2 : 1)) + "%" : Math.round(v) + " ms",
            t:clockAt(best[0] * 1000), k:lost ? cssVar("--bad") : cssVarOf(o.kind(v))};
  };
  chartHover(cv); chartFresh(cv);
}
/* drawn the same on screen and in a saved picture; col overrides the colours */
function drawMon(g, pts, from, to, o, x0, y0, W, H, col){
  var pad = 4, ink = function(v){ return col ? col.kind(v) : cssVarOf(o.kind(v)); };
  var good = pts.filter(function(p){ return p[1] != null && p[1] >= 0; });
  var top = o.max || (o.pct ? Math.max(5, niceTop(Math.max.apply(null, good.map(function(p){ return p[1]; }).concat([0])) * 1.2))
                            : niceTop(Math.max.apply(null, good.map(function(p){ return p[1]; }).concat([10])) * 1.2));
  var xs = function(t){ return x0 + pad + (t - from) / (to - from) * (W - pad * 2); }, ys = function(v){ return y0 + H - pad - Math.min(1, v / top) * (H - pad * 2); };
  g.strokeStyle = col ? col.line : cssVar("--line"); g.lineWidth = 1;
  g.beginPath(); g.moveTo(x0 + pad, Math.round(y0 + H - pad) + .5); g.lineTo(x0 + W - pad, Math.round(y0 + H - pad) + .5); g.stroke();
  g.fillStyle = col ? col.dim : cssVar("--dim"); g.font = "600 10px " + (col ? col.font : cssVar("--font")); g.textAlign = "left";
  g.fillText(o.max ? "" : "up to " + top + (o.pct ? "%" : "ms"), x0 + pad, y0 + 11);
  if (!good.length){
    g.textAlign = "center"; g.fillText(o.empty || "Nothing yet", x0 + W / 2, y0 + H / 2 + 3);
    return;
  }
  if (o.lost) pts.forEach(function(p){ if (p[1] < 0){ g.fillStyle = col ? col.bad : cssVar("--bad"); g.globalAlpha = .5; g.fillRect(Math.round(xs(p[0])), y0 + pad, 1, H - pad * 2); g.globalAlpha = 1; } });
  if (o.fill){
    g.beginPath(); g.moveTo(xs(good[0][0]), y0 + H - pad);
    good.forEach(function(p){ g.lineTo(xs(p[0]), ys(p[1])); });
    g.lineTo(xs(good[good.length - 1][0]), y0 + H - pad); g.closePath();
    g.globalAlpha = .1; g.fillStyle = col ? col.ink : cssVar("--txt"); g.fill(); g.globalAlpha = 1;
  }
  g.lineWidth = 1.5; g.lineJoin = "round";
  for (var i = 1; i < good.length; i++){
    var a = good[i - 1], b = good[i];
    if (b[0] - a[0] > 30) continue;            /* a gap in the measuring is a gap in the line */
    g.strokeStyle = ink(Math.max(a[1], b[1]));
    g.beginPath(); g.moveTo(xs(a[0]), ys(a[1])); g.lineTo(xs(b[0]), ys(b[1])); g.stroke();
  }
}
/* what the quiet monitor saw, in the range showing, as a file that explains itself */
function monReport(){
  var m = SPD.mon; if (!m) return null;
  var now = Date.now() / 1000, from = now - SPD.span * 60, n = m.now || {}, end = new Date(), start = new Date(from * 1000);
  var delay = monSeries(m, "delay"), score = monSeries(m, "score");
  var ok = delay.filter(function(p){ return p[1] >= 0; }).map(function(p){ return p[1]; }).sort(function(a, b){ return a - b; });
  var lost = delay.filter(function(p){ return p[1] < 0; }).length;
  var sc = score.filter(function(p){ return p[1] >= 0; }), avgSc = sc.length ? Math.round(sc.reduce(function(a, p){ return a + p[1]; }, 0) / sc.length) : null;
  return {name:"line watch", end:end,
    title:"Your Line, Watched Quietly",
    period:"Measured by Nitpick once a second, from " + clockS(start) + " to " + clockS(end) + " on " + dayWords(end) + " (" + zoneWords(end) + ").",
    verdict:(avgSc == null ? "Not enough was measured in this period to grade it." : "Quality for gaming averaged " + avgSc + " of 100: " + GRADEWORD[scoreWord(avgSc)] + ". " + GRADESAY.gaming[scoreWord(avgSc)]) +
            (lost ? " " + lost + " checks got no answer." : ""),
    draw:function(g, C, x0, y0, w, h){
      g.fillStyle = C.bg.css; g.fillRect(x0, y0, w, h);
      var col = {line:C.line.css, dim:C.dim.css, ink:C.ink.css, bad:C.bad.css, font:"Saira, Figtree, sans-serif",
                 kind:function(v){ return v < 60 ? C.good.css : v < 150 ? C.slow.css : C.bad.css; }};
      drawMon(g, delay, from, now, {kind:msFill, lost:true}, x0, y0, w, h, col);
    },
    stats:[["Delay, middle", ok.length ? ok[Math.floor(ok.length / 2)] + " ms" : "-"], ["Best", ok.length ? ok[0] + " ms" : "-"], ["Worst", ok.length ? ok[ok.length - 1] + " ms" : "-"],
           ["Varies by", n.jitter >= 0 ? Math.round(n.jitter) + " ms" : "-"], ["No answer", lost + " of " + delay.length], ["Quality", avgSc == null ? "-" : avgSc + " of 100"]],
    read:"How to read this: the line is the delay, how long a tiny message took to go to the internet and come back, in milliseconds (ms). " +
         "Lower is better: under 60 ms is great for online games, over 150 ms is noticeable. A red mark is a check that got no answer at all. " +
         "Nitpick measures on about 25 kilobits a second each way, too little to disturb anything.",
    foot:"Nitpick " + (UPD && UPD.version ? UPD.version : "") + ", helpfool.dev/nitpick.   Saved " + end.toLocaleString("en-GB") + "."};
}
function cssVarOf(v){ var m = /var\((--[\w-]+)\)/.exec(v); return m ? cssVar(m[1]) : v; }
