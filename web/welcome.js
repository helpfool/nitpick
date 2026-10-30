/* ===========================================================================
   THE WELCOME
   Shown once, before the dashboard, the first time Nitpick runs, and again
   from Settings. One screen that builds downward: the planets first; a
   planet picked, they shrink up out of the way and the countries arrive
   below; a country picked, it settles on its own row and the games arrive
   below that; the games picked, one button shows the servers they use, all
   ticked, and adds them to the boxes already there. Nothing is ever removed.
   =========================================================================== */
/* Every planet asks where on it you are, as Earth asks for your country:
   real places, each with one true thing about it. Only once it is answered
   does it say Nitpick does not reach there yet, and what a ping from there
   would be. rt: a ping there and back to Earth, in minutes, nearest to
   farthest apart in their orbits. */
var PLANETS = [
  {id:"mercury", name:"Mercury", d:58, q:"Where On Mercury?", lead:"The planet nearest the Sun. One day there lasts two of its years.", rt:[8.6, 24.6],
   at:[["Caloris Basin", "One of the largest impact basins in the solar system, about 1,550 km across."],
       ["The North Pole", "Its craters never see the Sun, and MESSENGER found water ice inside them."],
       ["The Day Side", "About 430 °C at noon, hot enough to melt lead."],
       ["The Night Side", "About -180 °C. With no air to hold the heat, it all goes."]]},
  {id:"venus", name:"Venus", d:80, q:"Where On Venus?", lead:"Wrapped in clouds of sulphuric acid, and turning backwards.", rt:[4.2, 28.9],
   at:[["The Clouds, 50 km Up", "About one atmosphere, as on Earth's ground: the most Earth-like air anywhere but here."],
       ["Maxwell Montes", "Its highest mountains, about 11 km tall."],
       ["The Surface", "About 465 °C, under air 92 times as heavy as ours."]]},
  {id:"earth", name:"Earth", d:96},
  {id:"mars", name:"Mars", d:72, q:"Where On Mars?", lead:"Half as wide as Earth, with a day only 40 minutes longer.", rt:[6.1, 44.6],
   at:[["Jezero Crater", "An old lake bed. Perseverance has been exploring it since 2021."],
       ["Gale Crater", "Curiosity has been climbing the mountain in its middle since 2012."],
       ["Olympus Mons", "The tallest volcano in the solar system, about 22 km high."],
       ["Valles Marineris", "A canyon system about 4,000 km long."]],
   via:"Your packets would hop up to an orbiter, then down to one of NASA's Deep Space Network dishes."},
  {id:"jupiter", name:"Jupiter", d:150, q:"Which Moon Of Jupiter?", lead:"Jupiter is gas all the way down: there is no ground to stand on.", rt:[65.7, 107.3],
   at:[["Io", "The most volcanic place in the solar system."],
       ["Europa", "A salty ocean under its ice."],
       ["Ganymede", "The largest moon in the solar system, wider than Mercury."],
       ["Callisto", "One of the most cratered surfaces known."]]},
  {id:"saturn", name:"Saturn", d:150, q:"Which Moon Of Saturn?", lead:"Lighter than water: in a big enough bath, Saturn would float.", rt:[133, 185],
   at:[["Titan", "Air thicker than Earth's, and lakes of liquid methane."],
       ["Enceladus", "Jets of water ice from an ocean under its crust."],
       ["Mimas", "One crater, Herschel, a third as wide as the moon itself."],
       ["Iapetus", "One side as dark as coal, the other as bright as snow."]]},
  {id:"uranus", name:"Uranus", d:104, q:"Which Moon Of Uranus?", lead:"It rolls round the Sun on its side, tipped over by 98 degrees.", rt:[288, 351],
   at:[["Miranda", "Verona Rupes, a cliff thought to be up to 20 km tall."],
       ["Titania", "The largest of Uranus' moons."],
       ["Ariel", "The brightest of Uranus' moons."],
       ["Oberon", "The farthest out of its large moons."]]},
  {id:"neptune", name:"Neptune", d:100, q:"Which Moon Of Neptune?", lead:"The windiest planet: its storms blow at about 2,000 km/h.", rt:[479, 521],
   at:[["Triton", "It goes round Neptune backwards, and Voyager 2 saw geysers on it."],
       ["Proteus", "A dark, boxy moon, about as big as a moon can be without being pulled round."],
       ["Nereid", "Its orbit is one of the most stretched of any moon."]]}
];
function rtWords(m){
  if (m < 60) return Math.round(m) + " minutes";
  var h = Math.floor(m / 60), r = Math.round(m - h * 60);
  return h + (h === 1 ? " hour" : " hours") + (r ? " " + r + " min" : "");
}
/* the single-file build carries the pictures inline, as PLANETURI */
function planetImg(id){ return (window.PLANETURI && PLANETURI[id]) || "img/planets/" + id + ".webp"; }

/* The boxes a welcome can put on the board. Every host here is one the thing's
   own client talks to, and the same everywhere in the world. */
