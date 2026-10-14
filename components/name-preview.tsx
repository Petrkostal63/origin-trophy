"use client";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { SiteLink } from "@/components/site-link";
import { mapPoint } from "@/lib/country-centers";
import { previewInitials, setPreviewName, usePreviewName } from "@/lib/preview-name";
import { nameFace } from "@/lib/text-measure";

/**
 * Everywhere on a page that a company's name would one day stand, the name a
 * visitor types on the empty podium stands too, while they look: the next free
 * Founding Ten seat, the phone, the map, a bar that keeps it in view. Each of
 * these carries the preview tag right beside the name, and none of them exists
 * until the visitor has typed a name - see lib/preview-name.ts for where the
 * name lives (this tab's memory, nowhere else).
 *
 * The `...View` components take the name as a prop, so they render the same on
 * the server and in tests; the others read it from the page.
 */

export type VisitorCountry={code:string;name:string}|null;

const noSubscription=()=>()=>{};
const reducedMotion=()=>typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The Founding Ten seats: lit while open, dark once a confirmed founding entry
 * takes one. A previewed name takes the next open seat - the one a company
 * entering now would be next in line for - as initials, with the preview tag
 * and the whole name under the seats.
 * With every seat taken there is no next seat, and nothing is previewed.
 */
export function FoundingSeats(props:{limit:number;taken:number;tag:string;locale:string;holders?:readonly (string|null)[]}) {
  return <FoundingSeatsView {...props} name={usePreviewName()}/>;
}

export function FoundingSeatsView({limit,taken,tag,locale,name,holders=[]}:{limit:number;taken:number;tag:string;locale:string;name:string;
  /** The company in each taken seat, in seat order; null leaves a seat unnamed. */
  holders?:readonly (string|null)[]}) {
  const number=new Intl.NumberFormat(locale);
  const yours=name&&taken<limit?taken:-1;
  // The seat is too small for a readable tag in every language, so the seat
  // holds the initials and the tag stands under the seats with the whole name.
  return <><ol className="founding-hall-seats" aria-hidden="true">
    {Array.from({length:limit},(_,index)=>
      <li key={index} className={index<taken?"taken":index===yours?"yours":undefined} style={{"--i":index} as CSSProperties}>
        {index<taken&&holders[index]&&<b className="seat-initials" translate="no" data-face={nameFace(holders[index]!)}>{previewInitials(holders[index]!,locale)}</b>}
        {index===yours&&<b className="seat-initials" translate="no" data-face={nameFace(name)}>{previewInitials(name,locale)}</b>}
        <span>{number.format(index+1)}</span>
      </li>)}
  </ol>
  {yours>=0&&<p className="founding-hall-preview" aria-hidden="true"><span className="seat-tag">{tag}</span> <bdi translate="no" data-face={nameFace(name)}>{name}</bdi></p>}
  </>;
}

/**
 * The phone on the homepage shows the board with the previewed name on it,
 * the preview tag on the same row and no rank; without a name, whatever the
 * page put there (the empty board, honestly).
 */
export function PhonePreview({tag,children}:{tag:string;children:ReactNode}) {
  return <PhonePreviewView tag={tag} name={usePreviewName()}>{children}</PhonePreviewView>;
}

export function PhonePreviewView({tag,name,children}:{tag:string;name:string;children:ReactNode}) {
  if(!name)return <>{children}</>;
  return <div className="phone-preview" aria-hidden="true">
    <p className="phone-preview-row">
      <bdi className="phone-preview-name" translate="no" data-face={nameFace(name)}>{name}</bdi>
      <span className="phone-preview-tag">{tag}</span>
    </p>
  </div>;
}

/**
 * A gold pin over the visitor's country on the homepage map, with the name in
 * a small plate by it - only for a previewed name, and only where the country
 * is known and has a point on the map. The country comes from the request, for
 * that page view only (lib/i18n/visitor-country.ts). The plate is kept inside
 * the map at every width: placed by side and hemisphere, then nudged back in
 * by however far it would still stick out.
 */
