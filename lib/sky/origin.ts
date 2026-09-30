import * as THREE from "three";
import { galaxyLayout, ORIGIN, type OriginState } from "./origin-timeline.ts";

/**
 * The origin, drawn - the opening of the arrival (see origin-timeline.ts):
 * a point of light, a flash and a shock wave, streaks of light, and a burst of
 * matter that settles into a spiral galaxy, then a dive into it as the real
 * sky takes over.
 *
 * Its own small scene and camera, drawn over the sky's. Every particle's path
 * is computed in the vertex shader from a few uniforms, so a frame is three
 * draw calls and no per-particle work on the main thread. There is no
 * post-processing: glow is additive sprites and one full-screen pass of
 * analytic light, which costs a fraction of a bloom chain and looks sharper.
 *
 * Colours are written as they should look on screen, so these shaders skip the
 * sky's tone mapping and colour-space conversion: gold and white only, as the
 * design direction asks of anything that glows.
 */

export type Origin={
  scene:THREE.Scene;
  camera:THREE.PerspectiveCamera;
  /** Position everything for `t` seconds into the arrival. */
  update(t:number,state:OriginState,width:number,height:number,pixelRatio:number):void;
  dispose():void;
};

const PARTICLE_VERTEX=`
uniform float uSince; uniform float uBurst; uniform float uSettle; uniform float uSpin;
uniform float uVisible; uniform float uPixel; uniform float uHeat;
attribute vec3 aDir; attribute vec3 aGalaxy; attribute vec4 aRand;
varying vec3 vColor; varying float vAlpha;
void main(){
  // Out from the singularity, fast and then slowing, each at its own speed -
  // a cloud that stays within the frame, not a storm that fills it.
  vec3 burst=aDir*aRand.x*1.25*(1.0-exp(-uSince*2.6));
  // The galaxy turns, its inner parts faster than its outer ones.
  float r=length(aGalaxy.xz);
  float turn=uSpin*(0.35+0.65/(0.25+r*1.6));
  float c=cos(turn), s=sin(turn);
  vec3 galaxy=vec3(c*aGalaxy.x-s*aGalaxy.z,aGalaxy.y,s*aGalaxy.x+c*aGalaxy.z);
  // Settling is staggered, so the arms draw themselves rather than snapping,
  // and the cloud swirls as it falls in instead of sliding in straight lines.
  float k=smoothstep(0.0,1.0,clamp(uSettle*1.35-aRand.z*0.35,0.0,1.0));
  float swirl=k*(1.0-k)*5.0, cs=cos(swirl), sn=sin(swirl);
  burst=vec3(cs*burst.x-sn*burst.z,burst.y,sn*burst.x+cs*burst.z);
  vec3 position=mix(burst,galaxy,k)*uBurst;
  vec4 view=modelViewMatrix*vec4(position,1.0);
  gl_Position=projectionMatrix*view;
  float depth=-view.z;
  // Too close to the lens during the dive: no sprite at all, so a particle
  // passing the camera never becomes a screen-sized quad of overdraw.
  float near=smoothstep(0.12,0.45,depth);
  // Fine glitter while it flies, full-sized stars once it has settled.
  float size=(0.9+aRand.y*aRand.y*2.6+step(0.985,aRand.w)*2.5)*mix(0.55,1.0,k)*uPixel*pow(3.0/max(depth,0.01),0.8);
  gl_PointSize=near>0.0?clamp(size,0.6*uPixel,10.0*uPixel):0.0;
  // White-hot in the burst; then a gold core and white arms with a cool breath.
  float core=exp(-dot(aGalaxy,aGalaxy)/0.03);
  vec3 settled=mix(vec3(0.84,0.89,1.0),vec3(1.0,0.83,0.52),core);
  vColor=mix(vec3(1.0,0.95,0.84),settled,k);
  vAlpha=uVisible*uBurst*near*(0.30+0.70*aRand.y)*mix(0.75+uHeat,1.0,k);
}`;

const PARTICLE_FRAGMENT=`
varying vec3 vColor; varying float vAlpha;
void main(){
  vec2 c=gl_PointCoord-0.5; float a=exp(-dot(c,c)*14.0)*vAlpha;
  if(a<0.004)discard;
  gl_FragColor=vec4(vColor*a,1.0);
}`;

