/* ===========================================================================
   NIT'S FACES AND MOVEMENTS - approved, not yet in the app
   Copied exactly from the brand book (helpfool.dev/brandbook, commit
   ed3ecad). Swaps in for RMOT, RX and RSND in web/nit-core.js; rfx, rBoth
   and RROUND come from there (the brand book calls RROUND RBASE). Needs
   logo/faces/rig.js in place of the matching parts of logo/source/eye.js.
   =========================================================================== */

/* the eleven movements. pulse and flicker drive opacity, not a glow */
var RMOT = {
  shake:   function(t){ rfx.faceX = Math.sin(t*46)*0.9; },
  shiver:  function(t){ rfx.faceX = Math.sin(t*70)*0.5; rfx.faceY = Math.cos(t*63)*0.4; },
  bounce:  function(t){ rfx.faceY = -Math.abs(Math.sin(t*7))*1.4; },
  nod:     function(t){ rfx.faceY = Math.sin(t*7)*1.6; },
  pulse:   function(t){ var a = 0.70 + Math.sin(t*9)*0.30; rBoth(function(e){ e.alpha = a; }); },
  glitch:  function(t){ if (Math.random()<0.3){ rfx.L.x=(Math.random()-0.5)*0.4; rfx.R.x=rfx.L.x;
                        rfx.L.alpha=Math.random()<0.4?0.25:1; rfx.R.alpha=rfx.L.alpha; } },
  scan:    function(t){ var s=Math.sin(t*3.1); rBoth(function(e){ e.x=s*0.40; }); },
  drift:   function(t){ rBoth(function(e){ e.x=Math.sin(t*0.7)*0.28; e.y=Math.cos(t*0.5)*0.13; }); },
  talk:    function(t){ var m=0.5+Math.sin(t*15)*0.5, n2=0.5+Math.sin(t*15+1.1)*0.5;
                        rfx.L.h=0.88+m*0.22; rfx.L.bB=m*0.12; rfx.R.h=0.88+n2*0.22; rfx.R.bB=n2*0.12; },
  breathe: function(t){ var s=1+Math.sin(t*2.2)*0.05; rBoth(function(e){ e.h=s; }); },
  flicker: function(t){ rBoth(function(e){ e.alpha = Math.random()<0.12 ? 0.15 : 1; }); }
};

/* the sixteen faces. p is the left eye, pr the right (mirrored from p when
   absent), m the movement it carries, ms how long it holds */
var RX = {
  idle:        { p:{} },
  greet:       { p:{h:1.12,y:-0.05,bT:-0.10}, ms:420 },
  hover:       { p:{h:1.08,y:-0.03,bT:-0.08} },
  happy:       { p:{h:0.64,y:0.04,bend:0.22}, m:"bounce", ms:1600 },
  thinking:    { p:{x:-0.24,y:-0.18,h:0.86,bT:-0.06}, pr:{x:-0.24,y:-0.18,h:0.74,bT:0.08} },
  talking:     { p:{h:0.95}, m:"talk" },
  smug:        { p:{h:0.52,y:0.04,bT:0.02,bB:0.12}, ms:1500 },
  skeptical:   { p:{h:0.46,y:0.04,bT:0.10}, pr:{h:1.08,y:-0.06,bT:-0.08}, ms:1600 },
  bored:       { p:{h:0.52,y:0.08,bT:0.08,c0y:0.08,c1y:0.03}, pr:{h:0.56,y:0.08,bT:0.06,c1y:0.08}, m:"drift" },
  alert:       { p:{w:1.10,h:1.18,bT:-0.08,bB:-0.04}, m:"pulse", ms:1800 },
  angry:       { p:{h:0.88,c1y:0.20,r1:RROUND*0.55,bT:0.04}, m:"shake", ms:1800 },
  lost:        { p:{h:0.32,y:0.08,bT:0.06,alpha:0.55}, m:"flicker", ms:2200 },
  back:        { p:{h:1.06,y:-0.03,bB:0.08}, m:"pulse", ms:1800 },
  sleep:       { p:{h:0.12,y:0.14,bB:-0.25}, m:"breathe" },
  scanning:    { p:{h:0.32}, m:"scan" },
  surprised:   { p:{w:1.18,h:1.30,bT:-0.06,bB:-0.06}, ms:1200 }
};

/* struck glass, one voice per expression. A face plays the entry with its
   own name; wake, sleepnow and blink are cues with no face; movements are silent */
var RSCALE = [130.81,155.56,174.61,196.00,233.08,261.63,311.13,349.23,392.00,466.16,
              523.25,622.25,698.46,783.99,932.33,1046.50,1244.51];
var RSND = {
  greet:{n:[13,15],sp:0.05,len:0.08,vol:0.7,cut:8000},
  hover:{n:[12],sp:0,len:0.05,vol:0.35,cut:7000},
  wake:{n:[8,12,15],sp:0.07,len:0.3,vol:0.85,cut:7500},
  sleepnow:{n:[8,6,4],sp:0.16,len:0.5,vol:0.5,cut:1600},
  thinking:{n:[8,10],sp:0.16,len:0.35,vol:0.55,cut:4000},
  talking:{n:[10,11],sp:0.08,len:0.14,vol:0.4,cut:5000},
  smug:{n:[9,11],sp:0.11,len:0.3,vol:0.6,cut:5000},
  skeptical:{n:[7,8],sp:0.12,len:0.22,vol:0.6,cut:3000,det:-5},
  happy:{n:[10,12,14],sp:0.07,len:0.4,vol:0.8,cut:7000},
  alert:{n:[13,13],sp:0.13,len:0.15,vol:0.8,cut:8200},
  angry:{n:[2,1],sp:0.05,len:0.3,vol:0.95,cut:1200,body:true},
  lost:{n:[8,5,2],sp:0.13,len:0.6,vol:0.7,cut:1300,body:true,det:-16},
  back:{n:[5,10,14],sp:0.08,len:0.45,vol:0.85,cut:7200},
  blink:{n:[12],sp:0,len:0.02,vol:0.25,cut:7000}
};

/* the names the brand book shows, and which face carries which movement */
var RFACES = [
  ["idle","Resting"], ["greet","Hello"], ["hover","Noticing you"], ["happy","Happy"],
  ["thinking","Thinking"], ["talking","Talking"], ["smug","Smug"], ["skeptical","Skeptical"],
  ["bored","Bored"], ["alert","Alarmed"], ["angry","Angry"], ["lost","Lost connection"],
  ["back","Back again"], ["sleep","Asleep"], ["scanning","Searching"], ["surprised","Surprised"]
];
var RMOVES = [
  ["shake","Shaking","on his angry face"], ["shiver","Shivering","on no face yet"],
  ["bounce","Bouncing","on happy"], ["nod","Nodding","on no face yet"],
  ["pulse","Pulsing","on alarmed and back again"], ["glitch","Glitching","on no face yet"],
  ["scan","Looking side to side","on searching"], ["drift","Eyes wandering","on bored"],
  ["talk","Mouth moving","on talking"], ["breathe","Breathing","on asleep"],
  ["flicker","Flickering","on lost connection"]
];
