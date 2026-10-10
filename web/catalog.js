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
     note:"The router in your house. If this is unsteady, nothing past it can be trusted."},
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

/* Each game service's own mark, from Simple Icons 16.34.0 (CC0 1.0): one
   24-unit path, drawn in the ink of wherever it sits. The marks belong to
   their owners. */
var BRANDPATH = {
  "activision":"M1.88 8.91L0 14.284h.985l.27-.718h1.252l.269.718h.985zm3.224.359l-.537.984h2.15v4.03H7.7v-4.03h1.522l1.882 4.837 1.791-4.837h4.567l-.537-.984H12.18l-1.074 2.865L9.94 9.269zm16.21 1.163v3.762h.986v-1.523l1.7 1.702v-3.76h-.896v1.342zm-15.94.09c-1.075 0-1.881.807-1.881 1.881 0 1.075.806 1.88 1.88 1.88.448 0 .895-.179 1.164-.447L6 12.94c-.18.18-.358.27-.627.27a.897.897 0 0 1-.895-.896c0-.448.358-.896.895-.896.18 0 .448.089.537.268l.627-.715c-.27-.269-.716-.448-1.164-.448zm7.522 0v3.672h.985v-3.671zm2.148 0c-.358 0-.804.18-.804.896 0 .896 1.074 1.433.985 1.792-.09.179-.27.178-.359.178h-.626v.806h1.074c.448 0 .895-.269.895-.806 0-.985-1.253-1.611-.984-1.97 0-.09.178-.09.178-.09h.628v-.805zm1.255 0v3.672h.984v-3.671zm3.045 0c-1.075 0-1.88.807-1.88 1.881 0 .985.805 1.88 1.88 1.88 1.074 0 1.88-.805 1.88-1.88 0-1.074-.806-1.88-1.88-1.88zm-11.016.09v3.672h.986v-3.672zm11.016.896c.448 0 .895.358.895.895a.897.897 0 0 1-.895.896c-.538 0-.985-.358-.896-.896 0-.448.358-.895.896-.895zm-17.464.178l.27.896h-.54z",
  "battledotnet":"M18.94 8.296C15.9 6.892 11.534 6 7.426 6.332c.206-1.36.714-2.308 1.548-2.508 1.148-.275 2.4.48 3.594 1.854.782.102 1.71.28 2.355.429C12.747 2.013 9.828-.282 7.607.565c-1.688.644-2.553 2.97-2.448 6.094-2.2.468-3.915 1.3-5.013 2.495-.056.065-.181.227-.137.305.034.058.146-.008.194-.04 1.274-.89 2.904-1.373 5.027-1.676.303 3.333 1.713 7.56 4.055 10.952-1.28.502-2.356.536-2.946-.087-.812-.856-.784-2.318-.19-4.04a26.764 26.764 0 0 1-.807-2.254c-2.459 3.934-2.986 7.61-1.143 9.11 1.402 1.14 3.847.725 6.502-.926 1.505 1.672 3.083 2.74 4.667 3.094.084.015.287.043.332-.034.034-.06-.08-.124-.131-.149-1.408-.657-2.64-1.828-3.964-3.515 2.735-1.929 5.691-5.263 7.457-8.988 1.076.86 1.64 1.773 1.398 2.595-.336 1.131-1.615 1.84-3.403 2.185a27.697 27.697 0 0 1-1.548 1.826c4.634.16 8.08-1.22 8.458-3.565.286-1.786-1.295-3.696-4.053-5.17.696-2.139.832-4.04.346-5.588-.029-.08-.106-.27-.196-.27-.068 0-.067.13-.063.187.135 1.547-.263 3.2-1.062 5.19zm-8.533 9.869c-1.96-3.145-3.09-6.849-3.082-10.594 3.702-.124 7.474.748 10.714 2.627-1.743 3.269-4.385 6.1-7.633 7.966h.001z",
  "discord":"M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z",
  "ea":"M16.635 6.162l-5.928 9.377H4.24l1.508-2.3h4.024l1.474-2.335H2.264L.79 13.239h2.156L0 17.84h12.072l4.563-7.259 1.652 2.66h-1.401l-1.473 2.299h4.347l1.473 2.3H24zm-11.461.107L3.7 8.604l9.52-.035 1.474-2.3z",
  "epicgames":"M3.537 0C2.165 0 1.66.506 1.66 1.879V18.44a4.262 4.262 0 00.02.433c.031.3.037.59.316.92.027.033.311.245.311.245.153.075.258.13.43.2l8.335 3.491c.433.199.614.276.928.27h.002c.314.006.495-.071.928-.27l8.335-3.492c.172-.07.277-.124.43-.2 0 0 .284-.211.311-.243.28-.33.285-.621.316-.92a4.261 4.261 0 00.02-.434V1.879c0-1.373-.506-1.88-1.878-1.88zm13.366 3.11h.68c1.138 0 1.688.553 1.688 1.696v1.88h-1.374v-1.8c0-.369-.17-.54-.523-.54h-.235c-.367 0-.537.17-.537.539v5.81c0 .369.17.54.537.54h.262c.353 0 .523-.171.523-.54V8.619h1.373v2.143c0 1.144-.562 1.71-1.7 1.71h-.694c-1.138 0-1.7-.566-1.7-1.71V4.82c0-1.144.562-1.709 1.7-1.709zm-12.186.08h3.114v1.274H6.117v2.603h1.648v1.275H6.117v2.774h1.74v1.275h-3.14zm3.816 0h2.198c1.138 0 1.7.564 1.7 1.708v2.445c0 1.144-.562 1.71-1.7 1.71h-.799v3.338h-1.4zm4.53 0h1.4v9.201h-1.4zm-3.13 1.235v3.392h.575c.354 0 .523-.171.523-.54V4.965c0-.368-.17-.54-.523-.54zm-3.74 10.147a1.708 1.708 0 01.591.108 1.745 1.745 0 01.49.299l-.452.546a1.247 1.247 0 00-.308-.195.91.91 0 00-.363-.068.658.658 0 00-.28.06.703.703 0 00-.224.163.783.783 0 00-.151.243.799.799 0 00-.056.299v.008a.852.852 0 00.056.31.7.7 0 00.157.245.736.736 0 00.238.16.774.774 0 00.303.058.79.79 0 00.445-.116v-.339h-.548v-.565H7.37v1.255a2.019 2.019 0 01-.524.307 1.789 1.789 0 01-.683.123 1.642 1.642 0 01-.602-.107 1.46 1.46 0 01-.478-.3 1.371 1.371 0 01-.318-.455 1.438 1.438 0 01-.115-.58v-.008a1.426 1.426 0 01.113-.57 1.449 1.449 0 01.312-.46 1.418 1.418 0 01.474-.309 1.58 1.58 0 01.598-.111 1.708 1.708 0 01.045 0zm11.963.008a2.006 2.006 0 01.612.094 1.61 1.61 0 01.507.277l-.386.546a1.562 1.562 0 00-.39-.205 1.178 1.178 0 00-.388-.07.347.347 0 00-.208.052.154.154 0 00-.07.127v.008a.158.158 0 00.022.084.198.198 0 00.076.066.831.831 0 00.147.06c.062.02.14.04.236.061a3.389 3.389 0 01.43.122 1.292 1.292 0 01.328.17.678.678 0 01.207.24.739.739 0 01.071.337v.008a.865.865 0 01-.081.382.82.82 0 01-.229.285 1.032 1.032 0 01-.353.18 1.606 1.606 0 01-.46.061 2.16 2.16 0 01-.71-.116 1.718 1.718 0 01-.593-.346l.43-.514c.277.223.578.335.9.335a.457.457 0 00.236-.05.157.157 0 00.082-.142v-.008a.15.15 0 00-.02-.077.204.204 0 00-.073-.066.753.753 0 00-.143-.062 2.45 2.45 0 00-.233-.062 5.036 5.036 0 01-.413-.113 1.26 1.26 0 01-.331-.16.72.72 0 01-.222-.243.73.73 0 01-.082-.36v-.008a.863.863 0 01.074-.359.794.794 0 01.214-.283 1.007 1.007 0 01.34-.185 1.423 1.423 0 01.448-.066 2.006 2.006 0 01.025 0zm-9.358.025h.742l1.183 2.81h-.825l-.203-.499H8.623l-.198.498h-.81zm2.197.02h.814l.663 1.08.663-1.08h.814v2.79h-.766v-1.602l-.711 1.091h-.016l-.707-1.083v1.593h-.754zm3.469 0h2.235v.658h-1.473v.422h1.334v.61h-1.334v.442h1.493v.658h-2.255zm-5.3.897l-.315.793h.624zm-1.145 5.19h8.014l-4.09 1.348z",
  "fortnite":"m15.767 14.171.097-5.05H12.4V5.197h3.99L16.872 0H7.128v24l5.271-.985V14.17z",
  "minecraft":"M23.7397 10.0058l-2.4424.0023-.076.1198-.03-.1175h-2.4586l-.0599.136-.023-.136-2.4793.0023-.0438.1613-.0161-.1613-2.5023.0023-.023.265-.007-.265-2.5184.0046-.0092.242-.0254-.242-2.4954.0023-.016.1567-.0439-.1567H7.2673l-.0968.6705-.0553-.1382-.0254-.0024-.2096-.53-1.189.0024-.023.129-.0622-.129H4.431l-.03.1198-.0691-.1198-1.1659.0023-.136.523h-.3156l-.06.2282-.5506-.7512-1.1337.0023L0 13.0403l1.03.954h1.1244l.1774-.6706.0876.0968h.2995l.5.5737h1.1544l.023-.1082.0807.1082h1.1636l.0207-.1175.0737.1175h1.1751l.09-.629.3018.629h1.1889l.0138-.1451.0507.1451H11.03l.0093-.228.0276.228h2.4954l.023-.2511.0093.2511h1.2235l.0392-.175.0115.175h1.2097l.0506-.152.0139.152h1.1958l.0622-.1336.0185.1336h1.1843l.0714-.122.0208.122h1.175l.6798-.9677-.0323-.1544h.3756l.5346-.7396.4562 1.8594h1.152L24 13.0334l-.0184-.0737-.0738-.2535-.069-.2327s-.219-.712-.2466-.8065c-.0346-.1152-.0714-.2327-.1037-.3456l-.0046-.0184.4838-.583zm-2.325.1682h2.2005l.1567.493h-.6383l.0046.0162c.0254.1083.0554.2189.0853.3295.03.1129.0645.2258.0968.3433.0345.1152.069.235.106.3525.0368.1199.0737.2374.1083.3572.023.0737.0438.1451.0668.2189.023.0737.046.1497.0691.2235l.0692.228c.023.0761.0437.1522.0667.2282h-.9976l-.6268-2.2973h-.6405zm-.3548.0023l.1222.493h-1.295l.1175.56h1.3134l.136.553h-1.3342l.2466 1.182-.9954.0023-.5093-2.788zm-2.553.0023l.4816 2.788h-.9954l-.129-.8986h-.3733l.1221.8986h-.9954l-.3064-2.7857zm-2.5484.0023l.1037 1.0322h-.3272l.03.3111h.3272l.1451 1.4424h-.993l-.09-1.1751-.3686-.0092.076 1.1843h-.993l-.1037-2.7834zm-2.546.0023l.0138.493h-1.272l-.0299 1.719h1.3503l.016.5737h-2.364l.0945-2.7834zm-2.5438.0023l-.0208.493H9.56l-.0415.5692 1.3042.0023-.023.5369-1.3296.0023-.0437.6014 1.3456.0045-.0253.5738H8.387l.2926-2.7811zm-2.5392.0023l-.3226 2.781h-.9908l.1245-.8847-.3273-.0092.083-.5737-.3594-.007-.235 1.477H5.311l.5184-2.7811h.917l-.0806.5138.3157.0092-.076.5369.3548.0046L7.41 10.19zm-5.0346.0046h.9171l-.6475 2.7788h-.9884l.2972-1.1797H2.516l-.1543.5737h-.6406l.159-.5737h-.3595l-.3502 1.1797h-.97l.8917-2.7765h.8986l-.1475.5046.3134.0115L2 11.257h.6959l.1451-.5391h.318zm2.182.0046l-.546 2.7811h-.9885l.6175-2.7788zm12.1683.4217l.0391.3248-.341-.0023-.0437-.3202h-.4217l.0438.3525h.387l.0185.129h-.1936l.0715.5461h.2327l-.0184-.1843.3456-.0023.03.1866h.2373l-.083-.5414h-.1935l-.0162-.1314.3963-.0023-.0553-.3548zm-2.9286.0553l.0369.5737h.364l-.0438-.5737zm-1.1958 1.0046l.0184.5484-1.2166-.0023.0115-.4102h1.1774Z",
  "playstation":"M8.984 2.596v17.547l3.915 1.261V6.688c0-.69.304-1.151.794-.991.636.18.76.814.76 1.505v5.875c2.441 1.193 4.362-.002 4.362-3.152 0-3.237-1.126-4.675-4.438-5.827-1.307-.448-3.728-1.186-5.39-1.502zm4.656 16.241l6.296-2.275c.715-.258.826-.625.246-.818-.586-.192-1.637-.139-2.357.123l-4.205 1.5V14.98l.24-.085s1.201-.42 2.913-.615c1.696-.18 3.785.03 5.437.661 1.848.601 2.04 1.472 1.576 2.072-.465.6-1.622 1.036-1.622 1.036l-8.544 3.107V18.86zM1.807 18.6c-1.9-.545-2.214-1.668-1.352-2.32.801-.586 2.16-1.052 2.16-1.052l5.615-2.013v2.313L4.205 17c-.705.271-.825.632-.239.826.586.195 1.637.15 2.343-.12L8.247 17v2.074c-.12.03-.256.044-.39.073-1.939.331-3.996.196-6.038-.479z",
  "pubg":"M1.425 20.693c-.107-.247-.132-.4-.131-.8 0-.376.015-.478.208-1.416a38 38 0 0 0 .2-1.015c-.1-.056-.481-.376-.7-.587-.49-.472-.799-.938-.942-1.415-.059-.195-.067-.282-.056-.592.013-.341.02-.378.127-.599a2 2 0 0 1 .257-.39c.14-.15.145-.161.188-.465.024-.171.072-.493.105-.715.054-.36.056-.424.018-.592a2.84 2.84 0 0 1 .082-1.529c.358-.99 1.39-1.681 3-2.007 1.226-.249 2.815-.265 4.374-.045 1.537.218 3.344.715 5.011 1.38.214.086.392.152.396.148.014-.014-1.28-.668-1.61-.814A17 17 0 0 0 8.28 8.073C7.472 7.92 7.22 7.9 6.147 7.9c-.931 0-1.068.007-1.46.073a7 7 0 0 0-.836.18c-.1.03-.056-.046.082-.141.516-.356 1.36-.69 2.23-.886.853-.191.851-.177.023-.165-.407.006-.74.002-.74-.009s.025-.041.055-.068a10 10 0 0 0 .342-.376c.493-.56 1.253-1.22 1.923-1.667 1.278-.854 2.553-1.345 4.124-1.588.51-.08 2.061-.08 2.6 0 1.682.245 2.964.707 4.14 1.49.554.37.864.624 1.339 1.101.953.958 1.613 2.02 2.191 3.527.31.808.601 1.76.756 2.474l.072.331.164.115c.09.063.183.152.206.198s.166.448.316.894c.151.445.286.814.3.82s.026.111.026.234c0 .213-.004.225-.086.264-.106.05-1.037.255-1.16.255-.127 0-.23-.11-.322-.343l-.177-.436c-.054-.128-.172-.416-.263-.638-.302-.739-.295-.725-.394-.766-.08-.033-.128-.026-.393.064-.166.057-.35.13-.407.165a.55.55 0 0 0-.221.4c-.001.091.23.762.289.84.067.089 1.591 1.11 1.688 1.131.06.013.253-.014.528-.074l.438-.094c.003 0 .016.215.028.478.021.45.018.486-.043.607-.104.204-.003.16-1.67.723-1.314.444-1.564.497-2.353.497a4.5 4.5 0 0 1-2.388-.644c-.48-.283-1.052-.767-1.224-1.037-.133-.209-.16-.04.34-2.195.1-.427.194-.781.211-.787.017-.005.09.1.163.236s.164.266.202.29.287.14.552.259c.409.182.515.217.695.228a.82.82 0 0 0 .79-.41c.083-.131.097-.2.213-1.07l.158-1.178c.098-.725.09-.957-.046-1.248-.153-.327-.328-.474-.881-.741-.918-.444-.862-.435-1.279-.204-.158.088-.29.161-.293.164a8 8 0 0 0 .313-.006l.318-.01.52.24c.408.19.555.275.678.392.301.29.393.655.31 1.241-.052.37-.085.458-.23.615-.185.202-.334.269-.596.27-.208 0-.243-.01-.732-.24-.509-.24-.516-.242-.79-.249l-.276-.007-.039.156-.166.685c-.162.673-.477 1.976-.735 3.038-.11.454-.258 1.063-.327 1.355-.159.668-.214.86-.307 1.075-.219.503-.689.99-1.2 1.245-.578.287-1.076.342-1.828.205a45 45 0 0 0-4.48-.615c-.606-.053-2.655-.053-3.051 0-.826.111-1.187.19-1.535.337a1.93 1.93 0 0 0-.847.672c-.174.257-.253.71-.191 1.092.029.177-.008.192-.079.03zm.317-3.394c0-.028.06-.365.165-.929.1-.538.212-.748.576-1.086.604-.56 1.758-.924 3.331-1.05.557-.045 2.451-.014 3.072.05 1.287.131 1.77.195 2.88.38.906.151.886.15.7.073a58 58 0 0 0-2.054-.744c-1.222-.412-1.941-.578-3.207-.74-.625-.08-2.496-.081-3.082-.001-1.13.154-1.95.382-2.568.717-.523.282-.895.643-1.049 1.02-.09.22-.075.702.03.956.124.299.332.586.65.9.436.428.556.526.556.454m-.558-4.09c.15-.107.649-.33.963-.43.525-.169.957-.256 1.805-.367.497-.065 2.617-.093 3.284-.043l.716.053c.286.022.316-.01.392-.418l.184-.974c.19-1 .248-1.318.249-1.375 0-.105-.107-.19-.281-.217-.792-.129-2.275-.198-3.255-.153-2.203.1-3.583.628-4.102 1.566a1.6 1.6 0 0 0-.219.662q-.018.188.01.105c.143-.436.52-.88.926-1.094.237-.125.26-.132.26-.088 0 .015-.063.058-.14.096q-.273.131-.513.593c-.153.295-.193.468-.297 1.291a61 61 0 0 1-.096.74c-.021.135-.008.14.114.053m9.586-.184c.066-.052.078-.085.078-.236 0-.159-.01-.184-.102-.266-.12-.108-.188-.114-.298-.028-.161.128-.122.44.069.544.11.06.16.057.253-.014m7.349-1.91c.223-.15.319-.421.251-.712-.118-.515-.662-.73-.966-.384-.283.322-.166.91.22 1.1.178.088.361.087.495-.004m-.321-.32c-.187-.102-.245-.433-.103-.586.108-.117.285-.115.4.006.166.172.172.42.016.551-.105.088-.19.096-.313.029m-6.548-.146c.098-.139.036-.446-.105-.521-.09-.049-.204-.039-.257.022-.14.16-.142.312-.003.476.1.12.29.132.366.023z",
  "riotgames":"M13.458.86 0 7.093l3.353 12.761 2.552-.313-.701-8.024.838-.373 1.447 8.202 4.361-.535-.775-8.857.83-.37 1.591 9.025 4.412-.542-.849-9.708.84-.374 1.74 9.87L24 17.318V3.5Zm.316 19.356.222 1.256L24 23.14v-4.18l-10.22 1.256Z",
  "roblox":"M18.926 23.998 0 18.892 5.075.002 24 5.108ZM15.348 10.09l-5.282-1.453-1.414 5.273 5.282 1.453z",
  "rockstargames":"M5.971 6.816h3.241c1.469 0 2.741-.448 2.741-2.084 0-1.3-1.117-1.576-2.19-1.576H6.748l-.777 3.66Zm12.834 8.753h5.168l-4.664 3.228.755 5.087-4.041-3.07L10.599 24l2.536-5.392s-2.95-3.075-2.947-3.075c-.198-.262-.265-.936-.265-1.226 0-.367.024-.739.049-1.134.028-.451.058-.933.058-1.476 0-1.338-.59-2.038-2.036-2.038H5.283l-1.18 5.525H.026L3.269 0h7.672c2.852 0 5.027.702 5.027 3.936 0 2.276-1.12 3.894-3.592 4.233v.045c1.162.276 1.598 1.062 1.598 2.527 0 .585-.018 1.098-.034 1.581-.015.428-.03.834-.03 1.243 0 .525.137 1.382.48 1.968h.567l3.028-5.06.82 5.096Zm-1.233-2.948-2.187 3.654h-3.457l2.103 2.189-1.73 3.672 3.777-2.218 2.976 2.263-.553-3.731 3.093-2.139h-3.43l-.592-3.69Z",
  "steam":"M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z",
  "ubisoft":"M23.561 11.988C23.301-.304 6.954-4.89.656 6.634c.282.206.661.477.943.672a11.747 11.747 0 00-.976 3.067 11.885 11.885 0 00-.184 2.071C.439 18.818 5.621 24 12.005 24c6.385 0 11.556-5.17 11.556-11.556v-.455zm-20.27 2.06c-.152 1.246-.054 1.636-.054 1.788l-.282.098c-.108-.206-.37-.932-.488-1.908C2.163 10.308 4.7 6.96 8.57 6.33c3.544-.52 6.937 1.68 7.728 4.758l-.282.098c-.087-.087-.228-.336-.77-.878-4.281-4.281-11.002-2.32-11.956 3.74zm11.002 2.081a3.145 3.145 0 01-2.59 1.355 3.15 3.15 0 01-3.155-3.155 3.159 3.159 0 012.927-3.144c1.018-.043 1.972.51 2.416 1.398a2.58 2.58 0 01-.455 2.95c.293.205.575.4.856.595zm6.58.12c-1.669 3.782-5.106 5.766-8.77 5.712-7.034-.347-9.083-8.466-4.38-11.393l.207.206c-.076.108-.358.325-.791 1.182-.51 1.041-.672 2.081-.607 2.732.369 5.67 8.314 6.83 11.045 1.214C21.057 8.217 11.822.401 3.626 6.374l-.184-.184C5.599 2.808 9.816 1.3 13.837 2.309c6.147 1.55 9.453 7.956 7.035 13.94z",
  "valorant":"M23.792 2.152a.252.252 0 0 0-.098.083c-3.384 4.23-6.769 8.46-10.15 12.69-.107.093-.025.288.119.265 2.439.003 4.877 0 7.316.001a.66.66 0 0 0 .552-.25c.774-.967 1.55-1.934 2.324-2.903a.72.72 0 0 0 .144-.49c-.002-3.077 0-6.153-.003-9.23.016-.11-.1-.206-.204-.167zM.077 2.166c-.077.038-.074.132-.076.205.002 3.074.001 6.15.001 9.225a.679.679 0 0 0 .158.463l7.64 9.55c.12.152.308.25.505.247 2.455 0 4.91.003 7.365 0 .142.02.222-.174.116-.265C10.661 15.176 5.526 8.766.4 2.35c-.08-.094-.174-.272-.322-.184z",
  "xbox":"M4.102 21.033C6.211 22.881 8.977 24 12 24c3.026 0 5.789-1.119 7.902-2.967 1.877-1.912-4.316-8.709-7.902-11.417-3.582 2.708-9.779 9.505-7.898 11.417zm11.16-14.406c2.5 2.961 7.484 10.313 6.076 12.912C23.002 17.48 24 14.861 24 12.004c0-3.34-1.365-6.362-3.57-8.536 0 0-.027-.022-.082-.042-.063-.022-.152-.045-.281-.045-.592 0-1.985.434-4.805 3.246zM3.654 3.426c-.057.02-.082.041-.086.042C1.365 5.642 0 8.664 0 12.004c0 2.854.998 5.473 2.661 7.533-1.401-2.605 3.579-9.951 6.08-12.91-2.82-2.813-4.216-3.245-4.806-3.245-.131 0-.223.021-.281.046v-.002zM12 3.551S9.055 1.828 6.755 1.746c-.903-.033-1.454.295-1.521.339C7.379.646 9.659 0 11.984 0H12c2.334 0 4.605.646 6.766 2.085-.068-.046-.615-.372-1.52-.339C14.946 1.828 12 3.545 12 3.545v.006z"
};
var BRANDOF = {"Steam": "steam", "Steam store": "steam", "Steam community": "steam", "Epic Games": "epicgames", "Fortnite": "fortnite", "Riot": "riotgames", "Valorant": "valorant", "Battle.net Americas": "battledotnet", "Battle.net Europe": "battledotnet", "Battle.net Asia": "battledotnet", "Xbox network": "xbox", "PlayStation Network": "playstation", "EA": "ea", "Ubisoft Connect": "ubisoft", "Rockstar": "rockstargames", "Minecraft": "minecraft", "Roblox": "roblox", "PUBG": "pubg", "Call of Duty": "activision", "Discord": "discord"};
