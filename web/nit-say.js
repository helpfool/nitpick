/* ===========================================================================
   WHAT NIT KNOWS
   Every explanation in the product, and the little drawings that go with them.
   Split out of robot.js so the wiring stays readable.
   =========================================================================== */

/* ---- drawings ----
   Inline SVG so both themes get their own colours for free. Used only where a
   picture lands faster than a sentence. */
var ART = {};
ART.ping = '<svg viewBox="0 0 320 44" class="nart" aria-hidden="true">' +
  '<rect x="0" y="4" width="58" height="11" rx="3" fill="var(--fast)"/>' +
  '<rect x="61" y="4" width="88" height="11" rx="3" fill="var(--mid)"/>' +
  '<rect x="152" y="4" width="96" height="11" rx="3" fill="var(--slow)"/>' +
  '<rect x="251" y="4" width="69" height="11" rx="3" fill="var(--bad)"/>' +
  '<g fill="var(--dim)" font-size="9" font-weight="600">' +
  '<text x="0" y="27">0</text><text x="55" y="27">60</text><text x="146" y="27">150</text><text x="245" y="27">250+</text></g>' +
  '<g fill="var(--mute)" font-size="10" font-weight="600">' +
  '<text x="0" y="40">great</text><text x="61" y="40">fine</text><text x="152" y="40">you feel it</text>' +
  '<text x="320" y="40" text-anchor="end">you lose fights</text></g></svg>';

ART.states = '<svg viewBox="0 0 300 76" class="nart" aria-hidden="true">' +
  '<g font-size="10.5" font-weight="600">' +
  '<circle cx="6" cy="8" r="5" fill="var(--fast)"/><text x="18" y="12" fill="var(--txt)">ONLINE</text>' +
  '<text x="86" y="12" fill="var(--dim)">answering normally</text>' +
  '<circle cx="6" cy="27" r="5" fill="var(--slow)"/><text x="18" y="31" fill="var(--txt)">HIGH</text>' +
  '<text x="86" y="31" fill="var(--dim)">answering, but slowly</text>' +
  '<circle cx="6" cy="46" r="5" fill="var(--slow)"/><text x="18" y="50" fill="var(--txt)">UNSTABLE</text>' +
  '<text x="86" y="50" fill="var(--dim)">answering, losing some</text>' +
  '<circle cx="6" cy="65" r="5" fill="var(--bad)"/><text x="18" y="69" fill="var(--txt)">DOWN</text>' +
  '<text x="86" y="69" fill="var(--dim)">stopped answering</text>' +
  '</g></svg>';

ART.spark = (function(){
  var h = [26,30,24,28,32,26,30,27,25,29,58,31,-1,28,24,30,27,31,29,26], runs = [[]], band = "";
  for (var i = 0; i < h.length; i++){
    var x = i * 15;
    if (h[i] < 0){ band = '<rect x="' + (x - 7) + '" y="6" width="14" height="58" fill="var(--bad)" opacity=".35"/>'; runs.push([]); continue; }
    runs[runs.length - 1].push(x + " " + (64 - h[i]));
  }
  var d = runs.filter(function(r){ return r.length; }).map(function(r){ return "M" + r.join(" L"); }).join(" ");
  return '<svg viewBox="0 0 288 98" class="nart" aria-hidden="true">' + band +
    '<path d="' + d + '" fill="none" stroke="var(--fast)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<g font-size="10" font-weight="600">' +
    '<text x="0" y="80" fill="var(--dim)">a minute ago</text>' +
    '<text x="288" y="80" fill="var(--dim)" text-anchor="end">now</text>' +
    '<text x="0" y="96" fill="var(--badInk)">a red band = nothing came back that second</text>' +
    '</g></svg>';
})();

