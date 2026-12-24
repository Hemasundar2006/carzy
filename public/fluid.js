import * as T from './three.mjs'

const W=192,H=108,N=1500,size=W*H*2,stride=size+4*N
export function fluid(scene,uniforms){
 const fields=[0,1].map(()=>{
  const tex=new T.DataTexture(new Uint8Array(size),W,H,T.RGFormat)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
 })
 Object.assign(uniforms,{film0:{value:fields[0]},film1:{value:fields[1]},fraction:{value:0},pixelScale:{value:1},ready:{value:0}})
 let bytes
 fetch('wash.bin').then(r=>r.arrayBuffer()).then(data=>{
  if(data.byteLength!==201*stride)throw Error('Invalid wash simulation cache')
  bytes=new Uint8Array(data)
 }).catch(console.error)
 const geometry=new T.BufferGeometry()
 const xyz=new T.BufferAttribute(new Float32Array(3*N),3).setUsage(T.DynamicDrawUsage)
 const strength=new T.BufferAttribute(new Float32Array(N),1).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',xyz)
 geometry.setAttribute('strength',strength)
 const spray=new T.Points(geometry,new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,depthTest:false,
  vertexShader:`uniform float aspect,pixelScale,clockTime;
  attribute float strength;
  varying float alpha;
  void main(){
    vec3 p=position;
    vec2 uv=vec2(p.x,p.y-.08*p.z);
    uv+=.0015*vec2(sin(clockTime*17.+p.y*230.),cos(clockTime*14.+p.x*500.));
    if(aspect<=1.2){
      float width=clamp(1.24*aspect,.74,1.);
      uv.x=(uv.x-min(1.-width*.5,.625))/width+.5;
      uv.y=(uv.y-.445)*aspect/(1.778*width)+.345;
    }else uv.y=(uv.y-.5)*aspect/1.778+.5;
    gl_Position=vec4(2.*uv-1.,0.,1.);
    gl_PointSize=max(1.,pixelScale*(2.6+3.5*p.z));
    alpha=strength*(1.-smoothstep(.85,1.,uv.y))*smoothstep(.12,.22,p.y);
  }`,
  fragmentShader:`varying float alpha;
  void main(){
    float r=length(gl_PointCoord-.5);
    gl_FragColor=vec4(.84,.94,1.,alpha*(1.-smoothstep(.08,.5,r)));
  }`
 }))
 spray.frustumCulled=false
 scene.add(spray)
 let previous=-1
 return (t,width)=>{
  spray.visible=!!bytes&&t>=2&&t<6
  if(!spray.visible)return
  const f=(t-2)*50,i=Math.floor(f),a=f-i
  uniforms.ready.value=1
  uniforms.fraction.value=a
  uniforms.pixelScale.value=width/1000
  if(previous!==i){
   previous=i
   fields.forEach((tex,n)=>{
    const start=(i+n)*stride
    tex.image.data.set(bytes.subarray(start,start+size))
    tex.needsUpdate=true
   })
  }
  for(let j=0;j<N;j++){
   const at=i*stride+size+j*4,b=at+stride
   const jump=Math.abs(bytes[at]-bytes[b])+Math.abs(bytes[at+1]-bytes[b+1])>48
   const w=jump?Math.round(a):a
   const x=bytes[at]*(1-w)+bytes[b]*w,y=bytes[at+1]*(1-w)+bytes[b+1]*w
   const z=(bytes[at+2]*(1-w)+bytes[b+2]*w)/255-.5
   xyz.setXYZ(j,x/255,1.4*y/255,z)
   strength.setX(j,(bytes[at+3]*(1-w)+bytes[b+3]*w)/430)
  }
  xyz.needsUpdate=strength.needsUpdate=true
 }
}
