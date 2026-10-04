import {test} from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {build} from "esbuild";
import {writeFileSync,unlinkSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import type {SkyScene} from "../lib/sky/scene.ts";
import type {Host} from "../lib/sky/broker.ts";
import {createSkyScene} from "../lib/sky/scene.ts";
import {createArrivalClock} from "../lib/arrival-clock.ts";
import {arrivalFrame,arrivalApproach,ARRIVAL_DURATION_MS} from "../lib/arrival-timeline.ts";

class Frames {
  now=100;next=1;pending=new Map<number,(now:number)=>void>();
  request=(callback:(now:number)=>void)=>{const id=this.next++;this.pending.set(id,callback);return id;};
  cancel=(id:number)=>{this.pending.delete(id);};
  step(ms=16) {this.now+=ms;const callbacks=[...this.pending.values()];this.pending.clear();for(const callback of callbacks)callback(this.now);}
}
class Canvas extends EventTarget {
  width=1;height=1;attributes=new Map<string,string>();
  setAttribute(name:string,value:string){this.attributes.set(name,value);}
  remove(){}
  getContext(){return {fillStyle:"",fillRect(){},createRadialGradient(){return {addColorStop(){}};}};}
}
class Renderer {
  domElement=new Canvas();autoClear=true;capabilities={getMaxAnisotropy:()=>8};
  calls=0;lost=false;fail=false;camera:number[]=[];
  setClearColor(){}setPixelRatio(){}setSize(){}initTexture(){}dispose(){}
  getContext(){return {isContextLost:()=>this.lost,finish(){}};}
  render(_scene:THREE.Scene,camera:THREE.PerspectiveCamera){
    if(this.fail)throw new Error("simulated recovery draw failure");
    this.calls++;this.camera=camera.position.toArray();
  }
  loss(){this.lost=true;this.domElement.dispatchEvent(new Event("webglcontextlost",{cancelable:true}));}
  restore(){this.lost=false;this.domElement.dispatchEvent(new Event("webglcontextrestored"));}
}
class Media extends EventTarget {
  matches:boolean;
  constructor(matches:boolean){super();this.matches=matches;}
  set(matches:boolean){this.matches=matches;this.dispatchEvent(new Event("change"));}
}
class ElementNode {
  clientWidth=900;clientHeight=700;children:unknown[]=[];
  appendChild(child:unknown){this.children.push(child);}
  focus(){}
}
function environment() {
  const frames=new Frames(),motion=new Media(false),wide=new Media(true);
  const doc=Object.assign(new EventTarget(),{hidden:false,activeElement:null,body:{},createElement:()=>new Canvas()});
  let timer=1;const timers=new Map<number,()=>void>();
  const replacements:Record<string,unknown>={
    document:doc,window:{setTimeout:(callback:()=>void)=>{const id=timer++;timers.set(id,callback);return id;}},
    clearTimeout:(id:number)=>{timers.delete(id);},
    performance:{now:()=>frames.now},devicePixelRatio:1,
    requestAnimationFrame:frames.request,cancelAnimationFrame:frames.cancel,
    matchMedia:(query:string)=>query.includes("reduced-motion")?motion:wide,
    IntersectionObserver:class {callback:(entries:{isIntersecting:boolean}[])=>void;constructor(callback:(entries:{isIntersecting:boolean}[])=>void){this.callback=callback;}observe(){this.callback([{isIntersecting:true}]);}disconnect(){}},
    ResizeObserver:class {observe(){}disconnect(){}},
    createImageBitmap:async()=>({width:2,height:2,close(){}}),
    fetch:async(input:string)=>new Response(input.endsWith("stars.bin")?new Uint8Array([79,84,83,49,0,0,0,0]):new Uint8Array([1])),
  };
  const originals=new Map<string,PropertyDescriptor|undefined>();
  for(const [key,value] of Object.entries(replacements)){originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});}
  return {frames,motion,doc,timers,restore(){for(const [key,descriptor] of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}}};
}
const settle=async()=>{for(let i=0;i<15;i++)await Promise.resolve();};

