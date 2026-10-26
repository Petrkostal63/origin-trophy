import * as THREE from "three";
import { skyAt } from "./ephemeris.ts";
import { decodeStars } from "./stars.ts";
import { MILKY_WAY_GLSL } from "./galactic.ts";
import {
  EARTH_RADIUS, framedView, MARS_DISPLAY_DISTANCE, MARS_RADIUS, MOON_DISPLAY_DISTANCE, MOON_RADIUS,
} from "./composition.ts";
import { createOrigin, type Origin } from "./origin.ts";
import { ORIGIN, originState } from "./origin-timeline.ts";

/**
 * The sky as it is at this moment, drawn once per page.
 *
 * One renderer, one set of textures: the arrival and the homepage hero share
 * this scene rather than each building its own (they used to, and both ran at
 * once). Every texture is decoded off the main thread with createImageBitmap,
 * which on the founder's machine turned a 1,017 ms freeze for the 8K map into
 * 75 ms, and a 279 ms freeze for 4K into 17 ms. The Earth arrives in 2K first
 * and sharpens to 4K when that is ready, so nothing waits for the big file.
 *
 * What is real: the Sun lights the Earth from where it is, so the day side is
 * the day side and the city lights are on where it is night; the Moon is in its
 * direction and shows its real phase because the same Sun lights it; Mars is in
 * its direction; the stars are the Yale catalogue. What is chosen: the camera
 * (see composition.ts) and compressed distances.
 */

const FOV=38;
const SKY_RADIUS=90;

export type SkyScene={
  canvas:HTMLCanvasElement;
  setSize(width:number,height:number):void;
  /** 0 = far away, 1 = arrived. Drives the arrival's approach. */
  setApproach(value:number):void;
  /** Horizontal placement of the Earth, -1..1 of half the width. */
  setShift(x:number):void;
  /** On a tall screen, stand the Earth in the middle with the Moon above it (see composition.ts). */
  setCentre(value:boolean):void;
  /**
   * Seconds into the arrival, for its opening (origin.ts): until the dive is
   * over the origin is drawn and the real sky fades in beneath it. Infinity,
   * the default, is the real sky alone.
   */
  setOrigin(seconds:number):void;
  setActive(value:boolean):void;
  /** Live preference changes preserve the host's independent manual pause. */
  setReducedMotion(value:boolean):void;
  /** True only while a usable opening or textured sky has drawn successfully. */
  isReady():boolean;
  /**
   * The visitor takes hold of the view. While held, turn() carries the camera
   * round the Earth by a drag of dx, dy CSS pixels, and the slow orbit waits;
   * on release() the turn coasts to a stop and the orbit carries on from there.
   */
  grab():void;
  turn(dx:number,dy:number):void;
  release():void;
  /** Straight back to the composed view: a different place now shows the sky. */
  resetTurn():void;
  /** Initial texture loading. Live readiness is reported by isReady()/onReady. */
  ready:Promise<void>;
  stats():{frames:number;renderMs:number;pixelRatio:number};
  /** Renders `count` frames synchronously, each waiting for the GPU, and reports how long they took. */
  benchmark(count:number):{medianMs:number;p95Ms:number;maxMs:number;pixels:string};
  /**
   * Where the Moon, Mars and the Sun fall on the canvas right now, in CSS
   * pixels, and whether each is actually in view and not behind the Earth.
   */
  positions():Record<"moon"|"mars"|"sun",{x:number;y:number;visible:boolean}>;
  /** The Earth's and the Moon's outlines on the canvas, in CSS pixels: for measuring what they may cover. */
  earth():{left:number;right:number;top:number;bottom:number};
  moon():{left:number;right:number;top:number;bottom:number};
  dispose():void;
};

/**
 * The extent on the canvas of a sphere's outline, in CSS pixels - the circle
 * where lines from the camera touch it, projected. For measuring what the
 * Earth and the Moon may cover (?skydebug only).
 */
function sphereOutline(camera:THREE.Camera,width:number,height:number,centre:THREE.Vector3,radius:number) {
  const axis=camera.position.clone().sub(centre), d=axis.length(); axis.normalize();
  const circle=centre.clone().addScaledVector(axis,radius*radius/d);
  const rho=radius*Math.sqrt(Math.max(0,1-radius*radius/(d*d)));
  const u=new THREE.Vector3().crossVectors(axis,Math.abs(axis.y)<0.9?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0)).normalize();
  const v=new THREE.Vector3().crossVectors(axis,u);
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(let i=0;i<180;i++){
    const a=i/180*Math.PI*2;
    const p=circle.clone().addScaledVector(u,Math.cos(a)*rho).addScaledVector(v,Math.sin(a)*rho).project(camera);
    const x=(p.x+1)/2*width, y=(1-p.y)/2*height;
    left=Math.min(left,x); right=Math.max(right,x); top=Math.min(top,y); bottom=Math.max(bottom,y);
  }
  return {left,right,top,bottom};
}

