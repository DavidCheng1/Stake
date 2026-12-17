/* Small, smooth movements inside a symbol, from its one still picture: the foot stays where it is, the upper part tilts a few degrees,
   everything that hangs swings after it, then it comes to rest. Drawn live with WebGL at the full frame rate. Usable in other games:
     Sway.use({ name: { pic, body, fold, hang } });   Sway.play(element, name, strength, delay, glint)   -> false: cannot move (no WebGL, not loaded); glint: a soft light also runs across it
   All places are parts of the picture (0 to 1, from the top left corner), all angles are degrees at strength 1.
     body: [x, y, angle, edge, soft]   turns around x, y; only what lies above `edge` moves, getting firm over the height `soft`
     fold: [x, y, axis, amount]        a fan: ribs meet at x, y, `axis` is the direction of its middle (0 = up); closes by `amount`
     hang: [[x, y, x2, y2, width, angle], ...]   hangs at x, y, its end is at x2, y2
   `fx` adds what the picture is made of, softly in and out:
     col: [r, g, b]             its own light (0 to 1)          halo: n   that light around the picture        rise: n   ... climbing through it from the foot to the tip
     light: [x, y, r, n]        a lamp inside, it flickers      round: [x, y, n]   light runs around x, y      wind: [x, y, r]   gusts leave x, y from radius r on
     fire: [[x, y, height]..]   flames behind the picture, up to 5 (the first is the middle one)
     dots: [x, y, rx, ry, kind] small things rising there: kind 1 = bubbles, 2 = sparks                                                  */
