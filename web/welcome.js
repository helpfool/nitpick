/* ===========================================================================
   THE WELCOME
   Shown once, before the dashboard, the first time Nitpick runs. Three
   questions - where, which country, which games - and the board is filled
   with boxes for that person instead of the generic ones. Skipped or left
   half way, the generic boxes stay.
   =========================================================================== */
var PLANETS = [
  {id:"mercury", name:"Mercury", d:58},
  {id:"venus",   name:"Venus",   d:80},
  {id:"earth",   name:"Earth",   d:96, on:1},
  {id:"mars",    name:"Mars",    d:72, on:1, soon:1},
  {id:"jupiter", name:"Jupiter", d:150},
  {id:"saturn",  name:"Saturn",  d:150},
  {id:"uranus",  name:"Uranus",  d:104},
  {id:"neptune", name:"Neptune", d:100}
];
/* the single-file build carries the pictures inline, as PLANETURI */
function planetImg(id){ return (window.PLANETURI && PLANETURI[id]) || "img/planets/" + id + ".webp"; }

/* The boxes a welcome can put on the board. Every host here is one the thing's
   own client talks to, and the same everywhere in the world. */
var WBOX = {
  router:   {name:"Your router", host:"", dyn:"gateway", group:"LOCAL", highMs:50, probe:"icmp", port:0,
             why:"Your own router. If this wobbles, nothing past it can be trusted."},
  isp:      {name:"Your internet provider", host:"", dyn:"isp", group:"NEARBY", highMs:150, probe:"icmp", port:0,
             why:"The first machine outside your house. Where your provider's part starts."},
  cloudflare:{name:"Cloudflare", host:"1.1.1.1", group:"INTERNET", highMs:250, probe:"icmp", port:0,
             why:"A landmark on the wider internet. If it answers, the internet works."},
  google:   {name:"Google", host:"8.8.8.8", group:"INTERNET", highMs:250, probe:"icmp", port:0,
             why:"A second landmark, so one company's bad day cannot fool you."},
  alidns:   {name:"AliDNS", host:"223.5.5.5", group:"INTERNET", highMs:250, probe:"icmp", port:0,
             why:"A landmark that answers inside China, where Google does not."},
  dnspod:   {name:"DNSPod", host:"119.29.29.29", group:"INTERNET", highMs:250, probe:"icmp", port:0,
             why:"A second landmark that answers inside China."},
  steam:    {name:"Steam", host:"api.steampowered.com", group:"STEAM", highMs:400, probe:"tcp", port:443,
             why:"Steam itself: the store, your friends list and the login."},
  relay:    {name:"Closest Valve relay", host:"", dyn:"relay", group:"GAME", highMs:120, probe:"icmp", port:0,
             why:"The fastest of Valve's game relays from where you are. CS2, Dota 2 and PUBG matches run through these."},
  xbox:     {name:"Xbox network", host:"title.mgt.xboxlive.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
             why:"Halo signs in and finds matches through the Xbox network."},
  psn:      {name:"PlayStation Network", host:"auth.api.sonyentertainmentnetwork.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
             why:"Sony's account service, which its PC games sign in to."},
  ea:       {name:"EA", host:"signin.ea.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
             why:"EA's sign-in. Apex Legends will not start without it."},
  rockstar: {name:"Rockstar", host:"prod.ros.rockstargames.com", group:"GAME", highMs:250, probe:"tcp", port:443,
             why:"Rockstar's online services. Red Dead Online will not start without them."},
  rust:     {name:"Rust", host:"companion-rust.facepunch.com", group:"GAME", highMs:250, probe:"tcp", port:443,
             why:"Facepunch's own Rust service."},
  pubg:     {name:"PUBG", host:"api.pubg.com", group:"GAME", highMs:250, probe:"tcp", port:443,
             why:"PUBG's own service. Matches ride Valve's relays."},
  epic:     {name:"Epic Games", host:"account-public-service-prod.ol.epicgames.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
             why:"The Epic account every Epic game signs in through."},
  riot:     {name:"Riot", host:"auth.riotgames.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
             why:"Riot's login, shared by Valorant and League."},
  discord:  {name:"Discord voice", host:"discord.media", group:"VOICE", highMs:150, probe:"tcp", port:443,
             why:"Where your voice goes when you play with friends."}
};
/* the curated games: Steam's own art, the same size and shape for every one */
var WGAMES = [
  {id:"halo",  name:"Halo: The Master Chief Collection", app:976730,  boxes:["xbox","steam"]},
  {id:"vt2",   name:"Warhammer: Vermintide 2",         app:552500,  boxes:["steam"]},
  {id:"gow",   name:"God of War",                       app:1593500, boxes:["psn","steam"]},
  {id:"cp77",  name:"Cyberpunk 2077",                   app:1091500, boxes:["steam"]},
  {id:"doom",  name:"DOOM: The Dark Ages",              app:3017860, boxes:["steam"]},
  {id:"rdr2",  name:"Red Dead Redemption 2",            app:1174180, boxes:["rockstar","steam"]},
  {id:"cs2",   name:"Counter-Strike 2",                 app:730,     boxes:["relay","steam"]},
  {id:"dota2", name:"Dota 2",                           app:570,     boxes:["relay","steam"]},
  {id:"apex",  name:"Apex Legends",                     app:1172470, boxes:["ea","steam"]},
  {id:"rust",  name:"Rust",                             app:252490,  boxes:["rust","steam"]},
  {id:"pubg",  name:"PUBG: BATTLEGROUNDS",              app:578080,  boxes:["pubg","relay","steam"]},
  {id:"rivals",name:"Marvel Rivals",                    app:2767030, boxes:["steam"]}
];
/* games people search for that are not on Steam, and what they talk to */
var WOTHER = [
  {name:"Fortnite", boxes:["epic"], host:"fortnite-public-service-prod11.ol.epicgames.com"},
  {name:"Valorant", boxes:["riot"]},
  {name:"League of Legends", boxes:["riot"]},
  {name:"Minecraft", host:"sessionserver.mojang.com"},
  {name:"Roblox", host:"gamejoin.roblox.com"},
  {name:"Call of Duty", host:"my.callofduty.com"},
  {name:"GTA Online", boxes:["rockstar"]},
  {name:"World of Warcraft", boxes:["bnet"]},
  {name:"Overwatch 2", boxes:["bnet"]},
  {name:"Diablo IV", boxes:["bnet"]}
];
function steamArt(app){ return "https://cdn.cloudflare.steamstatic.com/steam/apps/" + app + "/library_600x900.jpg"; }

