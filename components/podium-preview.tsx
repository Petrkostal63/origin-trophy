"use client";
import { useId, useRef, useState, type ReactNode } from "react";
import { EmptyPodium } from "./empty-podium";
import { PreviewBar, reducedMotion } from "./name-preview";
import { currentPreviewName, normalizePreviewName, PREVIEW_NAME_LIMIT, setPreviewName, usePreviewName } from "@/lib/preview-name";

export type PodiumPreviewCopy={prompt:string;placeholder:string;note:string;tag:string;clear:string;join:string};

/**
 * The empty podium, with a way to picture yourself on it: the visitor types
 * their company's name and sees it on the first place - and, through
 * lib/preview-name.ts, everywhere else on the page a company's name would one
 * day stand (components/name-preview.tsx, components/perk-art.tsx).
 *
 * Only ever on this screen. The name lives in this tab's memory and nowhere
 * else - it is not stored, sent or published, and the note under the field
 * says so. The plate carries a "preview" tag inside the picture itself, so a
 * screenshot of it cannot pass for a listing, and the podium still names no
 * real company.
 *
 * "Done" on a phone's keyboard closes it and brings the podium back into view,
 * so the visitor sees their name land rather than the field they typed in.
 */
export function PodiumPreview({locale,copy,children,action}:{locale:string;copy:PodiumPreviewCopy;children:ReactNode;action:ReactNode}) {
  const name=usePreviewName();
  const [value,setValue]=useState(()=>currentPreviewName());
  const stage=useRef<HTMLDivElement>(null);
  const field=useRef<HTMLInputElement>(null);
  const id=useId();
  // The field keeps what was typed, spaces and all, while it is still the
  // shared name; a name cleared elsewhere (the bar's ×) leaves the field too.
  const shown=normalizePreviewName(value)===name?value:name;
  const type=(next:string)=>{ setValue(next); setPreviewName(next); };
  return <div className="board-empty board-empty-stage" data-glow ref={stage}>
    <EmptyPodium locale={locale} claimant={name||undefined} tag={name?copy.tag:undefined}/>
    <div className="board-empty-copy">
      {children}
      <label className="podium-preview" htmlFor={id}>{copy.prompt}</label>
      <div className="podium-preview-field">
        <input ref={field} id={id} className="podium-preview-input" type="text" value={shown} maxLength={PREVIEW_NAME_LIMIT}
          onChange={event=>type(event.target.value)}
          onKeyDown={event=>{
            // The Enter that confirms an IME conversion (Japanese, Chinese,
            // Korean) belongs to the conversion, not to the field.
            if(event.key!=="Enter"||event.nativeEvent.isComposing||event.keyCode===229)return;
            event.preventDefault();
            event.currentTarget.blur();
            stage.current?.querySelector(".empty-podium")?.scrollIntoView({behavior:reducedMotion()?"auto":"smooth",block:"nearest"});
          }}
          placeholder={copy.placeholder} autoComplete="organization" spellCheck={false} enterKeyHint="done"/>
        {shown&&<button type="button" className="podium-preview-clear" aria-label={copy.clear} title={copy.clear}
          onClick={()=>{ type(""); field.current?.focus(); }}><span aria-hidden="true">×</span></button>}
      </div>
      <p className="podium-preview-note">{copy.note}</p>
      {action}
    </div>
    <PreviewBar stage={stage} tag={copy.tag} clear={copy.clear} join={copy.join}
      onClear={()=>{ type(""); field.current?.focus(); }}/>
  </div>;
}