test("arrival clock freezes count, camera approach and origin; resumes without catch-up and disposes queued frames",()=>{
  const frames=new Frames();let elapsed=0,updates=0,landings=0;
  const clock=createArrivalClock({requestFrame:frames.request,cancelFrame:frames.cancel,onTick:value=>{elapsed=value;updates++;},onFinish:()=>{landings++;}});
  clock.start();frames.step();frames.step(3200);
  const before={frame:arrivalFrame(elapsed),approach:arrivalApproach(elapsed),origin:elapsed/1000,updates};
  clock.setPaused(true);assert.equal(frames.pending.size,0);
  frames.step(20_000);
  assert.deepEqual({frame:arrivalFrame(elapsed),approach:arrivalApproach(elapsed),origin:elapsed/1000,updates},before);
  assert.equal(landings,0);
  clock.setPaused(false);frames.step();assert.equal(elapsed,3200);
  frames.step(100);assert.equal(elapsed,3300);
  frames.step(ARRIVAL_DURATION_MS);assert.equal(landings,1);assert.equal(frames.pending.size,0);
  clock.finish();clock.start();assert.equal(landings,1);
  clock.dispose();assert.equal(frames.pending.size,0);
});

test("pausing before the sky starts leaves no queued automatic update",()=>{
  const frames=new Frames();let updates=0;
  const clock=createArrivalClock({requestFrame:frames.request,cancelFrame:frames.cancel,onTick:()=>{updates++;},onFinish:()=>{}});
  clock.setPaused(true);clock.start();frames.step(9000);assert.equal(updates,0);
  clock.setPaused(false);frames.step();assert.equal(updates,1);
  const stale=[...frames.pending.values()][0];clock.dispose();stale(frames.now+50_000);
  assert.equal(updates,1);assert.equal(frames.pending.size,0);
});

test("live reduced motion stops actual scene RAF and camera orbit, preserves manual pause, and resumes without a camera jump",async(t)=>{
  t.mock.method(Date,"now",()=>1_700_000_000_000);
  const env=environment(),renderer=new Renderer();
  const scene=createSkyScene({reducedMotion:false},()=>renderer as unknown as THREE.WebGLRenderer)!;
  try {
    scene.setSize(900,700);await scene.ready;await settle();scene.setActive(true);
    for(let i=0;i<5;i++)env.frames.step();
    scene.setReducedMotion(true);const frozen=[...renderer.camera],calls=renderer.calls;
    for(let i=0;i<20;i++){env.frames.step(1000);scene.setApproach(1);scene.setShift(0);scene.setCentre(false);scene.setOrigin(Infinity);scene.setActive(true);}
    assert.equal(renderer.calls,calls);assert.deepEqual(renderer.camera,frozen);assert.equal(env.frames.pending.size,0);
    scene.setReducedMotion(false);env.frames.step();assert.deepEqual(renderer.camera,frozen);
    env.frames.step();assert.notDeepEqual(renderer.camera,frozen);
    scene.setActive(false);scene.setReducedMotion(true);scene.setReducedMotion(false);
    assert.equal(env.frames.pending.size,0);const paused=renderer.calls;env.frames.step(9000);assert.equal(renderer.calls,paused);
  } finally {scene.dispose();env.restore();}
});

test("context loss clears readiness and stops drawing; texture completion cannot hide fallback; only successful recovery restores it",async()=>{
  const env=environment(),renderer=new Renderer(),readiness:boolean[]=[];
  const scene=createSkyScene({reducedMotion:false,onReady:value=>readiness.push(value)},()=>renderer as unknown as THREE.WebGLRenderer)!;
  try {
    scene.setSize(900,700);assert.equal(scene.isReady(),false);
    scene.setOrigin(0.3);assert.equal(scene.isReady(),true);scene.setActive(true);env.frames.step();
    renderer.loss();assert.equal(scene.isReady(),false);assert.deepEqual(readiness,[true,false]);
    const before=renderer.calls;
    scene.setApproach(0.2);scene.setActive(true);env.frames.step(5000);await scene.ready;await settle();
    assert.equal(renderer.calls,before);assert.equal(scene.isReady(),false);assert.equal(env.frames.pending.size,0);
    renderer.fail=true;renderer.restore();assert.equal(scene.isReady(),false);assert.equal(env.frames.pending.size,0);
    renderer.fail=false;renderer.restore();assert.equal(scene.isReady(),true);assert.deepEqual(readiness,[true,false,true]);
    assert.ok(renderer.calls>before);assert.equal(env.frames.pending.size,1);
    scene.dispose();const disposed=renderer.calls;renderer.loss();renderer.restore();env.frames.step();
    assert.equal(renderer.calls,disposed);assert.equal(scene.isReady(),false);
  } finally {scene.dispose();env.restore();}
});

