import * as THREE from "three";

/**
 * The cinematic arrival: one flight from the dark, through the Milky Way and
 * past the Moon, round the night side of the Earth into a sunrise at its limb,
 * and down to the day side, where a gold ring draws itself round the planet
 * with one point of light on it - the one everyone around looks at.
 *
 * Founder-approved on 2026-10-14 (prototype "Origin Trophy Intro", v4). The
 * Earth is the same NASA Blue Marble / Black Marble pair as the real sky
 * (public/sky/ATTRIBUTION.md); the clouds are procedural, drawn in the shader,
 * so nothing new is downloaded. The Sun here is placed for the composition,
 * not for this moment: the arrival is an artistic sequence, and the real sky of
 * this moment takes over in the hero once it ends (lib/sky/scene.ts).
 *
 * Driven by time alone: render(t) draws the flight `t` seconds in, so the
 * arrival's own clock (pause, skip, reduced motion) is the only clock.
 */

/** Seconds from the dark to the settled view of the Earth. */
export const FLIGHT_END=11;
/** The gold ring draws between these, landing as the count reaches one. */
export const RING_START=FLIGHT_END-2.2, RING_END=FLIGHT_END+0.6;

export type Cinematic={
  canvas:HTMLCanvasElement;
  /** Resolves once the Earth's textures are on the GPU; rejects if they cannot load. */
  ready:Promise<void>;
  setSize(width:number,height:number):void;
  /** Draws the flight at `t` seconds; past FLIGHT_END the view drifts slowly over the day side. */
  render(t:number):void;
  /** The visitor's hand on the settled view, in CSS pixels. */
  turn(dx:number,dy:number):void;
  dispose():void;
};

const NOISE=`
float hash(vec3 p){p=fract(p*0.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x);vec3 f=fract(x);f=f*f*(3.0-2.0*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p*=2.03;a*=.5;}return v;}`;

const SKY_FRAGMENT=`uniform vec3 uPole,uC0,uC1; uniform float uFade; varying vec3 vDir; ${NOISE}
void main(){ vec3 d=normalize(vDir);
  float b=asin(clamp(dot(d,uPole),-1.,1.)); float l=atan(dot(d,uC1),dot(d,uC0));
  float w=0.09+0.07*fbm(d*2.5);
  float band=exp(-b*b/(w*w))*(0.3+0.7*pow(cos(l*0.5),2.0))*(0.45+0.9*fbm(d*5.0+vec3(1.7)));
  float bulge=exp(-l*l/0.28)*exp(-b*b/0.022);
  float dust=smoothstep(0.42,0.78,fbm(d*8.0+vec3(4.2)))*exp(-b*b/0.0045);
  float light=(band+bulge*1.6)*(1.0-0.9*dust); light+=0.2*fbm(d*45.0)*band;
  vec3 col=mix(vec3(0.5,0.58,0.85),vec3(1.0,0.8,0.52),clamp(bulge*2.5+0.25*cos(l)+0.2,0.,1.))*light*0.75;
  col=1.0-exp(-col*1.6); gl_FragColor=vec4(col*uFade,1.0); }`;

