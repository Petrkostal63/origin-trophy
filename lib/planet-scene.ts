import * as THREE from "three";
/** Satellite-derived NASA Blue Marble composite. Decorative, not live weather/activity. */
export function mountPlanet(host: HTMLElement, onLost: () => void, onReady: () => void) {
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ alpha:true, antialias:true, powerPreference:"low-power" }); }
  catch { return undefined; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 20);
  camera.position.z = 5.4;
  const geometry = new THREE.SphereGeometry(1.6, 64, 40);
  const surface = new THREE.MeshStandardMaterial({color:0xffffff, roughness:1, metalness:0});
  const earth = new THREE.Mesh(geometry, surface);
  earth.rotation.set(.12, -1.6, -.18); scene.add(earth);
  const rimMaterial = new THREE.ShaderMaterial({transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:"varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.0); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p;}",
    fragmentShader:"varying vec3 n; varying vec3 v; void main(){float r=pow(1.0-max(dot(normalize(n),normalize(v)),0.0),4.0); gl_FragColor=vec4(vec3(0.39,0.54,0.75),r*0.38);}"});
  const atmosphere = new THREE.Mesh(geometry, rimMaterial); atmosphere.scale.setScalar(1.018); scene.add(atmosphere);
  scene.add(new THREE.AmbientLight(0xffffff, .85));
  const light = new THREE.DirectionalLight(0xffffff, 2.2); light.position.set(-3, 2, 4); scene.add(light);
  const cool = new THREE.DirectionalLight(0x86a6d8, .6); cool.position.set(3,-1,-2); scene.add(cool);
  host.appendChild(renderer.domElement);
  let disposed=false, lostContext=false, active=false, frame=0, last=0;
  let texture: THREE.Texture | undefined;
  const render=()=>{if(!disposed&&!lostContext)renderer.render(scene,camera);};
  const map = new Image();
  map.onload = () => {
    if(disposed||lostContext)return;
    texture=new THREE.Texture(map); texture.colorSpace=THREE.SRGBColorSpace;
    texture.needsUpdate=true; surface.map=texture; surface.needsUpdate=true;
    render(); onReady();
  };
  map.onerror = () => {
    if(disposed)return;
    lostContext=true; active=false; cancelAnimationFrame(frame); frame=0; onLost();
  };
  map.src="/brand/earth-blue-marble.webp";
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
    dispose(){disposed=true;cancelAnimationFrame(frame);resize.disconnect();map.onload=null;map.onerror=null;
      document.removeEventListener("visibilitychange",visibility);renderer.domElement.removeEventListener("webglcontextlost",lost);
      geometry.dispose();surface.dispose();rimMaterial.dispose();texture?.dispose();renderer.dispose();renderer.domElement.remove();}
  };
}
