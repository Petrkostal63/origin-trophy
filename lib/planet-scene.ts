import * as THREE from "three";
/** Stylised Earth from the repository's Natural Earth map. No activity/location pins. */
export function mountPlanet(host: HTMLElement, onLost: () => void) {
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ alpha:true, antialias:true, powerPreference:"low-power" }); }
  catch { return undefined; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 20);
  camera.position.z = 5.4;
  const geometry = new THREE.SphereGeometry(1.6, 64, 40);
  const surface = new THREE.MeshStandardMaterial({color:0xffffff, roughness:.72, metalness:.18});
  const earth = new THREE.Mesh(geometry, surface);
  earth.rotation.set(.12, -1.6, -.18); scene.add(earth);
  const rimMaterial = new THREE.ShaderMaterial({transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:"varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.0); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p;}",
    fragmentShader:"varying vec3 n; varying vec3 v; void main(){float r=pow(1.0-max(dot(normalize(n),normalize(v)),0.0),4.0); gl_FragColor=vec4(vec3(0.39,0.54,0.75),r*0.38);}"});
  const atmosphere = new THREE.Mesh(geometry, rimMaterial); atmosphere.scale.setScalar(1.018); scene.add(atmosphere);
  scene.add(new THREE.AmbientLight(0x8595b6, .6));
  const light = new THREE.DirectionalLight(0xd3dfff, 3.8); light.position.set(-3, 2, 4); scene.add(light);
  const cool = new THREE.DirectionalLight(0x4b72a8, 2); cool.position.set(3,-1,-2); scene.add(cool);
  host.appendChild(renderer.domElement);
  let disposed=false, lostContext=false, active=false, frame=0, last=0;
  let texture: THREE.CanvasTexture | undefined;
  const render=()=>{if(!disposed&&!lostContext)renderer.render(scene,camera);};
  const map = new Image();
  map.onload = () => {
    if(disposed)return;
    const canvas=document.createElement("canvas"); canvas.width=2048; canvas.height=1024;
    const context=canvas.getContext("2d"); if(!context)return;

    // Source viewBox 1080x450 covers +90 to -60 latitude. Keep Antarctic cap blank.
    context.drawImage(map,0,0,2048,2048*450/1080);
    // Recolour only geographic land and borders; never invent activity pins.
    const pixels=context.getImageData(0,0,2048,1024);
    for(let i=0;i<pixels.data.length;i+=4){
      const cover=pixels.data[i+3]/255,edge=Math.min(1,Math.max(0,(pixels.data[i]-17)/98));
      const x=(i/4)%2048,y=Math.floor(i/8192);
      const grain=(Math.sin(x*12.9898+y*78.233)*43758.5453)%1;
      const relief=4*Math.sin(x*.09)*Math.cos(y*.13)+2*grain;
      const land=[43+relief+92*edge,55+relief+70*edge,73+relief+30*edge],sea=[5,10,22];
      for(let channel=0;channel<3;channel++)pixels.data[i+channel]=sea[channel]*(1-cover)+land[channel]*cover;
      pixels.data[i+3]=255;
    }
    context.putImageData(pixels,0,0);
    texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
    surface.map=texture; surface.needsUpdate=true; render();
  };
  map.src="/brand/world-map.svg";
  const tick=(time:number)=>{
    frame=0; if(!active||disposed||document.hidden)return;
    if(time-last>=1000/30){earth.rotation.y+=Math.min(time-last,50)*.000035; last=time; render();}
    frame=requestAnimationFrame(tick);
  };
  const start=()=>{if(active&&!disposed&&!lostContext&&!document.hidden&&!frame){last=performance.now();frame=requestAnimationFrame(tick);}};
  const visibility=()=>{cancelAnimationFrame(frame);frame=0;start();};
  const resize=new ResizeObserver(()=>{
    if(disposed||!host.clientWidth||!host.clientHeight)return;
    renderer.setSize(host.clientWidth,host.clientHeight);camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix();render();
  }); resize.observe(host);
  const lost=(event:Event)=>{event.preventDefault();lostContext=true;active=false;cancelAnimationFrame(frame);frame=0;onLost();};
  document.addEventListener("visibilitychange",visibility);
  renderer.domElement.addEventListener("webglcontextlost",lost);
  return {
    setActive(value:boolean){active=value;cancelAnimationFrame(frame);frame=0;start();},
    dispose(){disposed=true;cancelAnimationFrame(frame);resize.disconnect();map.onload=null;
      document.removeEventListener("visibilitychange",visibility);renderer.domElement.removeEventListener("webglcontextlost",lost);
      geometry.dispose();surface.dispose();rimMaterial.dispose();texture?.dispose();renderer.dispose();renderer.domElement.remove();}
  };
}
