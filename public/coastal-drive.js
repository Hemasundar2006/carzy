import * as T from './three.mjs'

// Outline coordinates in the 560 x 315 reference projection.
export function silhouette(){
 const canvas=document.createElement('canvas')
 canvas.width=2240
 canvas.height=1260
 const ctx=canvas.getContext('2d')
 ctx.scale(4,4)
 ctx.fillStyle='white'
 ctx.fill(new Path2D('M190 244 L193 239 L193 201 L199 195 L204 185 Q221 160 298 159 Q327 136 350 131 Q375 125 423 125 Q462 122 504 152 L530 167 L537 197 L536 214 L531 219 Q527 246 506 237 L497 229 L405 244 Q398 266 372 262 Q357 262 350 251 L278 252 Z'))
 return new T.CanvasTexture(canvas)
}

// A live wordmark follows the perspective of the showroom wall.
export function studioSign(onLoad){
 const sign=new T.TextureLoader().load('carzy-hd.png',onLoad)
 sign.anisotropy=4
 return sign
}

export const roadShader=`
 vec2 roll(vec2 uv,vec2 hub,vec2 radius,float angle){
   vec2 p=(uv-hub)/radius;
   float c=cos(angle),s=sin(angle);
   vec2 rotated=mat2(c,-s,s,c)*p;
   return mix(hub+rotated*radius,uv,smoothstep(.94,1.,length(p)));
 }
 float mirrorX(float x){return 1.-abs(mod(x,2.)-1.);}
 vec3 trackCar(vec2 q,float t){
   // The camera follows the same lane. Only the distance travelled drives the rims.
   float braking=clamp(t-1.2,0.,.38);
   float travel=min(t,1.58)-.5*braking*braking/.38;
   float follow=smoothstep(.8,1.57,t);
   float lead=mix(.055,.117,smoothstep(.55,1.,aspect))*smoothstep(0.,.83,t);
   float offset=mix(-lead,-.029,follow);
   float distanceAlong=1.48*travel-offset;
   vec2 center=vec2(.65+offset,.4+.16*offset+.045*follow);
   vec2 uv=(q-center)/(1.+.117*follow)+vec2(.65,.4);
   vec2 wheelUV=roll(uv,vec2(376.,92.)/vec2(560.,315.),vec2(21.,32.)/vec2(560.,315.),distanceAlong*16.);
   wheelUV=roll(wheelUV,vec2(517.,105.)/vec2(560.,315.),vec2(11.,23.)/vec2(560.,315.),distanceAlong*16.);
   vec3 car=readFrame(exterior,wheelUV,0.);
   // The brake caliper is fixed to the axle while the spokes rotate.
   vec3 fixedHub=readFrame(exterior,uv,0.);
   float rim=1.-smoothstep(.9,1.,length((uv-vec2(376.,92.)/vec2(560.,315.))/vec2(.038,.102)));
   car.r=mix(car.r,max(car.g,fixedHub.r-fixedHub.g+car.g),rim);
   float alpha=texture2D(outline,uv).a;

   // Horizon, kerb and near road have different parallax.
   float y=q.y-.12*q.x*(1.-smoothstep(.27,.455,q.y));
   float roadX=q.x-travel*(1.2-.65*y);
   vec3 sea=texture2D(coastMap,vec2(abs(q.x-.085*travel),max(.412,q.y))).rgb;
   vec3 road=texture2D(coastMap,vec2(mirrorX(roadX),.404+(y-.404)*.77)).rgb;
   vec3 coast=mix(road,sea,smoothstep(.402,.405,y));
   // Hold the shoreline level above the inclined road.
   
   float door=1.35*(travel-.52);
   float threshold=door-q.x;
   vec2 wall=vec2(1.-threshold*.86,q.y-.116*smoothstep(0.,.48,q.y));
   vec3 studio=texture2D(bay,vec2(mirrorX(wall.x),wall.y)).rgb;
   vec2 plaque=vec2((wall.x-.607)/.331+.5,(wall.y-.616+.214*(wall.x-.607))/.119+.5);
   float border=max(abs(plaque.x-.5),abs(plaque.y-.5));
   vec3 lettering=texture2D(signMap,vec2((plaque.x-.5)*1.03+.5,(plaque.y-.5)*.67+.5)).rgb;
   studio=mix(studio,vec3(.044,.046,.052)+lettering,1.-smoothstep(.46,.5,border));
   float floorMix=smoothstep(-.09,.09,threshold+.29*(q.y-.43));
   float inside=mix(floorMix,smoothstep(-.002,.002,threshold),smoothstep(.35,.46,q.y));
   vec3 bg=mix(coast,studio,inside);
   float jamb=abs(threshold);
   bg=mix(bg,vec3(.045)+.12*exp(-110.*jamb),(1.-smoothstep(.019,.023,jamb))*smoothstep(.34,.44,q.y));
   bg+=vec3(1.,.84,.63)*exp(-450.*abs(threshold-.016))*smoothstep(.33,.46,q.y);
   vec2 contact=(uv-vec2(.65,.217))/vec2(.34,.064);
   contact.y-=.52*contact.x;
   bg*=.99-.94*(1.-smoothstep(.65,1.18,length(contact)));
   float reflection=(1.-smoothstep(.12,.185,uv.y))*smoothstep(.28,.46,uv.x)*(1.-smoothstep(.94,1.,uv.x));
   bg=mix(bg,readFrame(exterior,uv,0.),reflection*.8);
   car*=1.-.17*smoothstep(-.15,.14,threshold);
   car+=vec3(.12,.11,.1)*exp(-34.*abs(threshold-.07))*smoothstep(.24,.55,uv.y);
   vec3 result=mix(bg,car,alpha);

   // The studio lights fall off before the inspection lamps reveal the grime.
   float shade=smoothstep(1.32,1.72,t);
   result*=1.-shade*(.95-.58*alpha);
   float grain=.009*noise(q*165.)+.012*noise(q*32.);
   float sweep=t-1.455-.395*q.x+.045*(q.y-.4)+grain;
   float reveal=smoothstep(-.009,.009,sweep);
   result*=1.-.7*exp(-abs(sweep)*39.);
   result=mix(result,texture2D(dust,q).rgb,reveal);
   float edge=min(q.y,1.-q.y);
   if(aspect<1.778)result*=smoothstep(-.002,min(.16,(1.778-aspect)*.36),edge);
   return result;
 }
`