type Texturing={flip:boolean;anisotropy:number};

async function loadTexture(url:string,renderer:THREE.WebGLRenderer,{flip,anisotropy}:Texturing,signal:AbortSignal) {
  const response=await fetch(url,{signal});
  if(!response.ok)throw new Error(`${url}: ${response.status}`);
  const blob=await response.blob();
  let texture:THREE.Texture;
  try {
    // Decoded off the main thread. An ImageBitmap cannot be flipped at upload,
    // so it is flipped here, at decode, to match three's sphere convention.
    const bitmap=await createImageBitmap(blob,flip?{imageOrientation:"flipY"}:{});
    texture=new THREE.Texture(bitmap as unknown as HTMLImageElement);
    texture.flipY=false;
  } catch {
    // Older engines without ImageBitmap options: an element, decoded asynchronously.
    const image=new Image(), src=URL.createObjectURL(blob);
    image.src=src; await image.decode(); URL.revokeObjectURL(src);
    texture=new THREE.Texture(image); texture.flipY=flip;
  }
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=Math.min(anisotropy,renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate=true;
  return texture;
}

const EARTH_VERTEX=`
varying vec2 vUv; varying vec3 vNormal; varying vec3 vPosition;
void main(){
  vUv=uv;
  vec4 world=modelMatrix*vec4(position,1.0);
  vPosition=world.xyz; vNormal=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*world;
}`;

const EARTH_FRAGMENT=`
uniform sampler2D dayMap; uniform sampler2D nightMap;
uniform vec3 sunDirection; uniform vec3 cameraAt; uniform float nightReady; uniform float fade;
varying vec2 vUv; varying vec3 vNormal; varying vec3 vPosition;
void main(){
  vec3 N=normalize(vNormal), V=normalize(cameraAt-vPosition), S=normalize(sunDirection);
  float light=dot(N,S);
  vec3 day=texture2D(dayMap,vUv).rgb;
  // Daylight, with the terminator softened by a few degrees the way the
  // atmosphere carries light past the geometric edge.
  vec3 color=day*(max(light,0.0)*1.45+smoothstep(-0.10,0.12,light)*0.05);
  // Twilight: the band where the Sun is just below the horizon glows warm.
  float twilight=smoothstep(-0.14,0.0,light)*(1.0-smoothstep(0.0,0.20,light));
  color+=vec3(1.0,0.46,0.18)*twilight*0.05;
  // City lights only where it is dark, fading through dusk as they do.
  // Black Marble is not lights on black: it carries a blue base of moonlit land,
  // ocean and flat ice - measured at RGB 16/17/32, 39/40/68 and 43/51/85 -
  // while the lights themselves are warm, around 179/171/161. Multiplying the
  // whole map painted the night side as a purple ghost of the continents, so
  // only the part of each pixel that rises above that blue base is kept.
  float dark=1.0-smoothstep(-0.20,0.04,light);
  vec3 night=texture2D(nightMap,vUv).rgb;
  float city=clamp((night.r-0.6*night.b)/0.35,0.0,1.0);
  color+=vec3(1.0,0.78,0.46)*pow(city,0.85)*dark*1.7*nightReady;
  // Airglow: oxygen at about 100 km emits a thin green line along the night
  // limb, the one astronauts photograph. Kept to a whisper.
  float limb=pow(1.0-max(dot(N,V),0.0),7.0);
  color+=vec3(0.30,0.85,0.50)*limb*dark*0.06;
  // Sun glint on open water. Blue Marble has no ocean mask, so water is read
  // from the colour itself: blue-dominant and darker than cloud or ice.
  float water=smoothstep(0.015,0.08,day.b-max(day.r,day.g)*0.92)*(1.0-smoothstep(0.30,0.55,dot(day,vec3(0.333))));
  vec3 H=normalize(S+V);
  color+=vec3(1.0,0.92,0.78)*pow(max(dot(N,H),0.0),140.0)*water*smoothstep(0.0,0.08,light)*1.8;
  // Atmosphere seen through the limb: Rayleigh blue wherever the Sun reaches it.
  // Seen from the Sun's side the whole limb lies on the terminator, so a tint
  // keyed to the terminator painted a copper ring round the planet - which no
  // photograph of the full Earth shows. Warmth comes only from looking into the
  // Sun, in the halo below.
  float rim=pow(1.0-max(dot(N,V),0.0),3.4);
  color+=vec3(0.30,0.54,1.0)*rim*smoothstep(-0.18,0.30,light)*0.75;
  gl_FragColor=vec4(color*fade,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const HALO_FRAGMENT=`
uniform vec3 sunDirection; uniform vec3 cameraAt; uniform float fade;
varying vec2 vUv; varying vec3 vNormal; varying vec3 vPosition;
void main(){
  vec3 N=normalize(vNormal), V=normalize(cameraAt-vPosition), S=normalize(sunDirection);
  // Inside of a slightly larger shell: brightest against the planet's limb,
  // fading to nothing a few hundred kilometres out.
  float t=clamp(-dot(N,V)/0.30,0.0,1.0);
  float glow=pow(t,2.4);
  float lit=smoothstep(-0.20,0.30,dot(N,S));
  // Looking towards the Sun, the thin air at the limb blazes gold - the sunrise
  // astronauts photograph. Looking away from it, there is only the blue haze.
  float forward=pow(max(dot(-V,S),0.0),10.0)*smoothstep(-0.2,0.1,dot(N,S));
  vec3 color=vec3(0.32,0.57,1.0)*glow*lit*0.85+vec3(1.0,0.76,0.48)*glow*forward*2.2;
  gl_FragColor=vec4(color*fade,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const STAR_VERTEX=`
attribute float size; attribute vec3 color; varying vec3 vColor; uniform float pixelScale;
void main(){
  vColor=color;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
  gl_PointSize=size*pixelScale;
}`;
const STAR_FRAGMENT=`
varying vec3 vColor; uniform float fade;
void main(){
  vec2 c=gl_PointCoord-0.5; float r2=dot(c,c)*4.0;
  float a=exp(-r2*3.2)*fade; if(a<0.02)discard;
  gl_FragColor=vec4(vColor*a,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const MILKY_WAY_VERTEX=`varying vec3 vDirection;
void main(){ vDirection=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const MILKY_WAY_FRAGMENT=`
uniform sampler2D map; uniform float strength; varying vec3 vDirection;
${MILKY_WAY_GLSL}
void main(){
  gl_FragColor=vec4(texture2D(map,milkyWayUV(normalize(vDirection))).rgb*strength,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** A soft radial glare for the Sun, drawn once into a small canvas. */
function sunGlare():THREE.CanvasTexture {
  const size=256, canvas=document.createElement("canvas"); canvas.width=canvas.height=size;
  const g=canvas.getContext("2d")!, c=size/2;
  const halo=g.createRadialGradient(c,c,0,c,c,c);
  halo.addColorStop(0,"rgba(255,252,240,1)"); halo.addColorStop(0.035,"rgba(255,248,228,1)");
  halo.addColorStop(0.07,"rgba(255,226,170,0.55)"); halo.addColorStop(0.22,"rgba(255,196,120,0.14)");
  halo.addColorStop(0.55,"rgba(255,170,90,0.035)"); halo.addColorStop(1,"rgba(255,160,80,0)");
  g.fillStyle=halo; g.fillRect(0,0,size,size);
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

export function createSkyScene({reducedMotion,onReady}:{reducedMotion:boolean;onReady?:(ready:boolean)=>void},
  createRenderer=()=>new THREE.WebGLRenderer({alpha:false,antialias:true,powerPreference:"default"})):SkyScene|undefined {
  let renderer:THREE.WebGLRenderer;
  try { renderer=createRenderer(); }
  catch { return undefined; }
  // The page's own obsidian, so the sky meets the text-side gradient without a
  // visible seam: a deeper black read as a separate panel beside it.
  renderer.setClearColor(0x090a0e,1);
  renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;
  const canvas=renderer.domElement;
  canvas.setAttribute("aria-hidden","true");

  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(FOV,1,0.05,400);
  const controller=new AbortController();
  const anisotropy=8;

  // The celestial sphere travels with the camera: stars are at infinity.
  const sky=new THREE.Group(); scene.add(sky);

  const milkyWay=new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS,48,24),
    new THREE.ShaderMaterial({uniforms:{map:{value:null},strength:{value:0}},
      vertexShader:MILKY_WAY_VERTEX,fragmentShader:MILKY_WAY_FRAGMENT,side:THREE.BackSide,depthWrite:false}));
  milkyWay.renderOrder=-3; sky.add(milkyWay);

  const starGeometry=new THREE.BufferGeometry();
  const starMaterial=new THREE.ShaderMaterial({uniforms:{pixelScale:{value:1},fade:{value:1}},vertexShader:STAR_VERTEX,
    fragmentShader:STAR_FRAGMENT,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  const stars=new THREE.Points(starGeometry,starMaterial); stars.renderOrder=-2; sky.add(stars);
  // The sky surrounds the camera, so culling it is meaningless - and harmful:
  // three computes a bounding sphere on first draw, when the star buffer is
  // still empty, and would then cull every star as a point behind the lens.
  stars.frustumCulled=false; milkyWay.frustumCulled=false;

  const glareTexture=sunGlare();
  const sun=new THREE.Sprite(new THREE.SpriteMaterial({map:glareTexture,blending:THREE.AdditiveBlending,
    depthWrite:false,transparent:true}));
  // The Sun's disc is half a degree; the glare around it is far larger.
  sun.scale.setScalar(SKY_RADIUS*0.32); sun.renderOrder=-1; sun.frustumCulled=false; sky.add(sun);

  const earthGeometry=new THREE.SphereGeometry(1,160,80);
  const earthMaterial=new THREE.ShaderMaterial({
    uniforms:{dayMap:{value:null},nightMap:{value:null},sunDirection:{value:new THREE.Vector3()},
      cameraAt:{value:new THREE.Vector3()},nightReady:{value:0},fade:{value:1}},
    vertexShader:EARTH_VERTEX,fragmentShader:EARTH_FRAGMENT});
  const earth=new THREE.Mesh(earthGeometry,earthMaterial); scene.add(earth);
  const halo=new THREE.Mesh(earthGeometry,new THREE.ShaderMaterial({
    uniforms:{sunDirection:earthMaterial.uniforms.sunDirection,cameraAt:earthMaterial.uniforms.cameraAt,
      fade:earthMaterial.uniforms.fade},
    vertexShader:EARTH_VERTEX,fragmentShader:HALO_FRAGMENT,side:THREE.BackSide,transparent:true,
    depthWrite:false,blending:THREE.AdditiveBlending}));
  halo.scale.setScalar(1.045); scene.add(halo);

  // Transparent only so they can fade in after the origin; at rest they are opaque.
  const moonMaterial=new THREE.MeshStandardMaterial({color:0x8a8a8a,roughness:1,metalness:0,transparent:true});
  const moon=new THREE.Mesh(new THREE.SphereGeometry(MOON_RADIUS,64,32),moonMaterial); scene.add(moon);
  const marsMaterial=new THREE.MeshStandardMaterial({color:0x8a4a30,roughness:1,metalness:0,transparent:true});
  const mars=new THREE.Mesh(new THREE.SphereGeometry(MARS_RADIUS,48,24),marsMaterial); scene.add(mars);
  // Sunlight for the Moon and Mars; the Earth's own shader lights itself.
  const sunlight=new THREE.DirectionalLight(0xfff4e8,3.1); scene.add(sunlight,sunlight.target);
  // Earthshine: the Moon's night side is faintly lit by the Earth. Real, and
  // why a crescent Moon shows its whole disc.
  scene.add(new THREE.AmbientLight(0x6f86b0,0.035));

  let width=1,height=1,approach=1,shift=0,centre=false,active=false,disposed=false,frame=0,lastFrame=0;
  let requestedActive=false,lost=false,readyToShow=false;
  const reportReady=(value:boolean)=>{if(value!==readyToShow){readyToShow=value;onReady?.(value);}};
  // The arrival's opening, while it runs; see setOrigin. `loaded` is whether
  // the real sky has its textures - until then there is nothing true to show.
  let originAt=Infinity,origin:Origin|undefined,loaded=false;
  // The visitor's hold on the view, in radians round the Earth. It is the
  // camera that flies round the planet: the Earth, the Sun and the sky stay
  // where they really are, so the night side a drag brings round is tonight's,
  // lights and all. Spinning the planet itself would put daylight on the wrong
  // half of it.
  let yaw=0,pitch=0,spinYaw=0,spinPitch=0,holding=false,lastMove=0,lastTouch=-Infinity;
  const PITCH_LIMIT=0.7, RETURN_AFTER_MS=5000;
  // The slow orbit: the camera circles the Earth's own axis, westwards, so the
  // planet appears to turn the way it really turns - one revolution in about
  // two minutes - while the Sun, the Moon and the stars keep their true places.
  // Day and night stay true: the night side coming round is tonight's. It is
  // the camera that moves, as from a spacecraft; the planet itself turns only
  // at its real speed, once a day.
  let orbit=0;
  const ORBIT_SPEED=0.05, POLE=new THREE.Vector3(0,1,0);
  // Where the orbit sways: radians past the subsolar meridian, and how far either way.
  const DAY_SIDE_OFFSET=0.45, DAY_SIDE_SWAY=0.55;
  // -Infinity forces the next frame to recompute the sky; a 0 here would wait
  // ten seconds after page load, because performance.now() starts near zero.
  let lastSky=-Infinity;
  // Preview only: ?skytime=2026-09-30T20:00:00Z shows the sky of that moment,
  // with time running on from there. Without the parameter the sky is always
  // now; nothing public links to it.
  const requested=typeof location==="object"?new URLSearchParams(location.search).get("skytime"):null;
  const timeOffset=requested&&Number.isFinite(Date.parse(requested))?Date.parse(requested)-Date.now():0;
  let frames=0,renderMs=0,pixelRatio=Math.min(devicePixelRatio||1,2);
  const slowFrames:number[]=[];
  let view=framedView([1,0,0],[0,0,1],FOV/2*Math.PI/180);

  const updateSky=(now:number)=>{
    const s=skyAt(now);
    // The Earth turns under the sky by the sidereal time; its texture's frame
    // was checked against the subsolar point in the ephemeris tests.
    earth.rotation.y=s.siderealTime;
    const sunDirection=new THREE.Vector3(...s.sun.direction);
    earthMaterial.uniforms.sunDirection.value.copy(sunDirection);
    sun.position.copy(sunDirection).multiplyScalar(SKY_RADIUS*0.96);
    sunlight.position.copy(sunDirection).multiplyScalar(50); sunlight.target.position.set(0,0,0);
    moon.position.set(...s.moon.direction).multiplyScalar(MOON_DISPLAY_DISTANCE);
    mars.position.set(...s.mars.direction).multiplyScalar(MARS_DISPLAY_DISTANCE);
    // The Moon keeps one face to the Earth; turn it so the near side faces us.
    // The Moon's north is close to the ecliptic pole (1.5 deg off), not the
    // celestial one; rolling it by the celestial pole would twist its maria
    // by up to 23 deg. RA 18h, Dec +66.56 deg, in the scene frame.
    moon.up.set(0,0.9175,0.3978); moon.lookAt(0,0,0); moon.rotateY(-Math.PI/2);
    // Shifting the Earth sideways takes that much room from one side, so the
    // framing must fit inside what is left, or the planet is cut at the edge.
    const vertical=FOV/2*Math.PI/180;
    const across=Math.atan(Math.tan(vertical)*camera.aspect*(1-Math.min(0.9,Math.abs(shift))));
    // A tall screen lays the Earth and the Moon along its height instead. A
    // shifted Earth stands beside copy, so it is aimed at, not the pair: it then
    // keeps the same place and size whatever the Moon does, and the copy can be
    // measured clear of it once for every day (the Moon moves round it instead).
    view=camera.aspect<0.85
      ?framedView(s.moon.direction,s.sun.direction,vertical,4.6,across,centre)
      :framedView(s.moon.direction,s.sun.direction,Math.min(vertical,across),4.6,undefined,shift!==0);
  };

  const place=()=>{
    // The approach flies in along the final line of sight from far away.
    const eased=1-Math.pow(1-Math.min(1,Math.max(0,approach)),3);
    const distanceScale=1+(1-eased)*4.5;
    const position=new THREE.Vector3(...view.position).multiplyScalar(distanceScale);
    const target=new THREE.Vector3(...view.target);
    const up=new THREE.Vector3(...view.up);
    // The orbit and the visitor's turn both swing the whole camera rig round
    // the Earth's centre, so the Earth keeps its place on the screen while it
    // shows another side.
    // The slow orbit sways over the DAY side instead of circling all the way
    // round. The composed view stands opposite the Moon, so near a new Moon it
    // looked straight at the night side and the Earth read as a black disc
    // (founder report, 2026-10-14). Swaying round the Sun's meridian, a little
    // towards the evening, keeps the lit Earth and its terminator in view at
    // every Moon phase; a drag (yaw) still reaches the night side and its lights.
    {
      const sunNow=earthMaterial.uniforms.sunDirection.value as THREE.Vector3;
      const azimuth=(v:THREE.Vector3)=>Math.atan2(v.x,v.z);
      const desired=azimuth(sunNow)+DAY_SIDE_OFFSET+DAY_SIDE_SWAY*Math.sin(orbit);
      const q=new THREE.Quaternion().setFromAxisAngle(POLE,desired-azimuth(position));
      position.applyQuaternion(q); target.applyQuaternion(q); up.applyQuaternion(q);
    }
    if(yaw!==0||pitch!==0) {
      const right=target.clone().sub(position).normalize().cross(up).normalize();
      const q=new THREE.Quaternion().setFromAxisAngle(up,yaw).multiply(new THREE.Quaternion().setFromAxisAngle(right,pitch));
      position.applyQuaternion(q); target.applyQuaternion(q); up.applyQuaternion(q);
    }
    camera.position.copy(position); camera.up.copy(up); camera.lookAt(target);
    earthMaterial.uniforms.cameraAt.value.copy(camera.position);
    sky.position.copy(camera.position);
    if(shift!==0)camera.setViewOffset(width,height,-shift*width*0.5,0,width,height); else camera.clearViewOffset();
  };

  const sunMaterial=sun.material as THREE.SpriteMaterial;
  const milkyUniforms=(milkyWay.material as THREE.ShaderMaterial).uniforms;
  // How much of the real sky shows: all of it, except while the origin hands
  // over to it - and none of it before its textures arrive, since a sky
  // without them would be a black Earth among no stars.
  const showSky=(amount:number)=>{
    const shown=loaded?amount:0;
    starMaterial.uniforms.fade.value=shown; milkyUniforms.strength.value=1.6*shown; sunMaterial.opacity=shown;
    earthMaterial.uniforms.fade.value=shown; moonMaterial.opacity=shown; marsMaterial.opacity=shown;
    earth.visible=halo.visible=moon.visible=mars.visible=shown>0.002;
  };

  const render=()=>{
    if(disposed||lost)return false;
    const started=performance.now();
    try {
      // Three silently skips render() while its context is lost. That is not
      // a successful frame, even if no exception was thrown.
      if(renderer.getContext().isContextLost()) {onLost();return false;}
      if(started-lastSky>10_000){updateSky(Date.now()+timeOffset);lastSky=started;}
      const opening=originState(originAt);
      showSky(opening.sky);place();
      renderer.render(scene,camera);
      // The origin is drawn over the sky with its own camera, adding light.
      if(origin&&opening.visible>0) {
        origin.update(originAt,opening,width,height,pixelRatio);
        renderer.autoClear=false;renderer.render(origin.scene,origin.camera);renderer.autoClear=true;
      }
      if(lost||renderer.getContext().isContextLost()) {onLost();return false;}
      renderMs+=performance.now()-started;frames++;
      reportReady(loaded||Boolean(origin&&opening.visible>0));
      return true;
    } catch {
      renderer.autoClear=true;
      onLost();return false;
    }
  };

  const adapt=(delta:number)=>{
    // If the device cannot hold the frame rate, give up resolution rather
    // than smoothness; the reverse is never done automatically.
    slowFrames.push(delta>22?1:0); if(slowFrames.length>90)slowFrames.shift();
    if(slowFrames.length===90&&slowFrames.reduce((a,b)=>a+b,0)>18&&pixelRatio>1) {
      pixelRatio=Math.max(1,pixelRatio-0.25); renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width,height,false); starMaterial.uniforms.pixelScale.value=pixelRatio*Math.min(1.25,height/900);
      slowFrames.length=0;
    }
  };

  const wrap=(angle:number)=>angle-Math.PI*2*Math.round(angle/(Math.PI*2));
  const clampPitch=(angle:number)=>Math.max(-PITCH_LIMIT,Math.min(PITCH_LIMIT,angle));
  // The orbit carries on; a drag adds to it and coasts to a stop. Left alone
  // for a while, only the tilt eases back - sideways, the orbit has long since
  // moved on from any "composed" view, and pulling back would fight it.
  const coast=(dt:number)=>{
    if(holding)return;
    orbit=wrap(orbit-ORBIT_SPEED*dt);
    if(spinYaw!==0||spinPitch!==0) {
      yaw+=spinYaw*dt; pitch=clampPitch(pitch+spinPitch*dt);
      const k=Math.exp(-dt*2.4); spinYaw*=k; spinPitch*=k;
      if(Math.abs(spinYaw)+Math.abs(spinPitch)<0.01){spinYaw=0;spinPitch=0;}
    } else if(pitch!==0&&performance.now()-lastTouch>RETURN_AFTER_MS) {
      pitch*=Math.exp(-dt*1.1); if(Math.abs(pitch)<1e-4)pitch=0;
    }
  };

  // A phone showing nothing but the slow orbit draws thirty frames a second,
  // not sixty: at three degrees a second the difference cannot be seen, and the
  // battery can tell. The opening, the approach and a drag always get sixty.
  const calm=()=>!holding&&spinYaw===0&&spinPitch===0&&!(originAt<ORIGIN.diveEnd)&&approach>=1&&Math.min(width,height)<700;
  const tick=(now:number)=>{
    frame=0; if(!active||disposed||lost||document.hidden)return;
    if(lastFrame&&calm()&&now-lastFrame<30){frame=requestAnimationFrame(tick);return;}
    if(lastFrame){if(!calm())adapt(now-lastFrame);coast(Math.min(0.1,(now-lastFrame)/1000));} lastFrame=now;
    if(render())frame=requestAnimationFrame(tick);
  };
  const start=()=>{if(active&&!disposed&&!lost&&!frame&&!document.hidden){lastFrame=0;frame=requestAnimationFrame(tick);}};
  const onVisibility=()=>{cancelAnimationFrame(frame);frame=0;start();};
  document.addEventListener("visibilitychange",onVisibility);
  const onLost=(event?:Event)=>{event?.preventDefault();lost=true;cancelAnimationFrame(frame);frame=0;reportReady(false);};
  // Three registers its own restore handler when the renderer is constructed,
  // before this one: it rebuilds GL resources before we attempt a recovery draw.
  const onRestored=()=>{
    if(disposed)return;
    lost=false;lastFrame=0;lastSky=-Infinity;
    if(render())start();
  };
  canvas.addEventListener("webglcontextlost",onLost);
  canvas.addEventListener("webglcontextrestored",onRestored);
  const syncActive=()=>{
    const next=requestedActive&&!reducedMotion;
    if(next===active&&(!next||frame))return;
    active=next;cancelAnimationFrame(frame);frame=0;start();if(!active)render();
  };

  const texturing={flip:true,anisotropy};
  const ready=(async()=>{
    const [day,night,moonMap,marsMap,milky,starFile]=await Promise.all([
      loadTexture("/brand/earth-blue-marble.webp",renderer,texturing,controller.signal),
      loadTexture("/sky/earth-night-4k.webp",renderer,texturing,controller.signal),
      loadTexture("/sky/moon-1k.webp",renderer,texturing,controller.signal),
      loadTexture("/sky/mars-1k.webp",renderer,texturing,controller.signal),
      loadTexture("/sky/milky-way-2k.webp",renderer,{flip:false,anisotropy:1},controller.signal),
      fetch("/sky/stars.bin",{signal:controller.signal}).then(r=>{if(!r.ok)throw new Error("stars");return r.arrayBuffer();}),
    ]);
    if(disposed)return;
    earthMaterial.uniforms.dayMap.value=day; earthMaterial.uniforms.nightMap.value=night;
    earthMaterial.uniforms.nightReady.value=1;
    moonMaterial.map=moonMap; moonMaterial.color.set(0xffffff); moonMaterial.needsUpdate=true;
    marsMaterial.map=marsMap; marsMaterial.color.set(0xffffff); marsMaterial.needsUpdate=true;
    milkyUniforms.map.value=milky;
    const field=decodeStars(starFile);
    starGeometry.setAttribute("position",new THREE.BufferAttribute(field.directions.map(v=>v*SKY_RADIUS*0.9),3));
    starGeometry.setAttribute("color",new THREE.BufferAttribute(field.colors,3));
    starGeometry.setAttribute("size",new THREE.BufferAttribute(field.sizes,1));
    if(!lost)for(const t of [day,night,moonMap,marsMap,milky])renderer.initTexture(t);
    loaded=true; lastSky=-Infinity; render();
    // Then sharpen the day side to 4K in the background; only the upload,
    // about 17 ms, touches the main thread. Only where it can show: a globe
    // under ~1200 device pixels across (every phone) gains nothing from 4K
    // but would download 2 MB more, and never on a data-saver connection.
    const saveData=(globalThis.navigator as {connection?:{saveData?:boolean}}|undefined)?.connection?.saveData===true;
    const width=globalThis.innerWidth;
    if(saveData||(typeof width==="number"&&Math.min(width*0.94,1120)*(globalThis.devicePixelRatio||1)<1200))return;
    void loadTexture("/sky/earth-day-4k.webp",renderer,texturing,controller.signal).then(sharp=>{
      if(disposed){sharp.dispose();return;}
      if(!lost)renderer.initTexture(sharp); earthMaterial.uniforms.dayMap.value=sharp; day.dispose(); render();
    }).catch(()=>{});
  })().catch(error=>{
    // Leaving the page while textures are still arriving aborts their
    // downloads; that is the normal end of a scene, not a failure. Anything
    // else is a real failure and keeps the static globe in place.
    if(disposed)return;
    throw error;
  });
  // The broker listens to ready, but a scene disposed before anyone does must
  // not surface its abort as an unhandled rejection.
  ready.catch(()=>{});

  return {
    canvas,ready,isReady:()=>readyToShow,
    setSize(w,h){
      if(disposed||w<1||h<1)return; width=w; height=h;
      pixelRatio=Math.min(devicePixelRatio||1,w*h>2_000_000?1.5:2);
      renderer.setPixelRatio(pixelRatio); renderer.setSize(w,h,false);
      camera.aspect=w/h; camera.updateProjectionMatrix();
      starMaterial.uniforms.pixelScale.value=pixelRatio*Math.min(1.25,h/900);
      lastSky=-Infinity; render();
    },
    setApproach(value){if(value===approach)return;approach=value;if(!active)render();},
    setShift(value){if(value===shift)return;shift=value;lastSky=-Infinity;if(!active)render();},
    setCentre(value){if(value===centre)return;centre=value;lastSky=-Infinity;if(!active)render();},
    setOrigin(seconds){
      const at=Number.isFinite(seconds)?seconds:Infinity;
      if(at===originAt)return;
      originAt=at;
      // Built when the opening starts and released the moment it is over.
      // A phone-sized screen gets a third of the particles: the same picture,
      // since each covers more of a small screen, for far less work.
      if(at<ORIGIN.diveEnd)origin??=createOrigin(Math.min(width,height)<700?{particles:22000,streaks:150}:{particles:60000,streaks:260});
      else if(origin){origin.dispose();origin=undefined;}
      if(!active)render();
    },
    // Called on every change a host makes; only a real change restarts the loop,
    // or the arrival, which updates every frame, would reset it every frame.
    setActive(value){requestedActive=value;syncActive();},
    setReducedMotion(value){
      if(value===reducedMotion)return;
      reducedMotion=value;
      if(value){spinYaw=0;spinPitch=0;}
      syncActive();
    },
    grab(){holding=true; spinYaw=0; spinPitch=0; lastMove=lastTouch=performance.now();},
    turn(dx,dy){
      if(disposed||!holding)return;
      // About a radian for a drag across 40% of the screen's short side, so
      // the surface under the finger roughly keeps up with it.
      const perRadian=Math.max(120,Math.min(width,height)*0.4);
      const dYaw=-dx/perRadian, dPitch=-dy/perRadian, now=performance.now();
      const dt=Math.max(0.008,(now-lastMove)/1000);
      // The speed it will be let go at, smoothed over the last few moves.
      spinYaw=spinYaw*0.4+dYaw/dt*0.6; spinPitch=spinPitch*0.4+dPitch/dt*0.6;
      yaw+=dYaw; pitch=clampPitch(pitch+dPitch);
      lastMove=lastTouch=now;
      if(!active)render();
    },
    release(){
      if(!holding)return;
      holding=false; lastTouch=performance.now();
      // Held still before letting go is not a throw. And without the frame
      // loop - paused, or reduced motion - nothing coasts or comes back: the
      // view stays exactly where it was put.
      if(lastTouch-lastMove>90||!active){spinYaw=0;spinPitch=0;}
      const cap=6; spinYaw=Math.max(-cap,Math.min(cap,spinYaw)); spinPitch=Math.max(-cap,Math.min(cap,spinPitch));
    },
    resetTurn(){yaw=0; pitch=0; spinYaw=0; spinPitch=0; holding=false; if(!active)render();},
    stats:()=>({frames,renderMs,pixelRatio}),
    earth(){ return sphereOutline(camera,width,height,new THREE.Vector3(0,0,0),EARTH_RADIUS); },
    moon(){ return sphereOutline(camera,width,height,moon.getWorldPosition(new THREE.Vector3()),MOON_RADIUS); },
    positions(){
      const out={} as Record<"moon"|"mars"|"sun",{x:number;y:number;visible:boolean}>;
      const earthCentre=new THREE.Vector3();
      for(const [name,object] of [["moon",moon],["mars",mars],["sun",sun]] as const) {
        const world=object.getWorldPosition(new THREE.Vector3());
        const ndc=world.clone().project(camera);
        // Hidden if the Earth sits between the camera and the body.
        const toBody=world.clone().sub(camera.position), toEarth=earthCentre.clone().sub(camera.position);
        const along=toEarth.dot(toBody.clone().normalize());
        const miss=toEarth.clone().sub(toBody.clone().normalize().multiplyScalar(along)).length();
        const behindEarth=along>0&&along<toBody.length()&&miss<1;
        const inFront=ndc.z<1&&ndc.z>-1;
        out[name]={x:(ndc.x+1)/2*width,y:(1-ndc.y)/2*height,
          visible:inFront&&!behindEarth&&Math.abs(ndc.x)<=1&&Math.abs(ndc.y)<=1};
      }
      return out;
    },
    benchmark(count){
      const gl=renderer.getContext(), times:number[]=[];
      for(let i=0;i<count;i++){const t=performance.now();render();gl.finish();times.push(performance.now()-t);}
      times.sort((a,b)=>a-b);
      const at=(q:number)=>+times[Math.min(times.length-1,Math.floor(q*times.length))].toFixed(2);
      return {medianMs:at(0.5),p95Ms:at(0.95),maxMs:at(1),pixels:canvas.width+"x"+canvas.height};
    },
    dispose(){
      if(disposed)return;
      disposed=true;reportReady(false);controller.abort(); cancelAnimationFrame(frame); origin?.dispose(); origin=undefined;
      document.removeEventListener("visibilitychange",onVisibility); canvas.removeEventListener("webglcontextlost",onLost);
      canvas.removeEventListener("webglcontextrestored",onRestored);
      scene.traverse(object=>{const mesh=object as THREE.Mesh;mesh.geometry?.dispose();
        const material=mesh.material as THREE.Material|undefined;material?.dispose();});
      for(const t of [earthMaterial.uniforms.dayMap.value,earthMaterial.uniforms.nightMap.value,moonMaterial.map,marsMaterial.map,
        (milkyWay.material as THREE.ShaderMaterial).uniforms.map.value,glareTexture])(t as THREE.Texture|null)?.dispose();
      renderer.dispose(); canvas.remove();
    },
  };
}