ART.loss = (function(){
  var s = "", gone = {7:1, 34:1, 61:1};
  for (var i = 0; i < 100; i++){
    var x = (i % 20) * 14, y = Math.floor(i / 20) * 14;
    s += '<circle cx="' + (x + 4) + '" cy="' + (y + 5) + '" r="3.4" fill="' +
         (gone[i] ? "var(--bad)" : "var(--line2)") + '"/>';
  }
  return '<svg viewBox="0 0 284 86" class="nart" aria-hidden="true">' + s +
    '<text x="0" y="82" font-size="10" font-weight="600" fill="var(--mute)">' +
    '100 tests, 3 of them never came back = 3%</text></svg>';
})();

ART.jitter = '<svg viewBox="0 0 284 84" class="nart" aria-hidden="true">' +
  '<polyline points="0,16 28,18 56,15 84,17 112,16 140,18 168,15 196,17 224,16 252,17 280,16" ' +
  'fill="none" stroke="var(--fast)" stroke-width="2.4" stroke-linejoin="round"/>' +
  '<text x="0" y="35" font-size="10" font-weight="600" fill="var(--mute)">steady - games are happy</text>' +
  '<polyline points="0,64 28,48 56,70 84,50 112,68 140,46 168,72 196,52 224,66 252,48 280,68" ' +
  'fill="none" stroke="var(--slow)" stroke-width="2.4" stroke-linejoin="round"/>' +
  '<text x="0" y="79" font-size="10" font-weight="600" fill="var(--mute)">jumpy - same average, plays badly</text></svg>';

ART.chain = (function(){
  var stops = ["you", "your router", "your provider", "the internet", "the game"], s = "";
  for (var i = 0; i < stops.length; i++){
    var x = 36 + i * 76;
    if (i) s += '<line x1="' + (x - 62) + '" y1="14" x2="' + (x - 14) + '" y2="14" stroke="var(--line2)" stroke-width="2"/>';
    s += '<circle cx="' + x + '" cy="14" r="7" fill="' + (i === 0 || i === 4 ? "var(--mid)" : "var(--mute)") + '"/>' +
         '<text x="' + x + '" y="38" font-size="9.5" font-weight="600" fill="var(--mute)" text-anchor="middle">' + stops[i] + '</text>';
  }
  return '<svg viewBox="0 0 376 44" class="nart" aria-hidden="true">' + s + '</svg>';
})();

ART.dns = '<svg viewBox="0 0 296 64" class="nart" aria-hidden="true">' +
  '<rect x="0" y="6" width="122" height="26" rx="6" fill="var(--ctl)"/>' +
  '<text x="61" y="23" font-size="11" font-weight="600" fill="var(--txt)" text-anchor="middle">steampowered.com</text>' +
  '<path d="M132 19h28M154 14l6 5-6 5" fill="none" stroke="var(--mid)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<rect x="170" y="6" width="122" height="26" rx="6" fill="var(--ctl)"/>' +
  '<text x="231" y="23" font-size="11" font-weight="600" fill="var(--txt)" text-anchor="middle">23.55.147.9</text>' +
  '<text x="0" y="47" font-size="10" font-weight="600" fill="var(--dim)">a name you can read, turned into</text>' +
  '<text x="0" y="60" font-size="10" font-weight="600" fill="var(--dim)">a number your PC can actually reach</text></svg>';

ART.tail = (function(){
  var s = "";
  for (var i = 0; i < 100; i++)
    s += '<rect x="' + (i * 2.8) + '" y="' + (i > 94 ? 2 : 8) + '" width="1.8" height="' +
         (i > 94 ? 22 : 16) + '" fill="' + (i > 94 ? "var(--bad)" : "var(--line2)") + '"/>';
  return '<svg viewBox="0 0 284 60" class="nart" aria-hidden="true">' + s +
    '<g font-size="10" font-weight="600" fill="var(--mute)">' +
    '<text x="0" y="44">100 pings, slowest on the right.</text>' +
    '<text x="0" y="57">The red five are the ones you feel.</text></g></svg>';
})();