// Execute the actual component functions and effects without adding a DOM or
// React-test-renderer dependency. Only the hook scheduler and platform boundary
// are simulated; dependencies are compared and event handlers run at runtime.
type NodeView={type:unknown;props:Record<string,unknown>};
type Effect=()=>void|(()=>void);
type Slot={value?:unknown;deps?:unknown[];cleanup?:()=>void};
class Hooks {
  slots:Slot[]=[];cursor=0;effects:(()=>void)[]=[];dirty=true;tree!:NodeView;
  component:()=>NodeView;
  constructor(component:()=>NodeView){this.component=component;}
  useRef=(value:unknown)=>{const at=this.cursor++;return (this.slots[at]??={value:{current:value}}).value;};
  useState=(initial:unknown)=>{
    const at=this.cursor++,slot=this.slots[at]??={value:typeof initial==="function"?initial():initial};
    return [slot.value,(next:unknown)=>{const value=typeof next==="function"?next(slot.value):next;if(!Object.is(value,slot.value)){slot.value=value;this.dirty=true;}}];
  };
  useEffect=(effect:Effect,deps?:unknown[])=>{
    const at=this.cursor++,slot=this.slots[at]??={};
    if(!deps||!slot.deps||deps.some((value,i)=>!Object.is(value,slot.deps![i]))) {
      slot.deps=deps;this.effects.push(()=>{slot.cleanup?.();slot.cleanup=effect()??undefined;});
    }
  };
  useSyncExternalStore=(subscribe:(notify:()=>void)=>(()=>void),snapshot:()=>unknown)=>{
    this.useEffect(()=>subscribe(()=>{this.dirty=true;}),[subscribe]);return snapshot();
  };
  flush() {
    for(let attempts=0;this.dirty;attempts++) {
      assert.ok(attempts<30,"effects must settle");this.dirty=false;this.cursor=0;this.tree=this.component();
      const attachRefs=(node:unknown)=>{if(!node||typeof node!=="object"||!('props' in node))return;
        const view=node as NodeView;const ref=view.props.ref as {current:unknown}|undefined;
        if(typeof view.type==="string"&&ref&&!ref.current)ref.current=new ElementNode();
        const children=view.props.children;for(const child of Array.isArray(children)?children:[children])attachRefs(child);};
      attachRefs(this.tree);const effects=this.effects.splice(0);for(const effect of effects)effect();
    }
    return this.tree;
  }
  dispose(){for(const slot of this.slots)slot.cleanup?.();}
}
function find(tree:NodeView,predicate:(node:NodeView)=>boolean):NodeView|undefined {
  if(predicate(tree))return tree;
  const children=tree.props.children;
  for(const child of Array.isArray(children)?children:[children]) {
    if(child&&typeof child==="object"&&'props' in child){const found=find(child as NodeView,predicate);if(found)return found;}
  }
}