/* where a country plays from, for Battle.net and the Local servers card */
var CREGION = {
  euw:"gb ie fr be nl lu pt es ad mc gi im je gg",
  eun:"se no dk fi is ee lv lt ax sj gl fo",
  euc:"de at ch li cz sk pl si hu it sm va mt hr ba",
  eue:"ua by md ro bg rs me mk al gr cy tr ru ge am az xk",
  me:"ir iq sy lb jo il ps sa ae qa bh kw om ye eg af",
  nae:"ca bm bs cu jm ht do pr vi vg ag kn lc vc dm gd bb tt aw cw bq sx mf bl ai ms tc ky gp mq pm",
  nac:"us mx gt bz sv hn ni cr pa um",
  sa:"br ar cl uy py bo pe ec co ve gy sr gf fk gs",
  ea:"cn jp kr kp tw hk mo mn",
  sea:"sg my id th vn ph kh la mm bn tl",
  sas:"in pk bd lk np bt mv io",
  oce:"au nz pg fj sb vu nc pf ws to ki tv nr fm mh pw ck nu tk wf as gu mp nf pn cx cc hm",
  af:"dz ma tn ly sd ss et er dj so ke ug tz rw bi cd cg ga gq cm cf td ne ng bj tg gh ci lr sl gn gw gm sn mr ml bf cv st ao zm zw mw mz mg km mu sc re yt na bw za ls sz sh eh tf aq bv"
};
function regionOf(cc){
  var hit = "";
  Object.keys(CREGION).forEach(function(r){ if ((" " + CREGION[r] + " ").indexOf(" " + cc + " ") >= 0) hit = r; });
  return hit;
}
var BNET = {nae:"us", nac:"us", sa:"us", oce:"us", ea:"kr", sea:"kr"};

var W = null;      /* the welcome, while it is open */