ART.wifi = '<svg viewBox="0 0 330 60" class="nart" aria-hidden="true">' +
  '<g fill="none" stroke="var(--slow)" stroke-width="2.4" stroke-linecap="round">' +
  '<path d="M18 26a20 20 0 0 1 28 0M25 33a10 10 0 0 1 14 0"/></g>' +
  '<circle cx="32" cy="40" r="2.6" fill="var(--slow)"/>' +
  '<text x="0" y="57" font-size="10" font-weight="600" fill="var(--mute)">Wi-Fi: the usual suspect</text>' +
  '<rect x="200" y="26" width="90" height="7" rx="3.5" fill="var(--fast)"/>' +
  '<rect x="194" y="22" width="10" height="15" rx="3" fill="var(--fast)"/>' +
  '<rect x="286" y="22" width="10" height="15" rx="3" fill="var(--fast)"/>' +
  '<text x="330" y="57" font-size="10" font-weight="600" fill="var(--mute)" text-anchor="end">Cable: boring, and better</text></svg>';

/* ---- the words ----
   Ordered from the most specific selector to the least. The deepest element
   that matches wins, so a number inside a card beats the card itself. */
var NITMAP = [
  /* --- the cards --- */
  [".card .nm", "The name of this box.", "Yours to change. Click the pencil to rename it, point it somewhere else, or remove it."],
  [".card .now", "The ping right now.", "How long a message took to get there and back, this second. Under 60 is great, past 250 you start losing fights you should have won.", "ping"],
  [".card .unit", "Milliseconds.", "One thousandth of a second. You react in about 250 of them, so a 300 ping really is slower than you are."],
  [".card .trend", "Which way it is heading.", "Compared with a minute ago. Up is getting worse, down is getting better, flat is the one you want."],
  [".card .badge", "The verdict for this one box.", "Four things it can say, and each one means something different.", "states"],
  [".card .track", "How close this is to counting as slow.", "The bar fills up towards the limit you set for this box. Full means it has reached it."],
  [".card.open .spark", "The ping over the range you picked.", "One point a second. Flat and low is what you want. A red band is a second that got no answer. Scroll over it to look further back."],
  [".card.open .stats", "Everything counted for this box.", "Since you started, or since you last reset. Right click any single number and I will tell you what it means on its own."],
  [".card .spark", "The last minute, one point a second.", "Newest on the right, oldest on the left. Higher means slower. A red band means nothing came back at all that second.", "spark"],
  [".card .stats", "The numbers for this one box.", "All of them counted since you started, or since you last reset. They are evidence, not the point - the point is whether it is you or the game."],
  [".card .addr .ip", "The address being tested.", "Where the message is actually sent. You never have to type one of these unless you want to."],
  [".card .sub .grp", "Which part of the chain this belongs to.", "Your house, the wider internet, Steam, or a second path to somewhere distant. It is how the app works out whose fault a problem is.", "chain"],
  [".card .sub .pr", "How this one gets tested.", "Ping is a tiny message with an echo. TCP connect opens a real connection instead, for servers that ignore pings."],
  [".card .rm", "Remove this box.", "It asks first, right here in the card. Say yes and it stops being tested and its history goes with it."],
  [".card .edit", "Change this box.", "Rename it, point it at something else, change when it counts as slow, or remove it."],
  ["#loccard", "Servers near you.", "Nitpick can work out which game relays and address books are closest to where you play, and offer to watch those instead of the defaults."],
  [".card", "One box, one address.", "Tested once a second, forever, and it tells you what it found. That is genuinely the whole idea behind this app."],

  /* --- the header --- */
  [".brand,.brandmini", "Nitpick.", "It watches a handful of addresses once a second and tells you whether a bad evening is you or the game."],
  ["header .meta", "The state of the app itself.", "How long it has been running, how many rounds of tests it has done, how you are connected, and when the numbers last moved."],
  [".hsep", "A divider.", "It keeps the buttons on the right apart from the buttons on the left. That is the whole job."],

  /* --- live events --- */
  [".evts li .msg", "What changed.", "One line per change. Nothing repeats itself here, so if you see the same box twice it really did happen twice."],
  [".evts li time", "When it happened.", "On your own clock. Handy for matching a lag moment to the exact second you felt it."],
  [".evts li .why", "Why this happened.", "The app's own reading of the moment, based on what everything else was doing at the same second."],
  [".evts li", "One thing that changed.", "Click it and it opens up: what it means, and which box it came from."],
  [".evts", "Everything that changed, newest first.", "Only changes land here. Twelve quiet hours produce an empty list, and that is the good outcome."],

  /* --- the tabs, and what is in them --- */
  ["#tabs", "Eight deeper tests.", "The cards answer is it broken. These answer why. Click any tab and it starts working straight away."],
  [".tdot", "How this test is doing.", "Cyan is fine, gold is worth a look, red is a real problem, grey means it has not run yet. The number beside it is how many rows need attention."],
  [".tcount", "How many rows need attention.", "Open the tab and the marked rows are the ones it means."],
  [".thead", "What this test is and what it found.", "The title says what is being measured, the line under it says the state of it right now."],
  [".tsub", "The state of this test right now.", "How many things it looked at, or when it last ran."],
  [".minibtn", "Run it again.", "It measures from scratch. Nothing is cached, so the answer is current."],
  [".sk,.skrow", "Still measuring.", "These grey bars are placeholders. Real rows drop in as the answers come back, usually within a few seconds."],
  [".tverd,.verdict,.blame", "The plain reading of all of it.", "What the numbers above add up to, said in one line, so you do not have to work it out yourself."],
  [".scap", "A column heading.", "It names what is underneath it."],
  [".meter", "How bad this one is against the worst on screen.", "A full bar is the slowest thing in the list. It is a shape to compare at a glance, not a number to read."],
  [".mark", "Whether this row is fine.", "Cyan is fine, gold is worth a look, red needs doing something about."],
  /* DNS */
  [".c-dns .sname", "One address book.", "Five of them are asked the same question at once, so you can see whether they agree.", "dns"],
  [".c-dns .sval,.c-dns .smute", "How long that one took to answer.", "Under about 30ms is normal. A slow address book delays every single thing you open."],
  [".c-dns .srow", "One address book, and what it answered.", "If one gives different addresses to the other four, it is either out of date or interfering with you.", "dns"],
  [".chip.bad", "The lookup failed outright.", "Your PC could not turn the name into a number at all. Nothing will load while that is true, however good your connection is."],
  [".chip.mon", "An address you are already watching.", "It is one of the boxes on the main screen."],
  [".chip", "One address the name points at.", "Big services answer with several, and your PC picks one. Which one you get can change from minute to minute."],
  /* relays */
  [".c-relay .sname", "One Valve waypoint.", "Steam sends your game traffic through its own machines rather than straight across the internet. The one at the top is the route you should be getting."],
  [".c-relay .sval", "Your ping to that waypoint.", "Under 120 is a good route. If the top one is much worse than that, Steam has no good way to reach you.", "ping"],
  [".c-relay .srow", "One Valve waypoint, and your ping to it.", "Ranked fastest first. The monitor button puts it on the main screen so you can watch it during a game."],
  /* Steam access */
  [".c-steam .smute", "What Steam said when asked.", "Answering normally is the only good one. Being blocked or getting a block page means something between you and Steam is refusing, not failing."],
  [".c-steam .srow", "One Steam service, and whether it answers you.", "If these fail while the internet landmarks are fine, the problem is specifically between you and Steam."],
  /* path */
  [".c-hop .sname", "One step on the way out.", "Your message passes through each of these in turn. The first one that starts losing things is where the fault actually lives.", "chain"],
  [".hopbar", "The last 40 seconds at that step.", "One bar a second. A full red bar is a second where that step gave no answer at all."],
  [".c-hop .srow", "One step on the way out.", "What matters is loss that carries on through the steps after it. Loss at one step alone is usually that router ignoring pings aimed at itself."],
  /* spikes */
  [".c-spike .sname", "One box, in the spikes list.", "The same boxes as the main screen, lined up so you can see which one has the worst bad moments."],
  [".c-spike .srow", "The bad moments the average hides.", "A box can average 40ms and still throw you a 400ms moment every minute. That moment is what you feel.", "tail"],
  /* rig */
  [".c-rig .sname", "One thing about your PC.", "Something known to cause stutter in games. Click the row for what was found and the exact steps to fix it."],
  [".c-rig .smute", "What it is set to on this machine.", "The value that was found. Whether that is good or bad is the word on the right."],
  [".c-rig .srow", "One thing about your PC.", "Click it for the reason and the exact steps. Nitpick never changes anything on your PC for you."],
  [".fixline", "What to do about it.", "Follow it exactly and this row comes up fine. Nitpick never changes anything on your PC by itself."],
  [".whylink", "Why this matters.", "The reason it is on the list at all, rather than just what it is set to."],
  /* link and frametimes */
  [".tile", "One measured fact.", "The big number, what it is, and the unit. All three matter - a number with no unit means nothing."],
  [".ftcardh", "The game being measured.", "Frames are read from Windows' own events, so it has to be the game that is actually drawing on screen."],
  [".ftcard", "The frametime session.", "How long each frame took while you played. Steady is what you want - the average matters far less than the worst moments."],
  [".ftstat", "One frametime number.", "Frames per second is the headline. The low figures are the ones you actually feel as stutter."],

  /* --- game connections --- */
  ["table.conns td:nth-child(1)", "The program doing the talking.", "The real name of the app, not a number. If it says a program has since closed, it shut down between the check and the lookup."],
  ["table.conns td:nth-child(2)", "Who is on the other end.", "Worked out from the address. Steam, Discord, Microsoft, or one of the big companies that host things for everyone else."],
  ["table.conns td:nth-child(3)", "What kind of connection it is.", "A game connection, a download, voice chat, or an ordinary secure web connection. The number underneath is only there if you want it."],
  ["table.conns td:nth-child(4),.conns .minibtn", "Put this on the main screen.", "It starts pinging that address once a second alongside everything else, so you can watch it during a game."],
  [".connseg", "How much of the list to show.", "By default you see games and game services only. Everything on this PC adds Windows and your browser, which is most of the list and almost never the problem."],

  /* --- the box detail --- */
  [".bigstats div", "One counted number for this box.", "The small grey word is what it is. Right click it on its own and I will say what it means."],
  ["#dPath", "Watch every step on the way.", "Pings each router between you and this address, continuously, so you can see exactly which step starts failing."],
  ["#dTrace", "List the route once.", "A single pass that names every step between here and there. Slower than the live version, and easier to read."],
  ["#dMtu", "Find the biggest packet that fits.", "If something in the way is chopping your traffic up, this finds it. A small answer usually means a VPN."],
  ["#dTraceOut", "The route, step by step.", "Each line is one machine your message passed through on its way out."],
  ["#dRange", "How far back to look.", "Ten minutes catches what just happened. An hour shows whether it has been going on all evening."],

  /* --- panels, tools, settings --- */
  [".goback", "Back to where you came from.", "This opened on top of something else. This takes you back to it rather than closing everything."],
  [".mo h2 .x", "Close this.", "It shuts this panel. If something was open underneath, you land back on that."],
  [".verrow", "Which version you have, and what is out.", "Nitpick asks the download site once when it starts, and never again on its own. If there is something newer, this is where it says so."],
  ["#sNotes,.rel", "What changed in each version.", "Newest first, all the way back to the first release. Every release publishes its own notes with it."],
  [".themes .theme", "A colour scheme.", "The dashboard changes the moment you click. Both are built from the same four colours, so nothing else moves."],
  ["#downList .opt", "How a box announces that it died.", "Pick whichever you notice fastest from across the room, with a game in front of it."],
  ["#swRobotSound", "My sounds.", "One tone per expression. Struck glass, tuned so nothing lands sour after twelve hours."],
  ["#swRobotVoice", "My voice.", "I blip out each letter as it appears. Not words - I do not have any. Turn it off and I go quiet."],
  ["#swMotion", "Springy cards.", "Grab a card and pull it and it stretches, then snaps back. Purely for fun. Off makes the board completely still."],
  ["#swCompact", "Compact cards.", "Hides the row of statistics so the big ping number and the graph get more room."],
  ["#swBell", "The master switch for alerts.", "Off means nothing interrupts you at all. Anything you do yourself is still confirmed."],
  ["#alertList .sw2", "One kind of alert.", "Whether this particular kind of change is worth me saying something about."],
  [".drow .dgo", "Something that cannot be undone.", "Nothing happens on the first click. It says exactly what it will remove, by name, and waits for you to confirm."],
  [".dbox", "A box you might remove.", "Tick the ones you want gone. Nothing is removed until you press the button underneath."],
  [".sechead", "A section heading.", "It groups the settings underneath it. Nothing to click."],
  [".ov", "The dimmed background.", "The panel in front is what matters. Clicking out here closes it."],

  /* --- adding things --- */
  ["#aTabs,.addseg", "Three ways to add something.", "Search a list of known games and services, paste any address yourself, or browse by category."],
  ["#aQ,.asearch", "Search for something to watch.", "Type a game, a platform or a service. Nitpick knows the addresses so you do not have to."],
  [".alist .arow,.alist .item", "One thing you can add.", "Click it and it goes on the main screen and starts being tested a second later."],
  [".lregions .lreg", "A region.", "Pick where you actually play and Nitpick suggests the servers nearest to you rather than the defaults."],
  ["#lAllow", "Use your location.", "Only to sort a list, only on this machine. It is never sent anywhere and you are never asked again."],
  [".form label", "One setting for this box.", "The small grey line underneath each one says what it does."],
  [".ftcmd", "The exact command that gets run.", "Nothing hidden. That is the whole thing, written out, so you can see there is nothing else in it."],

  /* --- me --- */
  ["#mbub", "Me, talking.", "Right click anything at all and I will tell you what it is. Click me to let me off the wall, drag me into the dashed square to park me."],
  ["#nithome", "My parking space.", "Drag me in here and I stay put. Click me and I come out and follow you around."],

  /* --- the generic layers, last --- */
  [".sname", "What this row is about.", "The name on the left of the row. Everything to the right of it is what was measured for it."],
  [".sval", "What was measured for this row.", "Right click the number itself and I will tell you what that particular one means."],
  [".smute", "What was found for this row.", "Said in words rather than a number, because a word is faster to read."],
  [".srow", "One row of results.", "The mark on the left says whether it is fine, the name says what it is, and the rest is what was measured."],
  [".rows", "The results, one row each.", "Right click any single row and I will explain that one on its own."],
  [".seg", "A choice between a few things.", "Whichever is lit is the one you are looking at."],
  [".btn,button", "A button.", "It does what it says on it. If that is not obvious, that is a fault in the button, not in you."],
  ["table.t th", "A column heading.", "It names what is underneath it."],
  ["table.t", "A table of results.", "Right click any single cell and I will explain that one rather than all of it."],
  [".note,.fnote", "A note.", "Context for whatever is above it, rather than something to act on."],
  [".panel", "A panel.", "It holds one group of things. Occasionally the things are useful."],
  [".rail", "The sidebar.", "It opens when your mouse gets near it and closes when you leave. Pin it at the top if you want it to stay."],
  [".mo", "A panel, on top of everything.", "Press Escape or click outside to close it. If it opened over something else, you land back on that."]
];

