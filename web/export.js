/* ===========================================================================
   SAVING A CHART
   The chart in a box's detail, at the range showing, as a file someone else
   can read: usually an internet provider, who has never seen Nitpick. So the
   file explains itself: what was measured and from where, over exactly which
   minutes, what the line and the red bands mean, the numbers that matter,
   and how this PC was connected. A light page, because it is a document.
   PNG for pasting into an email or a chat. PDF for a support ticket or a
   printer: its words are real text, so it prints sharp and can be searched.
   =========================================================================== */
var EXP = {W:1440, H:900, S:2};

/* a colour token, resolved to rgb for the canvas and the PDF */
function expColor(name){
  var p = document.createElement("i"); p.style.color = "var(" + name + ")"; p.style.display = "none";
  document.body.appendChild(p); var c = getComputedStyle(p).color; p.remove();
  var m = c.match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/);
  var rgb = m ? [m[1], m[2], m[3]].map(function(v){ return Math.round(parseFloat(v) * 255); })
              : (c.match(/\d+(\.\d+)?/g) || [0, 0, 0]).slice(0, 3).map(function(v){ return Math.round(+v); });
  return {css:"rgb(" + rgb.join(",") + ")", pdf:rgb.map(function(v){ return (v / 255).toFixed(3); }).join(" ")};
}
function expColors(){
  var C = {};
  ["--exp-bg", "--exp-ink", "--exp-mute", "--exp-dim", "--exp-line", "--exp-panel", "--exp-good", "--exp-slow", "--exp-bad"].forEach(function(n){ C[n.slice(6)] = expColor(n); });
  return C;
}
function pad2(n){ return (n < 10 ? "0" : "") + n; }
function clock(d){ return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }
function clockS(d){ return clock(d) + ":" + pad2(d.getSeconds()); }
function dayWords(d){ return d.toLocaleDateString("en-GB", {weekday:"long", day:"numeric", month:"long", year:"numeric"}); }
function zoneWords(d){
  var o = -d.getTimezoneOffset(), s = o >= 0 ? "+" : "-"; o = Math.abs(o);
  return "UTC" + s + Math.floor(o / 60) + (o % 60 ? ":" + pad2(o % 60) : "");
}