let bundleId=0;
async function components() {
  const result=await build({stdin:{contents:'export { ArrivalSequence } from "./components/arrival-sequence"; export { OrbitalPlanet } from "./components/orbital-planet";',resolveDir:process.cwd(),loader:"tsx"},
    bundle:true,write:false,format:"esm",platform:"node",target:"es2022",jsx:"automatic",external:["three"],tsconfig:"tsconfig.json",
    plugins:[{name:"lifecycle-boundaries",setup(build){
      build.onResolve({filter:/^react(?:\/jsx-runtime)?$/},args=>({path:args.path,namespace:"hooks"}));
      build.onLoad({filter:/.*/,namespace:"hooks"},args=>({contents:args.path==="react"?
        'export const useState=(...a)=>globalThis.__sceneHooks.useState(...a); export const useEffect=(...a)=>globalThis.__sceneHooks.useEffect(...a); export const useRef=(...a)=>globalThis.__sceneHooks.useRef(...a); export const useSyncExternalStore=(...a)=>globalThis.__sceneHooks.useSyncExternalStore(...a);':
        'export const jsx=(type,props)=>({type,props}); export const jsxs=jsx;'}));
      build.onResolve({filter:/lib\/sky\/broker$/},()=>({path:"broker",namespace:"broker"}));
      build.onLoad({filter:/.*/,namespace:"broker"},()=>({contents:
        'export const attach=h=>{globalThis.__sceneHost=h; h.onReady(true);return ()=>h.onReady(false);}; export const update=()=>{}; export const grab=()=>{};export const turn=()=>{};export const release=()=>{};'}));
    }}]});
  const file=resolve(`.scene-lifecycle-${process.pid}-${bundleId++}.mjs`);writeFileSync(file,result.outputFiles[0].text);
  const exports=await import(pathToFileURL(file).href);
  return {exports,cleanup(){unlinkSync(file);}};
}
const fixtures=globalThis as unknown as {__sceneHooks?:Hooks;__sceneHost?:{paused:boolean;reducedMotion:boolean;onReady:(ready:boolean)=>void};__brokerFactory?:(options:{onReady:(ready:boolean)=>void})=>SkyScene};

test("ArrivalSequence's child pause event freezes all actual parent state until resume",async()=>{
  const env=environment(),bundle=await components();
  const copy={locale:"en",imagine:"Imagine",people:"People",one:"One",invitation:"Enter",proceed:"Proceed",skip:"Skip",pause:"Pause",resume:"Resume",disclosure:"Art",sound:"Sound",unavailable:"Unavailable"};
  const hooks=new Hooks(()=>bundle.exports.ArrivalSequence({copy,onProceed:()=>{}}));fixtures.__sceneHooks=hooks;
  const planet=()=>find(hooks.tree,node=>node.type===bundle.exports.OrbitalPlanet)!;
  try {
    hooks.flush();(planet().props.onLive as (value:boolean)=>void)(true);hooks.flush();
    env.frames.step();hooks.flush();env.frames.step(3200);hooks.flush();
    const frozen={approach:planet().props.approach,origin:planet().props.origin,className:hooks.tree.props.className};
    (planet().props.onPauseChange as (value:boolean)=>void)(true);hooks.flush();
    assert.equal(env.frames.pending.size,0);env.frames.step(30_000);hooks.flush();
    assert.equal(planet().props.approach,frozen.approach);assert.equal(planet().props.origin,frozen.origin);
    assert.match(hooks.tree.props.className as string,/arrival-countdown.*arrival-paused/);
    (planet().props.onPauseChange as (value:boolean)=>void)(false);hooks.flush();env.frames.step();hooks.flush();
    assert.equal(planet().props.origin,frozen.origin);env.frames.step(100);hooks.flush();
    assert.equal(planet().props.origin,3.3);
    env.motion.set(true);hooks.flush();assert.match(hooks.tree.props.className as string,/arrival-landed/);
    assert.equal(env.frames.pending.size,0);
  } finally {hooks.dispose();bundle.cleanup();delete fixtures.__sceneHooks;delete fixtures.__sceneHost;env.restore();}
});

test("OrbitalPlanet propagates live preference changes to its existing host and retains the user's paused state",async()=>{
  const env=environment(),bundle=await components(),pauses:boolean[]=[];
  const hooks=new Hooks(()=>bundle.exports.OrbitalPlanet({pause:"Pause",resume:"Resume",onPauseChange:(value:boolean)=>pauses.push(value)}));fixtures.__sceneHooks=hooks;
  const button=()=>find(hooks.tree,node=>node.type==="button");
  try {
    hooks.flush();assert.equal(fixtures.__sceneHost!.reducedMotion,false);assert.ok(button());
    (button()!.props.onClick as ()=>void)();hooks.flush();assert.equal(fixtures.__sceneHost!.paused,true);
    env.motion.set(true);hooks.flush();assert.equal(fixtures.__sceneHost!.reducedMotion,true);assert.equal(button(),undefined);
    env.motion.set(false);hooks.flush();assert.equal(fixtures.__sceneHost!.reducedMotion,false);
    assert.equal(fixtures.__sceneHost!.paused,true);assert.equal(button()!.props["aria-pressed"],true);
    (button()!.props.onClick as ()=>void)();hooks.flush();assert.equal(fixtures.__sceneHost!.paused,false);
    assert.deepEqual(pauses,[true,false]);
    fixtures.__sceneHost!.onReady(false);hooks.flush();assert.doesNotMatch(hooks.tree.props.className as string,/planet-ready/);
    assert.equal(button(),undefined);
  } finally {hooks.dispose();bundle.cleanup();delete fixtures.__sceneHooks;delete fixtures.__sceneHost;env.restore();}
});

