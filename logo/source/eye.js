/* ===========================================================================
   NIT'S EYE SHAPE
   The only place the eye geometry is defined. node logo/generate.mjs copies
   it to web/nit-shape.js for the app and draws every logo file from it.
   A classic script: plain globals, no browser APIs.
   =========================================================================== */
function reye(){
  return { x:0, y:0, w:1, h:1, rot:0, r0:0.07, r1:0.07, r2:0.07, r3:0.07,
           c0x:0, c0y:0, c1x:0, c1y:0, c2x:0, c2y:0, c3x:0, c3y:0,
           bT:0, bR:0, bB:0, bL:0, alpha:1 };
}
var RMIR = { c0x:"c1x", c0y:"c1y", c1x:"c0x", c1y:"c0y", c3x:"c2x", c3y:"c2y", c2x:"c3x", c2y:"c3y",
             r0:"r1", r1:"r0", r3:"r2", r2:"r3", bL:"bR", bR:"bL" };
var RNEG = { c0x:1, c1x:1, c2x:1, c3x:1, rot:1 };
function rmirror(p){ var o={}; Object.keys(p).forEach(function(k){ o[RMIR[k]||k] = RNEG[k] ? -p[k] : p[k]; }); return o; }
function rlerpPt(a,b,t){ return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t]; }
/* Superellipse corner, to match the CSS. 2 is a circle, 4 a squircle. */
var SEN = 4, SESTEP = 12;
function seCorner(c, s, v, e){
  var cx = s[0] + e[0] - v[0], cy = s[1] + e[1] - v[1];
  var ax = s[0] - cx, ay = s[1] - cy, bx = e[0] - cx, by = e[1] - cy;
  var k = 2 / SEN, i, t, u, w;
  for (i = 1; i <= SESTEP; i++){
    t = (i / SESTEP) * (Math.PI / 2);
    u = Math.pow(Math.cos(t), k); w = Math.pow(Math.sin(t), k);
    c.lineTo(cx + ax*u + bx*w, cy + ay*u + by*w);
  }
}
/* How far a corner may reach along each edge, at most. */
var REACH = 0.45;
function rEyePath(c,e,w,h){
  var hw=w/2, hh=h/2;
  var P=[[-hw+e.c0x*w,-hh+e.c0y*h],[hw+e.c1x*w,-hh+e.c1y*h],[hw+e.c2x*w,hh+e.c2y*h],[-hw+e.c3x*w,hh+e.c3y*h]];
  var R=[e.r0,e.r1,e.r2,e.r3], B=[e.bT,e.bR,e.bB,e.bL], m=Math.min(w,h)/2;
  var st=[], en=[];
  for (var i=0;i<4;i++){
    var a=P[i], b=P[(i+1)%4], len=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    st.push(rlerpPt(a,b, Math.min(R[i]*m,len*REACH)/len));
    en.push(rlerpPt(a,b, 1-Math.min(R[(i+1)%4]*m,len*REACH)/len));
  }
  var cx=(P[0][0]+P[1][0]+P[2][0]+P[3][0])/4, cy=(P[0][1]+P[1][1]+P[2][1]+P[3][1])/4;
  c.beginPath(); c.moveTo(st[0][0], st[0][1]);
  for (var i=0;i<4;i++){
    var s=st[i], e2=en[i], dx=e2[0]-s[0], dy=e2[1]-s[1], len=Math.hypot(dx,dy)||1;
    var nx=dy/len, ny=-dx/len, mxp=(s[0]+e2[0])/2, myp=(s[1]+e2[1])/2;
    if ((cx-mxp)*nx + (cy-myp)*ny < 0){ nx=-nx; ny=-ny; }
    var amt = B[i]*Math.min(w,h)*2;
    c.quadraticCurveTo(mxp+nx*amt, myp+ny*amt, e2[0], e2[1]);
    seCorner(c, e2, P[(i+1)%4], st[(i+1)%4]);
  }
  c.closePath();
}
/* The same path as SVG. Hosts that draw with markup rather than a canvas get
   identical geometry, so the mark cannot drift. */
function rEyeSvg(e, w, h, ox, oy){
  var d = [], n = function(v){ return Math.round(v * 100) / 100; };
  rEyePath({
    beginPath: function(){ d.length = 0; },
    moveTo: function(x, y){ d.push("M" + n(x + ox) + " " + n(y + oy)); },
    lineTo: function(x, y){ d.push("L" + n(x + ox) + " " + n(y + oy)); },
    quadraticCurveTo: function(a, b, x, y){
      d.push("Q" + n(a + ox) + " " + n(b + oy) + " " + n(x + ox) + " " + n(y + oy)); },
    closePath: function(){ d.push("Z"); }
  }, e, w, h);
  return d.join("");
}