/* everything the file says, worked out once, for either format */
function exportReport(){
  var t = cfg[detailKey]; if (!t) return null;
  var e = els[detailKey], all = (detailHist && detailHist.length ? detailHist : e.buf) || [];
  var n = Math.max(2, Math.round(detailMins * 60)), vals = all.slice(-n);
  var end = new Date((lastData && lastData._at) || Date.now()), start = new Date(end.getTime() - (vals.length - 1) * 1000);
  /* the chart exactly as it is drawn on screen this moment, on the look's own ground */
  var snap = document.createElement("canvas"); snap.width = e.cv.width; snap.height = e.cv.height;
  var bg = rgbOf(MO.tok("--bg")), sg = snap.getContext("2d");
  sg.fillStyle = "rgb(" + bg.slice(0, 3).join(",") + ")"; sg.fillRect(0, 0, snap.width, snap.height); sg.drawImage(e.cv, 0, 0);
  var ok = vals.filter(function(v){ return v != null && v >= 0; }), lost = vals.filter(function(v){ return v != null && v < 0; }).length;
  var sorted = ok.slice().sort(function(a, b){ return a - b; });
  var avg = ok.length ? Math.round(ok.reduce(function(a, b){ return a + b; }, 0) / ok.length) : null;
  var p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : null;
  var slowN = ok.filter(function(v){ return v >= t.highMs; }).length;
  var checks = ok.length + lost, lostPct = checks ? Math.round(lost * 1000 / checks) / 10 : 0;
  var lk = (lastData && lastData.link) || {};
  var where = t.host + (t.probe === "tcp" ? " (by opening a connection on port " + t.port + ")" : "");
  /* the verdict, in words, before any number */
  var say = [];
  if (!checks) say.push("No checks were recorded in this period.");
  else {
    if (lost) say.push(lost + " of " + checks + " checks (" + lostPct + "%) got no reply at all. Each red band is a second with no answer.");
    else say.push("Every one of the " + checks + " checks got a reply.");
    if (slowN) say.push("Ping was over " + t.highMs + " ms, the limit set as slow for this address, for " + slowN + " second" + (slowN === 1 ? "" : "s") + ".");
    else if (avg != null) say.push("Ping stayed under " + t.highMs + " ms, the limit set as slow for this address, averaging " + avg + " ms.");
  }
  var conn = lk.type ? (lk.type === "Wi-Fi" ? "Wi-Fi" + (lk.signal >= 0 ? ", signal " + lk.signal + "%" : "") : "Cable") +
             (lk.speed ? ", link " + lk.speed : "") + (lk.vpn ? ", through a VPN (" + lk.vpn + ")" : ", no VPN") : "not known";
  return {
    t:t, vals:vals, n:n, start:start, end:end, snap:snap,
    title:"Ping From This PC To " + t.name + (t.name !== t.host ? " (" + t.host + ")" : ""),
    period:"Measured once a second by Nitpick, from " + clockS(start) + " to " + clockS(end) + " on " + dayWords(end) + " (" + zoneWords(end) + ")" +
           (start.toDateString() !== end.toDateString() ? ", starting the day before" : "") + ".",
    verdict:say.join(" "),
    stats:[["Average", avg == null ? "-" : avg + " ms"], ["Best", sorted.length ? sorted[0] + " ms" : "-"],
           ["Worst", sorted.length ? sorted[sorted.length - 1] + " ms" : "-"], ["95% of replies under", p95 == null ? "-" : p95 + " ms"],
           ["No reply", lost + " of " + checks + " (" + lostPct + "%)"], ["Slower than " + t.highMs + " ms", slowN + " s"]],
    read:"How to read this: the line is how long a small message took to reach " + where + " and come back, in milliseconds (ms). " +
         "Lower is better: under 60 ms is great for online games, over 150 ms is noticeable. A red band is a second where nothing came " +
         "back within 4 seconds, which is lost data. The dashed line is " + t.highMs + " ms, the limit set as slow for this address.",
    foot:"Connection: " + conn + ".   Nitpick " + (UPD && UPD.version ? UPD.version : "") + ", helpfool.dev/nitpick.   Saved " + end.toLocaleString("en-GB") + "."
  };
}

/* the chart itself, on a canvas, at its own size. A report that is not a
   box's (the speed test, the quiet monitor) brings its own chart as R.draw. */