test("broker does not revive readiness from a late texture promise after context loss or on owner handoff",async()=>{
  const env=environment();let drawn=false,notify:(ready:boolean)=>void=()=>{},resolveTextures:()=>void=()=>{};
  const ready=new Promise<void>(resolve=>{resolveTextures=resolve;});
  const fake:SkyScene={canvas:new Canvas() as unknown as HTMLCanvasElement,ready,isReady:()=>drawn,
    setSize(){},setApproach(){},setShift(){},setCentre(){},setOrigin(){},setActive(){},setReducedMotion(){},
    grab(){},turn(){},release(){},resetTurn(){},dispose(){},stats:()=>({frames:0,renderMs:0,pixelRatio:1}),
    benchmark:()=>({medianMs:0,p95Ms:0,maxMs:0,pixels:"1x1"}),positions:()=>({moon:{x:0,y:0,visible:false},mars:{x:0,y:0,visible:false},sun:{x:0,y:0,visible:false}}),earth:()=>({left:0,right:0,top:0,bottom:0}),moon:()=>({left:0,right:0,top:0,bottom:0})};
  fixtures.__brokerFactory=options=>{notify=options.onReady;return fake;};
  const result=await build({entryPoints:["lib/sky/broker.ts"],bundle:true,write:false,format:"esm",platform:"node",target:"es2022",
    plugins:[{name:"scene-boundary",setup(build){
      build.onResolve({filter:/scene\.ts$/},()=>({path:"scene",namespace:"test-scene"}));
      build.onLoad({filter:/.*/,namespace:"test-scene"},()=>({contents:'export const createSkyScene=options=>globalThis.__brokerFactory(options);'}));
    }}]});
  const file=resolve(".scene-broker-lifecycle-"+process.pid+".mjs");writeFileSync(file,result.outputFiles[0].text);
  const broker=await import(pathToFileURL(file).href);
  const firstReady:boolean[]=[],secondReady:boolean[]=[];
  const host=(priority:number,onReady:(ready:boolean)=>void):Host=>({element:new ElementNode() as unknown as HTMLElement,
    priority,visible:true,paused:false,reducedMotion:false,approach:1,shift:0,centre:false,origin:0,onReady});
  let detachFirst=()=>{},detachSecond=()=>{};
  try {
    const first=host(0,value=>firstReady.push(value));detachFirst=broker.attach(first);await settle();
    assert.equal(firstReady.at(-1),false,"constructing an opening is not proof of a successful draw");
    drawn=true;notify(true);assert.equal(firstReady.at(-1),true);
    drawn=false;notify(false);resolveTextures();await settle();
    assert.equal(firstReady.at(-1),false,"old ready promise must not conceal the fallback");
    const second=host(1,value=>secondReady.push(value));detachSecond=broker.attach(second);await settle();
    assert.equal(secondReady.at(-1),false,"a new owner also retains fallback while the context is lost");
    drawn=true;notify(true);assert.equal(secondReady.at(-1),true);assert.equal(firstReady.at(-1),false);
    detachSecond();assert.equal(firstReady.at(-1),true,"handoff uses current successfully drawn state");
    detachFirst();const count=firstReady.length;notify(true);assert.equal(firstReady.length,count,"retired generation cannot change readiness");
  } finally {detachSecond();detachFirst();delete fixtures.__brokerFactory;unlinkSync(file);env.restore();}
});