/* single words and numbers, read straight off the screen */
var WORDBOOK = [
  [/^AVG$/i, "Average.", "Every ping added up and divided by how many there were. Comforting, and slightly a lie, because it hides the bad moments.", "jitter"],
  [/^MIN$/i, "Its personal best.", "The fastest reply this one has ever given you. It will not repeat it."],
  [/^MAX$/i, "Its worst ever moment.", "The slowest reply on record. One awful second, remembered forever. Relatable."],
  [/^P95$/i, "95 out of 100 were faster than this.", "The other five are the ones that got you killed.", "tail"],
  [/^P99$/i, "99 out of 100 were faster than this.", "This is the number that ruins boss fights.", "tail"],
  [/^JITTER$/i, "How much your ping jumps about.", "A steady 200 beats a ping bouncing between 50 and 200. Games hate surprises far more than they hate slow.", "jitter"],
  [/^LOSS/i, "Tests that got no answer at all.", "Not slow. Just gone, as if you never asked. Above about 2% you will feel it in game.", "loss"],
  [/^LOST/i, "Tests that got no answer at all.", "Not slow. Just gone, as if you never asked. Above about 2% you will feel it in game.", "loss"],
  [/^SPIKES/i, "Sudden jumps, in the last 10 minutes.", "Every time the ping more than doubled out of nowhere. This is the number that matches what you actually feel.", "spark"],
  [/^TIMEOUTS?$/i, "Tests that ran out of patience.", "We asked, waited nearly a second, got nothing, and gave up."],
  [/^PING$/i, "The plain ping test.", "Send a tiny message, time how long the echo takes to come back. The oldest trick on the internet, still the best one."],
  [/^TCP/i, "A real connection, not just a ping.", "Instead of an echo, this opens an actual connection and times it. Slower to do, but it proves the door really opens rather than that someone is home."],
  [/^ONLINE$/i, "Answering normally.", "Replying at a speed that is normal for this particular one. Nothing to see here.", "states"],
  [/^HIGH$/i, "Answering, but slowly.", "Still replying, just slower than the limit you set for it. Not broken. Sluggish.", "states"],
  [/^UNSTABLE$/i, "Answering, and losing tests.", "Replying, but one test in twenty is vanishing. The worst kind: it looks fine and plays terribly.", "states"],
  [/^TIMEOUT$/i, "This one test got no reply.", "A single miss. Could be nothing. Could be the start of something."],
  [/^DOWN$/i, "Three misses in a row. It is gone.", "It is not being shy any more. Something between you and it has stopped working.", "states"],
  [/^LOCAL$/i, "Things inside your own home.", "If these break, no internet company on earth is to blame. It is your router, your cable or your Wi-Fi.", "chain"],
  [/^INTERNET$/i, "Landmarks out on the internet.", "Famous, extremely well connected addresses, used as proof that the internet itself is working.", "chain"],
  [/^STEAM$/i, "Valve's own servers.", "If these fail while the landmarks are fine, the problem is specifically between you and Steam."],
  [/^DOMESTIC$/i, "A server close to you.", "The tell-tale for trouble further down the line rather than at home."],
  [/^ROUTE$/i, "A second path to somewhere distant.", "Kept purely so there is something to compare the first one against."],
  [/^DNS$/i, "The internet's address book.", "It turns names like steampowered.com into numbers your PC can actually reach. When it lies to you, everything else works perfectly and nothing loads.", "dns"],
  [/^runtime$/i, "How long this has been running.", "Longer is better. The averages only start meaning something after a while."],
  [/^samples$/i, "How many rounds of tests have run.", "Roughly one a second, since you started. Yes, that many."],
  [/^updated$/i, "When these numbers last moved.", "If it stops climbing, the engine died and I will be very smug about it."],
  [/^link$/i, "How your PC is connected.", "Wi-Fi or a cable, and how fast the connection settled on. Wi-Fi is the single most common cause of random lag.", "wifi"],
  [/^wi-?fi$/i, "You are on Wi-Fi.", "It is the most common cause of random lag spikes there is. A cable fixes more problems than any setting in this app.", "wifi"],
  [/^ethernet$|^cable$/i, "You are on a cable.", "The boring option, and the right one. One whole category of problem does not apply to you.", "wifi"],
  [/^steady$/i, "Close to its own normal.", "Boring. Boring is the entire goal here."],
  [/above avg/i, "Slower than its own normal.", "More than a quarter above what this one usually does. Mildly suspicious."],
  [/below avg/i, "Faster than its own normal.", "Enjoy it. It will not last."],
  [/^ms$/i, "Milliseconds.", "One thousandth of a second. You react in about 250 of them, so yes, a 300 ping is genuinely slower than you are.", "ping"],
  [/^hop$/i, "One step on the way out.", "Every message you send passes through a chain of machines. Each one of those is a hop.", "chain"],
  [/^mtu$/i, "The biggest packet that fits.", "If something in the way is smaller than the rest, your traffic gets chopped up and re-sent. Usually a VPN."],
  [/^fps$/i, "Frames per second.", "How many pictures your PC draws every second. Sixty is smooth, thirty is playable, and it is the low moments rather than the average that you feel."],
  [/^dropped$/i, "Frames your PC drew and then threw away.", "Work done for nothing. A few is normal. A lot means something is interfering between the game and the screen."],
  [/^stutters$/i, "Frames that took more than twice as long as normal.", "This is the number that matches the word stutter. A high average frame rate with a lot of these still feels bad."],
  [/^median$/i, "The middle value.", "Half were faster, half were slower. Less flattering than an average and usually more honest."],
  [/^signal$/i, "How strong your Wi-Fi is.", "Below about 75% you start losing packets even though it still says connected. That is felt as random lag, not as disconnection.", "wifi"],
  [/^weak$|^patchy$|^strong$/i, "How strong your Wi-Fi is.", "Weak and patchy both mean packets are going missing even while it looks connected. A cable removes the whole question.", "wifi"],
  [/^step$/i, "Which step on the way out this is.", "Step 1 is your own router. The last one is the thing you are trying to reach.", "chain"],
  [/^last$/i, "The most recent measurement.", "Just now, rather than an average. Useful for seeing something go bad while you watch."],
  [/^checked$/i, "How many things were looked at.", "All of them at once, every time you press rescan. Nothing is changed on your PC."],
  [/^problems$/i, "Things that are actively causing stutter.", "Each one has exact steps. Fix them in any order."],
  [/^relay$/i, "A Valve waypoint.", "Steam sends your game traffic through its own machines rather than straight across the internet. Usually that is faster."]
];