function exportChart(g, R, C, x0, y0, w, h){
  if (R.draw) return R.draw(g, C, x0, y0, w, h);
  if (R.snap){
    var k = Math.min(w / R.snap.width, h / R.snap.height), sw = R.snap.width * k, sh = R.snap.height * k;
    g.drawImage(R.snap, x0 + (w - sw) / 2, y0 + (h - sh) / 2, sw, sh);
    return;
  }
  var t = R.t, vals = R.vals, n = R.n, hi = t.highMs;
  var padL = 64, padB = 34, padT = 10, padR = 12, iw = w - padL - padR, ih = h - padT - padB;
  var peak = Math.max(10, hi * 1.15); vals.forEach(function(v){ if (v > peak) peak = v; }); peak *= 1.12;
  var off = n - vals.length;
  var xs = function(i){ return x0 + padL + ((i + off) / (n - 1)) * iw; }, ys = function(v){ return y0 + padT + ih - (v / peak) * ih; };
  g.font = "500 15px Saira, Figtree, sans-serif"; g.lineWidth = 1;
  g.fillStyle = C.dim.css; g.strokeStyle = C.line.css; g.textAlign = "right"; g.textBaseline = "middle";
  for (var s = 0; s <= 4; s++){ var v = peak * s / 4, y = ys(v); g.beginPath(); g.moveTo(x0 + padL, y); g.lineTo(x0 + w - padR, y); g.stroke(); g.fillText(Math.round(v) + " ms", x0 + padL - 10, y); }
  /* clock times along the bottom */
  g.textAlign = "center"; g.textBaseline = "top";
  var span = (R.end - R.start) / 1000, ticks = 6;
  for (var k = 0; k <= ticks; k++){
    var at = new Date(R.start.getTime() + span * 1000 * k / ticks), xk = x0 + padL + iw * (off + (vals.length - 1) * k / ticks) / (n - 1);
    g.textAlign = k === 0 ? "left" : k === ticks ? "right" : "center";
    g.fillText(span < 180 ? clockS(at) : clock(at), xk, y0 + h - padB + 10);
  }
  /* lost seconds */
  var stepW = iw / (n - 1);
  g.fillStyle = C.bad.css; g.globalAlpha = .28;
  vals.forEach(function(v, i){ if (v != null && v < 0) g.fillRect(xs(i) - stepW / 2, y0 + padT, Math.max(1.5, stepW), ih); });
  g.globalAlpha = 1;
  /* the slow limit */
  g.strokeStyle = C.slow.css; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(x0 + padL, ys(hi)); g.lineTo(x0 + w - padR, ys(hi)); g.stroke(); g.setLineDash([]);
  g.fillStyle = C.slow.css; g.textAlign = "right"; g.textBaseline = "bottom"; g.fillText("slow above " + hi + " ms", x0 + w - padR - 4, ys(hi) - 4);
  /* the line, coloured by how each stretch did */
  var ok = function(v){ return v != null && v >= 0; };
  g.lineWidth = 2; g.lineJoin = "round"; g.lineCap = "round";
  [["good", function(v){ return v < hi; }], ["slow", function(v){ return v >= hi && v < hi * 1.35; }], ["bad", function(v){ return v >= hi * 1.35; }]].forEach(function(p){
    g.strokeStyle = C[p[0]].css; g.beginPath();
    for (var i = 1; i < vals.length; i++){
      if (!ok(vals[i]) || !ok(vals[i - 1]) || !p[1](Math.max(vals[i], vals[i - 1]))) continue;
      g.moveTo(xs(i - 1), ys(vals[i - 1])); g.lineTo(xs(i), ys(vals[i]));
    }
    g.stroke();
  });
  if (!vals.length){ g.fillStyle = C.dim.css; g.textAlign = "center"; g.fillText("no data in this period", x0 + w / 2, y0 + h / 2); }
}

/* wrap text to a width, with whatever measures it */
function wrapText(measure, text, width){
  var out = [], line = "";
  text.split(" ").forEach(function(w){
    var tryL = line ? line + " " + w : w;
    if (measure(tryL) > width && line){ out.push(line); line = w; } else line = tryL;
  });
  if (line) out.push(line);
  return out;
}

/* ---- PNG: the whole page drawn on a canvas ---- */
function exportPNG(R){
  var C = expColors(), cv = document.createElement("canvas");
  cv.width = EXP.W * EXP.S; cv.height = EXP.H * EXP.S;
  var g = cv.getContext("2d"); g.scale(EXP.S, EXP.S);
  g.fillStyle = C.bg.css; g.fillRect(0, 0, EXP.W, EXP.H);
  var M = 56, y = M;
  g.textBaseline = "top"; g.textAlign = "left";
  g.fillStyle = C.ink.css; g.font = "700 34px Saira, Figtree, sans-serif"; g.fillText(R.title, M, y); y += 50;
  g.fillStyle = C.mute.css; g.font = "500 18px Saira, Figtree, sans-serif"; g.fillText(R.period, M, y); y += 40;
  g.font = "600 21px Saira, Figtree, sans-serif"; g.fillStyle = C.ink.css;
  wrapText(function(s){ return g.measureText(s).width; }, R.verdict, EXP.W - M * 2).forEach(function(l){ g.fillText(l, M, y); y += 30; });
  y += 12;
  exportChart(g, R, C, M, y, EXP.W - M * 2, 440); y += 440 + 24;
  g.textAlign = "left"; g.textBaseline = "top"; g.setLineDash([]); g.globalAlpha = 1;
  /* the figures, each label above its number */
  var cw = (EXP.W - M * 2) / R.stats.length;
  R.stats.forEach(function(st, i){
    var x = M + cw * i;
    g.fillStyle = C.panel.css; g.fillRect(x + (i ? 6 : 0), y, cw - (i ? 6 : 0) - (i < R.stats.length - 1 ? 6 : 0), 76);
    g.fillStyle = C.dim.css; g.font = "600 14px Saira, Figtree, sans-serif"; g.fillText(st[0].toUpperCase(), x + (i ? 6 : 0) + 14, y + 12);
    g.fillStyle = C.ink.css; g.font = "600 26px Saira, Figtree, sans-serif"; g.fillText(st[1], x + (i ? 6 : 0) + 14, y + 36);
  });
  y += 76 + 22;
  g.fillStyle = C.mute.css; g.font = "500 16px Saira, Figtree, sans-serif";
  wrapText(function(s){ return g.measureText(s).width; }, R.read, EXP.W - M * 2).forEach(function(l){ g.fillText(l, M, y); y += 24; });
  g.fillStyle = C.dim.css; g.font = "500 14px Saira, Figtree, sans-serif"; g.fillText(R.foot, M, EXP.H - M + 16);
  return cv.toDataURL("image/png").split(",")[1];
}

