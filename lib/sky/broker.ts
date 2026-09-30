import type { SkyScene } from "./scene.ts";

/**
 * One sky per page.
 *
 * The arrival and the homepage hero each want the planet, and they used to
 * build two renderers with two sets of textures, both running at once (two
 * canvases were found live on the page). Now each place that shows the sky is a
 * host, and the single scene's canvas lives in whichever host ranks highest -
 * the arrival while it is open, the hero after. Moving a canvas between
 * elements keeps its WebGL context, so when the arrival ends nothing is
 * decoded or uploaded again; the same canvas simply moves.
 */

export type Host={
  element:HTMLElement;
  /** Higher wins. The arrival outranks the hero. */
  priority:number;
  visible:boolean;
  paused:boolean;
  approach:number;
  shift:number;
  /** Stand the Earth in the middle of a tall screen. */
  centre:boolean;
  /**
   * Seconds into the arrival's opening, or Infinity for none. A host with an
   * opening is ready as soon as the scene exists: the opening needs no
   * textures, and waiting for them would miss the bang.
   */
  origin:number;
  onReady(ready:boolean):void;
};

let scene:SkyScene|undefined;
let loading:Promise<SkyScene|undefined>|undefined;
let owner:Host|undefined;
const hosts=new Set<Host>();
let resizer:ResizeObserver|undefined;

const reducedMotion=()=>typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;

function choose() {
  if(!scene)return;
  let best:Host|undefined;
  for(const host of hosts)if(!best||host.priority>best.priority)best=host;
  const fresh=best!==owner;
  if(fresh) {
    owner?.onReady(false);
    owner=best;
    resizer?.disconnect();
    // A turn given to the arrival's Earth is not carried into the hero's.
    scene.resetTurn();
    if(owner) {
      owner.element.appendChild(scene.canvas);
      resizer=new ResizeObserver(()=>{if(owner)scene?.setSize(owner.element.clientWidth,owner.element.clientHeight);});
      resizer.observe(owner.element);
      scene.setSize(owner.element.clientWidth,owner.element.clientHeight);
      void scene.ready.then(()=>owner?.onReady(true),()=>owner?.onReady(false));
    }
  }
  if(owner) {
    scene.setApproach(owner.approach); scene.setShift(owner.shift); scene.setCentre(owner.centre);
    scene.setOrigin(owner.origin); scene.setActive(owner.visible&&!owner.paused);
    // An opening needs no textures, so its host is ready once it has drawn a
    // first frame - which compiled its shaders. The arrival's clock starts
    // after that pause, never during the bang.
    if(fresh&&Number.isFinite(owner.origin))owner.onReady(true);
  }
}

/**
 * Bumped whenever the last host leaves. A scene still loading from an earlier
 * generation is abandoned instead of created, so React's development
 * double-mount (attach, detach, attach) cannot leave two scenes behind.
 */
let generation=0;

function ensureScene():Promise<SkyScene|undefined> {
  if(!loading) {
    const mine=generation;
    loading=import("./scene.ts").then(({createSkyScene})=>{
      if(mine!==generation||hosts.size===0)return undefined;
      scene=createSkyScene({reducedMotion:reducedMotion()});
      // Measurement handle, only when asked for with ?skydebug.
      if(scene&&typeof location==="object"&&new URLSearchParams(location.search).has("skydebug"))
        (window as unknown as {__originSky?:SkyScene}).__originSky=scene;
      return scene;
    },()=>undefined);
  }
  return loading;
}

/** Register a place that shows the sky. Returns a function that removes it. */
export function attach(host:Host):()=>void {
  hosts.add(host);
  void ensureScene().then(created=>{
    if(!hosts.has(host))return;
    if(!created){host.onReady(false);return;}
    choose();
  });
  return ()=>{
    hosts.delete(host);
    if(owner===host){owner=undefined;resizer?.disconnect();}
    if(hosts.size===0) {
      generation++;
      scene?.dispose(); scene=undefined; loading=undefined; resizer?.disconnect(); resizer=undefined;
    } else choose();
  };
}

/** A host changed something - visibility, pause, approach or placement. */
export function update(host:Host) { if(host===owner||!owner)choose(); }

/**
 * The visitor's hand on the view. Only the host holding the canvas can turn
 * it; a drag on any other is ignored rather than turning a sky it cannot show.
 */
export function grab(host:Host) { if(host===owner)scene?.grab(); }
export function turn(host:Host,dx:number,dy:number) { if(host===owner)scene?.turn(dx,dy); }
export function release(host:Host) { if(host===owner)scene?.release(); }

/** For measurement from the browser console; never used by the page itself. */
export const debugStats=()=>scene?.stats();