const EARTH_FRAGMENT=`uniform sampler2D uDay,uNight; uniform vec3 uSun,uSunObj; uniform float uTime;
varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vObj; ${NOISE}
float clouds(vec3 p){ vec3 q=p*2.6+vec3(uTime*0.004,0.0,0.0);
  vec3 w=vec3(fbm(q),fbm(q+vec3(5.2,1.3,2.8)),fbm(q+vec3(9.1,4.7,0.6)));
  float c=fbm(p*4.2+w*2.1);
  return smoothstep(0.55,0.8,c*(0.8+0.35*(0.55+0.45*cos(p.y*7.5)))); }
void main(){
  vec3 N=normalize(vN), V=normalize(cameraPosition-vW), S=normalize(uSun);
  float light=dot(N,S);
  vec3 day=texture2D(uDay,vUv).rgb;
  vec3 o=normalize(vObj);
  float cl=clouds(o), shadow=clouds(normalize(o+uSunObj*0.02));
  // Open water, read from the colour: Blue Marble has no ocean mask.
  float water=smoothstep(0.015,0.08,day.b-max(day.r,day.g)*0.92)*(1.0-smoothstep(0.3,0.55,dot(day,vec3(0.333))));
  vec3 color=day*(1.0-0.5*shadow*(1.0-water*0.3))*(smoothstep(-0.06,0.6,light)*1.35*max(light+0.06,0.0)/1.06*1.6);
  float twilight=smoothstep(-0.16,0.0,light)*(1.0-smoothstep(0.0,0.22,light));
  color+=vec3(1.0,0.45,0.2)*twilight*smoothstep(-0.06,0.6,light)*0.03;
  vec3 H=normalize(S+V);
  float glint=pow(max(dot(N,H),0.0),160.0)*1.9+pow(max(dot(N,H),0.0),20.0)*0.12;
  color+=vec3(1.0,0.92,0.78)*glint*water*(1.0-cl)*smoothstep(0.0,0.08,light);
  vec3 cloudLit=vec3(1.0)*(smoothstep(-0.06,0.5,light)*1.25)+vec3(1.0,0.55,0.3)*twilight*0.12;
  color=mix(color,cloudLit,cl*0.9*smoothstep(-0.12,0.1,light));
  // City lights where it is dark: only what rises above Black Marble's blue base.
  float dark=1.0-smoothstep(-0.22,0.04,light);
  vec3 night=texture2D(uNight,vUv).rgb;
  float city=clamp((night.r-0.6*night.b)/0.35,0.0,1.0);
  color+=vec3(1.0,0.76,0.42)*pow(city,0.8)*dark*2.6*(1.0-cl*0.75);
  color+=vec3(0.04,0.06,0.12)*cl*dark*0.4;
  float limb=pow(1.0-max(dot(N,V),0.0),7.0);
  color+=vec3(0.3,0.85,0.5)*limb*dark*0.08;
  float rim=pow(1.0-max(dot(N,V),0.0),3.2);
  color+=vec3(0.3,0.55,1.0)*rim*smoothstep(-0.2,0.3,light)*0.85;
  color=1.0-exp(-color*1.15);
  gl_FragColor=vec4(color,1.0);
  #include <colorspace_fragment>
}`;

const HALO_FRAGMENT=`uniform vec3 uSun; varying vec3 vN; varying vec3 vW;
void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vW), S=normalize(uSun);
  float t=clamp(-dot(N,V)/0.3,0.0,1.0); float glow=pow(t,2.2);
  float lit=smoothstep(-0.25,0.3,dot(N,S));
  // Looking into the Sun through the limb, the thin air blazes gold: the sunrise.
  float forward=pow(max(dot(-V,S),0.0),8.0)*smoothstep(-0.25,0.1,dot(N,S));
  vec3 c=vec3(0.32,0.57,1.0)*glow*lit*0.95+vec3(1.0,0.72,0.42)*glow*forward*3.0;
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`;

const WORLD_VERTEX=`varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vObj;
void main(){ vUv=uv; vObj=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
const PLANE_VERTEX=`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;

const clamp01=(x:number)=>Math.min(1,Math.max(0,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp01((x-a)/(b-a));return t*t*(3-2*t);};
const ease=(x:number)=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const gauss=()=>{let u=0,v=0;while(!u)u=Math.random();while(!v)v=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);};

