/* ===========================================================================
   THE CATALOGUE
   Every address here was checked before it went in. Nothing is guessed.
   Entries point at a host the thing's own client actually talks to.

   item: { name, host, group, highMs, probe, port, note }
   dyn:  filled in at runtime instead of being hard-coded
         "sdr"      - Valve's live relay list, one option per region
         "gateway"  - this machine's router
         "isp"      - the first hop outside the house
         "resolver" - the DNS server this machine was handed
   regions: real per-region hosts, offered as separate options
   =========================================================================== */

/* Twitch ingest sites, by IATA code. Each one is a distinct machine. */
var TWITCH_INGEST = [
  {name:"Amsterdam",    host:"ams.contribute.live-video.net"},
  {name:"Frankfurt",    host:"fra.contribute.live-video.net"},
  {name:"London",       host:"lhr.contribute.live-video.net"},
  {name:"Madrid",       host:"mad.contribute.live-video.net"},
  {name:"Vienna",       host:"vie.contribute.live-video.net"},
  {name:"Prague",       host:"prg.contribute.live-video.net"},
  {name:"Warsaw",       host:"waw.contribute.live-video.net"},
  {name:"New York",     host:"jfk.contribute.live-video.net"},
  {name:"Atlanta",      host:"atl.contribute.live-video.net"},
  {name:"Chicago",      host:"ord.contribute.live-video.net"},
  {name:"Dallas",       host:"dfw.contribute.live-video.net"},
  {name:"Denver",       host:"den.contribute.live-video.net"},
  {name:"Seattle",      host:"sea.contribute.live-video.net"},
  {name:"San Francisco",host:"sfo.contribute.live-video.net"},
  {name:"Los Angeles",  host:"lax.contribute.live-video.net"},
  {name:"Toronto",      host:"yto.contribute.live-video.net"},
  {name:"Sao Paulo",    host:"gru.contribute.live-video.net"},
  {name:"Buenos Aires", host:"eze.contribute.live-video.net"},
  {name:"Lima",         host:"lim.contribute.live-video.net"},
  {name:"Tokyo",        host:"tyo.contribute.live-video.net"},
  {name:"Seoul",        host:"sel.contribute.live-video.net"},
  {name:"Hong Kong",    host:"hkg.contribute.live-video.net"},
  {name:"Taipei",       host:"tpe.contribute.live-video.net"},
  {name:"Bangkok",      host:"bkk.contribute.live-video.net"},
  {name:"Singapore",    host:"sin.contribute.live-video.net"},
  {name:"Sydney",       host:"syd.contribute.live-video.net"}
];