export function MapPin({country,tag}:{country:VisitorCountry;tag:string}) {
  const name=usePreviewName();
  const label=useRef<HTMLSpanElement>(null);
  useLayoutEffect(()=>{
    const plate=label.current;
    const canvas=plate?.closest<HTMLElement>(".world-canvas");
    if(!plate||!canvas)return;
    const pin=plate.parentElement;
    // How far the plate sticks out above or below the map.
    const outside=()=>{ const frame=canvas.getBoundingClientRect(), box=plate.getBoundingClientRect();
      return Math.max(0,frame.top-box.top)+Math.max(0,box.bottom-frame.bottom); };
    const keepInside=()=>{
      plate.style.setProperty("--shift","0px");
      plate.style.maxWidth=`${Math.max(120,canvas.clientWidth-8)}px`;
      // Start from the hemisphere's side, and take the other side when it
      // keeps more of the plate on the map.
      pin?.style.removeProperty("--beam");
      pin?.toggleAttribute("data-below",pin.hasAttribute("data-north"));
      const here=outside();
      if(pin&&here>0){ pin.toggleAttribute("data-below"); if(outside()>=here)pin.toggleAttribute("data-below"); }
      // A map too short for beam and plate on either side: the beam gives way.
      const still=outside();
      if(pin&&still>0){
        const beam=parseFloat(getComputedStyle(pin).getPropertyValue("--beam"))||26;
        pin.style.setProperty("--beam",`${Math.max(6,Math.floor(beam-still-2))}px`);
      }
      const frame=canvas.getBoundingClientRect(), box=plate.getBoundingClientRect();
      const shift=box.left<frame.left+4?frame.left+4-box.left:box.right>frame.right-4?frame.right-4-box.right:0;
      plate.style.setProperty("--shift",`${Math.round(shift)}px`);
    };
    keepInside();
    if(typeof ResizeObserver!=="function")return;
    const observer=new ResizeObserver(keepInside);
    observer.observe(canvas);
    return ()=>observer.disconnect();
  },[name,country]);
  return <MapPinView country={country} tag={tag} name={name} labelRef={label}/>;
}

export function MapPinView({country,tag,name,labelRef}:{country:VisitorCountry;tag:string;name:string;labelRef?:RefObject<HTMLSpanElement|null>}) {
  const point=mapPoint(country?.code);
  if(!name||!country||!point)return null;
  // Pinned to its side near the map's edges, and under the pin in the
  // northern half, over it in the southern.
  const side=point.x<24?"start":point.x>76?"end":"center";
  return <div className="map-pin" data-side={side} data-below={point.y<50?"":undefined} data-north={point.y<50?"":undefined}
    style={{"--x":`${point.x.toFixed(2)}%`,"--y":`${point.y.toFixed(2)}%`} as CSSProperties}>
    <span className="map-pin-beam"/><span className="map-pin-dot"/>
    <span className="map-pin-label" ref={labelRef}>
      <bdi className="map-pin-name" translate="no" data-face={nameFace(name)}>{name}</bdi>
      {/* Only the country gives way on a narrow map; the tag stays whole. */}
      <span className="map-pin-sub"><span className="map-pin-country">{country.name}</span> · <small>{tag}</small></span>
    </span>
  </div>;
}

/**
 * Once a name is typed and its podium has scrolled out of view, a quiet bar
 * keeps it in sight with the way in, and a way to clear it - which hands the
 * keyboard back to the field. Hidden while the podium itself is in view; inert
 * whenever hidden.
 */
export function PreviewBar({stage,tag,clear,join,onClear}:{stage:RefObject<HTMLElement|null>;tag:string;clear:string;join:string;onClear:()=>void}) {
  const name=usePreviewName();
  const [away,setAway]=useState(false);
  // The bar lives in document.body, so it is drawn only once there is one.
  const mounted=useSyncExternalStore(noSubscription,()=>true,()=>false);
  useEffect(()=>{
    const element=stage.current;
    if(!element||typeof IntersectionObserver!=="function")return;
    // The latest entry is the current state when several arrive at once.
    const observer=new IntersectionObserver(entries=>setAway(!entries[entries.length-1].isIntersecting));
    observer.observe(element);
    return ()=>observer.disconnect();
  },[stage]);
  if(!mounted||!name)return null;
  const shown=away;
  return createPortal(<div className="preview-bar" data-shown={shown?"":undefined} inert={!shown} aria-hidden={!shown}>
    <span className="preview-bar-mark" aria-hidden="true"/>
    <span className="preview-bar-name"><small>{tag}</small><bdi translate="no" data-face={nameFace(name)}>{name}</bdi></span>
    <SiteLink href="/join" className="preview-bar-cta">{join} <span aria-hidden="true">↗</span></SiteLink>
    <button type="button" className="preview-bar-clear" aria-label={clear} title={clear} onClick={onClear}>
      <span aria-hidden="true">×</span>
    </button>
  </div>,document.body);
}

/**
 * Under the ranking's promises: before a name is typed, a way back up to the
 * podium's field; after, a quiet reminder that the pictures show it on this
 * screen only. Only on a page that has the field.
 */
export function TryItButton({label,shown}:{label:string;shown:string}) {
  const name=usePreviewName();
  if(name)return <p className="perks-shown">{shown}</p>;
  return <button type="button" className="perks-try" onClick={()=>{
    const input=document.querySelector<HTMLInputElement>(".podium-preview-input");
    if(!input)return;
    input.scrollIntoView({behavior:reducedMotion()?"auto":"smooth",block:"center"});
    input.focus({preventScroll:true});
  }}>{label} <span aria-hidden="true">↑</span></button>;
}

export { reducedMotion, setPreviewName };