export function createCinematic({tall,light}:{
  /** A portrait screen: the Earth sits low, under the copy. */
  tall:boolean;
  /** A small or weak device: fewer stars, lower resolution, the 2K Earth instead of 4K. */
  light:boolean;
}):Cinematic {
  const canvas=document.createElement("canvas");
  const renderer=new THREE.WebGLRenderer({canvas,antialias:!light,powerPreference:"high-performance"});
  const pixelRatio=Math.min(devicePixelRatio||1,light?1.5:2);
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.setClearColor(0x020306,1);
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(tall?52:38,1,0.01,3000);
  const disposables:{dispose():void}[]=[];
  const keep=<T extends {dispose():void}>(item:T)=>{disposables.push(item);return item;};

  const SUN=new THREE.Vector3(0.86,0.12,0.5).normalize();
  const UP=new THREE.Vector3(0,1,0), X=new THREE.Vector3(1,0,0);

  // The sky: the Milky Way band and coloured stars, carried with the camera.
  const sky=new THREE.Group(); scene.add(sky);
  const pole=new THREE.Vector3(-0.3,0.75,0.6).normalize();
  const towardCentre=new THREE.Vector3(-1,0.1,0.2);
  const c0=towardCentre.clone().sub(pole.clone().multiplyScalar(pole.dot(towardCentre))).normalize();
  const c1=new THREE.Vector3().crossVectors(pole,c0);
  const skyMaterial=keep(new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,
    uniforms:{uPole:{value:pole},uC0:{value:c0},uC1:{value:c1},uFade:{value:0}},
    vertexShader:`varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader:SKY_FRAGMENT}));
  sky.add(new THREE.Mesh(keep(new THREE.SphereGeometry(1500,64,32)),skyMaterial));
  const starCount=light?20000:40000;
  const starPositions=new Float32Array(starCount*3), starColors=new Float32Array(starCount*3);
  const starSizes=new Float32Array(starCount), starPhases=new Float32Array(starCount);
  const STAR_COLOURS=[[0.72,0.8,1],[1,0.98,0.95],[1,0.9,0.72],[1,0.74,0.5]];
  const direction=new THREE.Vector3();
  for(let i=0;i<starCount;i++) {
    const b=Math.random()<.55?gauss()*0.13:Math.asin(Math.random()*2-1), l=(Math.random()*2-1)*Math.PI;
    direction.copy(c0).multiplyScalar(Math.cos(b)*Math.cos(l)).addScaledVector(c1,Math.cos(b)*Math.sin(l)).addScaledVector(pole,Math.sin(b)).multiplyScalar(1400);
    starPositions.set([direction.x,direction.y,direction.z],i*3);
    const pick=Math.random(); starColors.set(STAR_COLOURS[pick<.25?0:pick<.65?1:pick<.88?2:3],i*3);
    starSizes[i]=1+Math.pow(Math.random(),14)*6; starPhases[i]=Math.random()*6.283;
  }
  const starGeometry=keep(new THREE.BufferGeometry());
  starGeometry.setAttribute("position",new THREE.BufferAttribute(starPositions,3));
  starGeometry.setAttribute("aColor",new THREE.BufferAttribute(starColors,3));
  starGeometry.setAttribute("aSize",new THREE.BufferAttribute(starSizes,1));
  starGeometry.setAttribute("aPhase",new THREE.BufferAttribute(starPhases,1));
  const starMaterial=keep(new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{uTime:{value:0},uPR:{value:pixelRatio},uFade:{value:0}},
    vertexShader:`attribute vec3 aColor; attribute float aSize,aPhase; uniform float uTime,uPR,uFade; varying vec3 vC; varying float vA;
      void main(){ vC=aColor; vA=uFade*(0.72+0.28*sin(uTime*(1.3+aPhase)+aPhase*7.0)); gl_PointSize=aSize*uPR; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader:`varying vec3 vC; varying float vA; void main(){ float d=length(gl_PointCoord-0.5); float a=exp(-d*d*18.0)+0.3*exp(-d*d*4.0); if(a<0.01) discard; gl_FragColor=vec4(vC*a*vA,1.0); }`}));
  sky.add(new THREE.Points(starGeometry,starMaterial));

  // The Sun: a glare the Earth eclipses, so the flight passes a real sunrise.
  const sunMaterial=keep(new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uFade:{value:0}},
    vertexShader:PLANE_VERTEX,
    fragmentShader:`uniform float uFade; varying vec2 vUv; void main(){ vec2 q=vUv-0.5; float d=length(q);
      float streak=exp(-abs(q.y)*90.0)*exp(-abs(q.x)*3.5)*0.6;
      vec3 c=vec3(1.0,0.93,0.82)*(exp(-d*d*9000.0)*6.0+exp(-d*d*500.0)*0.8+exp(-d*d*40.0)*0.12)+vec3(1.0,0.8,0.55)*streak;
      gl_FragColor=vec4(c*uFade,1.0); }`}));
  const sun=new THREE.Mesh(keep(new THREE.PlaneGeometry(900,900)),sunMaterial); sun.renderOrder=2; scene.add(sun);

  // The Earth.
  const loader=new THREE.TextureLoader();
  const anisotropy=renderer.capabilities.getMaxAnisotropy();
  const load=(url:string)=>new Promise<THREE.Texture>((resolve,reject)=>{
    loader.load(url,texture=>{texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=anisotropy;keep(texture);resolve(texture);},undefined,reject);
  });
  const earthUniforms={uDay:{value:null as THREE.Texture|null},uNight:{value:null as THREE.Texture|null},uSun:{value:SUN},uSunObj:{value:new THREE.Vector3()},uTime:{value:0}};
  const earth=new THREE.Mesh(keep(new THREE.SphereGeometry(1,light?128:192,light?64:96)),
    keep(new THREE.ShaderMaterial({uniforms:earthUniforms,vertexShader:WORLD_VERTEX,fragmentShader:EARTH_FRAGMENT})));
  earth.rotation.z=0.41; earth.visible=false; scene.add(earth);
  const halo=new THREE.Mesh(keep(new THREE.SphereGeometry(1.045,128,64)),keep(new THREE.ShaderMaterial({
    side:THREE.BackSide,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uSun:{value:SUN}},
    vertexShader:WORLD_VERTEX,fragmentShader:HALO_FRAGMENT})));
  halo.visible=false; scene.add(halo);

  // The Moon, passed on the way in.
  const sunLight=new THREE.DirectionalLight(0xffffff,2.6); sunLight.position.copy(SUN).multiplyScalar(10); scene.add(sunLight);
  scene.add(new THREE.AmbientLight(0x223355,0.05));
  const moonMaterial=keep(new THREE.MeshStandardMaterial({roughness:1,metalness:0}));
  const moon=new THREE.Mesh(keep(new THREE.SphereGeometry(0.27,96,48)),moonMaterial);
  moon.position.set(-5.2,2.1,-16); moon.visible=false; scene.add(moon);

  const ready=Promise.all([load(light?"/brand/earth-blue-marble.webp":"/sky/earth-day-4k.webp"),load("/sky/earth-night-4k.webp"),load("/sky/moon-1k.webp")]).then(([day,night,moonMap])=>{
    earthUniforms.uDay.value=day; earthUniforms.uNight.value=night; moonMaterial.map=moonMap; moonMaterial.needsUpdate=true;
    earth.visible=halo.visible=moon.visible=true;
  });

  // The ring: the one point everyone around looks at.
  const RING_POINTS=512, RING_RADIUS=1.55;
  const ringPoints:THREE.Vector3[]=[];
  for(let k=0;k<=RING_POINTS;k++){const a=k/RING_POINTS*Math.PI*2;ringPoints.push(new THREE.Vector3(Math.cos(a)*RING_RADIUS,0,Math.sin(a)*RING_RADIUS));}
  const ring=new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(ringPoints)),
    keep(new THREE.LineBasicMaterial({color:0xe0bf78,transparent:true,opacity:0.75,blending:THREE.AdditiveBlending,depthWrite:false})));
  ring.rotation.set(0.32,0,-0.22); ring.geometry.setDrawRange(0,0); scene.add(ring);
  const beadMaterial=keep(new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uFade:{value:0}},
    vertexShader:PLANE_VERTEX,
    fragmentShader:`uniform float uFade; varying vec2 vUv; void main(){ float d=length(vUv-0.5); vec3 c=vec3(1.0,0.86,0.56)*(exp(-d*d*1600.0)*3.0+exp(-d*d*90.0)*0.4); gl_FragColor=vec4(c*uFade,1.0); }`}));
  const bead=new THREE.Mesh(keep(new THREE.PlaneGeometry(0.5,0.5)),beadMaterial); scene.add(bead);

  // The flight: in from the far side, round the night side into the sunrise at
  // the limb, and down to the day side with the terminator in view.
  const across=new THREE.Vector3().crossVectors(SUN,UP).normalize();
  const sunrise=SUN.clone().multiplyScalar(-4.2).addScaledVector(UP,0.98).addScaledVector(across,0.25);
  const end=tall?new THREE.Vector3(-2.2,-0.35,4.9):new THREE.Vector3(-1.7,0.45,3.65);
  const path=new THREE.CatmullRomCurve3([new THREE.Vector3(-9,4,-46),new THREE.Vector3(-6.5,2.6,-20),sunrise,new THREE.Vector3(-2.9,1.0,1.6),end],false,"centripetal");
  // Where the camera looks once settled: beside the Earth, so it stands clear of the copy.
  const endTarget=tall?new THREE.Vector3(0.35,1.25,0):new THREE.Vector3(-1.15,0.2,0);

  let turnX=0,turnY=0,heldX=0,heldY=0;
  const look=new THREE.Vector3(), target=new THREE.Vector3(), bead3=new THREE.Vector3(), inverse=new THREE.Quaternion();
  const started=performance.now()/1000;

  return {
    canvas,ready,
    setSize(width,height){renderer.setSize(width,height,false);camera.aspect=width/Math.max(1,height);camera.updateProjectionMatrix();},
    turn(dx,dy){turnX+=dx*0.004;turnY=Math.max(-0.5,Math.min(0.5,turnY+dy*0.003));},
    render(t){
      const now=performance.now()/1000-started;
      const p=ease(clamp01(t/FLIGHT_END)), settle=Math.max(0,t-FLIGHT_END), settled=smooth(FLIGHT_END-1,FLIGHT_END,t);
      skyMaterial.uniforms.uFade.value=smooth(0.2,2.6,t);
      starMaterial.uniforms.uFade.value=smooth(0,1.8,t);
      starMaterial.uniforms.uTime.value=now;
      sunMaterial.uniforms.uFade.value=smooth(2,4.5,t);
      earthUniforms.uTime.value=now;
      heldX+=(turnX-heldX)*0.06; heldY+=(turnY-heldY)*0.06;
      const drift=(0.1*Math.sin(settle*0.08)+heldX)*settled;
      camera.position.copy(path.getPointAt(p)).applyAxisAngle(UP,drift).applyAxisAngle(X,heldY*settled);
      target.copy(endTarget).applyAxisAngle(UP,drift);
      look.set(0,0,0).lerp(target,smooth(0.55,1,p));
      camera.lookAt(look);
      earth.rotation.y=now*0.012; earth.updateMatrixWorld();
      earthUniforms.uSunObj.value.copy(SUN).applyQuaternion(inverse.copy(earth.quaternion).invert());
      sky.position.copy(camera.position);
      sun.position.copy(camera.position).addScaledVector(SUN,1200); sun.lookAt(camera.position);
      const drawn=smooth(RING_START,RING_END,t);
      ring.geometry.setDrawRange(0,Math.floor(drawn*RING_POINTS)+1);
      const a=(drawn*0.999+settle*0.025)*Math.PI*2;
      bead3.set(Math.cos(a)*RING_RADIUS,0,Math.sin(a)*RING_RADIUS).applyEuler(ring.rotation);
      bead.position.copy(bead3); bead.lookAt(camera.position);
      beadMaterial.uniforms.uFade.value=smooth(RING_START,RING_START+0.6,t);
      renderer.render(scene,camera);
    },
    dispose(){
      for(const item of disposables)item.dispose();
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    },
  };
}