function needWelcome(d){
  var seen = false;
  try { seen = !!localStorage.getItem("nit.welcomed"); } catch(e){}
  return !!(d && d.fresh && !seen);
}
function openWelcome(again){
  if (W) return;
  try { localStorage.setItem("nit.welcomed", "shown"); } catch(e){}
  W = {step:"planet", planet:"", country:"", games:{}, extra:[], again:!!again, q:"", off:{}};
  var el = $("welcome");
  el.innerHTML =
    '<div class="wtop"><span class="wbrand"><i class="logo"></i>Nitpick</span>' +
      '<ol class="wsteps" id="wSteps"><li data-s="planet"></li><li data-s="games"></li><li data-s="ready"></li></ol>' +
      '<button class="wskip" id="wSkip">' + (again ? "Close" : "Skip setup") + '</button></div>' +
    '<div class="wstage" id="wStage"></div>' +
    '<div class="wfoot"><button class="btn wback" id="wBack">Back</button>' +
      '<span class="wsay" id="wSay"></span><button class="btn primary wnext" id="wNext">Continue</button></div>';
  document.body.classList.add("welcoming");
  el.classList.add("on");
  $("wSkip").addEventListener("click", skipWelcome);
  $("wBack").addEventListener("click", function(){ welcomeGo(WSTEPS[Math.max(0, WSTEPS.indexOf(W.step) - 1)], -1); });
  $("wNext").addEventListener("click", welcomeNext);
  welcomeGo("planet", 0);
}
var WSTEPS = ["planet", "games", "ready"];
function welcomeNext(){
  if (!W) return;
  if (W.step === "planet"){ if (W.planet === "earth") welcomeGo("games", 1); }
  else if (W.step === "games"){ if (pickedGames().length) welcomeGo("ready", 1); }
  else if (W.step === "ready") finishWelcome();
}
/* Each step lives in its own wrapper, which leaves and arrives whole and is
   never unpacked afterwards: moving finished content out of a wrapper starts
   its entrance again, and the games played theirs twice. */
function welcomeGo(step, dir){
  var stage = $("wStage"), neu = document.createElement("div");
  neu.className = "wstep"; neu.innerHTML = welcomeHtml(step);
  W.step = step;
  $("wSteps").querySelectorAll("li").forEach(function(li){
    var i = WSTEPS.indexOf(li.dataset.s), at = WSTEPS.indexOf(step);
    li.className = i < at ? "done" : i === at ? "on" : "";
  });
  var old = stage.querySelector(":scope > .wstep:not([data-frozen])");
  if (!dir || !old){ stage.innerHTML = ""; stage.appendChild(neu); }
  else {
    old._gone = function(){ old.remove(); };
    handoff(old, neu, dir, "x", null, function(){ stage.appendChild(neu); });
  }
  welcomeWire(step, neu);
  welcomeFoot();
}
function welcomeFoot(){
  var next = $("wNext"), say = "", ok = true, label = "Continue";
  if (W.step === "planet"){
    ok = W.planet === "earth";
    say = W.mars ? "Mars is coming soon. Nitpick does not reach that far yet."
        : !W.planet ? "Pick a planet to carry on."
        : W.country ? "" : "Your country is optional. It helps pick servers near you.";
  } else if (W.step === "games"){
    var n = pickedGames().length;
    ok = n > 0;
    say = n ? n + (n === 1 ? " game picked" : " games picked") : "Pick at least one.";
  } else {
    var n = welcomeBoxes().filter(function(b){ return !onBoard(b) && !W.off[boxId(b)]; }).length;
    ok = n > 0;
    label = n ? "Add " + n + (n === 1 ? " box" : " boxes") : "Nothing to add";
    say = "Added to the boxes you already have. Nothing is removed.";
  }
  next.disabled = !ok; next.textContent = label;
  $("wBack").style.visibility = W.step === "planet" ? "hidden" : "";
  swapText($("wSay"), say || " ");
}

