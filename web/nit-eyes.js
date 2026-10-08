/* ===========================================================================
   NIT'S EYES, LOOKING
   The download page's own eyes (worker/public/index.html, "Nit's eyes"):
   the same springs, the same shape from the rig in nit-core.js, the same
   wander, blink and scowl. Only what belongs to that page is left out: its
   zoom, its temper and its download button. A host gives a canvas; the eyes
   follow the pointer across the whole window and blink every few seconds.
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
  var S = NITSHAPE, EYE = { w:S.eyeWidth, h:S.eyeHeight, r:S.cornerRadius, gap:S.gap,
                          drop:S.scowlDrop, bw:S.boxWidth, bh:S.boxHeight, cy:S.boxHeight/2 };
  function eyePath(x, y, w, h, o){
    var e = reye();
    for (var k in o) e[k] = o[k];
    var p = new Path2D(), cx = x + w/2, cy = y + h/2;
    rEyePath({
      beginPath:function(){},
      moveTo:function(a, b){ p.moveTo(a + cx, b + cy); },
      lineTo:function(a, b){ p.lineTo(a + cx, b + cy); },
      quadraticCurveTo:function(a, b, c2, d2){ p.quadraticCurveTo(a + cx, b + cy, c2 + cx, d2 + cy); },
      closePath:function(){ p.closePath(); }
    }, e, w, h);
    return p;
  }
  var eye = {
    lookX: spring(0), lookY: spring(0),
    press: spring(0.10), open: spring(1), tilt: spring(0),
    scowl: spring(1),                      // 1 = fully angry
    blink: 0, nextBlink: performance.now() + 2500 + Math.random()*3000,
    // he does not stare. a slow wander runs underneath, and takes over when you stop moving.
    wx: 0, wy: 0, wtx: 0, wty: 0, nextWander: 0
  };
  function shape(dt, box, still){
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
    eye.press.target = 0.10;
    eye.scowl.target = 1 - P.speed*0.30;
    eye.open.target  = 0.92 + P.speed*0.14;
    eye.lookX.step(dt, 80, 13); eye.lookY.step(dt, 80, 13);
    eye.press.step(dt, 110, 15); eye.open.step(dt, 130, 16); eye.tilt.step(dt, 90, 14);
    eye.scowl.step(dt, 90, 14);
    // blinking
    var now = performance.now();
    if (!still && now > eye.nextBlink){
      eye.blink = 1;
      eye.nextBlink = now + 2600 + Math.random()*4200;
    }
    eye.blink = Math.max(0, eye.blink - dt*7.5);
    var lid = Math.sin(clamp(eye.blink,0,1) * Math.PI);   // 0 → 1 → 0
    var h  = EYE.h * eye.open.v * (1 - lid*0.9);
    var r  = Math.min(EYE.r, h/2.4);
    var y  = EYE.cy - h/2;
    var lx = EYE.bw/2 - EYE.gap/2 - EYE.w;
    var rx = EYE.bw/2 + EYE.gap/2;
    // the near eye tracks a touch further — reads as depth
    var ox = eye.lookX.v * 0.42, oy = eye.lookY.v * 0.40;
    var sc = clamp(eye.scowl.v, 0, 1.2);
    var rr = r / (Math.min(EYE.w, h)/2);
    var L = { r0: rr*0.56, r1: rr*0.04, r2: rr*0.52, r3: rr*0.52,
              c1y: sc*EYE.drop, c0y: 0, bT: eye.press.v*0.10, bB: eye.press.v*0.06 };
    var R = { r0: rr*0.04, r1: rr*0.56, r2: rr*0.52, r3: rr*0.52,
              c0y: sc*EYE.drop, c1y: 0, bT: eye.press.v*0.10, bB: eye.press.v*0.06 };
    var both = new Path2D();
    both.addPath(eyePath(lx + ox*(1 + (dx<0?0.35:0)), y + oy, EYE.w, h, L));
    both.addPath(eyePath(rx + ox*(1 + (dx>0?0.35:0)), y + oy, EYE.w, h, R));
    return both;
  }
  /* draw into a canvas, every frame, until stop() */
  function run(cv, ink){
    var raf = 0, last = performance.now(), still = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    function frame(now){
      /* every animation off in Settings: he holds still */
      var frozen = document.documentElement.dataset.motion === "off";
      var dt = frozen ? 0 : Math.min(0.05, (now - last) / 1000); last = now;
      // the pointer is followed smoothly, and how long it has rested is counted
      P.x = lerp(P.x, P.tx, Math.min(1, dt*14)); P.y = lerp(P.y, P.ty, Math.min(1, dt*14));
      P.speed *= Math.exp(-dt*4);
      P.idle = (now - P.lastMove) / 1000;
      var box = cv.getBoundingClientRect(), W = box.width, H = box.height;
      if (W && H){
        var dpr = Math.min(2, window.devicePixelRatio || 1);
        if (cv.width !== Math.round(W*dpr)){ cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr); }
        var g = cv.getContext("2d"), k = Math.min(W / EYE.bw, H / EYE.bh);
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
        g.translate((W - EYE.bw*k) / 2, (H - EYE.bh*k) / 2); g.scale(k, k);
        g.fillStyle = ink(); g.fill(shape(dt, box, still || frozen));
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return { stop:function(){ cancelAnimationFrame(raf); }, blink:function(){ eye.blink = 1; } };
  }
  return { run:run };
})();
