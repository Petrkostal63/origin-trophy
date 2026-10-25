import * as THREE from "three";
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
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x0a0a0c,1);

  const scene=new THREE.Scene();
  scene.fog=new THREE.Fog(0x0a0a0c,7,15);
  const camera=new THREE.PerspectiveCamera(32,1,.1,50);

  const disposables:{dispose():void}[]=[];
  const keep=<T extends {dispose():void}>(item:T)=>{disposables.push(item);return item;};

  scene.add(new THREE.HemisphereLight(0x2a2620,0x050506,.6));
  const key=new THREE.SpotLight(0xfff0cf,0,18,Math.PI/7,.6,1.2);
  key.position.set(0,6,4);
  scene.add(key,key.target);
  const rim=new THREE.DirectionalLight(0xf2e5c9,.35);
  rim.position.set(-3,4,-5);
  scene.add(rim);

  const floor=new THREE.Mesh(keep(new THREE.PlaneGeometry(30,30)),
    keep(new THREE.MeshStandardMaterial({color:0x0c0c0f,metalness:.6,roughness:.35})));
  floor.rotation.x=-Math.PI/2;
  scene.add(floor);

  const box=keep(new THREE.BoxGeometry(WIDTH,1,DEPTH));
  const blocks=new Map<number,THREE.Mesh>();
  for(const rank of PODIUM_ORDER){
    const material=keep(new THREE.MeshStandardMaterial({color:TINT[rank],metalness:1,roughness:rank===1?.28:.36}));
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
      const distance=camera.aspect<1?9*.72/Math.max(.5,camera.aspect):9;
      camera.position.set(0,2.6,distance);
      camera.lookAt(0,1,0);
      camera.updateProjectionMatrix();
    },
    render(frame){
      for(const [rank,mesh] of blocks){
        const height=PODIUM_HEIGHT[rank];
        // Rising out of the floor: the block's top climbs from below to its height.
        mesh.position.y=height/2-height*(1-frame.rise[rank])-.02;
        (mesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x1a1408).multiplyScalar(frame.rise[rank]*.4);
      }
      const on=Math.max(0,1-Math.abs(frame.sweep));
      // Dim while rising, bright as the light passes, then a steady glow.
      const risen=Math.min(...PODIUM_ORDER.map(r=>frame.rise[r]));
      key.intensity=frame.sweep>=1?7:2+3*risen+12*on;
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
