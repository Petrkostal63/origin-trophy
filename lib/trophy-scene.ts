import * as THREE from "three";

/** Lazy, pointer-driven rendering. No idle render loop or device sensor permission. */
export function mountTrophy(host: HTMLElement, onLost: () => void) {
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" }); }
  catch { return undefined; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x0a0a0c, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .95;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, .1, 40);
  camera.position.set(0, .45, 7.6);
  camera.lookAt(0, .05, 0);
  // A dark photographic studio with narrow light panels, generated locally.
  const environment = new THREE.Scene();
  environment.background = new THREE.Color(0x0b0f18);
  const panelGeometry = new THREE.PlaneGeometry(1, 1);
  const panelMaterials: THREE.MeshBasicMaterial[] = [];
  const panel = (color: number, x: number, y: number, z: number, width: number, height: number) => {
    const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    panelMaterials.push(material);
    const light = new THREE.Mesh(panelGeometry, material);
    light.position.set(x, y, z); light.scale.set(width, height, 1); light.lookAt(0, 0, 0); environment.add(light);
  };
  panel(0xe4eeff, -3, 1, 3, 1.2, 5);
  panel(0x8298c1, 3, 1, -2, .65, 5);
  panel(0xe0c99b, 1, 4, 1, 4, 1.4);
  panel(0xd0d8e8, 0, -1, -4, 1, 4);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environmentMap = pmrem.fromScene(environment, .04);
  scene.environment = environmentMap.texture;
  panelGeometry.dispose(); panelMaterials.forEach(material => material.dispose()); pmrem.dispose();
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xc7d6eb, metalness: 0, roughness: .055, transmission: 1,
    thickness: .7, ior: 1.48, clearcoat: 1, clearcoatRoughness: .08,
    transparent: true, opacity: .42, depthWrite: false,
  });
  const gold = new THREE.MeshStandardMaterial({ color: 0xdac38c, metalness: .92, roughness: .23 });
  const black = new THREE.MeshStandardMaterial({ color: 0x17191f, metalness: .75, roughness: .24 });
  const sculpture = new THREE.Group();
  sculpture.rotation.set(.04, -.24, -.08);
  scene.add(sculpture);
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, y: number) => {
    const result = new THREE.Mesh(geometry, material);
    result.position.y = y; sculpture.add(result); return result;
  };
  const crystal = mesh(new THREE.OctahedronGeometry(1, 0), glass, .25);
  crystal.scale.set(.57, 1.65, .57);
  crystal.rotation.y = Math.PI / 4;
  const ring = mesh(new THREE.TorusGeometry(.91, .135, 12, 80), glass, .34);
  ring.rotation.set(.14, -.45, -.2);
  const rim = mesh(new THREE.TorusGeometry(1.064, .018, 8, 80), gold, .34);
  rim.rotation.copy(ring.rotation);
  mesh(new THREE.CylinderGeometry(.072, .085, .9, 20), gold, -1.13);
  mesh(new THREE.CylinderGeometry(.9, 1, .24, 8), black, -1.63).rotation.y = Math.PI / 8;
  mesh(new THREE.CylinderGeometry(.91, .91, .024, 8), gold, -1.51).rotation.y = Math.PI / 8;
  mesh(new THREE.CylinderGeometry(1, 1, .022, 8), gold, -1.76).rotation.y = Math.PI / 8;
  scene.add(new THREE.HemisphereLight(0xf1f5ff, 0x272128, .35));
  const light = new THREE.DirectionalLight(0xffe3a6, 1.2);
  light.position.set(3, 4, 4); scene.add(light);
  const cool = new THREE.DirectionalLight(0xc6d8ff, .9);
  cool.position.set(-4, 2, 1); scene.add(cool);
  host.appendChild(renderer.domElement);
  let frame = 0, active = true, disposed = false;
  let targetX = .04, targetY = -.24;
  const paint = () => {
    frame = 0;
    if (!active || disposed || document.hidden) return;
    sculpture.rotation.x += (targetX - sculpture.rotation.x) * .11;
    sculpture.rotation.y += (targetY - sculpture.rotation.y) * .11;
    renderer.render(scene, camera);
    if (Math.abs(targetX - sculpture.rotation.x) + Math.abs(targetY - sculpture.rotation.y) > .001)
      frame = requestAnimationFrame(paint);
  };
  const requestPaint = () => { if (!frame && active && !disposed && !document.hidden) frame = requestAnimationFrame(paint); };
  const resize = new ResizeObserver(() => {
    const width = host.clientWidth, height = host.clientHeight;
    if (!width || !height || disposed) return;
    renderer.setSize(width, height);
    camera.aspect = width / height; camera.updateProjectionMatrix(); requestPaint();
  });
  resize.observe(host);
  const move = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" && !event.buttons) return;
    const box = host.getBoundingClientRect();
    targetY = -.24 + (event.clientX - box.left - box.width / 2) / box.width * .7;
    targetX = .04 + (event.clientY - box.top - box.height / 2) / box.height * .3;
    requestPaint();
  };
  const reset = () => { targetX = .04; targetY = -.24; requestPaint(); };
  const visibility = () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; } else requestPaint();
  };
  const lost = (event: Event) => { event.preventDefault(); active = false; cancelAnimationFrame(frame); frame = 0; onLost(); };
  host.addEventListener("pointermove", move); host.addEventListener("pointerleave", reset);
  document.addEventListener("visibilitychange", visibility);
  renderer.domElement.addEventListener("webglcontextlost", lost);
  requestPaint();
  return {
    setActive(value: boolean) {
      active = value;
      if (value) requestPaint(); else { cancelAnimationFrame(frame); frame = 0; }
    },
    dispose() {
      disposed = true; cancelAnimationFrame(frame); resize.disconnect();
      host.removeEventListener("pointermove", move); host.removeEventListener("pointerleave", reset);
      document.removeEventListener("visibilitychange", visibility);
      renderer.domElement.removeEventListener("webglcontextlost", lost);
      sculpture.traverse(object => { if (object instanceof THREE.Mesh) object.geometry.dispose(); });
      glass.dispose(); gold.dispose(); black.dispose(); environmentMap.dispose();
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}

