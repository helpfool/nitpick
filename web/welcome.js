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
  W = {step:"planet", planet:"", country:"", games:{}, extra:[], again:!!again, q:""};
  var el = $("welcome");
  el.innerHTML =
    '<div class="wtop"><span class="wbrand"><i class="logo"></i>Nitpick</span>' +
      '<ol class="wsteps" id="wSteps"><li data-s="planet"></li><li data-s="country"></li><li data-s="games"></li><li data-s="ready"></li></ol>' +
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
var WSTEPS = ["planet", "country", "games", "ready"];
function welcomeNext(){
  if (!W) return;
  if (W.step === "planet"){ if (W.planet === "earth") welcomeGo("country", 1); }
  else if (W.step === "country") welcomeGo("games", 1);
  else if (W.step === "games"){ if (pickedGames().length) welcomeGo("ready", 1); }
  else if (W.step === "ready") finishWelcome();
}
function welcomeGo(step, dir){
  var stage = $("wStage"), html = welcomeHtml(step);
  W.step = step;
  $("wSteps").querySelectorAll("li").forEach(function(li){
    var i = WSTEPS.indexOf(li.dataset.s), at = WSTEPS.indexOf(step);
    li.className = i < at ? "done" : i === at ? "on" : "";
  });
  if (!dir || !stage.firstChild){ stage.innerHTML = html; welcomeWire(step, stage); }
  else { var neu = swapContent(stage, html, dir, "x"); welcomeWire(step, neu); }
  welcomeFoot();
}
function welcomeFoot(){
  var next = $("wNext"), say = "", ok = true, label = "Continue";
  if (W.step === "planet"){
    ok = W.planet === "earth";
    say = W.planet === "mars" ? "Mars is under construction. Nitpick does not reach that far yet." : !W.planet ? "Pick a planet to carry on." : "";
  } else if (W.step === "country"){
    label = W.country ? "Continue" : "Skip this step";
    say = W.country ? "" : "Optional. It helps pick servers near you.";
  } else if (W.step === "games"){
    var n = pickedGames().length;
    ok = n > 0;
    say = n ? n + (n === 1 ? " game picked" : " games picked") : "Pick at least one.";
  } else {
    label = "Start watching";
    say = W.again ? "This replaces the boxes you have now." : "";
  }
  next.disabled = !ok; next.textContent = label;
  $("wBack").style.visibility = W.step === "planet" ? "hidden" : "";
  swapText($("wSay"), say || " ");
}