/* ---- PDF: real text, the chart as a picture, one landscape A4 page ---- */
function pdfStr(s){
  return "(" + String(s).replace(/[^\x20-\x7e\xa0-\xff]/g, function(c){ return c === "–" || c === "—" ? "-" : "?"; })
    .replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)") + ")";
}
function exportPDF(R){
  var C = expColors(), PW = 842, PH = 595, M = 36;
  /* the chart alone, rendered for the page */
  var cw = PW - M * 2, chH = 300, sc = 3, cv = document.createElement("canvas");
  cv.width = Math.round(cw * sc * 1.6); cv.height = Math.round(chH * sc * 1.6);
  var g = cv.getContext("2d"); g.scale(sc, sc);
  g.fillStyle = C.bg.css; g.fillRect(0, 0, cv.width, cv.height);
  exportChart(g, R, C, 0, 0, cw * 1.6, chH * 1.6);
  var jpg = atob(cv.toDataURL("image/jpeg", 0.92).split(",")[1]);
  /* Helvetica's widths are close enough to Arial's to wrap with */
  var meas = document.createElement("canvas").getContext("2d");
  var measure = function(size, bold){ return function(s){ meas.font = (bold ? "bold " : "") + size + "px Arial, Helvetica, sans-serif"; return meas.measureText(s).width; }; };
  var ops = [], y = PH - M;
  var text = function(s, x, yy, size, bold, col){ ops.push("BT /" + (bold ? "F2" : "F1") + " " + size + " Tf " + col.pdf + " rg " + x.toFixed(1) + " " + yy.toFixed(1) + " Td " + pdfStr(s) + " Tj ET"); };
  ops.push(C.bg.pdf + " rg 0 0 " + PW + " " + PH + " re f");
  y -= 18; text(R.title, M, y, 18, true, C.ink);
  y -= 18; text(R.period, M, y, 9.5, false, C.mute);
  y -= 6;
  wrapText(measure(11, true), R.verdict, PW - M * 2).forEach(function(l){ y -= 15; text(l, M, y, 11, true, C.ink); });
  y -= 10 + chH;
  ops.push("q " + cw.toFixed(1) + " 0 0 " + chH + " " + M + " " + y.toFixed(1) + " cm /Im1 Do Q");
  y -= 12;
  var bw = (PW - M * 2) / R.stats.length;
  R.stats.forEach(function(st, i){
    var x = M + bw * i;
    ops.push(C.panel.pdf + " rg " + (x + 2).toFixed(1) + " " + (y - 40).toFixed(1) + " " + (bw - 4).toFixed(1) + " 40 re f");
    text(st[0].toUpperCase(), x + 9, y - 14, 7, true, C.dim);
    text(st[1], x + 9, y - 32, 13, true, C.ink);
  });
  y -= 52;
  wrapText(measure(9), R.read, PW - M * 2).forEach(function(l){ y -= 12; text(l, M, y, 9, false, C.mute); });
  text(R.foot, M, M - 12, 7.5, false, C.dim);
  var content = ops.join("\n");
  /* objects, then the cross-reference table that points at each one */
  var parts = [], offs = [], len = 0;
  var add = function(s){ parts.push(s); len += s.length; };
  add("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
  var obj = function(i, body){ offs[i] = len; add(i + " 0 obj\n" + body + "\nendobj\n"); };
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + PW + " " + PH + "] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> /XObject << /Im1 7 0 R >> >> /Contents 4 0 R >>");
  obj(4, "<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream");
  obj(5, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  obj(6, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  obj(7, "<< /Type /XObject /Subtype /Image /Width " + cv.width + " /Height " + cv.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + jpg.length + " >>\nstream\n" + jpg + "\nendstream");
  obj(8, "<< /Title " + pdfStr(R.title) + " /Subject " + pdfStr(R.period) + " /Producer (Nitpick) >>");
  var xref = len, x = "xref\n0 9\n0000000000 65535 f \n";
  for (var i = 1; i <= 8; i++) x += ("0000000000" + offs[i]).slice(-10) + " 00000 n \n";
  add(x + "trailer\n<< /Size 9 /Root 1 0 R /Info 8 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");
  return btoa(parts.join(""));
}

/* ---- the control, and handing the file to the engine to save ---- */
function exportName(R, ext){
  var safe = (R.name || R.t.name).replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "") || "chart";
  var d = R.end;
  return "Nitpick " + safe + " " + d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + pad2(d.getMinutes()) + "." + ext;
}
function saveChart(kind, R){
  R = R || exportReport(); if (!R) return;
  var data = kind === "pdf" ? exportPDF(R) : exportPNG(R), name = exportName(R, kind);
  api("/export", {name:name, kind:kind, data:data}).then(function(r){
    if (!r || r.cancelled) return;
    if (!r.ok){ notify("That could not be saved.", "info", r && r.error ? r.error : "Nothing was written.", null, "nWarn"); return; }
    ask("Saved " + r.file + ".",
           [{label:"Show Me The File", value:true, go:true}, {label:"Fine", value:false}],
           "It is in " + r.folder + ". It explains itself, so you can send it as it is.")
      .then(function(yes){ if (yes) api("/reveal", {path:r.path}); });
  });
}
/* the same two choices wherever something can be saved; report() makes the file's contents */
function saveMenu(b, report, key){
  morphMenu(b, [
    {html:'<b>PNG Image</b><small>To paste into an email or a chat</small>', value:"png"},
    {html:'<b>PDF</b><small>For a support ticket or a printer</small>', value:"pdf"}
  ].concat(key ? [{html:'<b>Log As JSON</b><small>Every second, every check, every event</small>', value:"json"}] : []),
  function(kind){ if (kind === "json") saveLog(key); else saveChart(kind, report ? report() : null); }, "savemenu action");
}
(function wireExport(){
  var b = document.getElementById("dSave"); if (!b) return;
  /* what is saved is what was on screen when the button was pressed */
  b.addEventListener("click", function(){ var R = exportReport(); saveMenu(b, function(){ return R; }, detailKey); });
})();
/* the log, as the engine keeps it: everything, or one watch's part of it */
function saveLog(key){
  var t = key && cfg[key], d = new Date(), safe = t ? t.name.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "") + " log" : "log";
  var name = "Nitpick " + safe + " " + d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + pad2(d.getMinutes()) + ".json";
  fetch("/log.json" + (key ? "?key=" + encodeURIComponent(key) : ""), {cache:"no-store"}).then(function(r){ return r.text(); }).then(function(txt){
    var data = btoa(unescape(encodeURIComponent(txt)));
    return api("/export", {name:name, kind:"json", data:data});
  }).then(function(r){
    if (!r || r.cancelled) return;
    if (!r.ok){ notify("That could not be saved.", "info", r && r.error ? r.error : "Nothing was written.", null, "nWarn"); return; }
    ask("Saved " + r.file + ".",
        [{label:"Show Me The File", value:true, go:true}, {label:"Fine", value:false}],
        "It is in " + r.folder + ". It is plain JSON: any text editor or tool can read it.")
      .then(function(yes){ if (yes) api("/reveal", {path:r.path}); });
  }).catch(function(){ notify("That could not be saved.", "info", "The engine did not answer. Nothing was written.", null, "nWarn"); });
}
