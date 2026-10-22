/* ===========================================================================
   NIT'S EYES, LOOKING
   The download page's own eyes (worker/public/index.html, "Nit's eyes"):
   the same springs, the same shape from the rig in nit-core.js, the same
   wander and blink, and the same temper when a host gives one. Only what
   belongs to that page is left out: its zoom and its download button. A host
   gives a canvas; the eyes follow the pointer across the whole window and
   blink every few seconds.
   =========================================================================== */
var NITEYES = (function(){
  var lerp  = function(a,b,t){ return a + (b-a)*t; };
  var clamp = function(v,a,b){ return Math.min(b, Math.max(a,v)); };
  function spring(v){
    return { v:v, target:v, vel:0,
      step:function(dt, stiff, damp){
        stiff = stiff || 140; damp = damp || 16;
        this.vel += (this.target - this.v)*stiff*dt;
        this.vel *= Math.exp(-damp*dt);
        this.v += this.vel*dt;
        return this.v;
      }};
  }
  /* pointer state, as the page keeps it */
  var P = { x:innerWidth/2, y:innerHeight/2, tx:innerWidth/2, ty:innerHeight/2, vx:0, vy:0, speed:0, lastMove:performance.now(), idle:0 };
  addEventListener("pointermove", function(e){
    P.vx = e.clientX - P.tx; P.vy = e.clientY - P.ty;
    P.tx = e.clientX; P.ty = e.clientY;
    P.speed = Math.min(Math.hypot(P.vx,P.vy)/28, 1);
    P.lastMove = performance.now();
  }, {passive:true});

  // sizes from the logo (nit-shape.js)
  var S = NITSHAPE, EYE = { w:S.eyeWidth, h:S.eyeHeight, gap:S.gap,
                          bw:S.boxWidth, bh:S.boxHeight, cy:S.boxHeight/2 };
  var ROUND = S.cornerRadius / (Math.min(S.eyeWidth, S.eyeHeight)/2);
  /* The approved bow (logo/faces/rig.js, bowed()): a top or bottom bow is one
     smooth warp of the whole eye, its middle moving most and its sides not at
     all, so it never pinches a notch into an edge. The outline itself is the
     mark's, drawn with its edge bows at zero. */
  function bowed(ctx, w, h, bT, bB, bend){
    if (!bT && !bB && !bend) return ctx;
    var hw = w/2, hh = h/2, lx = 0, ly = 0;
    function put(f, x, y){
      var g = 1 - (x/hw)*(x/hw), v = (y + hh)/h;
      ctx[f](x, y + g*h*(bT*(1-v)*(1-v) - bB*v*v - bend)); lx = x; ly = y;
    }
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
        for (var i=1;i<=8;i++){ var t = i/8, u = 1 - t; to(u*u*x0 + 2*u*t*a + t*t*x, u*u*y0 + 2*u*t*b + t*t*y); }
      },
      closePath: function(){ ctx.closePath(); }
    };
  }
  function eyePath(x, y, w, h, o){
    var e = reye();
    for (var k in o) e[k] = o[k];
    var flat = {}; for (var k2 in e) flat[k2] = e[k2];
    flat.bT = flat.bB = 0;
    var p = new Path2D(), cx = x + w/2, cy = y + h/2;
    rEyePath(bowed({
      beginPath:function(){},
      moveTo:function(a, b){ p.moveTo(a + cx, b + cy); },
      lineTo:function(a, b){ p.lineTo(a + cx, b + cy); },
      quadraticCurveTo:function(a, b, c2, d2){ p.quadraticCurveTo(a + cx, b + cy, c2 + cx, d2 + cy); },
      closePath:function(){ p.closePath(); }
    }, w, h, e.bT, e.bB, e.bend || 0), flat, w, h);
    return p;
  }
  var eye = {
    lookX: spring(0), lookY: spring(0),
    press: spring(0), open: spring(1), tilt: spring(0),
    blink: 0, nextBlink: performance.now() + 2500 + Math.random()*3000,
    // he does not stare. a slow wander runs underneath, and takes over when you stop moving.
    wx: 0, wy: 0, wtx: 0, wty: 0, nextWander: 0
  };
  function shape(dt, box, still, fr){
    var VW = innerWidth, VH = innerHeight;
    var cx = box.left + box.width/2, cy = box.top + box.height/2;
    var dx = clamp((P.x-cx)/ (VW/2), -1, 1);
    var dy = clamp((P.y-cy)/ (VH/2), -1, 1);
    var now2 = performance.now();
    if (now2 > eye.nextWander){
      eye.wtx = (Math.random()-0.5)*0.55;
      eye.wty = (Math.random()-0.5)*0.35;
      eye.nextWander = now2 + 1400 + Math.random()*2600;
    }
    eye.wx += (eye.wtx - eye.wx) * Math.min(1, dt*1.1);
    eye.wy += (eye.wty - eye.wy) * Math.min(1, dt*1.1);
    // the longer you sit still, the more he wanders
    var drift = clamp((P.idle - 1.6) / 3.2, 0, 1);
    eye.lookX.target = (dx*(1-drift) + eye.wx*drift) * 62;
    eye.lookY.target = (dy*(1-drift) + eye.wy*drift) * 34;
    eye.tilt.target  = dx * 3.4;
    // at rest the eyes are the mark, as on the website
    eye.press.target = 0;
    eye.open.target  = 1 + P.speed*0.14;
    eye.lookX.step(dt, 80, 13); eye.lookY.step(dt, 80, 13);
    eye.press.step(dt, 110, 15); eye.open.step(dt, 130, 16); eye.tilt.step(dt, 90, 14);
    // blinking
    var now = performance.now();
    if (!still && now > eye.nextBlink){
      eye.blink = 1;
      eye.nextBlink = now + 2600 + Math.random()*4200;
    }
    eye.blink = Math.max(0, eye.blink - dt*7.5);
    var lid = Math.sin(clamp(eye.blink,0,1) * Math.PI);   // 0 → 1 → 0
    var h  = EYE.h * eye.open.v * (1 - lid*0.9);
    var y  = EYE.cy - h/2;
    var lx = EYE.bw/2 - EYE.gap/2 - EYE.w;
    var rx = EYE.bw/2 + EYE.gap/2;
    // the near eye tracks a touch further — reads as depth
    var ox = eye.lookX.v * 0.42, oy = eye.lookY.v * 0.40;
    var E = { r0: ROUND, r1: ROUND, r2: ROUND, r3: ROUND, bT: eye.press.v*0.10, bB: eye.press.v*0.06 };
    // a temper, as on the page: each inner top corner drops a little and sharpens, a mild frown
    var EL = {}, ER = {}, k;
    for (k in E){ EL[k] = E[k]; ER[k] = E[k]; }
    EL.c1y = fr*0.13; EL.r1 = ROUND*(1 - fr*0.35);
    ER.c0y = fr*0.13; ER.r0 = ROUND*(1 - fr*0.35);
    var both = new Path2D();
    both.addPath(eyePath(lx + ox*(1 + (dx<0?0.35:0)), y + oy, EYE.w, h, EL));
    both.addPath(eyePath(rx + ox*(1 + (dx>0?0.35:0)), y + oy, EYE.w, h, ER));
    return both;
  }
  /* draw into a canvas, every frame, until stop(). pad is room round the
     eyes, in the logo's own units, so they are never cut off as they look about.
     temper, if given, is called each frame for how cross he is, 0 to 1 */
  function run(cv, ink, pad, temper){
    pad = pad || {x:0, y:0};
    var raf = 0, last = performance.now(), still = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    function frame(now){
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      // the pointer is followed smoothly, and how long it has rested is counted
      P.x = lerp(P.x, P.tx, Math.min(1, dt*14)); P.y = lerp(P.y, P.ty, Math.min(1, dt*14));
      P.speed *= Math.exp(-dt*4);
      P.idle = (now - P.lastMove) / 1000;
      var box = cv.getBoundingClientRect(), W = box.width, H = box.height;
      if (W && H){
        var dpr = Math.min(2, window.devicePixelRatio || 1);
        if (cv.width !== Math.round(W*dpr)){ cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr); }
        var g = cv.getContext("2d"), k = Math.min(W / (EYE.bw + 2*pad.x), H / (EYE.bh + 2*pad.y));
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
        g.translate((W - EYE.bw*k) / 2, (H - EYE.bh*k) / 2); g.scale(k, k);
        var fr = temper ? temper(dt, now) : 0;
        g.fillStyle = ink(fr); g.fill(shape(dt, box, still, fr > 0.004 ? fr : 0));
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return { stop:function(){ cancelAnimationFrame(raf); }, blink:function(){ eye.blink = 1; } };
  }
  return { run:run };
})();