var WBOX = {
  router:   {name:"Your Router", host:"", dyn:"gateway", group:"LOCAL", highMs:50, probe:"icmp", port:0,
             why:"Your own router. If this wobbles, nothing past it can be trusted."},
  isp:      {name:"Your Internet Provider", host:"", dyn:"isp", group:"NEARBY", highMs:150, probe:"icmp", port:0,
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
  relay:    {name:"Your Steam Relay", host:"", dyn:"relay", group:"GAME", highMs:120, probe:"icmp", port:0,
             why:"The Steam relay your CS2, Dota 2 and PUBG matches run through: always the fastest one from where you are."},
  xbox:     {name:"Xbox Network", host:"title.mgt.xboxlive.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
             why:"Microsoft's games sign in and find matches through the Xbox network."},
  psn:      {name:"PlayStation Network", host:"auth.api.sonyentertainmentnetwork.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
             why:"Sony's account service, which its PC games sign in to."},
  ea:       {name:"EA", host:"signin.ea.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
             why:"EA's sign-in. Its games will not start without it."},
  rockstar: {name:"Rockstar", host:"prod.ros.rockstargames.com", group:"GAME", highMs:250, probe:"tcp", port:443,
             why:"Rockstar's online services. GTA Online and Red Dead Online will not start without them."},
  rust:     {name:"Rust", host:"companion-rust.facepunch.com", group:"GAME", highMs:250, probe:"tcp", port:443,
             why:"Facepunch's own Rust service."},
  pubg:     {name:"PUBG", host:"api.pubg.com", group:"GAME", highMs:250, probe:"tcp", port:443,
             why:"PUBG's own service. Matches ride Valve's relays."},
  epic:     {name:"Epic Games", host:"account-public-service-prod.ol.epicgames.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
             why:"The Epic account every Epic game signs in through."},
  riot:     {name:"Riot", host:"auth.riotgames.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
             why:"Riot's login, shared by Valorant, League and Teamfight Tactics."},
  ubisoft:  {name:"Ubisoft Connect", host:"public-ubiservices.ubi.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
             why:"Ubisoft's services, which Rainbow Six Siege signs in through."},
  cod:      {name:"Call of Duty", host:"my.callofduty.com", group:"GAME", highMs:300, probe:"tcp", port:443,
             why:"Activision's Call of Duty services."},
  mojang:   {name:"Minecraft", host:"sessionserver.mojang.com", group:"GAME", highMs:300, probe:"tcp", port:443,
             why:"Mojang's sign-in service, which every Minecraft server checks you against."},
  roblox:   {name:"Roblox", host:"gamejoin.roblox.com", group:"GAME", highMs:300, probe:"tcp", port:443,
             why:"Where Roblox sends you when you join a game."},
  discord:  {name:"Discord Voice", host:"discord.media", group:"VOICE", highMs:150, probe:"tcp", port:443,
             why:"Where your voice goes when you play with friends."}
};
/* The games, in the order they are offered. app: its Steam app, for its
   picture; site: where its picture comes from when it is not on Steam. Both
   are fetched straight from the internet when the list is shown; a picture
   that cannot be had is a plain tile with the game's first letter. boxes:
   what it talks to, from WBOX, "bnet" for Blizzard's own. */
var WGAMES = [
  ["cs2", "Counter-Strike 2", 730, "", ["relay", "steam"]],
  ["valorant", "Valorant", 0, "playvalorant.com", ["riot"]],
  ["fortnite", "Fortnite", 0, "fortnite.com", ["epic"]],
  ["pubg", "PUBG: Battlegrounds", 578080, "", ["pubg", "relay", "steam"]],
  ["apex", "Apex Legends", 1172470, "", ["ea", "steam"]],
  ["warzone", "Call of Duty: Warzone", 1962663, "callofduty.com", ["cod", "bnet", "steam"]],
  ["bo7", "Call of Duty: Black Ops 7", 3606480, "callofduty.com", ["cod", "bnet", "steam"]],
  ["bf6", "Battlefield 6", 2807960, "", ["ea", "steam"]],
  ["ow2", "Overwatch 2", 2357570, "", ["bnet", "steam"]],
  ["r6", "Rainbow Six Siege", 359550, "", ["ubisoft", "steam"]],
  ["rivals", "Marvel Rivals", 2767030, "", ["steam"]],
  ["deltaforce", "Delta Force", 2507950, "", ["steam"]],
  ["finals", "The Finals", 2073850, "", ["steam"]],
  ["tarkov", "Escape from Tarkov", 3932890, "escapefromtarkov.com", []],
  ["arc", "ARC Raiders", 1808500, "", ["steam"]],
  ["destiny2", "Destiny 2", 1085660, "", ["steam"]],
  ["halo", "Halo Infinite", 1240440, "", ["xbox", "steam"]],
  ["tf2", "Team Fortress 2", 440, "", ["relay", "steam"]],
  ["splitgate2", "Splitgate 2", 2972550, "", ["steam"]],
  ["hunt", "Hunt: Showdown 1896", 594650, "", ["steam"]],
  ["helldivers2", "Helldivers 2", 553850, "", ["psn", "steam"]],
  ["drg", "Deep Rock Galactic", 548430, "", ["steam"]],
  ["sandstorm", "Insurgency: Sandstorm", 581320, "", ["steam"]],
  ["squad", "Squad", 393380, "", ["steam"]],
  ["hll", "Hell Let Loose", 686810, "", ["steam"]],
  ["warthunder", "War Thunder", 236390, "", ["steam"]],
  ["wot", "World of Tanks", 1407200, "", ["steam"]],
  ["wows", "World of Warships", 552990, "", ["steam"]],
  ["enlisted", "Enlisted", 2051620, "", ["steam"]],
  ["rust", "Rust", 252490, "", ["rust", "steam"]],
  ["dota2", "Dota 2", 570, "", ["relay", "steam"]],
  ["lol", "League of Legends", 0, "leagueoflegends.com", ["riot"]],
  ["tft", "Teamfight Tactics", 0, "teamfighttactics.leagueoflegends.com", ["riot"]],
  ["smite2", "Smite 2", 2437170, "", ["steam"]],
  ["aoe4", "Age of Empires IV", 1466860, "", ["xbox", "steam"]],
  ["sc2", "StarCraft II", 0, "starcraft2.blizzard.com", ["bnet"]],
  ["coh3", "Company of Heroes 3", 1677280, "", ["steam"]],
  ["twwh3", "Total War: Warhammer III", 1142710, "", ["steam"]],
  ["civ7", "Sid Meier's Civilization VII", 1295660, "", ["steam"]],
  ["vt2", "Warhammer: Vermintide 2", 552500, "", ["steam"]],
  ["wow", "World of Warcraft", 0, "worldofwarcraft.blizzard.com", ["bnet"]],
  ["ffxiv", "Final Fantasy XIV", 39210, "", ["steam"]],
  ["gw2", "Guild Wars 2", 1284210, "", ["steam"]],
  ["eso", "The Elder Scrolls Online", 306130, "", ["steam"]],
  ["bdo", "Black Desert Online", 582660, "", ["steam"]],
  ["lostark", "Lost Ark", 1599340, "", ["steam"]],
  ["newworld", "New World: Aeternum", 1063730, "", ["steam"]],
  ["albion", "Albion Online", 761890, "", ["steam"]],
  ["osrs", "Old School RuneScape", 1343370, "", ["steam"]],
  ["rs3", "RuneScape", 1343400, "", ["steam"]],
  ["tl", "Throne and Liberty", 2429640, "", ["steam"]],
  ["eve", "EVE Online", 8500, "", ["steam"]],
  ["starcitizen", "Star Citizen", 0, "robertsspaceindustries.com", []],
  ["poe2", "Path of Exile 2", 2694490, "", ["steam"]],
  ["d4", "Diablo IV", 2344520, "", ["bnet", "steam"]],
  ["lastepoch", "Last Epoch", 899770, "", ["steam"]],
  ["warframe", "Warframe", 230410, "", ["steam"]],
  ["genshin", "Genshin Impact", 0, "genshin.hoyoverse.com", []],
  ["hsr", "Honkai: Star Rail", 0, "hsr.hoyoverse.com", []],
  ["zzz", "Zenless Zone Zero", 0, "zenless.hoyoverse.com", []],
  ["wuwa", "Wuthering Waves", 3513350, "wutheringwaves.kurogames.com", ["steam"]],
  ["nightreign", "Elden Ring Nightreign", 2622380, "", ["steam"]],
  ["mhwilds", "Monster Hunter Wilds", 2246340, "", ["steam"]],
  ["minecraft", "Minecraft", 0, "minecraft.net", ["mojang"]],
  ["roblox", "Roblox", 0, "roblox.com", ["roblox"]],
  ["valheim", "Valheim", 892970, "", ["steam"]],
  ["palworld", "Palworld", 1623730, "", ["steam"]],
  ["asa", "ARK: Survival Ascended", 2399830, "", ["steam"]],
  ["7dtd", "7 Days to Die", 251570, "", ["steam"]],
  ["conan", "Conan Exiles", 440900, "", ["steam"]],
  ["dayz", "DayZ", 221100, "", ["steam"]],
  ["pz", "Project Zomboid", 108600, "", ["steam"]],
  ["vrising", "V Rising", 1604030, "", ["steam"]],
  ["enshrouded", "Enshrouded", 1203620, "", ["steam"]],
  ["sotf", "Sons of the Forest", 1326470, "", ["steam"]],
  ["corekeeper", "Core Keeper", 1621690, "", ["steam"]],
  ["terraria", "Terraria", 105600, "", ["steam"]],
  ["satisfactory", "Satisfactory", 526870, "", ["steam"]],
  ["grounded2", "Grounded 2", 2661300, "", ["xbox", "steam"]],
  ["stardew", "Stardew Valley", 413150, "", ["steam"]],
  ["nms", "No Man's Sky", 275850, "", ["steam"]],
  ["gtao", "Grand Theft Auto Online", 271590, "", ["rockstar", "steam"]],
  ["fivem", "FiveM", 0, "fivem.net", ["rockstar"]],
  ["rdo", "Red Dead Online", 1404210, "", ["rockstar", "steam"]],
  ["sot", "Sea of Thieves", 1172620, "", ["xbox", "steam"]],
  ["dbd", "Dead by Daylight", 381210, "", ["steam"]],
  ["phasmo", "Phasmophobia", 739630, "", ["steam"]],
  ["lethal", "Lethal Company", 1966720, "", ["steam"]],
  ["outlast", "The Outlast Trials", 1304930, "", ["steam"]],
  ["amongus", "Among Us", 945360, "", ["steam"]],
  ["fallguys", "Fall Guys", 1097150, "", ["epic", "steam"]],
  ["rl", "Rocket League", 252950, "rocketleague.com", ["epic"]],
  ["fc26", "EA Sports FC 26", 3405690, "", ["ea", "steam"]],
  ["efootball", "eFootball", 1665460, "", ["steam"]],
  ["nba2k26", "NBA 2K26", 3472040, "", ["steam"]],
  ["madden26", "Madden NFL 26", 3230400, "", ["ea", "steam"]],
  ["f125", "F1 25", 3059520, "", ["ea", "steam"]],
  ["fh6", "Forza Horizon 6", 0, "forza.net", ["xbox"]],
  ["gt7", "Gran Turismo 7", 0, "gran-turismo.com", ["psn"]],
  ["iracing", "iRacing", 266410, "", ["steam"]],
  ["trackmania", "Trackmania", 2225070, "", ["ubisoft", "steam"]],
  ["sf6", "Street Fighter 6", 1364780, "", ["steam"]],
  ["tekken8", "Tekken 8", 1778820, "", ["steam"]],
  ["mk1", "Mortal Kombat 1", 1971870, "", ["steam"]],
  ["hearthstone", "Hearthstone", 0, "hearthstone.blizzard.com", ["bnet"]],
  ["snap", "Marvel Snap", 1997040, "", ["steam"]],
  ["tcgp", "Pokemon TCG Pocket", 0, "tcgpocket.pokemon.com", []],
  ["freefire", "Free Fire", 0, "ff.garena.com", []],
  ["pubgm", "PUBG Mobile", 0, "pubgmobile.com", []],
  ["codm", "Call of Duty: Mobile", 0, "callofduty.com", ["cod"]],
  ["mlbb", "Mobile Legends: Bang Bang", 0, "mobilelegends.com", []],
  ["hok", "Honor of Kings", 0, "honorofkings.com", []],
  ["arenabreakout", "Arena Breakout", 0, "arenabreakout.com", []],
  ["clashroyale", "Clash Royale", 0, "clashroyale.com", []],
  ["coc", "Clash of Clans", 0, "clashofclans.com", []],
  ["brawlstars", "Brawl Stars", 0, "brawlstars.com", []],
  ["pogo", "Pokemon GO", 0, "pokemongolive.com", []],
  ["candycrush", "Candy Crush Saga", 0, "candycrushsaga.com", []],
  ["monopolygo", "Monopoly Go", 0, "monopolygo.com", []]
].map(function(g){ return {id:g[0], name:g[1], app:g[2], site:g[3], boxes:g[4]}; });
/* what is offered first: some of the games with the most players on Steam,
   most played first. Everything else is a search away */
var TOPGAMES = ["cs2", "dota2", "pubg", "apex", "rivals", "bf6", "arc", "rust", "deltaforce", "gtao",
                "warframe", "r6", "helldivers2", "warzone", "ow2", "tf2", "dbd", "poe2", "warthunder", "destiny2"];
/* a game's picture, straight from the internet: Steam's header for a Steam
   game, the game's own site icon for the rest */
function gameArt(g){ return g.app ? "https://cdn.cloudflare.steamstatic.com/steam/apps/" + g.app + "/header.jpg" : g.site ? siteIcon(g.site) : ""; }
/* its poster, standing: Steam's library art, then its header, then its first letter */
function posterArt(g){ return g.app ? "https://cdn.cloudflare.steamstatic.com/steam/apps/" + g.app + "/library_600x900.jpg" : ""; }
function siteIcon(site){ return "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(site) + "&sz=128"; }
/* where a country plays from, for Battle.net and the region in Add a box */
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
  W = {planet:"", country:"", games:{}, extra:[], again:!!again, q:"", gq:"", off:{}, stage:"planet"};
  var el = $("welcome");
  el.innerHTML =
    '<div class="wtop"><span class="wbrand"><i class="logo"></i>Nitpick</span>' +
      '<button class="wskip" id="wSkip">' + (again ? "Close" : "Skip Setup") + '</button></div>' +
    '<div class="wscroll" id="wScroll"><div class="wcol" id="wCol">' +
      '<section class="wsec wwhere" id="wWhere"><div class="whead"><h1 class="wtitle">Where Are You Playing From?</h1>' +
        '<p class="wlead">Nitpick watches your router, your line and the game\'s servers side by side, every second, so you can see where a problem starts.</p></div>' +
        '<div class="planets">' + PLANETS.map(function(p, i){
          return '<button class="planet" data-p="' + p.id + '" style="--pd:' + p.d + 'px;--i:' + i + '"><span class="porb"><span class="pimg"><img src="' + planetImg(p.id) + '" alt="" draggable="false"></span></span>' +
            '<b>' + p.name + '</b></button>';
        }).join("") + '</div></section>' +
    '</div></div>' +
    '<div class="wdock" id="wDock"><button class="btn primary wgo" id="wGo" hidden></button></div>';
  document.body.classList.add("welcoming");
  el.classList.add("on");
  $("wSkip").addEventListener("click", skipWelcome);
  $("wGo").addEventListener("click", welcomeGo);
  wireWhere();
  paintGo();
}

/* ---- the planets ---- */
function planetById(id){ return PLANETS.filter(function(p){ return p.id === id; })[0]; }
function wireWhere(){
  $("wWhere").querySelectorAll(".planet").forEach(function(b){
    b.addEventListener("click", function(){ pickPlanet(b.dataset.p); });
  });
}
function pickPlanet(id){
  var sec = $("wWhere"), first = !W.planet;
  if (W.planet === id) return;
  W.planet = id;
  sec.querySelectorAll(".planet").forEach(function(x){ x.classList.toggle("on", x.dataset.p === id); });
  dropBelow(sec);
  /* the planets move up out of the way by their transforms alone, then what comes next arrives */
  var wait = first ? compactWhere(sec) : 0;
  setTimeout(function(){ if (W && W.planet === id){ if (id === "earth") addCountry(); else addPlace(planetById(id)); } }, wait);
}
/* the planets' row, from the middle of the window to a short row at the top:
   laid out once in its new place, then carried there from the old one */
function compactWhere(sec){
  var parts = Array.prototype.slice.call(sec.querySelectorAll(".wtitle, .planet"));
  var before = parts.map(function(x){ return x.getBoundingClientRect(); });
  sec.classList.add("compact");
  if (MO.still()) return 0;
  var dur = MO.ms("--dur-enter"), ease = MO.tok("--ease-out");
  parts.forEach(function(x, i){
    var a = before[i], b = x.getBoundingClientRect(); if (!b.width || !b.height) return;
    x.animate([{transformOrigin:"0 0", transform:"translate(" + (a.left - b.left) + "px," + (a.top - b.top) + "px) scale(" + a.width / b.width + "," + a.height / b.height + ")"},
               {transformOrigin:"0 0", transform:"none"}], {duration:dur, easing:ease});
  });
  return dur;
}
/* any planet but Earth: where on it, then what a ping from there would be */
function addPlace(p){
  var sec = document.createElement("section");
  sec.className = "wsec wplace"; sec.id = "wPlace";
  sec.innerHTML = '<div class="wchead"><b>' + esc(p.q) + '</b><span>' + esc(p.lead) + '</span></div>' +
    '<div class="wplaces">' + p.at.map(function(a, i){
      return '<button class="wspot" data-i="' + i + '"><b>' + esc(a[0]) + '</b><span>' + esc(a[1]) + '</span></button>';
    }).join("") + '</div><div class="wfar" id="wFar" hidden></div>';
  arrive(sec, 0);
  sec.querySelectorAll(".wspot").forEach(function(b){
    b.addEventListener("click", function(){
      sec.querySelectorAll(".wspot").forEach(function(x){ x.classList.toggle("on", x === b); });
      var a = p.at[+b.dataset.i], far = $("wFar");
      far.innerHTML = '<b>Nitpick is not supported on ' + esc(p.name) + ' yet.</b>' +
        '<div class="wfarping"><span class="splab">One Ping From ' + esc(a[0]) + ' To Earth And Back</span><em>' + rtWords(p.rt[0]) + ' to ' + rtWords(p.rt[1]) + '</em></div>' +
        '<p>That is ' + Math.round(p.rt[0] * 60000).toLocaleString("en") + ' to ' + Math.round(p.rt[1] * 60000).toLocaleString("en") +
        ' ms, depending on where the two planets are in their orbits: light itself takes that long. Nitpick calls anything over 300 ms slow.' + (p.via ? " " + esc(p.via) : "") + '</p>' +
        '<button class="btn primary" id="wEarth">Back To Earth</button>';
      far.hidden = false;
      $("wEarth").addEventListener("click", function(){ pickPlanet("earth"); });
      if (!MO.still()) far.animate([{opacity:0, transform:"translate3d(0," + MO.px("--rise") + "px,0)"}, {opacity:1, transform:"none"}], {duration:MO.ms("--dur-enter"), easing:MO.tok("--ease-out")});
      setTimeout(function(){ showSec(far); }, 40);
    });
  });
}
/* everything under a section goes when the choice above it changes */
function dropBelow(sec){
  var n = sec.nextElementSibling;
  while (n){ var x = n.nextElementSibling; n.remove(); n = x; }
  /* back at the countries there is nothing to press: a country picked moves on by itself */
  W.stage = sec.id === "wWhere" ? "planet" : sec.id === "wCountry" ? "country" : sec.id === "wGames" ? "games" : W.stage;

  paintGo();
}
/* a new section arrives under the last, and the page brings it into view */
function arrive(sec, delay){
  $("wCol").appendChild(sec);
  if (!MO.still()) sec.animate([{opacity:0, transform:"translate3d(0," + MO.px("--rise") + "px,0)"}, {opacity:1, transform:"none"}],
                               {duration:MO.ms("--dur-enter"), delay:delay || 0, easing:MO.tok("--ease-out"), fill:"backwards"});
  setTimeout(function(){ showSec(sec); }, (delay || 0) + 40);
}
function showSec(sec){
  var sc = $("wScroll"); if (!sc || !sec.isConnected) return;
  var top = sc.scrollTop + sec.getBoundingClientRect().top - sc.getBoundingClientRect().top;
  sc.scrollTo({top:Math.max(0, top - MO.px("--sp-48")), behavior:MO.still() ? "auto" : "smooth"});
}

/* ---- the country ---- */
function addCountry(){
  if ($("wCountry")) return;
  var sec = document.createElement("section");
  sec.className = "wsec wcountry"; sec.id = "wCountry";
  sec.innerHTML = '<div class="wchead"><b>Which Country?</b><span>So Nitpick can pick servers that answer where you are. It stays on this PC.</span></div>' +
    '<button class="wpicked" id="wPicked" hidden></button>' +
    '<div class="wcbody"><div class="wcin"><div class="wsearch"><input id="wQ" placeholder="Search for your country" autocomplete="off" spellcheck="false"></div>' +
    '<div class="wlistbox"><div class="wframe"><div class="clist" id="wCountries"></div></div></div></div></div>';
  W.country = "";
  arrive(sec, MO.ms("--dur-quick"));
  $("wPicked").addEventListener("click", function(){ sec.classList.remove("picked"); $("wPicked").hidden = true; dropBelow(sec); setTimeout(function(){ showSec(sec); }, 40); });
  var q = sec.querySelector("#wQ");
  paintCountries($("wCountries"));
  q.addEventListener("input", function(){ W.q = q.value; paintCountries($("wCountries"), true); });
  q.addEventListener("keydown", function(e){ if (e.key === "Enter"){ var f = $("wCountries").querySelector(".cty"); if (f) f.click(); } });
  setTimeout(function(){ try { q.focus({preventScroll:true}); } catch(e){} }, MO.ms("--dur-enter"));
}
function countryName(cc){ var n = cc; (window.COUNTRIES || []).forEach(function(c){ if (c[0] === cc) n = c[1]; }); return n; }
function flagImg(cc, cls){
  var svg = window.FLAGS && FLAGS[cc];
  return svg ? '<img class="flag' + (cls ? " " + cls : "") + '" alt="" decoding="async" src="data:image/svg+xml,' + encodeURIComponent(svg) + '">' : '<i class="flag' + (cls ? " " + cls : "") + '"></i>';
}
function plain(s){ return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
/* The rows that fill the view are built at once; the rest follow a few at a
   time, below the fold, so the list never stalls the page as it arrives. */
var ctyRun = 0;
function paintCountries(box, replaced){
  var q = plain(W.q.trim()), list = (window.COUNTRIES || []).filter(function(c){ return !q || plain(c[1]).indexOf(q) >= 0 || c[0] === q; });
  var geo = !q && window.lastData && lastData.geo;
  list.sort(function(a, b){ return (b[0] === geo) - (a[0] === geo) || (plain(b[1]).indexOf(q) === 0) - (plain(a[1]).indexOf(q) === 0) || a[1].localeCompare(b[1]); });
  var row = function(c){
    return '<button class="cty' + (W.country === c[0] ? " on" : "") + '" data-c="' + c[0] + '">' + flagImg(c[0]) + '<span>' + esc(c[1]) + '</span>' +
      (c[0] === geo ? '<em class="ctygeo">Your Windows Region</em>' : '') + '</button>';
  };
  var run = ++ctyRun, first = 40, step = 40;
  box.innerHTML = list.length ? list.slice(0, first).map(row).join("") : '<p class="wnone">No country by that name. Try its name in English.</p>';
  box.parentNode.scrollTop = 0;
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
/* a country clicked is chosen, and the page moves straight on */
document.addEventListener("click", function(ev){
  var b = ev.target.closest ? ev.target.closest("#wCountries .cty") : null;
  if (!b || !W) return;
  pickCountry(b.dataset.c);
});
function pickCountry(cc){
  W.country = cc;
  var sec = $("wCountry");
  /* the country picked, large, is itself the way back to the list */
  var p = $("wPicked");
  p.innerHTML = flagImg(cc, "big") + '<b>' + esc(countryName(cc)) + '</b><span class="wagain">' + ico(GLYPH.dots, 14) + 'Choose Again</span>';
  p.title = "Pick another country"; p.hidden = false;
  sec.classList.add("picked");
  addGames();
}

/* ---- the games ----
   Three parts, top to bottom. What is chosen, as chips, each one a press
   away from being taken out again. Then the most played on Steam, as posters
   in one row that the mouse wheel scrolls sideways. Then search: what it
   finds lands under it, while the row of posters stays where it is, so a
   game can be picked from either. Once the servers are asked for, the row
   and the search fold away and the chips stay, with the way back to them. */
function addGames(){
  if ($("wGames")) { showSec($("wGames")); paintGo(); return; }
  var sec = document.createElement("section");
  sec.className = "wsec wgames"; sec.id = "wGames";
  var top = TOPGAMES.map(gameById).filter(Boolean);
  sec.innerHTML = '<div class="whead"><h2 class="wtitle2">What Do You Play?</h2><p class="wlead">Pick every game you play, from the posters or by searching. Nitpick watches the servers each one uses.</p></div>' +
    '<div class="gchosen" id="wChosen"><span class="splab">Your Games</span><div class="gchips" id="wChips"></div>' +
      '<button class="minibtn gmore" id="wMore" hidden>Add More Games</button></div>' +
    '<div class="wcbody"><div class="wcin wgin">' +
      '<div class="gtop"><div class="sechead">The Most Played On Steam</div>' +
        '<div class="growwrap"><div class="grow" id="wGameList">' + top.map(gameTile).join("") + '</div></div></div>' +
      '<div class="gfind"><div class="wsearch gsearch">' + ico('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>', 20) +
        '<input id="wG" placeholder="Not there? Search for any game, on Steam or in Nitpick\'s list" autocomplete="off" spellcheck="false"></div>' +
        '<div class="gres" id="wRes"></div></div>' +
    '</div></div>';
  arrive(sec, MO.ms("--dur-quick"));
  sec.querySelectorAll("#wGameList .gpost").forEach(wireTile);
  rowScroll($("wGameList"));
  var g = sec.querySelector("#wG"), t = 0;
  g.addEventListener("input", function(){ clearTimeout(t); t = setTimeout(paintSearch, 220); });
  g.addEventListener("keydown", function(e){ if (e.key === "Enter"){ var f = $("wRes").querySelector(".gpost:not(.done)"); if (f) f.click(); } });
  $("wChips").addEventListener("click", function(e){ var c = e.target.closest(".gchip"); if (c) toggleGame(c.dataset.g); });
  $("wMore").addEventListener("click", function(){ if (W.stage === "servers") dropBelow(sec); sec.classList.remove("picked"); W.stage = "games"; paintMine(); paintGo(); setTimeout(function(){ showSec(sec); }, 40); });
  W.stage = "games";
  paintMine();
  paintGo();
}
/* the row of posters: the mouse wheel moves it sideways, and its ends fade
   only where there is more to see */
function rowScroll(row){
  var ends = function(){
    var w = row.parentNode, max = row.scrollWidth - row.clientWidth - 1;
    w.classList.toggle("more-l", row.scrollLeft > 1);
    w.classList.toggle("more-r", row.scrollLeft < max);
  };
  row.addEventListener("wheel", function(e){
    var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY, max = row.scrollWidth - row.clientWidth;
    if (!d || (d < 0 && row.scrollLeft <= 0) || (d > 0 && row.scrollLeft >= max - 1)) return;
    e.preventDefault();
    row.scrollLeft += d * (e.deltaMode === 1 ? 40 : 1);
  }, {passive:false});
  row.addEventListener("scroll", ends, {passive:true});
  try { new ResizeObserver(ends).observe(row); } catch(e){}
  ends();
}
/* reopened from About, a game whose every server is already on the board has nothing to add */
function gameDone(g){
  if (!W.again) return false;
  var bx = boxesFor([g]);
  return bx.length > 0 && bx.every(function(b){ return onBoard(b); });
}
function gameTile(g){
  var done = gameDone(g), on = !!W.games[g.id], poster = posterArt(g), art = gameArt(g);
  return '<button class="gpost' + (on ? " on" : "") + (done ? " done" : "") + '" data-g="' + esc(g.id) + '"' + (done ? ' disabled' : '') +
    ' aria-pressed="' + (on ? "true" : "false") + '">' +
    '<span class="gpic' + (poster || art ? "" : " noart") + '">' + (poster || art ? '<img src="' + esc(poster || art) + '" alt="" draggable="false" loading="lazy" decoding="async">' : '') +
    '<i>' + esc(g.name.charAt(0)) + '</i><b class="gpn">' + esc(g.name) + '</b><span class="gmark">' + ico(GLYPH.check, 14) + '</span></span>' +
    '<span class="gname">' + esc(g.name) + '</span><em class="gstate">' + (done ? "On Your Board" : on ? "Added" : "") + '</em></button>';
}
/* a poster that will not load gives way to the game's header, then to its first letter */
function posterFallback(img, g){
  img.addEventListener("error", function(){
    var head = gameArt(g);
    if (head && img.dataset.tried !== "head" && img.src !== head){ img.dataset.tried = "head"; img.src = head; img.closest(".gpic").classList.add("wide"); return; }
    if (g && g.tiny && img.dataset.tried !== "tiny"){ img.dataset.tried = "tiny"; img.src = g.tiny; img.closest(".gpic").classList.add("wide"); return; }
    if (g && g.site && img.dataset.tried !== "site"){ img.dataset.tried = "site"; img.src = siteIcon(g.site); return; }
    img.closest(".gpic").classList.add("noart");
  });
  if (img.complete && !img.naturalWidth) img.dispatchEvent(new Event("error"));
}
function wireTile(b){
  var g = gameById(b.dataset.g), img = b.querySelector("img");
  if (img) posterFallback(img, g);
  b.addEventListener("click", function(){ if (!b.disabled) toggleGame(b.dataset.g); });
}
/* one game in or out, wherever it is shown */
function toggleGame(id){
  if (W.games[id]) delete W.games[id]; else W.games[id] = 1;
  var on = !!W.games[id];
  document.querySelectorAll('#wGames .gpost[data-g="' + id + '"]').forEach(function(b){
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    b.querySelector(".gstate").textContent = on ? "Added" : "";
  });
  sfx(on ? "toggle-on" : "toggle-off");
  if (W.stage === "servers") dropBelow($("wGames"));
  W.stage = "games";
  paintMine(); paintGo();
}
/* what is chosen, as chips: each one, pressed, takes its game out again */
function paintMine(){
  var list = pickedGames(), box = $("wChips"); if (!box) return;
  var picked = $("wGames").classList.contains("picked");
  $("wChosen").classList.toggle("none", !list.length);
  box.innerHTML = list.length ? list.map(function(g){
    var art = gameArt(g) || posterArt(g);
    return '<button class="gchip" type="button" data-g="' + esc(g.id) + '" title="Take ' + esc(g.name) + ' out">' +
      '<span class="gchipic' + (art ? "" : " noart") + '">' + (art ? '<img src="' + esc(art) + '" alt="">' : '') + '<i>' + esc(g.name.charAt(0)) + '</i></span>' +
      '<span class="gchipn">' + esc(g.name) + '</span>' + ico(GLYPH.cross || '<path d="M7 7l10 10M17 7L7 17"/>', 12) + '</button>';
  }).join("") : '<span class="gnone">None yet. Pick from the posters below, or search.</span>';
  box.querySelectorAll(".gchipic img").forEach(function(img){ img.addEventListener("error", function(){ img.closest(".gchipic").classList.add("noart"); img.remove(); }); });
  $("wMore").hidden = !picked;
}
function gameById(id){ var hit = null; WGAMES.concat(W ? W.extra : []).forEach(function(g){ if (g.id === id) hit = g; }); return hit; }
/* any game, looked for right here: Nitpick's own list first, then Steam's store */
var gSeq = 0;
function paintSearch(){
  var box = $("wRes"); if (!box) return;
  var q = $("wG").value.trim(), seq = ++gSeq;
  if (q.length < 2){ box.innerHTML = ""; return; }
  var mine = WGAMES.filter(function(g){ return plain(g.name).indexOf(plain(q)) >= 0; });
  var show = function(items, note){
    if (seq !== gSeq) return;
    box.innerHTML = (items.length ? '<div class="sechead">Found</div><div class="gposters gfound">' + items.slice(0, 10).map(gameTile).join("") + '</div>' : '') +
      (note ? '<div class="gnote"><span>' + esc(note) + '</span></div>' : '');
    box.querySelectorAll(".gpost").forEach(wireTile);
  };
  show(mine, "Looking on Steam");
  fetch("/gamesearch?q=" + encodeURIComponent(q), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(d){
    var seen = {}; mine.forEach(function(m){ seen[plain(m.name)] = 1; if (m.app) seen["app" + m.app] = 1; });
    var steam = (d.items || []).filter(function(x){ return !seen[plain(x.name)] && !seen["app" + x.id]; }).map(function(x){
      var id = "steam" + x.id, had = gameById(id);
      if (!had) W.extra.push(had = {id:id, name:x.name, app:x.id || 0, site:"", tiny:x.img || "", boxes:["steam"]});
      return had;
    });
    var all = mine.concat(steam);
    show(all, all.length ? "" : "Nothing by that name, in Nitpick's list or on Steam.");
  }).catch(function(){ show(mine, mine.length ? "" : "Steam's store did not answer. Any game's server can be added later with the plus beside Watches, at the top."); });
}
function pickedGames(){ return WGAMES.concat(W.extra).filter(function(g){ return W.games[g.id]; }); }

/* ---- the big button, bottom centre ---- */
/* on a true first run the last press starts it all, so it says so */
var FIRSTGO = "Start Watching For Me";
/* the relay names the games picked that ride it, never the ones that were not */
function boxWhy(b){
  if (b.dyn !== "relay") return b.why;
  var names = pickedGames().filter(function(g){ return g.boxes && g.boxes.indexOf("relay") >= 0; }).map(function(g){ return g.name; });
  var list = names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0];
  return list ? "The Steam relay your " + list + " matches run through: always the fastest one from where you are."
              : "The Steam relay Valve's games run their matches through: always the fastest one from where you are.";
}
function paintGo(){
  var b = $("wGo"), n = pickedGames().length;
  if (W.stage === "games"){
    b.hidden = !n;
    b.textContent = "Show The Servers For " + (n === 1 ? "This Game" : "These " + n + " Games");
  } else if (W.stage === "servers"){
    var k = welcomePicks().length;
    b.hidden = false; b.disabled = !k;
    b.textContent = !k ? "Nothing New To Add" : W.again ? "Add " + k + (k === 1 ? " Watch" : " Watches") + " To My Board" : FIRSTGO;
  } else if (W.stage === "planet" && !W.planet){
    b.hidden = false; b.disabled = false; b.textContent = "I Play From Earth";
  } else b.hidden = true;
  if (!b.hidden) b.disabled = W.stage === "servers" ? b.disabled : false;
  $("welcome").classList.toggle("hasgo", !b.hidden);
}
function welcomeGo(){
  if (W.stage === "planet" && !W.planet){ pickPlanet("earth"); paintGo(); return; }
  if (W.stage === "games") addServers();
  else if (W.stage === "servers") finishWelcome();
}

/* ---- the servers, all ticked ---- */
function addServers(){
  var old = $("wServers"); if (old) old.remove();
  W.stage = "servers";
  /* the search and the posters go, as the countries do; the games picked stay */
  $("wGames").classList.add("picked");
  paintMine();
  var list = welcomeBoxes(), sec = document.createElement("section");
  sec.className = "wsec wservers"; sec.id = "wServers";
  sec.innerHTML = '<div class="whead"><h2 class="wtitle2">The Servers For Those Games</h2><p class="wlead">' +
    (W.country ? flagImg(W.country) + ' ' + esc(countryName(W.country)) + '. ' : '') +
    'Based on what you play, these are the servers Nitpick suggests watching. Each one ticked is tested every second, beside the watches you already have. Untick any you do not want.</p></div>' +
    '<ol class="wboxes">' + list.map(function(b, i){
      var twin = list.slice(0, i).filter(function(x){ return sameBox(x, b); })[0];
      var have = onBoard(b) || !!twin, on = !have && !W.off[boxId(b)];
      return '<li style="--i:' + i + '"><button class="wbox' + (on ? " on" : "") + (have ? " have" : "") + '" data-b="' + esc(boxId(b)) + '"' +
        (have ? ' disabled' : '') + ' role="checkbox" aria-checked="' + (on || have ? "true" : "false") + '">' +
        '<i class="dtick">' + ico(GLYPH.check, 12) + '</i><span class="wbt"><b>' + esc(b.name) + '</b>' +
        '<span>' + esc(twin && !onBoard(b) ? "The same address as " + twin.name + "." : boxWhy(b)) + '</span></span>' +
        (onBoard(b) ? '<em class="whave">On Your Board</em>' : '') + '</button></li>';
    }).join("") + '</ol>';
  arrive(sec, MO.ms("--dur-quick"));
  sec.querySelectorAll(".wbox:not(.have)").forEach(function(b){
    b.addEventListener("click", function(){
      var id = b.dataset.b;
      if (W.off[id]) delete W.off[id]; else W.off[id] = 1;
      b.classList.toggle("on", !W.off[id]); b.setAttribute("aria-checked", W.off[id] ? "false" : "true");
      paintGo();
    });
  });
  paintGo();
}
/* one box's own name, so a tick can be taken off it */
function boxId(b){ return b.dyn ? "@" + b.dyn : b.host + "|" + b.probe + "|" + (b.port || 0); }
/* already being watched, or on its way: the same address, or the same thing found on this PC */
function onBoard(b){ return !!boxThere(b); }
/* the ticked boxes, exactly as the board's one door will take them: the button promises this many */
function welcomePicks(){
  var list = welcomeBoxes();
  return newBoxes(list.filter(function(b, i){ return !W.off[boxId(b)] && !list.slice(0, i).some(function(x){ return sameBox(x, b); }); }));
}
/* the answers, as boxes: your own line first, then the internet, then each game's servers */
function welcomeBoxes(){
  var cc = W.country, keys = ["router", "isp"].concat(cc === "cn" ? ["alidns", "dnspod"] : ["cloudflare", "google"]);
  var base = keys.map(function(k){ return WBOX[k]; });
  return base.concat(boxesFor(pickedGames()).filter(function(b){ return base.indexOf(b) < 0; }));
}
/* the servers some games use, each once */
function boxesFor(games){
  var keys = [], extra = [], cc = W.country, reg = cc ? regionOf(cc) : "";
  var add = function(k){ if (keys.indexOf(k) < 0 && WBOX[k]) keys.push(k); };
  games.forEach(function(g){
    (g.boxes || []).forEach(function(k){
      if (k === "bnet"){
        var h = (BNET[reg] || "eu") + ".actual.battle.net";
        if (!extra.some(function(x){ return x.host === h; }))
          extra.push({name:"Battle.net", host:h, group:"PLATFORM", highMs:300, probe:"tcp", port:1119, why:"Blizzard's servers for your part of the world."});
      } else add(k);
    });
  });
  return keys.map(function(k){ return WBOX[k]; }).concat(extra);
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
  var reg = W.country ? regionOf(W.country) : "";
  try {
    localStorage.setItem("nit.welcomed", "done");
  } catch(e){}
  if (reg && typeof saveLoc === "function"){
    var r = regionById(reg); if (r) saveLoc({region:r.id, name:r.name, how:"welcome"});
  }
  /* added to what is there, never in place of it, all at once and through the
     board's one door, so a box added straight after cannot drop any of them.
     The closest relay is one of them, waiting for its address like the router. */
  var fresh = welcomePicks(), n = Math.min(fresh.length, boxRoom()), left = fresh.length - n;
  addBoxes(fresh);
  closeWelcome(function(){
    revealBoard();
    notifyConfirm(n ? "Added " + n + (n === 1 ? " watch" : " watches") + " to your board." : left ? "The board is full." : "Your board already had all of these.",
                  left ? "The board holds " + MAXBOXES + " watches at most, so " + left + (left === 1 ? " was" : " were") + " left out. Nothing you had was removed." : "Nothing you had was removed.");
  });
}
/* the board arrives once there is something to show, and never behind the welcome */
function revealBoard(){
  if (!document.body.classList.contains("booting")) return;
  document.body.classList.remove("booting");
  /* each surface fades as itself: a fading ancestor would cut a frosted box
     off from what is behind it until the fade ended */
  if (!MO.still()) document.querySelectorAll(".rail,header > *,#cards > *,.panel").forEach(function(x){
    x.animate([{opacity:0}, {opacity:1}], {duration:MO.ms("--dur-enter"), easing:MO.tok("--ease-out")});
  });
}