function welcomeHtml(step){
  if (step === "planet"){
    return '<div class="wpane wwhere' + (W.planet === "earth" ? " picked" : "") + '"><div class="whead"><h1 class="wtitle">Where are you playing from?</h1>' +
      '<p class="wlead">Nitpick watches your connection while you play and tells you, in plain words, whether a problem is yours or the game\'s.</p></div>' +
      '<div class="planets">' + PLANETS.map(function(p, i){
        var st = !p.on ? " off" : (W.planet === p.id ? " on" : "");
        return '<button class="planet' + st + '" data-p="' + p.id + '"' + (p.on ? "" : ' disabled aria-disabled="true"') +
          ' style="--pd:' + p.d + 'px;--i:' + i + '"><span class="porb"><span class="pimg"><img src="' + planetImg(p.id) + '" alt="" draggable="false"></span></span>' +
          '<b>' + p.name + '</b>' + (p.soon ? '<em>Coming soon</em>' : !p.on ? '<i>Not yet</i>' : '<i>&nbsp;</i>') + '</button>';
      }).join("") + '</div>' +
      '<div class="wcountry"><div class="wchead"><b>Which country?</b><span>So Nitpick can pick servers that answer where you are. It stays on this PC.</span></div>' +
      '<div class="wsearch"><input id="wQ" placeholder="Search for your country" autocomplete="off" spellcheck="false" value="' + esc(W.q) + '"></div>' +
      '<div class="clist fade" id="wCountries" data-fit></div></div></div>';
  }
  if (step === "games"){
    return '<div class="wpane"><div class="whead"><h1 class="wtitle">What do you play?</h1>' +
      '<p class="wlead">Pick as many as you like. Nitpick watches the servers each one uses.</p></div>' +
      '<div class="games">' + WGAMES.map(function(g, i){
        return '<button class="game' + (W.games[g.id] ? " on" : "") + '" data-g="' + g.id + '" style="--i:' + i + '" aria-pressed="' + (W.games[g.id] ? "true" : "false") + '">' +
          '<span class="gart"><img src="' + steamArt(g.app) + '" alt="" draggable="false" loading="eager"></span>' +
          '<span class="gname">' + esc(g.name) + '</span><i class="gtick">' + ico(GLYPH.check, 14) + '</i></button>';
      }).join("") + '</div>' +
      '<div class="gmore"><button class="btn gfind" id="wFind">' + icon("add", 16) + 'Another game</button>' +
      '<div class="gextra" id="wExtra"></div></div></div>';
  }
  var list = welcomeBoxes();
  return '<div class="wpane"><div class="whead"><h1 class="wtitle">Ready.</h1>' +
    '<p class="wlead">' + (W.country ? flagImg(W.country) + ' ' + esc(countryName(W.country)) + '. ' : '') +
    'Each one ticked joins your board and is tested every second. Untick any you do not want.</p></div>' +
    '<ol class="wboxes fade" data-fit>' + list.map(function(b, i){
      var have = onBoard(b), on = !have && !W.off[boxId(b)];
      return '<li style="--i:' + i + '"><button class="wbox' + (on ? " on" : "") + (have ? " have" : "") + '" data-b="' + esc(boxId(b)) + '"' +
        (have ? ' disabled' : '') + ' role="checkbox" aria-checked="' + (on || have ? "true" : "false") + '">' +
        '<i class="dtick">' + ico(GLYPH.check, 12) + '</i><span class="wbt"><b>' + esc(b.name) + '</b>' +
        '<span>' + esc(have ? "Already on your board." : b.why) + '</span></span></button></li>';
    }).join("") + '</ol></div>';
}
/* one box's own name, so a tick can be taken off it */
function boxId(b){ return b.dyn ? "@" + b.dyn : b.host + "|" + b.probe + "|" + (b.port || 0); }
/* already being watched: the same address, or the same router or provider found on this PC */
function onBoard(b){
  if (b.dyn === "relay") return false;
  return currentList().some(function(t){
    return (b.dyn && t.dyn === b.dyn) ||
           (b.host && t.host === b.host && t.probe === b.probe && (b.probe !== "tcp" || +t.port === +b.port));
  });
}