// A streak is a quad from where a spark was a moment ago to where it is now,
// widened on screen and tapered to its tail - a line of light the width of a
// pixel or two, which GL lines cannot draw reliably.
const STREAK_VERTEX=`
uniform float uSince; uniform float uStreaks; uniform vec2 uViewport; uniform float uPixel;
attribute vec3 aDir; attribute vec2 aRand;
varying float vAlpha; varying float vSide; varying float vAlong;
float reach(float t){ return (0.55+aRand.x*0.45)*3.2*(1.0-exp(-t*2.2)); }
void main(){
  float t=max(uSince,0.0), lag=0.04+0.08*aRand.y;
  vec4 head=projectionMatrix*modelViewMatrix*vec4(aDir*reach(t),1.0);
  vec4 tail=projectionMatrix*modelViewMatrix*vec4(aDir*reach(max(t-lag,0.0)),1.0);
  vec4 p=mix(tail,head,position.x);
  vec2 along=(head.xy/head.w-tail.xy/tail.w)*uViewport;
  vec2 dir=length(along)>1e-4?normalize(along):vec2(1.0,0.0);
  float width=(0.5+0.9*aRand.y)*uPixel*mix(0.35,1.0,position.x);
  p.xy+=vec2(-dir.y,dir.x)*position.y*width/uViewport*2.0*p.w;
  gl_Position=p;
  vAlpha=uStreaks*(0.35+0.45*aRand.x); vSide=position.y; vAlong=position.x;
}`;

const STREAK_FRAGMENT=`
varying float vAlpha; varying float vSide; varying float vAlong;
void main(){
  float a=vAlpha*(1.0-vSide*vSide)*vAlong*vAlong;
  gl_FragColor=vec4(vec3(1.0,0.92,0.76)*a,1.0);
}`;

// The light that belongs to no particle: the singularity, the flash, the shock
// wave and the glow of the galaxy's core, on one full-screen triangle.
const GLOW_VERTEX=`varying vec2 vUv; void main(){ vUv=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.0,1.0); }`;
const GLOW_FRAGMENT=`
uniform float uAspect; uniform float uPoint; uniform float uFlash; uniform float uWave; uniform float uWaveAlpha;
uniform float uCore; uniform float uPulse;
varying vec2 vUv;
void main(){
  // Distance from the centre in units of half the screen's short side, so a
  // circle is a circle on any screen.
  vec2 p=(vUv-0.5)*2.0*vec2(uAspect,1.0)/min(uAspect,1.0);
  float d=length(p);
  vec3 gold=vec3(1.0,0.84,0.55), white=vec3(1.0,0.95,0.86);
  vec3 color=vec3(0.0);
  // The singularity: a pin of white with a gold halo, breathing.
  float breath=0.85+0.15*sin(uPulse*5.0);
  color+=white*uPoint*exp(-d*d*6000.0)*1.4;
  color+=gold*uPoint*breath*(exp(-d*d*260.0)*0.32+exp(-d*16.0)*0.10);
  // The flash: a white bloom that fills the view and falls away.
  color+=white*uFlash*(exp(-d*d*1.6)*0.85+exp(-d*2.6)*0.30);
  // The shock wave: a sharp ring and a soft one behind it.
  float ring=exp(-pow((d-uWave)/0.007,2.0))*0.55+exp(-pow((d-uWave*0.74)/0.05,2.0))*0.14;
  color+=gold*ring*uWaveAlpha;
  // The galaxy's core glows while it stands.
  color+=gold*uCore*(exp(-d*d*55.0)*0.42+exp(-d*7.0)*0.05);
  gl_FragColor=vec4(color,1.0);
}`;

function additive(uniforms:Record<string,THREE.IUniform>,vertexShader:string,fragmentShader:string) {
  return new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthTest:false,
    depthWrite:false,blending:THREE.AdditiveBlending});
}

/** Deterministic noise for the burst, so the bang looks the same on every visit. */
function randoms(seed:number) {
  let state=seed>>>0||1;
  return ()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
}
function unitVector(random:()=>number,out:Float32Array,at:number,flatten:number) {
  const z=random()*2-1, a=random()*Math.PI*2, s=Math.sqrt(1-z*z);
  out[at]=s*Math.cos(a); out[at+1]=z*flatten; out[at+2]=s*Math.sin(a);
}

