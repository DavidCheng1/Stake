// RTP simulator for Tilt Temple (base game + "Anker der Tiefe" free spins). Defaults = current game settings.
// Pays here are the game's PAYS divided by SCALE (3) – keep both in sync when tuning (src/game.js: WEIGHT, PAYS, A_P, A_MAX, A_START, BUY_N, BUY_S).
//   node tools/sim/rtp.js                         full RTP (1M spins): base %, bonus %, total %, hit rate, bonus frequency
//   FULL=5000000 node tools/sim/rtp.js            more spins (bonus is volatile: use 10M+ total for ±0.5 %)
//   BONUS_ONLY=1 BUY=1 node tools/sim/rtp.js      average value of a bought bonus (3 scatters)  -> price = avg / 0.96
//   BONUS_ONLY=1 BUY=1 SUPER=1 node tools/sim/rtp.js   same for the super bonus
// Tunables via env: TIDEW (scatter weight), P (anchor chance/spin), START, GROW, MAXA, FS0 (base free spins)
const N = 7, CAP = 10000, A = -2;
const env = (k, d) => process.env[k] !== undefined ? +process.env[k] : d;
const [BON, MODE, P, START, GROW, MAXA, FS0] = [env("BON", 200000), process.env.MODE || "mul", env("P", .15), env("START", 2), env("GROW", 1), env("MAXA", 4), env("FS0", 10)];
const PERSIST = process.env.PERSIST !== "0", REVG = process.env.REVG !== "0", FIRST = process.env.FIRST !== "0";
let TILT = 0; const grow = anc => { TILT++; if (!REVG || TILT % 4 === 0) for (const a of anc) a.v += GROW; };
const SCALE = 3, TIDEW = env("TIDEW", .204);
const PAYS = [[2,3,5,8,15,40,100],[1.5,2.5,4,6,12,30,75],[1,1.8,3,5,10,25,60],[.8,1.4,2.4,4,8,20,50],[.4,.7,1.2,2,4,10,25],[.3,.5,1,1.6,3,8,20],[.25,.4,.8,1.3,2.5,6,15],[.2,.35,.6,1,2,5,12]];
const W = [3,3.6,4.2,5,6.5,6.5,7,7,TIDEW], TIDE = 8, TOT = W.reduce((a,b)=>a+b,0);
const draw = () => { let x = Math.random()*TOT; for (let i=0;i<W.length;i++) if ((x-=W[i])<0) return i; return 0; };
const bucket = n => n<=8?n-5:n<=10?4:n<=13?5:6;
function clusters(g){ const seen=Array.from({length:N},()=>Array(N).fill(false)),out=[];
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){const id=g[r][c]; if(id<0||id===TIDE||seen[r][c])continue; const cells=[],st=[[r,c]];seen[r][c]=true;
    while(st.length){const[y,x]=st.pop();cells.push([y,x]);for(const[dy,dx]of[[1,0],[-1,0],[0,1],[0,-1]]){const ny=y+dy,nx=x+dx;if(ny>=0&&ny<N&&nx>=0&&nx<N&&!seen[ny][nx]&&g[ny][nx]===id){seen[ny][nx]=true;st.push([ny,nx]);}}}
    if(cells.length>=5)out.push({id,cells});} return out; }
function rotFixed(g, anc){ const o=[]; for(let r=0;r<N;r++){o.push([]);for(let c=0;c<N;c++){const v=g[N-1-c][r]; o[r].push(v===A?-1:v);}}
  for(const a of anc) o[a.r][a.c]=A; return o; }
function gravity(g){ for(let c=0;c<N;c++){ const slots=[],col=[]; for(let r=N-1;r>=0;r--){ if(g[r][c]===A)continue; slots.push(r); if(g[r][c]>=0)col.push(g[r][c]); }
  slots.forEach((r,i)=>{ g[r][c]= i<col.length?col[i]:draw(); }); } }
