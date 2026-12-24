import * as T from './three.mjs'
import {fluid} from './fluid.js'
import {silhouette,roadShader,studioSign} from './coastal-drive.js'
const $=s=>document.querySelector(s), stage=$('#stage'), canvas=$('canvas')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const clamp=x=>Math.min(1,Math.max(0,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x))
const paints=['Ruby Red','Sapphire Blue','Liquid Chrome']
let paint=0, dirty=true, position=0, distance=1, last=performance.now()
const steps=[
 [0,1,'Vizag Beach Road','The art of','detailing.','Crafting comfort, clarity & class','Start the drive',1],
 [1,2,'CARZY studio','The','arrival.'],
 [2,3,'Surface inspection','Road','grime.'],
 [3,4,'Snow foam','Deep','clean.'],
 [5,4,'Pressure rinse','Clear','water.'],
 [6,5,'Light inspection','The','reveal.'],
 [8,6,'Water repellency','Water','beads.'],
 [9,6,'Paint correction','Swirl','removal.'],
 [10,6,'Paint correction','Mirror','finish.'],
 [11,7,'Colour studio','Ruby','red.'],
 [12,7,'Colour studio','Sapphire','blue.'],
 [13,7,'Colour studio','Liquid','chrome.'],
 [14,8,'Services & pricing','Plan your','visit.','','View services',15]
]
function request(){
 const items=Array.from(document.querySelectorAll('input:checked'),e=>e.value)
 $('#summary').textContent=items.join(' · ')||'Choose a service or send a general pricing enquiry.'
 $('#quote').href='https://wa.me/918688773819?text='+encodeURIComponent('Please confirm pricing and availability for '+(items.join(', ')||'your services')+'. My preview colour is '+paints[paint]+'.')
}
for(const name of ['Premium upgrades','Screens','Audio','Seats','Lights','Coatings/PPF']){
 const row=document.createElement('label')
 row.innerHTML='<input type="checkbox">'+name+'<span>On request</span>'
 row.firstChild.value=name
 $('#choices').append(row)
}
$('#choices').onchange=request
request()
// Reserve separate stretches of the page for the drive and the camera turn.
const scrollSpan=17.1
const toScene=u=>u<=2.7?u/3:u<=3.6?.9+(u-2.7)/1.5:u<=5.1?1.5+(u-3.6)/3:u-3.1
const toScroll=t=>t<=.9?t*3:t<=1.5?2.7+(t-.9)*1.5:t<=2?3.6+(t-1.5)*3:t+3.1
function go(n){
 const unit=toScroll(n)
 const top=n===15?$('#services').offsetTop:unit*distance/scrollSpan
 scrollTo({top,behavior:reduced.matches?'instant':'smooth'})
}
paints.forEach((name,i)=>{
 const b=document.createElement('button')
 b.title=name;b.setAttribute('aria-label',name)
 b.style.background=['#ce101a','#154cc2','linear-gradient(140deg,#fff,#737780,#eee)'][i]
 b.onclick=()=>{paint=i;request();dirty=true;if(position>10)go(11+i)}
 $('#colors').append(b)
})
function menu(open){
 $('nav').classList.toggle('open',open)
 $('#menu').setAttribute('aria-expanded',String(open))
}
$('#menu').onclick=()=>menu(!$('nav').classList.contains('open'))
document.addEventListener('pointerdown',e=>{if(!e.target.closest('header'))menu(false)})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('nav').classList.contains('open')){menu(false);$('#menu').focus()}
})
document.querySelectorAll('header a,footer a').forEach(a=>a.onclick=e=>{
 menu(false)
 const n={'#drive':0,'#finishes':11,'#services':15}[a.hash]
 if(n!=null){e.preventDefault();go(n)}
})
let current,selected
function titles(t){
 const row=steps.findLast(s=>s[0]<=t+.44)??steps[0]
 const [n,chapter,label,head,tail,desc,action,target]=row
 if(row!==current){
  current=row
  $('#label').textContent=label
  $('h1').innerHTML=head+'<br><i>'+tail+'</i>'
  $('#desc').textContent=desc||'';$('#desc').hidden=!desc
  $('#start').hidden=!action
  $('#start').innerHTML=(action||'')+' <span>↓</span>'
  $('#start').onclick=()=>go(target)
  $('#meter strong').textContent='0'+chapter
  $('#paints').hidden=n!==0&&(n<11||n>13)
 }
 const index=t>10.55&&t<13.56?n-11:paint
 if(selected!==index){
  selected=index
  $('#paints span').textContent=paints[index]
  Array.from($('#colors').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
 }
 const next=steps[steps.indexOf(row)+1]?.[0]??16
 const opacity=n===1&&innerWidth>1.2*innerHeight?0:Math.min(n===2?smooth((t-1.79)/.16):n?smooth((t-n+.44)/.34):1,smooth((next-.44-t)/.36))
 $('#copy').style.opacity=opacity
 $('#copy').inert=opacity<.25
 $('#copy').style.translate='0 '+(t>n?-1:1)*(1-opacity)*16+'px'
 $('#meter b').style.width=(4+96*t/14)+'%'
 stage.style.setProperty('--shade',n===1?0:.68)
 const active=scrollY>distance+30?1:t<10.55?-1:0
 document.querySelectorAll('nav a').forEach((el,i)=>el.classList.toggle('active',i===active))
}
const paths=['vizag-0','vizag-1',...'dust pour foam rinse dim red beads swirls polished blue chrome booking'.split(' ').map((s,i)=>'detailing/'+String(i+1).padStart(2,'0')+'-'+s)]
const order=[0,1,2,3,4,5,6,7,8,9,10,7,11,12,13]
const imgs=[],textures=[]
let renderer,ctx,scene,camera,simulate
const uniforms=Object.fromEntries(['first','second','stepId','blend','paint','aspect','clockTime','dust','suds','clean','pour','rinse'].map(k=>[k,{value:null}]))
if(canvas.getContext('webgl2')){
 renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false})
 scene=new T.Scene()
 simulate=fluid(scene,uniforms)
 uniforms.phone={value:0}
 uniforms.bay={value:null}
 uniforms.signMap={value:studioSign(()=>{dirty=true})}
 uniforms.outline={value:silhouette()}
 uniforms.exterior={value:null}
 uniforms.coastMap={value:null}

 camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
 camera.position.z=1
 const material=new T.ShaderMaterial({uniforms,
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec2 v;
 uniform sampler2D first,second;
 uniform float phone;
 uniform float stepId,blend,paint,aspect,clockTime;
 uniform sampler2D dust,suds,clean,pour,rinse;
 uniform sampler2D bay,outline,exterior,film0,film1;
 uniform sampler2D coastMap,signMap;
 uniform float fraction,ready;
 float hash(vec2 p){
   vec3 h=fract(p.xyx*.1031);
   h+=dot(h,h.yzx+33.33);
   return fract((h.x+h.y)*h.z);
 }
 float noise(vec2 p){
   vec2 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
              mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 vec3 readFrame(sampler2D tex,vec2 q,float id){
   vec3 c=texture2D(tex,clamp(q,0.,1.)).rgb;
   float edge=min(q.y,1.-q.y);
   if(aspect<1.778) c*=smoothstep(-.002,min(.16,(1.778-aspect)*.36),edge);
   if(paint>.5&&id<11.&&id!=2.){
     float red=max(0.,c.r-max(c.g,c.b)*1.18);
     float mask=smoothstep(.01,.16,red);
     vec3 tint=paint<1.5?vec3(-.95,.18,1.):vec3(-.24,.77,.8);
     if(id==0.) mask*=1.-smoothstep(.57,.63,q.y);
     c+=mask*red*tint;
   }
   return c;
 }

 ${roadShader}
 void main(){
   float s=stepId,p=blend,t=s+p;
   vec2 q=v;
   if(aspect<=1.2){
     float a=1.24;
     float width=clamp(a*aspect,.77,1.);
     q.x=(v.x-.5)*width+min(1.-width*.5,.625);
     float anchor=mix(.415,.345,smoothstep(.42,.68,aspect));
     q.y=(v.y-anchor)*1.778*width/aspect+.445;
     if(aspect<.78 && phone>.5){
       // Track both bumper edges, including the wider inspection pose.
       float follow=smoothstep(.8,1.57,t);
       float lead=mix(.055,.117,smoothstep(.55,1.,aspect))*smoothstep(0.,.83,t);
       float cx=.65+mix(-lead,-.029,follow);
       float span=mix(.663,.743,follow);
       q.x=(v.x-.5)*span+cx;
       q.y=(v.y-.37)*1.778*span/aspect+.43;
       // Extend the sky and wet floor while preserving vehicle proportions.
       float extension=1.-smoothstep(.40,.78,aspect);
       float sky=.70+.115*smoothstep(.6,1.21,t)*(1.-smoothstep(1.35,1.95,t));
       if(q.y>sky)q.y=sky+(q.y-sky)*mix(1.,.38,extension);
       if(q.y<.16)q.y=.16+(q.y-.16)*mix(1.,.28,extension);
     }
   }else{
     q.y=(q.y-.5)*max(.95,1.778/aspect)+.5;
   }
   vec2 a=q,b=q;
   float m=smoothstep(.02,.98,p),light=0.;
   if(t<2.){
     gl_FragColor=vec4(trackCar(q,t),1.);
     return;
   }else if(s<5.5){
     m=p;
   }else if(s==6.){
     light=.19*exp(-100.*pow(abs(q.y-1.+p),2.))*sin(p*3.14159);
   }else if(s==7.||s==10.){
     float z=s==7.?p:1.-p;
     vec2 focus=vec2(.56,.48);
     float radius=length((q-focus)*vec2(1.778,1.));
     float circle=1.-smoothstep(z*1.6-.22,z*1.6,radius);
     vec2 zoom=phone>.5&&aspect<.78?q:(q-focus)/(1.+z*1.2)+focus;
     if(s==7.){a=zoom;m=circle;}else{b=zoom;m=1.-circle;}
   }else if(s==9.||s==11.||s==12.){
     float d=(s==9.?v.x:q.x)-p*1.08+.04;
     m=1.-smoothstep(-.018,.018,d);
     light=(s==9.?1.:.55)*exp(-abs(d)*(s==9.?550.:90.));
   }else if(s==13.){
     if(phone>.5&&aspect<.78){b=q;m=0.;}else{a.x-=.18*p;b.x+=.18*(1.-p);}
   }
   vec3 color=mix(readFrame(first,a,s),readFrame(second,b,s+1.),m);

   if(t>=2.&&t<6.){
     // A gravity-driven front spreads down from the roof. Wash back across the panels.
     float sec=clockTime;
     float x=q.x,y=q.y;
     float wet=noise(vec2(x*62.,y*4.+sec*.64));
     float streak=noise(vec2(x*170.,y*9.+sec*1.35));
     float distanceDown=length((q-vec2(.676,.687))*vec2(1.62,1.))+.25*(.68-y);
     float edge=distanceDown-.072*wet-.034*streak;
     float cover=1.-smoothstep(-.045,.045,edge-(t-2.27)*.79);
     float sweep=smoothstep(4.04,5.95,t);
     float hitX=.18+.94*sweep;
     float cleared=1.-smoothstep(-.045,.045,x-hitX+.11*(.52-y)+.05*(wet-.5));
     cleared*=smoothstep(4.,4.35,t);
     cleared=max(cleared,smoothstep(5.65,5.99,t));
     // Break up the moving contact line into rivulets, with independent downhill speeds.
     float channel=noise(vec2(x*116.,1.));
     float trail=noise(vec2(x*91.,y*5.+sec*(.5+channel)));
     float drops=pow(channel,3.)*smoothstep(.16,.35,y)*(1.-smoothstep(.43,.63,y));
     vec2 filmUV=q+vec2(.046*(wet-.5)+.021*(trail-.5),drops*.12+.024*(streak-.5));
     vec2 field=mix(texture2D(film0,filmUV).rg,texture2D(film1,filmUV).rg,fraction);
     float layer=smoothstep(.025,.62,field.r+.04*(streak-.5));
     float jet=.268+.69*clamp((t-4.10)/1.66,0.,1.);
     float edgeLag=.14*max(0.,.56-y)+.068*(wet-.5)+.038*(streak-.5)+.064*drops;
     float reach=1.-smoothstep(jet+.012,jet+.078,x+edgeLag);
     float wash=smoothstep(.035,.68,field.g)*reach;
     // Extend the falling rinse film into the sill and the pool below it.
     wash=max(wash,(1.-smoothstep(jet-.105,jet-.028,x+edgeLag))*smoothstep(4.09,4.54,t));
     cover=mix(cover,max(layer,smoothstep(3.57,4.,t)),ready);
     cleared=mix(cleared,max(wash,smoothstep(5.70,6.,t)),ready);
     float fall=fract(sec*.39+noise(vec2(x*52.,0.)));
     vec2 flow=q+vec2((streak-.5)*.002,(wet*.009+streak*.005+.026*fall*(1.-fall))*smoothstep(.0,.23,.68-y));
     vec3 foam=readFrame(suds,flow,4.);
     vec3 base=readFrame(dust,q,2.);
     float crown=(1.-smoothstep(.48,.8,t-2.25)) * smoothstep(2.,2.3,t);
     foam+=.06*crown*readFrame(pour,q,3.)*layer;
     color=mix(base,foam,cover);
     vec3 washed=readFrame(clean,q,6.);
     vec3 water=readFrame(rinse,q+vec2(0.,.003*streak),5.);
     float glint=smoothstep(4.,4.8,t)*(1.-smoothstep(5.1,5.98,t));
     washed+=water*.27*glint*(1.-smoothstep(.42,.58,y))*(1.-smoothstep(.48,.62,x));
     color=mix(color,washed,cleared);
     // Flowing strands accelerate toward the roof, then atomise at the impact point.
     bool rinsing=t>=4.;
     float force=rinsing?smoothstep(4.,4.16,t)*(1.-smoothstep(5.62,5.9,t)):
       smoothstep(2.02,2.28,t)*(1.-smoothstep(3.2,3.84,t));
     float phase=clamp((t-(rinsing?4.10:2.12))/1.66,0.,1.);
     float cx=rinsing?.268+.69*phase:.674-.39*sin(phase*4.71239)*(1.-.32*phase);
     float cy=.45+.09*smoothstep(.27,.52,cx)+.144*smoothstep(.505,.65,cx)-.186*smoothstep(.75,.95,cx);
     vec2 delta=q-vec2(cx,cy);
     float u=rinsing?(x+.07)/(cx+.07):(1.1-y)/(1.1-cy);
     float axis=rinsing?(y-mix(.91,cy,u)-.16*u*(1.-u)):1.778*(x-cx-.05*(1.-u));
     float width=.009+.032*pow(clamp(u,0.,1.),3.);
     float crossJet=axis/width;
     float spray=noise(vec2(crossJet*7.,u*31.-sec*39.));
     float stream=(1.-smoothstep(.12,1.45+spray,abs(crossJet)))*(1.-smoothstep(.98,1.05,u));
     stream*=rinsing?smoothstep(-.06,.0,u):1.-smoothstep(.89,.99,v.y);
     float splash=exp(-length(delta*vec2(16.,23.)))*(.4+streak);
     vec2 cell=delta*vec2(255.,143.);
     cell-=normalize(delta+vec2(.0001))*mod(sec*22.,120.);
     vec2 jitter=vec2(hash(floor(cell)),hash(floor(cell)+12.));
     float speck=(1.-smoothstep(.02,.24,length(fract(cell)-.15-.7*jitter)))*step(.68,hash(floor(cell)+44.));
     float mist=speck*(1.-smoothstep(.01,.24,length(delta*vec2(1.6,1.))));
     color=mix(color,vec3(.89,.94,1.),clamp(force*(stream*(.34+.66*spray)+splash+mist),0.,1.));
   }
   gl_FragColor=vec4(color+light,1.);
 }`})
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
}else ctx=canvas.getContext('2d')
function size(){
 distance=Math.max(1,$('#drive').offsetHeight-stage.offsetHeight)
 const ratio=Math.min(devicePixelRatio,1.5,2000/stage.clientWidth)
 const w=Math.round(stage.clientWidth*ratio),h=Math.round(stage.clientHeight*ratio)
 if(canvas.width!==w||canvas.height!==h){
  if(renderer)renderer.setSize(w,h,false)
  else{canvas.width=w;canvas.height=h}
 }
 dirty=true
}
size()
addEventListener('resize',size)
addEventListener('scroll',()=>dirty=true,{passive:true})
async function load(i){
 const img=new Image();img.src='images/'+paths[i]+'.png'
 await img.decode()
 imgs[i]=img
 if(renderer){
  const tex=new T.Texture(img);tex.minFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true
  textures[i]=tex;renderer.initTexture(tex)
 }
 dirty=true
}
async function prepare(){
 paths.push('drive-through','coast-road')
 for(const group of [[0,15,14,2],[1,6,4],[3,5,7],[8,9,10],[11,12,13]]){
  await Promise.all(group.map(i=>load(i).catch(console.error)))
 }
}
prepare()
function draw(t){
 const s=Math.min(13,Math.floor(t)),p=t-s,i=order[s],j=order[s+1]
 if(!imgs[i])return
 if(renderer){
  if(t>=2&&t<6&&(!textures[6]||!textures[4]||!textures[2]))return
  simulate(t,canvas.width)
  uniforms.bay.value=textures[14]
  uniforms.exterior.value=textures[0]
  const portraitPhone=innerWidth<=650&&canvas.width/canvas.height<.78
  const data={phone:portraitPhone?1:0,first:textures[i],second:textures[j]||textures[i],aspect:canvas.width/canvas.height,stepId:s,blend:p,paint,
   clockTime:reduced.matches?0:last*.001,dust:textures[2],pour:textures[3]||textures[2],suds:textures[4]||textures[3]||textures[2],rinse:textures[5]||textures[4],clean:textures[6]||textures[5]}
  for(const k in data) uniforms[k].value=data[k]
  uniforms.coastMap.value=textures[15]
  if(t<2&&(!textures[15]||!textures[14]||!textures[2]))return
  renderer.render(scene,camera)
 }else{
  const w=canvas.width,h=canvas.height,portrait=w<=h
  ctx.globalAlpha=1;ctx.fillStyle='black';ctx.fillRect(0,0,w,h)
  for(const [id,alpha] of [[i,1],[j,smooth(p)]]){
   if(!imgs[id])continue
   const width=portrait?w*1.42:w,height=portrait?width*.5625:h
   ctx.globalAlpha=alpha
   ctx.filter=paint&&s<9?(paint===1?'hue-rotate(230deg)':'grayscale(1)'):'none'
   ctx.drawImage(imgs[id],(w-width)*(id===1?.5:.88),portrait?h*.67-height/2:0,width,height)
  }
 }
}
let lastDraw=0
function frame(now){
 last=now
 const raw=scrollSpan*clamp(scrollY/distance)
 const target=toScene(raw)
 if(dirty||target!==position){
  position=target
  titles(position)
  draw(reduced.matches?Math.round(position):position)
  lastDraw=now
  dirty=false
 }else if(renderer&&!reduced.matches&&now-lastDraw>30&&position>2&&position<6){
  draw(position)
  lastDraw=now
 }
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