/* numbers and addresses, which beat whatever they are sitting in */
function tokenExplain(w, el){
  if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(w))
    return {key:"t:ip", el:el, lead:"That is an address on the internet.", text:"Four numbers that point at exactly one machine, anywhere in the world. Like a postal address, except the post office is made of light."};
  if (/^\d+(\.\d+)?ms$/i.test(w) || /^\d{1,4}$/.test(w) && el && el.closest && el.closest(".now"))
    return {key:"t:ms", el:el, lead:"That is your ping, in milliseconds.", text:"How long a message took to get there and back. Under 60 is great, 60 to 150 is fine, past 250 you start losing fights you should have won.", art:"ping"};
  if (/^\d+(\.\d+)?%$/.test(w))
    return {key:"t:pct", el:el, lead:"A percentage of the tests.", text:"Usually the share that got no answer at all. Above about 2% is the difference between playing and suffering.", art:"loss"};
  if (/^\d{2}:\d{2}:\d{2}$/.test(w))
    return {key:"t:clock", el:el, lead:"A time, on your own clock.", text:"Useful for matching a lag moment to the exact second it happened."};
  if (/steampowered|steamcommunity|steamstatic|valve\.net/i.test(w))
    return {key:"t:steamhost", el:el, lead:"A Steam address, written as a name.", text:"Your PC has to look the name up and turn it into numbers before it can reach anything. That lookup is one more thing that can go wrong.", art:"dns"};
  if (/^\d{1,5}\.\d{1,5}\.\d{1,5}/.test(w) === false && /^v?\d+\.\d+\.\d+$/.test(w))
    return {key:"t:ver", el:el, lead:"A version number.", text:"Bigger is newer. Nitpick checks once when it starts whether there is a bigger one than yours."};
  return null;
}

var JUNK = [
  ["That is a border.", "It separates things. That is the entire job. Right click something with a number on it and I will have more to say."],
  ["You right clicked a gap.", "There is nothing here. I checked twice. Try a card, a number or a button."],
  ["That is decorative.", "It has no feelings and no function. Aim at something with writing on it."],
  ["Empty space.", "Costs nothing, does nothing, explains nothing. Point me at a box instead."],
  ["That is background.", "It is the thing the other things sit on. The other things are more interesting."]
];