function welcomeHtml(step){
  if (step === "planet"){
    return '<div class="wpane"><div class="whead"><h1 class="wtitle">Where are you playing from?</h1>' +
      '<p class="wlead">Nitpick watches your connection while you play and tells you, in plain words, whether a problem is yours or the game\'s.</p></div>' +
      '<div class="planets">' + PLANETS.map(function(p, i){
        var st = !p.on ? " off" : (W.planet === p.id ? " on" : "");
        return '<button class="planet' + st + '" data-p="' + p.id + '"' + (p.on ? "" : ' disabled aria-disabled="true"') +
          ' style="--pd:' + p.d + 'px;--i:' + i + '"><span class="porb"><span class="pimg"><img src="' + planetImg(p.id) + '" alt="" draggable="false"></span></span>' +
          '<b>' + p.name + '</b>' + (p.soon ? '<em>Under construction</em>' : !p.on ? '<i>Not yet</i>' : '<i>&nbsp;</i>') + '</button>';
      }).join("") + '</div></div>';
  }
  if (step === "country"){
    return '<div class="wpane"><div class="whead"><h1 class="wtitle">Which country?</h1>' +
      '<p class="wlead">So Nitpick can pick servers that answer where you are. It stays on this PC.</p></div>' +
      '<div class="wsearch"><input id="wQ" placeholder="Search for your country" autocomplete="off" spellcheck="false" value="' + esc(W.q) + '"></div>' +
      '<div class="clist fade" id="wCountries" data-fit></div></div>';
  }
  if (step === "games"){
    return '<div class="wpane"><div class="whead"><h1 class="wtitle">What do you play?</h1>' +
      '<p class="wlead">Pick as many as you like. Nitpick watches the servers each one uses.</p></div>' +
      '<div class="games">' + WGAMES.map(function(g, i){
        return '<button class="game' + (W.games[g.id] ? " on" : "") + '" data-g="' + g.id + '" style="--i:' + i + '" aria-pressed="' + (W.games[g.id] ? "true" : "false") + '">' +
          '<span class="gart"><img src="' + steamArt(g.app) + '" alt="" draggable="false" loading="eager"></span>' +
          '<span class="gname">' + esc(g.name) + '</span><i class="gtick">' + ico(GLYPH.check, 14) + '</i></button>';
      }).join("") + '</div>' +
      '<div class="gmore"><div class="wsearch small"><input id="wG" placeholder="Not here? Search for another game" autocomplete="off" spellcheck="false"></div>' +
      '<div class="gextra" id="wExtra"></div><div class="gres" id="wRes"></div></div></div>';
  }
  var list = welcomeBoxes();
  return '<div class="wpane"><div class="whead"><h1 class="wtitle">Ready.</h1>' +
    '<p class="wlead">' + (W.country ? flagImg(W.country) + ' ' + esc(countryName(W.country)) + '. ' : '') +
    'Nitpick will test these ' + list.length + ' every second, and tell you the moment one of them drops.</p></div>' +
    '<ol class="wboxes fade" data-fit>' + list.map(function(b, i){
      return '<li style="--i:' + i + '"><b>' + esc(b.name) + '</b><span>' + esc(b.why) + '</span></li>';
    }).join("") + '</ol></div>';
}

function welcomeWire(step, root){
  if (step === "planet"){
    root.querySelectorAll(".planet:not(.off)").forEach(function(b){
      b.addEventListener("click", function(){
        W.planet = b.dataset.p;
        root.querySelectorAll(".planet").forEach(function(x){ x.classList.toggle("on", x === b); });
        welcomeFoot();
      });
      b.addEventListener("dblclick", function(){ if (b.dataset.p === "earth") welcomeNext(); });
    });
  } else if (step === "country"){
    var q = root.querySelector("#wQ");
    paintCountries(root.querySelector("#wCountries"));
    q.addEventListener("input", function(){ W.q = q.value; paintCountries($("wCountries"), true); });
    q.addEventListener("keydown", function(e){
      if (e.key === "Enter"){ var f = $("wCountries").querySelector(".cty"); if (f) f.click(); }
    });
    setTimeout(function(){ try { q.focus({preventScroll:true}); } catch(e){} }, 60);
    fitScrolls(root);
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
    var g = root.querySelector("#wG"), t = 0;
    g.addEventListener("input", function(){ clearTimeout(t); t = setTimeout(function(){ searchGames(g.value); }, 220); });
    paintExtra();
  } else {
    fitScrolls(root);
  }
}

