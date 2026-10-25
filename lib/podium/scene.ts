import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { PODIUM_HEIGHT, PODIUM_ORDER, type PodiumFrame } from "./phases";

/**
 * Concept A's WebGL podium: three gold blocks on a dark polished floor, lit
 * by one warm key light that sweeps across them. No trophy, no cosmos - the
 * company look only: night, gold, restraint.
 *
 * Rendered on demand only (the caller calls render(frame) when the scroll
 * moves), so an idle page costs nothing. Pixel ratio is capped like the sky.
 */
export type PodiumScene={
  canvas:HTMLCanvasElement;
  resize(width:number,height:number):void;
  render(frame:PodiumFrame):void;
  dispose():void;
};

const WIDTH=1.6, DEPTH=1.6, GAP=.12;
/** Horizontal centre of each rank's block; second left, first middle, third right. */
const X:Record<number,number>={2:-(WIDTH+GAP),1:0,3:WIDTH+GAP};
const TINT:Record<number,number>={1:0xd9bd7e,2:0xb9a57d,3:0xa8865a};

export function createPodiumScene({light}:{light:boolean}):PodiumScene {
  const canvas=document.createElement("canvas");
  const renderer=new THREE.WebGLRenderer({canvas,antialias:!light,alpha:false,powerPreference:light?"low-power":"default"});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,light?1.25:1.75));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  // No tone mapping: the clear colour and fog then come out exactly as the
  // page background (#0a0a0c), so the stage has no visible box.
  renderer.toneMapping=THREE.NoToneMapping;
  renderer.setClearColor(0x0a0a0c,1);

  const scene=new THREE.Scene();
  scene.fog=new THREE.Fog(0x0a0a0c,12,22);
  const camera=new THREE.PerspectiveCamera(32,1,.1,50);

  const disposables:{dispose():void}[]=[];
  const keep=<T extends {dispose():void}>(item:T)=>{disposables.push(item);return item;};

  // A soft studio environment gives the metal something to reflect, so the
  // gold reads as gold rather than black; used for lighting only, never shown.
  const pmrem=keep(new THREE.PMREMGenerator(renderer));
  const room=new RoomEnvironment();
  scene.environment=keep(pmrem.fromScene(room,.04).texture);
  room.dispose();
  scene.environmentIntensity=.55;
  scene.add(new THREE.HemisphereLight(0xfff1d6,0x1a140c,1.1));
  const key=new THREE.SpotLight(0xfff0cf,0,30,Math.PI/5,1,0);
  key.position.set(0,6,4);
  scene.add(key,key.target);
  const rim=new THREE.DirectionalLight(0xf2e5c9,1.2);
  rim.position.set(-3,4,-5);
  scene.add(rim);

  // A round floor, darker than the page at its rim through fog: no edges.
  const floor=new THREE.Mesh(keep(new THREE.CircleGeometry(40,64)),
    keep(new THREE.MeshStandardMaterial({color:0x0a0a0c,metalness:0,roughness:.9,envMapIntensity:0})));
  floor.rotation.x=-Math.PI/2;
  scene.add(floor);

  const box=keep(new THREE.BoxGeometry(WIDTH,1,DEPTH));
  const blocks=new Map<number,THREE.Mesh>();
  for(const rank of PODIUM_ORDER){
    const material=keep(new THREE.MeshStandardMaterial({color:TINT[rank],metalness:.85,roughness:rank===1?.32:.4,emissive:0x2a1e08}));
    const mesh=new THREE.Mesh(box,material);
    mesh.scale.y=PODIUM_HEIGHT[rank];
    mesh.position.x=X[rank];
    scene.add(mesh);
    blocks.set(rank,mesh);
  }

  return {
    canvas,
    resize(width,height){
      renderer.setSize(width,height,false);
      camera.aspect=width/Math.max(1,height);
      // A narrow screen steps back so all three blocks stay in frame.
      // Fit all three blocks with margin: by height (about 3 units) and by
      // width (about 6 units), whichever needs the camera further back.
      const half=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
      const distance=Math.max(1.9/half,3.3/(half*camera.aspect));
      camera.position.set(0,1.05+distance*.18,distance);
      camera.lookAt(0,1.05,0);
      camera.updateProjectionMatrix();
    },
    render(frame){
      for(const [rank,mesh] of blocks){
        const height=PODIUM_HEIGHT[rank];
        // Rising out of the floor: the block's top climbs from below to its height.
        mesh.position.y=height/2-height*(1-frame.rise[rank])-.02;
      }
      const on=Math.max(0,1-Math.abs(frame.sweep));
      // Dim while rising, bright as the light passes, then a steady glow.
      const risen=Math.min(...PODIUM_ORDER.map(r=>frame.rise[r]));
      key.intensity=frame.sweep>=1?40:15+15*risen+50*on;
      key.position.x=frame.sweep*5;
      key.target.position.set(frame.sweep*2.4,1,0);
      renderer.render(scene,camera);
    },
    dispose(){
      for(const item of disposables)item.dispose();
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    },
  };
}