const Sway = (() => {
  const PAD = .2, MAX = 8, FIRES = 5, TIME = 2.6, SWING = 1.5, VS = "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a.x,-a.y,0.,1.);}";
  const FS = `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec4 B,F;uniform vec2 E;uniform vec4 H[${MAX}];uniform vec2 A[${MAX}];
    uniform vec3 C,K,W,P[${FIRES}];uniform vec4 L,D;uniform vec2 T;uniform float N,Z;
    float h1(float n){return fract(sin(n*127.1)*43758.5);}
    float al(vec2 p){return (p.x<0.||p.y<0.||p.x>1.||p.y>1.)?0.:texture2D(t,p).a;}
    float flame(vec2 q,vec3 s,float i){ float k=T.x,h=s.z*(.86+.2*sin(k*7.+i*1.9)*sin(k*4.3+i)),v=(s.y-q.y)/h+.3; if(v<=0.||v>=1.)return 0.;
      float x=(q.x-s.x)/h+sin(v*5.-k*8.5+i*2.1)*.14*v+sin(v*10.-k*13.+i)*.045*v; return clamp((.62*sqrt(v)*(1.-v)-abs(x))/.2,0.,1.); }
    vec4 magic(vec2 q,vec2 p,vec4 c){ float k=T.x,e=T.y; vec4 u=vec4(0.); vec3 g=vec3(0.);
      if(K.x>0.&&c.a<.98){float a=0.;for(int i=0;i<8;i++){float w=float(i)*.785+.4;vec2 d=vec2(cos(w),sin(w));a+=al(p+d*.045)*.6+al(p+d*.095)*.4;}a=a/8.;a*=a*(.8+.2*sin(k*4.2))*K.x*e;u=vec4(C*a,a);}
      if(P[0].z>0.){float f=0.;for(int i=0;i<${FIRES};i++){vec3 s=P[i];if(s.z==0.)continue;float n=float(i)*1.7;s.z*=e;f=max(f,flame(q,s,n));f=max(f,.9*flame(q,vec3(s.x-s.z*.3,s.y+s.z*.16,s.z*.66),n+4.));f=max(f,.9*flame(q,vec3(s.x+s.z*.3,s.y+s.z*.16,s.z*.6),n+8.));}
        float a=smoothstep(0.,.3,f);vec3 o=mix(vec3(.95,.2,.05),vec3(1.,.6,.12),smoothstep(.15,.5,f));o=mix(o,vec3(1.,.93,.62),smoothstep(.55,1.,f));a*=.94;u=vec4(o*a,a)+u*(1.-a);}
      if(W.z>0.){vec2 d=q-W.xy;float l=length(d),w=atan(d.x,-d.y),a=0.;for(int i=0;i<4;i++){float n=float(i),m=fract(k*.62+n*.27),r=W.z+m*.2,s=(n-1.5)*.52+.12*sin(n*5.)-.12,y=(w-s)/.34;a+=exp(-pow(abs(l-r-.018*sin(y*2.6+n))/(.011*(1.-y*y)+.0005),2.))*(1.-y*y)*step(abs(y),1.)*sin(m*3.14);}a=min(a,1.)*.7*e;u=vec4(C*a,a)+u*(1.-a);}
      g+=C*K.y*e*(.3+.2*sin(k*4.2)+1.1*exp(-pow((p.y-1.15+fract(k*.55)*1.5)/.14,2.)));
      if(K.z>0.){vec2 d=p-W.xy;float w=mod(atan(d.y,d.x)+k*3.4,6.2832);g+=C*K.z*e*(.14+exp(-w*w*1.1)+exp(-(w-6.2832)*(w-6.2832)*6.));}
      if(Z>0.){float w=(p.x*.8+p.y*.45-1.35+T.x*0.+Z*1.75)/.085;g+=mix(C,vec3(1.,.98,.92),.75)*exp(-w*w)*.85;}
      if(L.w>0.){float f=.75+.16*sin(k*11.)+.12*sin(k*17.3+1.)+.1*sin(k*5.1),r=length(p-L.xy)/L.z;g+=mix(C,vec3(1.,.9,.66),.5*exp(-r*r*2.))*exp(-r*r)*f*L.w*e;}
      vec4 o=c;o.rgb=c.rgb+g*c.a*(1.-c.rgb/max(c.a,.01)*.75);o.rgb=min(o.rgb,vec3(c.a));o+=u*(1.-c.a);
      if(N>0.)for(int i=0;i<9;i++){float n=float(i),m=fract(k*(.34+.22*h1(n))+h1(n+9.)),z=(N<1.5?.011+.015*h1(n+3.):.008+.009*h1(n+3.));vec2 b=D.xy+vec2((h1(n+5.)*2.-1.)*D.z*(N<1.5?sqrt(max(0.,1.-pow(m*2.-1.,2.))):1.)+.014*sin(k*5.+n),D.w*(1.-2.*m));
        float l=length(q-b)/z,a=sin(m*3.14)*e; if(N<1.5){float s=(1.-smoothstep(.85,1.,l))*(.28+.72*smoothstep(.5,.85,l));s=max(s,1.-smoothstep(.15,.34,length(q-b+z*.36)/z));a*=s*.9;o=vec4(mix(C,vec3(1.),.55)*a,a)+o*(1.-a);}else{a*=exp(-l*l*1.1);o=vec4(mix(C,vec3(1.,.97,.85),.6)*a,a)+o*(1.-a);}}
      return o; }
    vec2 turn(vec2 p,vec2 c,float a){p-=c;float s=sin(a),k=cos(a);return c+vec2(k*p.x+s*p.y,k*p.y-s*p.x);}
    void main(){ vec2 q=v*${(1 + 2 * PAD).toFixed(2)}-${PAD},p=q;
      if(B.z!=0.)p=turn(p,B.xy,B.z*smoothstep(0.,E.y,E.x-p.y));
      if(F.w!=0.){vec2 d=p-F.xy;float l=length(d),g=atan(d.x,-d.y)-F.z,w=(1.-smoothstep(1.78,2.06,abs(g)))*smoothstep(.07,.2,l);g=F.z+g*(1.+F.w*w);p=F.xy+l*vec2(sin(g),-cos(g));}
      for(int i=0;i<${MAX};i++){if(A[i].x==0.)continue;vec2 c=H[i].xy,b=H[i].zw-c,d=p-c;float s=clamp(dot(d,b)/dot(b,b),0.,1.);p=turn(p,c,A[i].x*smoothstep(0.,.4,s)*(1.-smoothstep(A[i].y*.75,A[i].y,length(d-b*s))));}
      vec4 c=(p.x<0.||p.y<0.||p.x>1.||p.y>1.)?vec4(0.):texture2D(t,p);gl_FragColor=T.y>0.?magic(q,p,c):c;}`;
  let gl = null, cv, U = {}, all = {}, pics = {}, tex = {}, busy = [];
  function start() {
    cv = document.createElement("canvas"); gl = cv.getContext("webgl", { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true }); if (!gl) return;
    const pr = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn("Sway:", gl.getShaderInfoLog(o)); gl = null; return; } gl.attachShader(pr, o); }
    gl.linkProgram(pr); gl.useProgram(pr); for (const n of ["B", "E", "F", "H", "A", "C", "K", "W", "P", "L", "D", "T", "N", "Z"]) U[n] = gl.getUniformLocation(pr, n);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    cv.addEventListener("webglcontextlost", () => { gl = null; busy.splice(0).forEach(stop); });
  }
  function picture(name, px) { // the still picture, larger than it is shown, so that it stays as sharp as the normal symbol
    const old = tex[name]; if (old?.px === px) return old.t; if (old) gl.deleteTexture(old.t);
    const c = document.createElement("canvas"), g = c.getContext("2d"), t = gl.createTexture(); c.width = c.height = px; g.imageSmoothingQuality = "high"; g.drawImage(pics[name], 0, 0, px, px); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); tex[name] = { t, px }; return t;
  }
  // a swing that begins softly, gets smaller and ends exactly at zero
  const swing = (t, calm) => t <= 0 || t >= SWING ? 0 : Math.sin(t * 9.6) * Math.exp(-calm * t) * Math.min(1, t / .14) * Math.min(1, (SWING - t) / .4), RAD = Math.PI / 180;
  function draw(x, t) {
    const d = all[x.name], s = x.strength, b = swing(t, 2.7) * s, h = new Float32Array(MAX * 4), a = new Float32Array(MAX * 2), w = x.c.width; if (cv.width !== w) cv.width = cv.height = w; gl.viewport(0, 0, w, w); gl.bindTexture(gl.TEXTURE_2D, picture(x.name, x.px));
    const [bx, by, ba, be = 9, bs = .1] = d.body || [0, 0, 0], [fx, fy, fa, fo] = d.fold || [0, 0, 0, 0]; gl.uniform4f(U.B, bx, by, ba * RAD * b, 0); gl.uniform2f(U.E, be, bs); gl.uniform4f(U.F, fx, fy, fa * RAD, fo * b);
    (d.hang || []).forEach(([px, py, ex, ey, r, deg], i) => { h.set([px, py, ex, ey], i * 4); a.set([-deg * RAD * swing(t - .07 - (i % 3) * .025, 2.1) * s, r], i * 2); }); gl.uniform4fv(U.H, h); gl.uniform2fv(U.A, a);
    const f = d.fx, e = f ? Math.min(1, t / .4) * Math.min(1, (TIME - t) / .8) * Math.min(1, .25 + .75 * s) : 0; gl.uniform2f(U.T, t + x.seed, e); gl.uniform1f(U.Z, x.glint && t > .25 && t < 1.25 ? t - .25 : 0);
    if (f) { const p = new Float32Array(FIRES * 3); (f.fire || []).forEach((q, i) => p.set(q, i * 3)); const w = f.wind || f.round || [0, 0, 0]; gl.uniform3fv(U.P, p); gl.uniform3fv(U.C, f.col); gl.uniform3f(U.K, f.halo || 0, f.rise || 0, f.round ? w[2] : 0); gl.uniform3f(U.W, w[0], w[1], f.wind ? w[2] : 0); gl.uniform4fv(U.L, f.light || [0, 0, 1, 0]); gl.uniform4fv(U.D, (f.dots || [0, 0, 0, 0]).slice(0, 4)); gl.uniform1f(U.N, f.dots ? f.dots[4] : 0); }
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); const g = x.c.getContext("2d"); g.clearRect(0, 0, w, w); g.drawImage(cv, 0, 0);
  }
  function stop(x) { x.c.remove(); x.e.classList.remove("swaying"); }
  function frame(now) {
    busy = busy.filter(x => { const t = (now - x.from) / 1000; if (t >= TIME || !x.e.isConnected) { stop(x); return false; } if (t >= 0) { draw(x, t); if (!x.on) { x.on = true; x.e.classList.add("swaying"); } } return true; }); if (busy.length) requestAnimationFrame(frame);
  }
  return {
    use(list) { all = list; start(); if (gl) for (const n in list) { const i = new Image(); i.src = list[n].pic; i.decode().then(() => pics[n] = i, () => {}); } },
    play(e, name, strength = 1, delay = 0, glint = false) {
      const box = e.querySelector(".art"); if (!gl || !pics[name] || !box) return false; if (busy.some(x => x.e === e)) return true;
      const px = Math.min(512, Math.round(box.offsetWidth * (box.getBoundingClientRect().width / box.offsetWidth / (parseFloat(getComputedStyle(box).scale) || 1)) * devicePixelRatio * 1.4)); if (!px) return false;
      const c = document.createElement("canvas"); c.className = "sway"; c.width = c.height = Math.round(px * (1 + 2 * PAD)); c.style.cssText = `left:${-PAD * 100}%;top:${-PAD * 100}%;width:${(1 + 2 * PAD) * 100}%;height:${(1 + 2 * PAD) * 100}%`; box.append(c);
      busy.push({ e, c, name, px, strength, glint, seed: Math.random() * 9, from: performance.now() + delay, on: false }); if (busy.length === 1) requestAnimationFrame(frame); return true;
    },
  };
})();
