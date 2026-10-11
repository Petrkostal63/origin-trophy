"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiPost } from "@/lib/client/api";
import { X_POST_LIMIT, xLength, type MilestonePost } from "@/lib/launch/milestones";
import type { MilestoneReport } from "@/lib/launch/milestone-service";
import type { LaunchAdminCopy } from "@/lib/i18n/launch-admin";

type State={kind:"loading"}|{kind:"error";message:string}|{kind:"ready";report:MilestoneReport};

/**
 * The operator's milestone board. The server does all the deciding: this page
 * only asks the authorised endpoint to record what the real counts have reached
 * and shows what comes back. It has three states besides the data - loading,
 * failure (with a retry) and empty - and it never posts anywhere. Each text has
 * a copy button; copying is the whole integration.
 */
export function LaunchMilestonesBoard({copy,locale}:{copy:LaunchAdminCopy;locale:string}) {
  const [state,setState]=useState<State>({kind:"loading"});
  const formatter=new Intl.DateTimeFormat(locale==="cs"?"cs-CZ":"en-GB",{dateStyle:"medium",timeStyle:"short"});
  const number=new Intl.NumberFormat(locale==="cs"?"cs-CZ":"en-GB");

  const fetchReport=useCallback(async():Promise<State>=>{
    const result=await apiPost<MilestoneReport>("/api/admin/milestones",{});
    if(result.ok)return {kind:"ready",report:result.data};
    return {kind:"error",message:result.status===401||result.status===403?copy.forbidden:copy.unavailable};
  },[copy.forbidden,copy.unavailable]);

  // First load: the state is set when the answer arrives, never inside the effect body.
  useEffect(()=>{
    let current=true;
    void fetchReport().then(next=>{ if(current)setState(next); });
    return ()=>{ current=false; };
  },[fetchReport]);

  const load=useCallback(async()=>{
    setState({kind:"loading"});
    setState(await fetchReport());
  },[fetchReport]);

  if(state.kind==="loading")return <p className="flow-message" role="status">{copy.loading}</p>;
  if(state.kind==="error")return <div className="flow-panel">
    <p className="flow-message flow-error" role="alert">{state.message}</p>
    <button type="button" className="flow-secondary" onClick={()=>void load()}>{copy.reload}</button>
  </div>;

  const {report}=state;
  return <div className="milestone-board">
    <dl className="milestone-counts" aria-label={copy.counts}>
      <div><dt>{copy.companies}</dt><dd>{number.format(report.counts.confirmedCompanies)}</dd></div>
      <div><dt>{copy.waitlist}</dt><dd>{number.format(report.counts.confirmedWaitlist)}</dd></div>
    </dl>
    <button type="button" className="flow-secondary" onClick={()=>void load()}>{copy.reload}</button>

    {report.reached.length===0&&<div className="flow-panel">
      <p className="flow-message" role="status"><strong>{copy.empty}</strong> {copy.emptyHint}</p>
    </div>}

    {report.reached.map(milestone=><article key={milestone.id} className="milestone-card" aria-labelledby={`m-${milestone.id}`}>
      <h2 id={`m-${milestone.id}`}>{locale==="cs"?milestone.title.cs:milestone.title.en}</h2>
      <p className="milestone-meta">
        {copy.reached}: <time dateTime={new Date(milestone.reachedAt).toISOString()}>{formatter.format(milestone.reachedAt)}</time>
        {" · "}{copy.recorded}: {milestone.recordedAt===null?copy.notRecorded:formatter.format(milestone.recordedAt)}
        {" · "}{copy.current}: {number.format(milestone.currentCount)}
      </p>
      {(["cs","en"] as const).map(language=><section key={language} lang={language} className="milestone-language">
        <h3>{language==="cs"?copy.czech:copy.english}</h3>
        {milestone.posts.filter(post=>post.language===language).map(post=>
          <PostBlock key={`${post.language}-${post.channel}`} post={post} copy={copy}/>)}
      </section>)}
    </article>)}

    {report.noLongerReached.length>0&&<section className="milestone-retracted flow-panel" aria-labelledby="milestones-retracted">
      <h2 id="milestones-retracted">{copy.noLongerReached}</h2>
      <p className="flow-message" role="status">{copy.noLongerReachedNote}</p>
      <ul>{report.noLongerReached.map(milestone=><li key={milestone.id}>
        <strong>{locale==="cs"?milestone.title.cs:milestone.title.en}</strong>
        {": "}{copy.recorded} {formatter.format(milestone.recordedAt)}{" · "}{copy.current} {number.format(milestone.currentCount)}
        {" "}{copy.progress} {number.format(milestone.threshold)}{" · "}{copy.doNotRepost}
      </li>)}</ul>
    </section>}

    {report.upcoming.length>0&&<section className="milestone-upcoming" aria-labelledby="milestones-upcoming">
      <h2 id="milestones-upcoming">{copy.upcoming}</h2>
      <ul>{report.upcoming.map(milestone=><li key={milestone.id}>
        {locale==="cs"?milestone.title.cs:milestone.title.en}: {number.format(milestone.currentCount)} {copy.progress} {number.format(milestone.threshold)}
      </li>)}</ul>
    </section>}
  </div>;
}

function PostBlock({post,copy}:{post:MilestonePost;copy:LaunchAdminCopy}) {
  const area=useRef<HTMLTextAreaElement>(null);
  const [status,setStatus]=useState<"idle"|"copied"|"failed">("idle");
  const length=post.channel==="x"?xLength(post.text):[...post.text].length;
  const over=post.channel==="x"&&length>X_POST_LIMIT;

  async function copyText() {
    try {
      await navigator.clipboard.writeText(post.text);
      setStatus("copied");
    } catch {
      // No clipboard permission (or an insecure context): select the text so the
      // operator can copy it by hand, and say so.
      area.current?.focus();area.current?.select();
      setStatus("failed");
    }
  }

  const id=`post-${post.language}-${post.channel}`;
  return <div className="milestone-post">
    <label htmlFor={id}>{copy[post.channel]}</label>
    <textarea id={id} ref={area} readOnly value={post.text} rows={Math.min(14,post.text.split("\n").length+2)}/>
    <div className="milestone-post-actions">
      <button type="button" className="flow-secondary" onClick={()=>void copyText()}>{status==="copied"?copy.copied:copy.copy}</button>
      <span className={over?"milestone-over":undefined}>{length} {copy.characters}{over?` · ${copy.tooLong}`:""}</span>
      <span role="status" aria-live="polite">{status==="failed"?copy.copyFailed:""}</span>
    </div>
  </div>;
}
