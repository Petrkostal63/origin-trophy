"use client";
import { useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { SiteLink } from "@/components/site-link";
import { mapPoint } from "@/lib/country-centers";
import { previewInitials, setPreviewName, usePreviewName } from "@/lib/preview-name";

/**
 * Everywhere on a page that a company's name would one day stand, the name a
 * visitor types on the empty podium stands too, while they look: the next free
 * Founding Ten seat, the phone, the map, a bar that keeps it in view. Each of
 * these carries the preview tag in the picture itself, and none of them exists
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
 * The Founding Ten seats. A seat is lit only for a confirmed founding entry; a
 * previewed name takes the next free seat - the one a company entering now
 * would be next in line for - as initials under the preview tag. With every
 * seat taken there is no next seat, and nothing is previewed.
 */
export function FoundingSeats(props:{limit:number;taken:number;tag:string;locale:string}) {
  return <FoundingSeatsView {...props} name={usePreviewName()}/>;
}

export function FoundingSeatsView({limit,taken,tag,locale,name}:{limit:number;taken:number;tag:string;locale:string;name:string}) {
  const number=new Intl.NumberFormat(locale);
  const yours=name&&taken<limit?taken:-1;
  return <ol className="founding-hall-seats" aria-hidden="true">
    {Array.from({length:limit},(_,index)=>
      <li key={index} className={index<taken?"taken":index===yours?"yours":undefined} style={{"--i":index} as CSSProperties}>
        {index===yours&&<><span className="seat-tag">{tag}</span><b className="seat-initials" translate="no">{previewInitials(name,locale)}</b></>}
        <span>{number.format(index+1)}</span>
      </li>)}
  </ol>;
}

/**
 * The phone on the homepage shows the board's first place with the previewed
 * name; without one, whatever the page put there (the empty board, honestly).
 */
export function PhonePreview({tag,children}:{tag:string;children:ReactNode}) {
  return <PhonePreviewView tag={tag} name={usePreviewName()}>{children}</PhonePreviewView>;
}

export function PhonePreviewView({tag,name,children}:{tag:string;name:string;children:ReactNode}) {
  if(!name)return <>{children}</>;
  return <div className="phone-preview" aria-hidden="true">
    <span className="phone-preview-tag">{tag}</span>
    <ol className="phone-ranks"><li><bdi>#1</bdi><bdi className="phone-preview-name" translate="no">{name}</bdi></li></ol>
  </div>;
}

/**
 * A gold pin over the visitor's country on the homepage map, with the name
 * above it - only for a previewed name, and only where the country is known and
 * has a point on the map. The country comes from the request, for that page
 * view only (lib/i18n/visitor-country.ts).
 */
export function MapPin({country,tag}:{country:VisitorCountry;tag:string}) {
  return <MapPinView country={country} tag={tag} name={usePreviewName()}/>;
}

export function MapPinView({country,tag,name}:{country:VisitorCountry;tag:string;name:string}) {
  const point=mapPoint(country?.code);
  if(!name||!country||!point)return null;
  // Keep the label on the map near its edges: pinned to its side, and under
  // the pin in the northern half, over it in the southern.
  const side=point.x<24?"start":point.x>76?"end":"center";
  return <div className="map-pin" data-side={side} data-below={point.y<50?"":undefined}
    style={{"--x":`${point.x.toFixed(2)}%`,"--y":`${point.y.toFixed(2)}%`} as CSSProperties}>
    <span className="map-pin-beam"/><span className="map-pin-dot"/>
    <span className="map-pin-label"><bdi className="map-pin-name" translate="no">{name}</bdi><span>{country.name} · <small>{tag}</small></span></span>
  </div>;
}

/**
 * Once a name is typed and its podium has scrolled out of view, a quiet bar
 * keeps it in sight with the way in, and a way to clear it. Hidden while the
 * podium itself is in view; inert whenever hidden.
 */
export function PreviewBar({stage,tag,clear,join}:{stage:RefObject<HTMLElement|null>;tag:string;clear:string;join:string}) {
  const name=usePreviewName();
  const [away,setAway]=useState(false);
  // The bar lives in document.body, so it is drawn only once there is one.
  const mounted=useSyncExternalStore(noSubscription,()=>true,()=>false);
  useEffect(()=>{
    const element=stage.current;
    if(!element||typeof IntersectionObserver!=="function")return;
    const observer=new IntersectionObserver(([entry])=>setAway(!entry.isIntersecting));
    observer.observe(element);
    return ()=>observer.disconnect();
  },[stage]);
  if(!mounted||!name)return null;
  const shown=away;
  return createPortal(<div className="preview-bar" data-shown={shown?"":undefined} inert={!shown} aria-hidden={!shown}>
    <span className="preview-bar-mark" aria-hidden="true"/>
    <span className="preview-bar-name"><small>{tag}</small><bdi translate="no">{name}</bdi></span>
    <SiteLink href="/join" className="preview-bar-cta">{join} <span aria-hidden="true">↗</span></SiteLink>
    <button type="button" className="preview-bar-clear" aria-label={clear} title={clear} onClick={()=>setPreviewName("")}>
      <span aria-hidden="true">×</span>
    </button>
  </div>,document.body);
}

/**
 * Under the ranking's promises, a way back up to the podium's field - only while
 * no name has been typed, and only on a page that has the field.
 */
export function TryItButton({label}:{label:string}) {
  const name=usePreviewName();
  if(name)return null;
  return <button type="button" className="perks-try" onClick={()=>{
    const input=document.querySelector<HTMLInputElement>(".podium-preview-input");
    if(!input)return;
    input.scrollIntoView({behavior:reducedMotion()?"auto":"smooth",block:"center"});
    input.focus({preventScroll:true});
  }}>{label} <span aria-hidden="true">↑</span></button>;
}

export { reducedMotion };