var CATALOG = [
{
  id:"games", name:"Games", hint:"The service each game's client connects to.",
  items:[
    {name:"Counter-Strike 2", host:"", dyn:"sdr", group:"GAME", highMs:120, probe:"icmp", port:0,
     note:"CS2 matches run over Valve's relay network. Pick the region you play on."},
    {name:"Dota 2", host:"", dyn:"sdr", group:"GAME", highMs:120, probe:"icmp", port:0,
     note:"Dota runs over the same Valve relays as CS2. Pick your region."},
    {name:"PUBG", host:"api.pubg.com", group:"GAME", highMs:250, probe:"tcp", port:443,
     note:"PUBG's own service endpoint. Matches themselves ride Steam's relays."},
    {name:"Rust", host:"companion-rust.facepunch.com", group:"GAME", highMs:250, probe:"tcp", port:443,
     note:"Facepunch's live Rust service. Rust servers are community-hosted - paste your server's address to watch one."},
    {name:"Fortnite", host:"fortnite-public-service-prod11.ol.epicgames.com", group:"GAME", highMs:250, probe:"tcp", port:443,
     note:"The Fortnite service the game logs in and matchmakes through."},
    {name:"Valorant", host:"clientconfig.rpg.riotgames.com", group:"GAME", highMs:250, probe:"tcp", port:443,
     note:"Riot's client config service, the first thing Valorant contacts."},
    {name:"League of Legends", host:"auth.riotgames.com", group:"GAME", highMs:250, probe:"tcp", port:443,
     note:"Riot's login service. Riot does not publish per-region addresses."},
    {name:"Minecraft", host:"sessionserver.mojang.com", group:"GAME", highMs:250, probe:"tcp", port:443,
     note:"Mojang's session service, used every time you join a server."},
    {name:"Roblox", host:"gamejoin.roblox.com", group:"GAME", highMs:250, probe:"tcp", port:443,
     note:"The Roblox service that places you into a game."},
    {name:"Call of Duty Warzone", host:"my.callofduty.com", group:"GAME", highMs:250, probe:"tcp", port:443,
     note:"Activision's account and profile service."},
    {name:"GTA Online", host:"prod.ros.rockstargames.com", group:"GAME", highMs:250, probe:"tcp", port:443,
     note:"Rockstar Online Services - GTA Online will not start without it."},
    {name:"FiveM", host:"servers-frontend.fivem.net", group:"GAME", highMs:250, probe:"tcp", port:443,
     note:"The Cfx.re server list. Paste a FiveM server's own address to watch it directly."}
  ]
},
{
  id:"platforms", name:"Game platforms", hint:"Stores, launchers and account services.",
  items:[
    {name:"Steam", host:"api.steampowered.com", group:"STEAM", highMs:400, probe:"tcp", port:443,
     note:"Steam's web API. If this is slow, the store and friends list will be too."},
    {name:"Steam community", host:"steamcommunity.com", group:"STEAM", highMs:400, probe:"tcp", port:443,
     note:"Profiles, the workshop and the market."},
    {name:"Epic Games", host:"account-public-service-prod.ol.epicgames.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
     note:"The Epic account service every Epic game signs in through."},
    {name:"Riot", host:"auth.riotgames.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
     note:"Riot's login, shared by Valorant and League."},
    {name:"EA", host:"signin.ea.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
     note:"EA's sign-in service, used by the EA app and its games."},
    {name:"Battle.net", host:"", group:"PLATFORM", highMs:300, probe:"tcp", port:1119,
     note:"Blizzard runs a separate address per region - pick yours.",
     regions:[{name:"Americas", host:"us.actual.battle.net"},
              {name:"Europe",   host:"eu.actual.battle.net"},
              {name:"Korea",    host:"kr.actual.battle.net"}]},
    {name:"Xbox Live", host:"title.mgt.xboxlive.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
     note:"The Xbox Live title service."},
    {name:"PlayStation Network", host:"auth.api.sonyentertainmentnetwork.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
     note:"Sony's PSN account service."},
    {name:"Ubisoft Connect", host:"public-ubiservices.ubi.com", group:"PLATFORM", highMs:300, probe:"tcp", port:443,
     note:"Ubisoft's account and game service."}
  ]
},
{
  id:"voice", name:"Voice chat", hint:"Where your voice actually goes.",
  items:[
    {name:"Discord voice", host:"discord.media", group:"VOICE", highMs:150, probe:"tcp", port:443,
     note:"Discord's voice network. One address worldwide - you always reach the nearest edge, so this is your real voice latency."},
    {name:"Discord gateway", host:"gateway.discord.gg", group:"VOICE", highMs:200, probe:"tcp", port:443,
     note:"The connection that carries messages and presence."},
    {name:"TeamSpeak", host:"teamspeak.com", group:"VOICE", highMs:250, probe:"tcp", port:443,
     note:"TeamSpeak's own service. Servers are self-hosted - paste your server's address to watch it."},
    {name:"Mumble", host:"mumble.info", group:"VOICE", highMs:250, probe:"tcp", port:443,
     note:"The Mumble project. Servers are self-hosted - paste your server's address to watch it."}
  ]
},
{
  id:"dns", name:"DNS", hint:"The lookup step. Slow DNS feels like a slow everything.",
  items:[
    {name:"Your own DNS", host:"", dyn:"resolver", group:"DNS", highMs:60, probe:"icmp", port:0,
     note:"The resolver this machine was handed, usually by your router."},
    {name:"Cloudflare", host:"1.1.1.1", group:"DNS", highMs:120, probe:"icmp", port:0,
     note:"Cloudflare's public resolver."},
    {name:"Google", host:"8.8.8.8", group:"DNS", highMs:120, probe:"icmp", port:0,
     note:"Google's public resolver."},
    {name:"Quad9", host:"9.9.9.9", group:"DNS", highMs:120, probe:"icmp", port:0,
     note:"Quad9, which also blocks known malicious domains."},
    {name:"AdGuard DNS", host:"94.140.14.14", group:"DNS", highMs:120, probe:"icmp", port:0,
     note:"AdGuard's filtering resolver."}
  ]
},
{
  id:"streaming", name:"Streaming", hint:"Upload paths. These are the endpoints OBS streams to.",
  items:[
    {name:"Twitch ingest", host:"", group:"STREAM", highMs:200, probe:"tcp", port:1935,
     note:"OBS sends RTMP to one of these. Pick the city you stream to.",
     regions:TWITCH_INGEST},
    {name:"YouTube RTMP", host:"a.rtmp.youtube.com", group:"STREAM", highMs:200, probe:"tcp", port:1935,
     note:"YouTube's primary RTMP ingest."},
    {name:"YouTube RTMP backup", host:"b.rtmp.youtube.com", group:"STREAM", highMs:200, probe:"tcp", port:1935,
     note:"YouTube's backup ingest. OBS falls back to this one."},
    {name:"Twitch", host:"live.twitch.tv", group:"STREAM", highMs:250, probe:"tcp", port:443,
     note:"Watching Twitch, as opposed to streaming to it."}
  ]
},
{
  id:"mine", name:"My network", hint:"Your own kit. Found automatically.",
  items:[
    {name:"My router", host:"", dyn:"gateway", group:"LOCAL", highMs:50, probe:"icmp", port:0,
     note:"The box in your house. If this is unsteady, nothing past it can be trusted."},
    {name:"My ISP's edge", host:"", dyn:"isp", group:"ROUTE", highMs:80, probe:"icmp", port:0,
     note:"The first machine outside your house. This is where your ISP's responsibility starts."},
    {name:"My DNS", host:"", dyn:"resolver", group:"DNS", highMs:60, probe:"icmp", port:0,
     note:"The resolver your router handed this machine."}
  ]
}
];