function welcomeWire(step, root){
  if (step === "planet"){
    root.querySelectorAll(".planet:not(.off)").forEach(function(b){
      b.addEventListener("click", function(){
        var p = b.dataset.p;
        W.mars = p === "mars";
        /* once Earth is open, Mars only says it is coming; Earth stays chosen */
        if (p === "mars" && W.planet === "earth"){ welcomeFoot(); return; }
        W.planet = p;
        root.querySelectorAll(".planet").forEach(function(x){ x.classList.toggle("on", x === b); });
        if (p === "earth") openCountries(root, true);
        welcomeFoot();
      });
      b.addEventListener("dblclick", function(){ if (b.dataset.p === "earth") welcomeNext(); });
    });
    if (W.planet === "earth") openCountries(root, false);
  } else if (step === "games"){
    root.querySelectorAll(".game").forEach(function(b){
      var img = b.querySelector("img");
      img.addEventListener("error", function(){ b.classList.add("noart"); });
      b.addEventListener("click", function(){
        var id = b.dataset.g;
        if (W.games[id]) delete W.games[id]; else W.games[id] = 1;
        b.classList.toggle("on", !!W.games[id]); b.setAttribute("aria-pressed", W.games[id] ? "true" : "false");
        welcomeFoot();
      });
    });
    root.querySelector("#wFind").addEventListener("click", openPicker);
    paintExtra();
  } else {
    root.querySelectorAll(".wbox:not(.have)").forEach(function(b){
      b.addEventListener("click", function(){
        var id = b.dataset.b;
        if (W.off[id]) delete W.off[id]; else W.off[id] = 1;
        b.classList.toggle("on", !W.off[id]); b.setAttribute("aria-checked", W.off[id] ? "false" : "true");
        welcomeFoot();
      });
    });
    fitScrolls(root);
  }
}
/* Earth chosen: the page slides up as one, and the country list arrives
   beneath it in the same movement */
function openCountries(root, animate){
  var pane = root.querySelector(".wwhere"), first = !pane.dataset.wired;
  if (!first && pane.classList.contains("picked")) return;
  var movers = [pane.querySelector(".whead"), pane.querySelector(".planets")];
  var before = movers.map(function(el){ return el.getBoundingClientRect().top; });
  pane.classList.add("picked");
  if (first){
    pane.dataset.wired = "1";
    var q = pane.querySelector("#wQ");
    paintCountries(pane.querySelector("#wCountries"));
    q.addEventListener("input", function(){ W.q = q.value; paintCountries($("wCountries"), true); });
    q.addEventListener("keydown", function(e){
      if (e.key === "Enter"){ var f = $("wCountries").querySelector(".cty"); if (f) f.click(); }
    });
    fitScrolls(pane);
  }
  if (!animate || MO.still()) return;
  var after = movers.map(function(el){ return el.getBoundingClientRect().top; });
  var opt = {duration:MO.ms("--dur-enter"), easing:MO.tok("--ease-out")};
  movers.forEach(function(el, i){
    el.animate([{transform:"translate3d(0," + (before[i] - after[i]) + "px,0)"}, {transform:"none"}], opt);
  });
  pane.querySelector(".wcountry").animate([{opacity:0, transform:"translate3d(0," + (before[1] - after[1] + MO.px("--rise")) + "px,0)"},
                                           {opacity:1, transform:"none"}], opt);
  setTimeout(function(){ try { pane.querySelector("#wQ").focus({preventScroll:true}); } catch(e){} }, opt.duration);
}

