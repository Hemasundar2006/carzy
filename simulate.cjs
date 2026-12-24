// Bake the 3D particle solver once so reverse scrubbing uses the same impacts.
// Units: one scene height, Y up, Z toward the viewer.
const fs=require('node:fs')
const W=192,H=108,N=1500,F=201,dt=1/120,h=.033
const frames=Buffer.alloc(F*(W*H*2+N*4))
const clamp=x=>Math.min(1,Math.max(0,x))
let seed=919
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const foam=new Float32Array(W*H),washed=foam.slice(),speed=foam.slice()
const head=new Int32Array(128*64*32),next=new Int32Array(N)
const ps=Array.from({length:N},()=>({life:0}))
let cursor=0
const profile=[[.27,.41],[.30,.474],[.37,.508],[.515,.552],[.596,.661],[.654,.69],[.75,.682],[.828,.63],[.926,.512],[.96,.44]]
function roof(x,z){
 let a=x/1.778
 if(a<.27||a>.96||Math.abs(z)>.194)return -.1
 let i=1
 while(profile[i][0]<a)i++
 const [u,v]=profile[i-1],[r,s]=profile[i]
 const k=Math.abs(z)/.194
 return v+(s-v)*(a-u)/(r-u)-.048*k*k-.27*k**14
}
function emit(t){
 const water=t>=4
 const u=clamp((t-(water?4.02:2.06))/1.66)
 const tx=water?.268+.69*u:.674-.39*Math.sin(u*Math.PI*1.5)*(1-.32*u)
 const tz=.052+.09*Math.sin(t*14)
 const ty=roof(Math.min(.95,Math.max(.28,tx))*1.778,tz)
 const flight=water?.18:.13
 const x=water?-.08:tx*1.778+.075,y=water?.92:1.19,z=.22
 const p=ps[cursor++%N]
 Object.assign(p,{x,y,z,vx:(tx*1.778-x)/flight+(rand()-.5)*.33,
 vy:(ty-y)/flight+4.9*flight+(rand()-.5)*.29,vz:(tz-z)/flight+(rand()-.5)*.36,
 life:1.1,water,hit:false})
}
function deposit(p){
 const x=Math.floor(p.x/1.778*W),y=Math.floor((p.y-.08*p.z)*H)
  const r=p.water?4:6
 for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
  const w=1-(i*i+j*j)/(r*r)
  if(w<=0||x+i<0||x+i>=W||y+j<0||y+j>=H)continue
  const k=(y+j)*W+x+i
  if(p.water){washed[k]=clamp(washed[k]+w*.16);foam[k]*=1-w*.37}
  else foam[k]=clamp(foam[k]+w*.24)
  speed[k]=Math.max(speed[k],w)
 }
}
function solve(t){
 if(t>2.03&&t<3.71||t>4&&t<5.7)for(let i=0;i<13;i++)emit(t)
 head.fill(-1)
 for(let i=0;i<N;i++){
  const p=ps[i]
  if(p.life<=0)continue
  const k=(Math.floor(p.x/h)+12)+128*(Math.floor(p.y/h)+4+64*(Math.floor(p.z/h)+16))
  p.cell=k;next[i]=head[k];head[k]=i;p.d=1
 }
 // Compact-support SPH density, symmetric pressure and viscosity impulses.
 for(let pass=0;pass<2;pass++)for(let i=0;i<N;i++){
  const p=ps[i]
  if(p.life<=0)continue
  for(let z=-8192;z<=8192;z+=8192)for(let y=-128;y<=128;y+=128)for(let x=-1;x<=1;x++){
   for(let j=head[p.cell+x+y+z];j>i;j=next[j]){
    const b=ps[j],dx=p.x-b.x,dy=p.y-b.y,dz=p.z-b.z
    const r2=dx*dx+dy*dy+dz*dz
    if(r2>=h*h)continue
    const r=Math.sqrt(r2)+.00001,w=1-r/h
    if(!pass){p.d+=w*w*w;b.d+=w*w*w;continue}
    const pressure=dt*19*Math.max(0,p.d+b.d-4)*w*w/(r*(p.d+b.d))
    const visc=(p.water?.021:.072)*w
    const fx=dx*pressure+visc*(b.vx-p.vx),fy=dy*pressure+visc*(b.vy-p.vy),fz=dz*pressure+visc*(b.vz-p.vz)
    p.vx+=fx;p.vy+=fy;p.vz+=fz;b.vx-=fx;b.vy-=fy;b.vz-=fz
   }
  }
 }
 for(const p of ps){
  if(p.life<=0)continue
  p.life-=dt;p.vy-=9.8*dt
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
  if(Math.abs(p.z)>.4||p.x<-.2||p.x>1.95||p.y>1.4){p.life=0;continue}
  const floor=.195-.04*p.z,top=roof(p.x,p.z)
  if(p.y<floor){p.life=0;continue}
  if(p.y<=top){
   p.y=top
   const nx=(roof(p.x-.001,p.z)-roof(p.x+.001,p.z))*500
   const nz=(roof(p.x,p.z-.001)-roof(p.x,p.z+.001))*500
   const vn=Math.min(0,(p.vx*nx+p.vy+p.vz*nz)/(nx*nx+1+nz*nz))
   const bounce=p.hit?1:1+rand()*.34
   p.vx-=bounce*vn*nx;p.vy-=bounce*vn;p.vz-=bounce*vn*nz
   if(!p.hit){p.vz+=rand()*1.15;p.vx+=(rand()-.5)*1.6}
   const drag=p.hit?(p.water?.92:.89):p.water?.18:.49
   p.vx*=drag;p.vy*=drag;p.vz*=drag;p.hit=true
   deposit(p)
  }else if(p.hit&&p.z>.15&&(!p.water||p.life>.68))deposit(p)
 }
 // Thin surface film, transported downwards by gravity and rinse momentum.
 for(let j=19;j<79;j++)for(let i=45;i<190;i++){
  const k=j*W+i,up=k+W
  const rate=.075+.035*Math.sin(i*41)+.17*speed[up]
  foam[k]=clamp(foam[k]+rate*(foam[up]-foam[k])+.034*(foam[k-1]+foam[k+1]-2*foam[k]))
  washed[k]=Math.max(washed[k],washed[up]*.985)
  speed[k]*=.945
 }
}
let off=0
for(let f=0;f<F;f++){
 for(let k=0;k<5;k++)solve(2+(f+k/5)/50)
 for(let i=0;i<W*H;i++){frames[off++]=foam[i]*255;frames[off++]=washed[i]*255}
 for(const p of ps){
  frames[off++]=255*clamp(p.x/1.778);frames[off++]=255*clamp(p.y/1.4)
  frames[off++]=255*clamp(.5+p.z);frames[off++]=p.life<=0?0:p.hit?255:110
 }
}
fs.writeFileSync('public/wash.bin',frames)
console.log(F,'frames',off,'bytes')
