/* ===========================================================================
   SAVING TO THE DESKTOP
   Two things can be kept, each one press, nothing asked: a picture of the
   whole window exactly as it is on screen (the camera on the board), and a
   log as JSON (an open watch, Live Events, Speed Test). Both land on the
   desktop under a name of their own, and a note says where.
   =========================================================================== */
function pad2(n){ return (n < 10 ? "0" : "") + n; }
function stampName(what, ext){
  var d = new Date();
  return "Nitpick " + what + " " + d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + "-" + pad2(d.getMinutes()) + "-" + pad2(d.getSeconds()) + "." + ext;
}
function savedSay(r, what){
  if (!r || !r.ok){ notify("That could not be saved.", "info", r && r.error ? r.error : "Nothing was written.", null, "nWarn"); return; }
  notifyConfirm(what + " is on your desktop.", r.file, "download");
}
function saveText(name, txt, what){
  return api("/desktop", {name:name, data:btoa(unescape(encodeURIComponent(txt)))}).then(function(r){ savedSay(r, what); })
    .catch(function(){ notify("That could not be saved.", "info", "The engine did not answer. Nothing was written.", null, "nWarn"); });
}
function saveJSON(what, obj){ return saveText(stampName(what, "json"), JSON.stringify(obj, null, 1), "The log"); }
/* the log, as the engine keeps it: everything, or one watch's part of it */
function saveLog(key){
  var t = key && cfg[key], what = t ? t.name.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "") + " log" : "log";
  fetch("/log.json" + (key ? "?key=" + encodeURIComponent(key) : ""), {cache:"no-store"}).then(function(r){ return r.text(); })
    .then(function(txt){ return saveText(stampName(what, "json"), txt, "The log"); })
    .catch(function(){ notify("That could not be saved.", "info", "The engine did not answer. Nothing was written.", null, "nWarn"); });
}
/* the window as it is on screen, taken by the engine the moment it is asked */
var snapping = false;
function snapWindow(){
  if (snapping) return;
  snapping = true; sfx("select");
  api("/snap", {}).then(function(r){ snapping = false; savedSay(r, "A picture of Nitpick"); })
    .catch(function(){ snapping = false; notify("That could not be saved.", "info", "The engine did not answer. Nothing was written.", null, "nWarn"); });
}