/* Region centroids, used to suggest what is near you once you share a location. */
var REGIONS = [
  {id:"euw",  name:"Western Europe",   lat:48.9,  lon:2.4},
  {id:"eun",  name:"Northern Europe",  lat:59.3,  lon:18.1},
  {id:"euc",  name:"Central Europe",   lat:50.1,  lon:14.4},
  {id:"eue",  name:"Eastern Europe",   lat:52.2,  lon:21.0},
  {id:"me",   name:"Middle East",      lat:32.0,  lon:52.0},
  {id:"nae",  name:"North America East", lat:39.0, lon:-77.5},
  {id:"nac",  name:"North America Central", lat:41.9, lon:-87.6},
  {id:"naw",  name:"North America West", lat:37.4, lon:-122.1},
  {id:"sa",   name:"South America",    lat:-23.5, lon:-46.6},
  {id:"ea",   name:"East Asia",        lat:35.7,  lon:139.7},
  {id:"sea",  name:"Southeast Asia",   lat:1.35,  lon:103.8},
  {id:"sas",  name:"South Asia",       lat:19.1,  lon:72.9},
  {id:"oce",  name:"Oceania",          lat:-33.9, lon:151.2},
  {id:"af",   name:"Africa",           lat:-26.2, lon:28.0}
];

/* Which verified per-region hosts belong to which region. */
var REGION_PICKS = {
  euw:{twitch:["ams.contribute.live-video.net","lhr.contribute.live-video.net","mad.contribute.live-video.net"], bnet:"eu.actual.battle.net"},
  eun:{twitch:["ams.contribute.live-video.net","waw.contribute.live-video.net"], bnet:"eu.actual.battle.net"},
  euc:{twitch:["fra.contribute.live-video.net","prg.contribute.live-video.net","vie.contribute.live-video.net"], bnet:"eu.actual.battle.net"},
  eue:{twitch:["waw.contribute.live-video.net","vie.contribute.live-video.net"], bnet:"eu.actual.battle.net"},
  me: {twitch:["fra.contribute.live-video.net"], bnet:"eu.actual.battle.net"},
  nae:{twitch:["jfk.contribute.live-video.net","atl.contribute.live-video.net","yto.contribute.live-video.net"], bnet:"us.actual.battle.net"},
  nac:{twitch:["ord.contribute.live-video.net","dfw.contribute.live-video.net","den.contribute.live-video.net"], bnet:"us.actual.battle.net"},
  naw:{twitch:["sfo.contribute.live-video.net","lax.contribute.live-video.net","sea.contribute.live-video.net"], bnet:"us.actual.battle.net"},
  sa: {twitch:["gru.contribute.live-video.net","eze.contribute.live-video.net","lim.contribute.live-video.net"], bnet:"us.actual.battle.net"},
  ea: {twitch:["tyo.contribute.live-video.net","sel.contribute.live-video.net","hkg.contribute.live-video.net"], bnet:"kr.actual.battle.net"},
  sea:{twitch:["sin.contribute.live-video.net","bkk.contribute.live-video.net","tpe.contribute.live-video.net"], bnet:"kr.actual.battle.net"},
  sas:{twitch:["sin.contribute.live-video.net"], bnet:"eu.actual.battle.net"},
  oce:{twitch:["syd.contribute.live-video.net"], bnet:"us.actual.battle.net"},
  af: {twitch:["mad.contribute.live-video.net","fra.contribute.live-video.net"], bnet:"eu.actual.battle.net"}
};