export function createOrigin({particles,streaks}:{particles:number;streaks:number}):Origin {
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(50,1,0.01,100);
  const galaxy=new THREE.Group(); scene.add(galaxy);
  const random=randoms(0x1b16);

  // Matter. Burst directions are flattened a little towards the disc it will
  // become, so the cloud already leans the way the galaxy lies.
  const dir=new Float32Array(particles*3), rand=new Float32Array(particles*4);
  for(let i=0;i<particles;i++) {
    unitVector(random,dir,i*3,0.7);
    rand[i*4]=Math.pow(random(),0.55); rand[i*4+1]=random(); rand[i*4+2]=random(); rand[i*4+3]=random();
  }
  const matter=new THREE.BufferGeometry();
  // Positions are computed in the shader; three still wants a position
  // attribute to count vertices, and this one is never read.
  matter.setAttribute("position",new THREE.BufferAttribute(new Float32Array(particles*3),3));
  matter.setAttribute("aDir",new THREE.BufferAttribute(dir,3));
  matter.setAttribute("aGalaxy",new THREE.BufferAttribute(galaxyLayout(particles),3));
  matter.setAttribute("aRand",new THREE.BufferAttribute(rand,4));
  const matterUniforms={uSince:{value:0},uBurst:{value:0},uSettle:{value:0},uSpin:{value:0},
    uVisible:{value:1},uPixel:{value:1},uHeat:{value:0}};
  const points=new THREE.Points(matter,additive(matterUniforms,PARTICLE_VERTEX,PARTICLE_FRAGMENT));
  points.frustumCulled=false; galaxy.add(points);

  // Streaks: one quad per spark, instanced.
  const quad=new THREE.InstancedBufferGeometry();
  quad.setAttribute("position",new THREE.BufferAttribute(new Float32Array([0,-1,0, 1,-1,0, 1,1,0, 0,1,0]),3));
  quad.setIndex([0,1,2,0,2,3]);
  const streakDir=new Float32Array(streaks*3), streakRand=new Float32Array(streaks*2);
  for(let i=0;i<streaks;i++){unitVector(random,streakDir,i*3,0.8);streakRand[i*2]=random();streakRand[i*2+1]=random();}
  quad.setAttribute("aDir",new THREE.InstancedBufferAttribute(streakDir,3));
  quad.setAttribute("aRand",new THREE.InstancedBufferAttribute(streakRand,2));
  quad.instanceCount=streaks;
  const streakUniforms={uSince:{value:0},uStreaks:{value:0},uViewport:{value:new THREE.Vector2(1,1)},uPixel:{value:1}};
  const sparks=new THREE.Mesh(quad,additive(streakUniforms,STREAK_VERTEX,STREAK_FRAGMENT));
  sparks.frustumCulled=false; galaxy.add(sparks);

  // One triangle that covers the screen.
  const screen=new THREE.BufferGeometry();
  screen.setAttribute("position",new THREE.BufferAttribute(new Float32Array([-1,-1,0, 3,-1,0, -1,3,0]),3));
  const glowUniforms={uAspect:{value:1},uPoint:{value:0},uFlash:{value:0},uWave:{value:0},uWaveAlpha:{value:0},
    uCore:{value:0},uPulse:{value:0}};
  const glow=new THREE.Mesh(screen,additive(glowUniforms,GLOW_VERTEX,GLOW_FRAGMENT));
  glow.frustumCulled=false; glow.renderOrder=1; scene.add(glow);

  return {
    scene,camera,
    update(t,state,width,height,pixelRatio){
      const aspect=width/Math.max(1,height), portrait=aspect<0.85;
      camera.aspect=aspect; camera.updateProjectionMatrix();
      // A disc inclined 57 degrees from face-on, its long axis along the
      // screen's long side.
      galaxy.rotation.set(0.57,0,portrait?1.25:0.32,"ZYX");
      // Close in for the burst, back to show the galaxy whole, then dive into
      // its heart - faster and faster, as a fall does.
      const reveal=THREE.MathUtils.smoothstep(t,0.6,2.2);
      const standing=2.3+((portrait?3.1:2.5)-2.3)*reveal;
      const fall=Math.pow(state.dive,2.2);
      camera.position.set(0,0,standing+(0.06-standing)*fall);
      camera.lookAt(0,0,0);

      const since=Math.max(0,t-ORIGIN.bang);
      matterUniforms.uSince.value=since; matterUniforms.uBurst.value=state.burst;
      matterUniforms.uSettle.value=state.settle; matterUniforms.uSpin.value=since*0.32;
      matterUniforms.uVisible.value=state.visible; matterUniforms.uPixel.value=pixelRatio;
      matterUniforms.uHeat.value=state.flash*0.8;
      streakUniforms.uSince.value=since; streakUniforms.uStreaks.value=state.streaks*state.visible;
      streakUniforms.uViewport.value.set(width*pixelRatio,height*pixelRatio); streakUniforms.uPixel.value=pixelRatio;

      glowUniforms.uAspect.value=aspect;
      // The point is alone before the bang, gathering itself.
      glowUniforms.uPoint.value=t<ORIGIN.bang?0.35+0.65*THREE.MathUtils.smoothstep(t,0,ORIGIN.bang):Math.max(0,1-since*6);
      glowUniforms.uPulse.value=t;
      glowUniforms.uFlash.value=state.flash*state.visible;
      // The wave leaves at the bang and crosses the screen in about a second.
      glowUniforms.uWave.value=since*1.55;
      glowUniforms.uWaveAlpha.value=t<ORIGIN.bang?0:Math.exp(-since*2.2)*state.visible;
      glowUniforms.uCore.value=state.settle*state.visible*(1-state.dive);
    },
    dispose(){
      matter.dispose(); quad.dispose(); screen.dispose();
      (points.material as THREE.Material).dispose(); (sparks.material as THREE.Material).dispose();
      (glow.material as THREE.Material).dispose();
    },
  };
}