function countryName(cc){ var n = cc; (window.COUNTRIES || []).forEach(function(c){ if (c[0] === cc) n = c[1]; }); return n; }
function flagImg(cc){
  var svg = window.FLAGS && FLAGS[cc];
  return svg ? '<img class="flag" alt="" src="data:image/svg+xml,' + encodeURIComponent(svg) + '">' : '<i class="flag"></i>';
}
function plain(s){ return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
function paintCountries(box, replaced){
  var q = plain(W.q.trim()), list = (window.COUNTRIES || []).filter(function(c){ return !q || plain(c[1]).indexOf(q) >= 0 || c[0] === q; });
  list.sort(function(a, b){ return (plain(b[1]).indexOf(q) === 0) - (plain(a[1]).indexOf(q) === 0) || a[1].localeCompare(b[1]); });
  var html = list.length ? list.map(function(c){
    return '<button class="cty' + (W.country === c[0] ? " on" : "") + '" data-c="' + c[0] + '">' + flagImg(c[0]) + '<span>' + esc(c[1]) + '</span>' +
      '<i class="ctick">' + ico(GLYPH.check, 14) + '</i></button>';
  }).join("") : '<p class="wnone">No country by that name. Try its name in English.</p>';
  box.innerHTML = html;
  box.scrollTop = 0;
  if (replaced && !MO.still()) box.animate([{opacity:.4}, {opacity:1}], {duration:MO.ms("--dur-state"), easing:MO.tok("--ease")});
  box.querySelectorAll(".cty").forEach(function(b){
    b.addEventListener("click", function(){
      W.country = W.country === b.dataset.c ? "" : b.dataset.c;
      box.querySelectorAll(".cty").forEach(function(x){ x.classList.toggle("on", x.dataset.c === W.country); });
      welcomeFoot();
    });
  });
}

/* games not in the grid: Nitpick's own list first, then Steam's store */
function searchGames(q){
  var box = $("wRes"); if (!box) return;
  q = q.trim();
  if (q.length < 2){ box.innerHTML = ""; box.classList.remove("on"); return; }
  var mine = WOTHER.filter(function(o){ return plain(o.name).indexOf(plain(q)) >= 0; })
    .map(function(o){ return {name:o.name, other:o}; });
  var show = function(items, note){
    if (!W || W.step !== "games") return;
    box.classList.add("on");
    box.innerHTML = items.length ? items.slice(0, 6).map(function(it, i){
      var got = W.extra.some(function(x){ return x.name === it.name; });
      return '<button class="gr' + (got ? " got" : "") + '" data-i="' + i + '">' +
        (it.img ? '<img src="' + esc(it.img) + '" alt="">' : '<i class="gnoimg">' + esc(it.name.charAt(0)) + '</i>') +
        '<span>' + esc(it.name) + '</span><em>' + (got ? "Added" : "Add") + '</em></button>';
    }).join("") : '<p class="wnone">' + esc(note || "Nothing by that name.") + '</p>';
    box.querySelectorAll(".gr").forEach(function(b){
      b.addEventListener("click", function(){
        var it = items[+b.dataset.i];
        if (!W.extra.some(function(x){ return x.name === it.name; })) W.extra.push(it);
        b.classList.add("got"); b.querySelector("em").textContent = "Added";
        paintExtra(); welcomeFoot();
      });
    });
  };
  show(mine, "Looking...");
  fetch("/gamesearch?q=" + encodeURIComponent(q), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(d){
    var seen = {};
    mine.forEach(function(m){ seen[plain(m.name)] = 1; });
    var steam = (d.items || []).filter(function(x){ return !seen[plain(x.name)]; }).map(function(x){ return {name:x.name, img:x.img, app:x.id}; });
    show(mine.concat(steam), "Nothing by that name, and Steam's list did not answer.");
  }).catch(function(){ show(mine, "Steam's list did not answer. You can add any game's server later from the + button."); });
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
  var list = welcomeBoxes(), wantRelay = list.some(function(b){ return b.dyn === "relay"; });
  var reg = W.country ? regionOf(W.country) : "";
  try {
    localStorage.setItem("nit.welcomed", "done");
    if (W.country) localStorage.setItem("nit.country", W.country);
    if (wantRelay) localStorage.setItem("nit.wantRelay", "1");
  } catch(e){}
  if (reg && typeof saveLoc === "function"){
    var r = regionById(reg); if (r) saveLoc({region:r.id, name:r.name, how:"welcome"});
  }
  var targets = list.filter(function(b){ return b.dyn !== "relay"; }).map(function(b){
    var o = {name:b.name, host:b.host, group:b.group, highMs:b.highMs, probe:b.probe, port:b.port};
    if (b.dyn) o.dyn = b.dyn;
    return o;
  });
  pendingAdds = [];
  api("/targets", {targets:targets}).then(function(){ setTimeout(tick, 300); });
  closeWelcome(function(){
    revealBoard();
    notifyConfirm("Watching " + targets.length + " things for you.", wantRelay ? "Your closest Valve relay joins them once it has been measured." : "Add more any time with the + at the top.");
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
