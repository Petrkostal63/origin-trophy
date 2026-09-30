"use client";
import { useId, useState, type ReactNode } from "react";
import { EmptyPodium } from "./empty-podium";

export type PodiumPreviewCopy={prompt:string;placeholder:string;note:string;tag:string};

/**
 * The empty podium, with a way to picture yourself on it: the visitor types
 * their company's name and sees it on the first place.
 *
 * Only ever on this screen. The name lives in this component's state and
 * nowhere else - it is not stored, sent or published, and the note under the
 * field says so. The plate carries a "preview" tag inside the picture itself,
 * so a screenshot of it cannot pass for a listing, and the podium still names
 * no real company.
 */
export function PodiumPreview({locale,copy,children,action}:{locale:string;copy:PodiumPreviewCopy;children:ReactNode;action:ReactNode}) {
  const [name,setName]=useState("");
  const id=useId();
  const shown=name.trim().replace(/\s+/g," ").slice(0,40);
  return <div className="board-empty board-empty-stage" data-glow>
    <EmptyPodium locale={locale} claimant={shown||undefined} tag={shown?copy.tag:undefined}/>
    <div className="board-empty-copy">
      {children}
      <label className="podium-preview" htmlFor={id}>{copy.prompt}</label>
      <input id={id} className="podium-preview-input" type="text" value={name} maxLength={40}
        onChange={event=>setName(event.target.value)} placeholder={copy.placeholder}
        autoComplete="organization" spellCheck={false} enterKeyHint="done"/>
      <p className="podium-preview-note">{copy.note}</p>
      {action}
    </div>
  </div>;
}
