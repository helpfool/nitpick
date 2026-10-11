/* ===========================================================================
   NIT'S EYE RIG - approved bow and bend, not yet in the app
   Drop-in replacement for two functions in logo/source/eye.js:
     reye()     - the same eye, plus bend
     rEyePath() - edge bows spread across the whole eye, and the bend
   Everything else in eye.js (rmirror, seCorner, REACH, rEyeSvg) stays.
   bowed() is the brand book's (commit ed3ecad), copied exactly; rEyeOutline()
   is eye.js's rEyePath unchanged, now always drawn with its bows at zero.
   =========================================================================== */
function reye(){
  return { x:0, y:0, w:1, h:1, rot:0, r0:0.07, r1:0.07, r2:0.07, r3:0.07,
           c0x:0, c0y:0, c1x:0, c1y:0, c2x:0, c2y:0, c3x:0, c3y:0,
           bT:0, bR:0, bB:0, bL:0, alpha:1, bend:0 };
}

/* Edge bows as one smooth warp of the whole eye: an edge's middle moves most,
   the sides not at all. Bows stay under 0.5, so the outline never folds into
   a point; positive is inward, as before. bend lifts the whole eye into an
   arch of even thickness, so its ends stay round. */
function bowed(ctx, w, h, bT, bB, bend){
  if (!bT && !bB && !bend) return ctx;
  var hw = w/2, hh = h/2, lx = 0, ly = 0;
  function put(f, x, y){
    var g = 1 - (x/hw)*(x/hw), v = (y + hh)/h;
    ctx[f](x, y + g*h*(bT*(1-v)*(1-v) - bB*v*v - bend)); lx = x; ly = y;
  }
  /* short steps, so a long flat run bends with the warp instead of staying a facet */
  function to(x, y){
    var x0 = lx, y0 = ly, n = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0)/(w*0.015)));
    for (var i=1;i<=n;i++) put("lineTo", x0 + (x - x0)*i/n, y0 + (y - y0)*i/n);
  }
  return {
    beginPath: function(){ ctx.beginPath(); },
    moveTo: function(x, y){ put("moveTo", x, y); },
    lineTo: to,
    quadraticCurveTo: function(a, b, x, y){
      var x0 = lx, y0 = ly;
      for (var i=1;i<=8;i++){ var t = i/8, u = 1 - t;
        to(u*u*x0 + 2*u*t*a + t*t*x, u*u*y0 + 2*u*t*b + t*t*y); }
    },
    closePath: function(){ ctx.closePath(); }
  };
}

/* the brand book draws an eye as rEyeOutline(bowed(...)) with the top and
   bottom bows taken out of the outline; at rest it is the mark, untouched */
function rEyePath(c, e, w, h){
  var sh = {}; for (var k in e) sh[k] = e[k];
  sh.bT = sh.bB = 0;
  rEyeOutline(bowed(c, w, h, e.bT, e.bB, e.bend || 0), sh, w, h);
}

function rEyeOutline(c,e,w,h){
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