function factor(cells, anc){ let s=0; for(const a of anc){ if(cells.some(([y,x])=>Math.abs(y-a.r)+Math.abs(x-a.c)===1)) s+=a.v; } return s; }
function spin(mult, anc){ const g=[]; for(let r=0;r<N;r++){g.push([]);for(let c=0;c<N;c++)g[r].push(draw());} for(const a of anc) g[a.r][a.c]=A;
  let win=0,tilts=0; let gg=g;
  for(;;){ const cl=clusters(gg); if(!cl.length)break;
    for(const k of cl){ const base=PAYS[k.id][bucket(k.cells.length)]*SCALE, f=factor(k.cells,anc);
      win += MODE==="mul" ? base*mult*(f||1) : base*(mult+f);
      for(const[y,x]of k.cells)gg[y][x]=-1; }
    gg=rotFixed(gg,anc); tilts++; mult++; grow(anc); gravity(gg); }
  let tides=0; for(const row of gg)for(const v of row)if(v===TIDE)tides++;
  return {win,tilts,mult,tides}; }
const SUPER = process.env.SUPER === "1";
function bonus(n){ let left=n>=5?FS0+5:n===4?FS0+2:FS0, mult=SUPER?3:1, total=0, tilt=0, spins=0; const anc=[]; TILT=0;
  if(SUPER){ while(anc.length<2){ const r=Math.floor(Math.random()*N), c=Math.floor(Math.random()*N); if(!anc.some(a=>a.r===r&&a.c===c)) anc.push({r,c,v:START}); } }
  while(left>0&&spins<300){ left--; spins++;
    mult = PERSIST? mult+1 : 2; grow(anc); const t0=tilt; tilt++; left+=Math.floor(tilt/4)-Math.floor(t0/4);
    if(anc.length<MAXA && (Math.random()<P || (FIRST && !SUPER && spins===1))){ let r,c; do{r=Math.floor(Math.random()*N);c=Math.floor(Math.random()*N);}while(anc.some(a=>a.r===r&&a.c===c)); anc.push({r,c,v:START}); }

    const res=spin(mult,anc); total+=res.win; const t1=tilt; tilt+=res.tilts; left+=Math.floor(tilt/4)-Math.floor(t1/4);
    if(PERSIST) mult=res.mult; if(res.tides>=3)left+=5; if(total>=CAP)return CAP; }
  return Math.min(total,CAP); }
if (!process.env.BONUS_ONLY) {
  const SP = env("FULL", 1000000); let base=0,bon=0,trig=0,hit=0,bw=[];
  for(let s=0;s<SP;s++){ const r=spin(1,[]); const w=Math.min(r.win,CAP); base+=w; if(w>0)hit++;
    if(r.tides>=3){trig++; const b=bonus(r.tides); bon+=b; bw.push(b);} }
  bw.sort((a,b)=>a-b);
  console.log(JSON.stringify({TIDEW, base:+(base/SP*100).toFixed(2), bonus:+(bon/SP*100).toFixed(2), total:+((base+bon)/SP*100).toFixed(2), hit:+(hit/SP*100).toFixed(1), trig1in:Math.round(SP/trig), avgB:Math.round(bw.reduce((a,b)=>a+b,0)/bw.length), med:Math.round(bw[bw.length>>1])}));
  process.exit(0);
}
const out=[]; for(let i=0;i<BON;i++){ const u=Math.random(); out.push(bonus(process.env.BUY ? 3 : (u<.86?3:u<.98?4:5))); }
out.sort((a,b)=>a-b); const avg=out.reduce((a,b)=>a+b,0)/BON;
const q=p=>Math.round(out[Math.floor(p*BON)]);
console.log(JSON.stringify({MODE,P,START,GROW,MAXA,FS0,PERSIST,avg:+avg.toFixed(1),med:q(.5),p10:q(.1),p90:q(.9),p99:q(.99),max:Math.round(out[BON-1]),capRate:(out.filter(v=>v>=CAP).length/BON*1e4).toFixed(1)+"/10k"}));