function countryName(cc){ var n = cc; (window.COUNTRIES || []).forEach(function(c){ if (c[0] === cc) n = c[1]; }); return n; }
function flagImg(cc){
  var svg = window.FLAGS && FLAGS[cc];
  return svg ? '<img class="flag" alt="" decoding="async" src="data:image/svg+xml,' + encodeURIComponent(svg) + '">' : '<i class="flag"></i>';
}
function plain(s){ return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
/* The rows that fill the view are built at once; the rest follow a few at a
   time, below the fold, so the list never stalls the page as it arrives. */
var ctyRun = 0;
function paintCountries(box, replaced){
  var q = plain(W.q.trim()), list = (window.COUNTRIES || []).filter(function(c){ return !q || plain(c[1]).indexOf(q) >= 0 || c[0] === q; });
  list.sort(function(a, b){ return (plain(b[1]).indexOf(q) === 0) - (plain(a[1]).indexOf(q) === 0) || a[1].localeCompare(b[1]); });
  var row = function(c){
    return '<button class="cty' + (W.country === c[0] ? " on" : "") + '" data-c="' + c[0] + '">' + flagImg(c[0]) + '<span>' + esc(c[1]) + '</span>' +
      '<i class="ctick">' + ico(GLYPH.check, 14) + '</i></button>';
  };
  var run = ++ctyRun, first = 32, step = 24;
  box.innerHTML = list.length ? list.slice(0, first).map(row).join("") : '<p class="wnone">No country by that name. Try its name in English.</p>';
  box.scrollTop = 0;
  if (replaced && !MO.still()) box.animate([{opacity:.4}, {opacity:1}], {duration:MO.ms("--dur-state"), easing:MO.tok("--ease")});
  (function more(at){
    if (at >= list.length || run !== ctyRun) return;
    setTimeout(function(){
      if (run !== ctyRun) return;
      box.insertAdjacentHTML("beforeend", list.slice(at, at + step).map(row).join(""));
      more(at + step);
    }, at === first ? MO.ms("--dur-enter") : 16);
  })(first);
}
/* one listener for every row, wherever it came from */
document.addEventListener("click", function(ev){
  var b = ev.target.closest ? ev.target.closest("#wCountries .cty") : null;
  if (!b || !W) return;
  W.country = W.country === b.dataset.c ? "" : b.dataset.c;
  $("wCountries").querySelectorAll(".cty").forEach(function(x){ x.classList.toggle("on", x.dataset.c === W.country); });
  welcomeFoot();
});

/* Games not in the grid, picked the way a box is added: one search field over
   a list you can also browse, with categories beside it. Nitpick's own list
   of games not on Steam is there to browse; Steam's store answers a search. */
var PICKCATS = [["all", "Everything"], ["other", "Not on Steam"], ["steam", "Steam store"]], pickCat = "all", pickSeq = 0;
function openPicker(){
  var el = document.createElement("div");
  el.className = "wpick"; el.id = "wPick";
  el.innerHTML = '<div class="wpickbox" role="dialog" aria-label="Another game">' +
    '<h2><span class="ttl">Another game</span><button class="x" id="wPickX" title="Close" aria-label="Close">' + icon("close", 18) + '</button></h2>' +
    '<input class="asearch" id="wG" placeholder="Search for any game" autocomplete="off" spellcheck="false">' +
    '<div class="acats" id="wCats"></div>' +
    '<div class="alist" id="wRes" data-fit></div>' +
    '<div class="wpickfoot"><span id="wPickN"></span><button class="btn primary" id="wPickDone">Done</button></div></div>';
  $("welcome").appendChild(el);
  var box = el.querySelector(".wpickbox");
  if (!MO.still()){
    el.animate([{opacity:0}, {opacity:1}], {duration:MO.ms("--dur-enter"), easing:MO.tok("--ease-out")});
    box.animate([{opacity:0, transform:"translate3d(0," + MO.px("--rise") + "px,0) scale(.98)"}, {opacity:1, transform:"none"}],
                {duration:MO.ms("--dur-enter"), easing:MO.tok("--ease-out")});
  }
  var g = $("wG"), t = 0;
  g.addEventListener("input", function(){ clearTimeout(t); t = setTimeout(paintPicker, 200); });
  g.addEventListener("keydown", function(e){ if (e.key === "Escape"){ e.stopPropagation(); closePicker(); } });
  $("wPickX").addEventListener("click", closePicker);
  $("wPickDone").addEventListener("click", closePicker);
  el.addEventListener("click", function(ev){ if (ev.target === el) closePicker(); });
  fitScrolls(el);
  paintPicker();
  setTimeout(function(){ try { g.focus({preventScroll:true}); } catch(e){} }, 40);
}
function closePicker(){
  var el = $("wPick"); if (!el || el._going) return;
  el._going = true;
  if (MO.still()){ el.remove(); return; }
  el.animate([{opacity:1}, {opacity:0}], {duration:MO.ms("--dur-exit"), easing:MO.tok("--ease-in"), fill:"forwards"}).onfinish = function(){ el.remove(); };
}
function paintPicker(){
  var box = $("wRes"); if (!box) return;
  var q = $("wG").value.trim(), seq = ++pickSeq;
  var mine = WOTHER.filter(function(o){ return !q || plain(o.name).indexOf(plain(q)) >= 0; })
    .map(function(o){ return {name:o.name, other:o, where:"Not on Steam"}; });
  $("wCats").innerHTML = PICKCATS.map(function(c){
    var n = c[0] === "other" ? '<em>' + mine.length + '</em>' : "";
    return '<button class="acatb' + (c[0] === pickCat ? " on" : "") + '" data-c="' + c[0] + '">' + c[1] + n + '</button>';
  }).join("");
  $("wCats").querySelectorAll(".acatb").forEach(function(b){
    b.addEventListener("click", function(){ pickCat = b.dataset.c; paintPicker(); });
  });
  var rows = function(items, note){
    if (seq !== pickSeq || !$("wRes")) return;
    box.innerHTML = items.length ? items.slice(0, 40).map(function(it, i){
      var got = W.extra.some(function(x){ return x.name === it.name; });
      return '<div class="arow"><span class="gthumb">' + (it.img ? '<img src="' + esc(it.img) + '" alt="">' : '<i>' + esc(it.name.charAt(0)) + '</i>') + '</span>' +
        '<div class="atext"><div class="an">' + esc(it.name) + '</div><div class="ah">' + esc(it.where) + '</div></div>' +
        '<button class="aadd' + (got ? " got" : "") + '" data-i="' + i + '">' + (got ? "Added" : "Add") + '</button></div>';
    }).join("") : '<div class="aempty">' + esc(note) + '</div>';
    box.querySelectorAll(".aadd").forEach(function(b){
      b.addEventListener("click", function(){
        var it = items[+b.dataset.i], at = -1;
        W.extra.forEach(function(x, j){ if (x.name === it.name) at = j; });
        if (at >= 0) W.extra.splice(at, 1); else W.extra.push(it);
        b.classList.toggle("got", at < 0); b.textContent = at < 0 ? "Added" : "Add";
        paintExtra(); welcomeFoot(); pickCount();
      });
    });
    pickCount();
  };
  var local = pickCat === "steam" ? [] : mine;
  if (pickCat === "other" || q.length < 2){
    rows(local, pickCat === "steam" ? "Type a name to search Steam's store." : q ? "Nothing by that name here. Try the Steam store." : "Nothing here yet.");
    return;
  }
  rows(local, "Looking...");
  fetch("/gamesearch?q=" + encodeURIComponent(q), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(d){
    var seen = {};
    local.forEach(function(m){ seen[plain(m.name)] = 1; });
    var steam = (d.items || []).filter(function(x){ return !seen[plain(x.name)]; })
      .map(function(x){ return {name:x.name, img:x.img, app:x.id, where:"On Steam"}; });
    rows(local.concat(steam), "Nothing by that name, here or on Steam.");
  }).catch(function(){ rows(local, "Steam's store did not answer. You can add any game's server later from the + at the top."); });
}
function pickCount(){
  var n = W.extra.length, el = $("wPickN");
  if (el) el.textContent = n ? n + (n === 1 ? " game added" : " games added") : "";
}
function paintExtra(){
  var box = $("wExtra"); if (!box) return;
  box.innerHTML = W.extra.map(function(x, i){
    return '<span class="gchip">' + esc(x.name) + '<button data-i="' + i + '" aria-label="Remove ' + esc(x.name) + '">' + icon("close", 14) + '</button></span>';
  }).join("");
  box.querySelectorAll("button").forEach(function(b){
    b.addEventListener("click", function(){ W.extra.splice(+b.dataset.i, 1); paintExtra(); welcomeFoot(); });
  });
}
function pickedGames(){
  return WGAMES.filter(function(g){ return W.games[g.id]; }).concat(W.extra);
}

/* the answers, as boxes: your own line first, then the internet, then each game's servers */
function welcomeBoxes(){
  var keys = ["router", "isp"], extra = [], cc = W.country, reg = cc ? regionOf(cc) : "";
  keys = keys.concat(cc === "cn" ? ["alidns", "dnspod"] : ["cloudflare", "google"]);
  var add = function(k){ if (keys.indexOf(k) < 0) keys.push(k); };
  pickedGames().forEach(function(g){
    var o = g.other;
    (g.boxes || (o && o.boxes) || ["steam"]).forEach(function(k){
      if (k === "bnet"){
        var h = (BNET[reg] || "eu") + ".actual.battle.net";
        if (!extra.some(function(x){ return x.host === h; }))
          extra.push({name:"Battle.net", host:h, group:"PLATFORM", highMs:300, probe:"tcp", port:1119, why:"Blizzard's servers for your part of the world."});
      } else add(k);
    });
    if (o && o.host && !extra.some(function(x){ return x.host === o.host; }))
      extra.push({name:o.name, host:o.host, group:"GAME", highMs:250, probe:"tcp", port:443, why:o.name + "'s own service, the one the game connects to first."});
  });
  if (!pickedGames().some(function(g){ return g.boxes && g.boxes.indexOf("steam") >= 0; }) && pickedGames().some(function(g){ return !g.other; })) add("steam");
  return keys.map(function(k){ return WBOX[k]; }).concat(extra).slice(0, 11);
}

function closeWelcome(after){
  var el = $("welcome");
  document.body.classList.remove("welcoming");
  if (MO.still()){ el.classList.remove("on"); el.innerHTML = ""; W = null; if (after) after(); return; }
  var a = el.animate([{opacity:1}, {opacity:0}], {duration:MO.ms("--dur-exit"), easing:MO.tok("--ease-in"), fill:"forwards"});
  a.onfinish = function(){ el.classList.remove("on"); el.innerHTML = ""; a.cancel(); };
  W = null;
  if (after) after();
}
function skipWelcome(){
  var again = W && W.again;
  try { localStorage.setItem("nit.welcomed", "skipped"); } catch(e){}
  closeWelcome(function(){
    revealBoard();
    /* keeps the standard boxes, and saves them so the next start is not a first one */
    if (!again && lastData && lastData.fresh) api("/targets", {targets:currentList()});
  });
}
function finishWelcome(){
  var list = welcomeBoxes(), wantRelay = list.some(function(b){ return b.dyn === "relay" && !W.off[boxId(b)]; });
  var reg = W.country ? regionOf(W.country) : "";
  try {
    localStorage.setItem("nit.welcomed", "done");
    if (W.country) localStorage.setItem("nit.country", W.country);
    if (wantRelay) localStorage.setItem("nit.wantRelay", "1");
  } catch(e){}
  if (reg && typeof saveLoc === "function"){
    var r = regionById(reg); if (r) saveLoc({region:r.id, name:r.name, how:"welcome"});
  }
  var fresh = list.filter(function(b){ return b.dyn !== "relay" && !onBoard(b) && !W.off[boxId(b)]; }).map(function(b){
    var o = {name:b.name, host:b.host, group:b.group, highMs:b.highMs, probe:b.probe, port:b.port};
    if (b.dyn) o.dyn = b.dyn;
    return o;
  });
  var targets = boardList().concat(fresh);
  api("/targets", {targets:targets}).then(function(){ setTimeout(tick, 300); });
  closeWelcome(function(){
    revealBoard();
    var n = fresh.length + (wantRelay ? 1 : 0);
    notifyConfirm(n ? "Added " + n + (n === 1 ? " box" : " boxes") + " to your board." : "Your board already had all of these.",
                  wantRelay ? "Your closest Valve relay joins them once it has been measured." : "Nothing you had was removed.");
  });
}
/* once Valve's relays are measured, the closest one joins the board, once */
function placeWantedRelay(d){
  var want = false; try { want = localStorage.getItem("nit.wantRelay") === "1"; } catch(e){}
  if (!want || !d.relays || d.relays.status !== "done" || !(d.relays.best || []).length) return;
  try { localStorage.removeItem("nit.wantRelay"); } catch(e){}
  var r = d.relays.best[0]; if (r.ms < 0) return;
  addTarget("Valve relay - " + (r.desc || r.code), r.ip, "GAME", 120, "icmp", 0);
}
/* the board arrives once there is something to show, and never behind the welcome */
function revealBoard(){
  if (!document.body.classList.contains("booting")) return;
  document.body.classList.remove("booting");
  if (!MO.still()) document.querySelectorAll(".app,.rail").forEach(function(x){
    x.animate([{opacity:0}, {opacity:1}], {duration:MO.ms("--dur-enter"), easing:MO.tok("--ease-out")});
  });
}
