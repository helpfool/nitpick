/* ===========================================================================
   THE BURN
   Reset stats: each box's frozen chart burns away from left to right. The
   fire is light added onto the chart ("lighter"), never painted over it, and
   its brightness is one continuous curve through the front. Ported from the
   approved demo; only the host around it is Nitpick's own.
   =========================================================================== */
var Burn = (function(){
  function smooth(t){ return t * t * (3 - 2 * t); }
  function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
  function rnd(a, b){ return a + Math.random() * (b - a); }

  function hash2(x,y){ var s=Math.sin(x*127.1+y*311.7)*43758.5453; return s-Math.floor(s); }
  function vnoise(x,y){
    var xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi;
    var u=smooth(xf), v=smooth(yf);
    var a=hash2(xi,yi), b=hash2(xi+1,yi), c=hash2(xi,yi+1), d=hash2(xi+1,yi+1);
    return (a*(1-u)+b*u)*(1-v) + (c*(1-u)+d*u)*v;
  }
  function buildField(W,H){
    var f=new Float32Array(W*H), i=0, max=0, min=1;
    for(var y=0;y<H;y++) for(var x=0;x<W;x++){
      var nx=x/W, ny=y/H, amp=.5, fr=5.5, s=0;
      for(var o=0;o<4;o++){ s+=amp*vnoise(nx*fr, ny*fr*0.55); fr*=2.07; amp*=0.5; }
      if(s>max) max=s; if(s<min) min=s;
      f[i++]=s;
    }
    var r=1/(max-min||1);
    for(i=0;i<f.length;i++) f[i]=(f[i]-min)*r;
    return f;
  }
  function buildGrain(W,H){
    var f=new Float32Array(W*H), i=0;
    for(var y=0;y<H;y++) for(var x=0;x<W;x++){
      f[i++] = 0.55*vnoise(x/W*40, y/H*26) + 0.45*hash2(x*1.7, y*2.3);
    }
    return f;
  }
  var PRE = 0.016;   // how far the glow reaches ahead of the front
  var TAU = 0.019;   // how fast it cools behind the front
  var EAT = 0.026;   // how far behind the front the chart is fully gone

  function emberColor(I, out){
    var r,g,b;
    if(I>0.62){ var k=(I-0.62)/0.38; r=255; g=191+56*k; b=72+150*k*k; }
    else { var k2=I/0.62; r=251; g=72+119*k2; b=72*k2*k2+40*(1-k2); }
    out[0]=r; out[1]=g; out[2]=b;
  }
  var _c=[0,0,0];

  /* the two noise fields, built once per size */
  var FIELDS = {};
  function fieldsFor(W, H){
    var k = W + "x" + H;
    if (!FIELDS[k]) FIELDS[k] = {field:buildField(W, H), grain:buildGrain(W, H)};
    return FIELDS[k];
  }
  function canvas(W, H){ var c = document.createElement("canvas"); c.width = W; c.height = H; return c; }

  /* one box: cv is its chart canvas, drawn at w x h CSS pixels; k scales the buffers */
  function Stage(cv, w, h, k, opts){
    this.cv = cv; this.w = w; this.h = h; this.opts = opts || {};
    this.BW = Math.max(2, Math.round(w * k)); this.BH = Math.max(2, Math.round(h * k));
    var W = this.BW, H = this.BH;
    /* the frozen chart, drawn once and read back */
    var src = canvas(W, H), sctx = src.getContext("2d");
    sctx.drawImage(cv, 0, 0, W, H);
    this.srcData = sctx.getImageData(0, 0, W, H).data;
    this.buf = canvas(W, H); this.bctx = this.buf.getContext("2d"); this.img = this.bctx.createImageData(W, H);
    this.fbuf = canvas(W, H); this.fctx = this.fbuf.getContext("2d"); this.fimg = this.fctx.createImageData(W, H);
    var F = fieldsFor(W, H); this.field = F.field; this.grain = F.grain;
    this.parts = []; this.smoke = [];
    this.ctx = cv.getContext("2d");
  }

  Stage.prototype.burnPass=function(p, t){
    var W=this.BW, H=this.BH, f=this.field, gr=this.grain, src=this.srcData,
        out=this.img.data, fire=this.fimg.data, i=0, k=0;
    var ts=t/1000;
    for(var y=0;y<H;y++){
      var shim=Math.sin(y*0.33+ts*11)*1.5 + Math.sin(y*0.11+ts*6.3)*0.9;
      for(var x=0;x<W;x++,i++){
        k=i*4;
        var fv=(x/W)*0.80 + f[i]*0.20;
        var u=p-fv;
        var g=gr[i];
        var sa=src[k+3];
        if(u < -PRE*2.2){
          out[k]=src[k]; out[k+1]=src[k+1]; out[k+2]=src[k+2]; out[k+3]=sa;
        } else {
          var warm = clamp(1 + u/(PRE*2.2), 0, 1);
          var sx = clamp(Math.round(x + shim*warm), 0, W-1), sk=(y*W+sx)*4;
          var eaten = clamp((u - (g-0.5)*EAT*0.9) / EAT, 0, 1);
          out[k]  = Math.min(255, src[sk]   + warm*130);
          out[k+1]= Math.min(255, src[sk+1] + warm*62);
          out[k+2]= Math.max(0,   src[sk+2] - warm*48);
          out[k+3]= Math.round(src[sk+3] * (1-eaten) * (1-eaten));
        }
        var I = u<0 ? Math.exp(u/PRE) : Math.exp(-u/TAU);
        if(I>0.012){
          emberColor(I,_c);
          var a = 185 * Math.pow(I,1.35) * (0.42 + 0.58*g);
          fire[k]=_c[0]; fire[k+1]=_c[1]; fire[k+2]=_c[2]; fire[k+3]=Math.round(clamp(a,0,255));
        } else {
          fire[k]=0; fire[k+1]=0; fire[k+2]=0; fire[k+3]=0;
        }
      }
    }
    this.bctx.putImageData(this.img,0,0);
    this.fctx.putImageData(this.fimg,0,0);
  };

  Stage.prototype.frontX=function(p,row){
    var W=this.BW, f=this.field, base=row*W;
    for(var x=0;x<W;x++){ if((x/W)*0.80 + f[base+x]*0.20 > p) return x/W; }
    return 1;
  };

  Stage.prototype.spawn=function(p){
    var n=this.opts.small?1:3;
    for(var j=0;j<n;j++){
      var row=Math.floor(rnd(0,this.BH)), fx=this.frontX(p,row);
      if(fx>=1) continue;
      this.parts.push({ x:fx*this.w, y:(row/this.BH)*this.h, vx:rnd(.1,.9), vy:rnd(-1.4,-.2),
        life:1, dec:rnd(.013,.028), r:rnd(.6,1.6) });
    }
    if(Math.random()<0.4){
      var r2=Math.floor(rnd(0,this.BH)), fx2=this.frontX(p,r2);
      if(fx2<1) this.smoke.push({ x:fx2*this.w-rnd(2,12), y:(r2/this.BH)*this.h,
        vx:rnd(-.1,.3), vy:rnd(-.7,-.22), life:1, dec:rnd(.006,.012), r:rnd(5,15) });
    }
  };

  Stage.prototype.drawParts=function(c,dt){
    var keep=[], i, s;
    c.save(); c.globalCompositeOperation="lighter";
    for(i=0;i<this.smoke.length;i++){
      s=this.smoke[i]; s.x+=s.vx*dt; s.y+=s.vy*dt; s.life-=s.dec*dt; s.r+=0.2*dt;
      if(s.life<=0) continue;
      c.globalAlpha=s.life*0.07;
      var g=c.createRadialGradient(s.x,s.y,0,s.x,s.y,s.r);
      g.addColorStop(0,"rgba(190,150,120,1)"); g.addColorStop(1,"rgba(60,40,35,0)");
      c.fillStyle=g; c.beginPath(); c.arc(s.x,s.y,s.r,0,7); c.fill();
      keep.push(s);
    }
    this.smoke=keep; keep=[];
    for(i=0;i<this.parts.length;i++){
      s=this.parts[i]; s.x+=s.vx*dt; s.y+=s.vy*dt; s.life-=s.dec*dt; s.vy*=0.992; s.vx*=0.985;
      if(s.life<=0) continue;
      c.globalAlpha=Math.min(1,s.life*1.2);
      c.fillStyle = s.life>0.72 ? "#fff3cf" : s.life>0.4 ? "#fbbf24" : "#fb4870";  /* raw-ok: the approved burn's spark colours, drawn on a canvas */
      c.beginPath(); c.arc(s.x,s.y,s.r*(0.5+s.life*0.6),0,7); c.fill();
      keep.push(s);
    }
    this.parts=keep;
    c.restore();
  };

  /* one frame: what is left of the chart drawn normally, the fire added twice
     as light (blurred for its bloom, then sharp), then the sparks and smoke */
  Stage.prototype.frame=function(p, t, dt, burning){
    var c=this.ctx, dpr=this.cv.width/this.w;
    c.setTransform(dpr,0,0,dpr,0,0);
    c.clearRect(0,0,this.w,this.h);
    if(burning){
      this.burnPass(p, t);
      c.drawImage(this.buf,0,0,this.w,this.h);
      c.save(); c.globalCompositeOperation="lighter";
      c.filter="blur(6px)"; c.globalAlpha=0.55; c.drawImage(this.fbuf,0,0,this.w,this.h);
      c.filter="none"; c.globalAlpha=1; c.drawImage(this.fbuf,0,0,this.w,this.h);
      c.restore();
      this.spawn(p);
    }
    this.drawParts(c, dt);
  };

  var DUR = 1750, GAP = 400;
  /* every chart at once: boxes are [{cv, w, h}], the canvases already holding
     their frozen charts. The fire leaves the right edge at DUR; the last sparks
     die out over the empty box, and done() comes GAP after that. */
  /* the buffers share one pixel budget, so nine boxes cost what one large one would */
  function scaleFor(boxes){
    var area = 0; boxes.forEach(function(b){ area += b.w * b.h; });
    return Math.min(1, Math.sqrt(450000 / Math.max(1, area)));
  }
  /* the noise fields ahead of time, while the question is still being read */
  function prepare(boxes){
    var k = scaleFor(boxes);
    boxes.forEach(function(b){ fieldsFor(Math.max(2, Math.round(b.w * k)), Math.max(2, Math.round(b.h * k))); });
  }
  function run(boxes, done){
    var k = scaleFor(boxes);
    var stages = boxes.map(function(b){ return new Stage(b.cv, b.w, b.h, k, {small:b.w * b.h < 50000}); });
    var t0 = performance.now(), last = t0;
    (function frame(now){
      var e = Math.min(1, (now - t0) / DUR), p = -0.06 + 1.2 * smooth(e), dt = clamp((now - last) / 16.667, 0, 3);
      last = now;
      stages.forEach(function(s){ s.frame(p, now - t0, dt, e < 1); });
      if (now - t0 < DUR + GAP) requestAnimationFrame(frame);
      else { stages.forEach(function(s){ s.ctx.setTransform(1,0,0,1,0,0); s.ctx.clearRect(0,0,s.cv.width,s.cv.height); }); if (done) done(); }
    })(t0);
  }
  return {run:run, prepare:prepare};
})();
