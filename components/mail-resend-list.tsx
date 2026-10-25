"use client";
import { useState } from "react";
import { apiPost } from "@/lib/client/api";
import { overviewCopy } from "@/lib/i18n/overview";
import type { FailedMail } from "@/lib/email/resend-failed";

/**
 * Failed application mail on the operating overview, each with a reason field
 * and a resend button. The server decides; this only asks.
 */
export function MailResendList({initial,locale}:{initial:FailedMail[];locale:string}) {
  const t=overviewCopy(locale);
  const [mails,setMails]=useState(initial);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState<{error:boolean;text:string}|null>(null);
  const day=new Intl.DateTimeFormat(locale,{dateStyle:"short",timeStyle:"short"});
  async function resend(mail:FailedMail,reason:string) {
    setBusy(true);setNotice(null);
    const result=await apiPost<{status:string}>("/api/operator/mail/resend",{outboxId:mail.id,reason});
    if(result.ok&&result.data?.status==="requeued"){
      setMails(current=>current.filter(item=>item.id!==mail.id));
      setNotice({error:false,text:t.resent});
    } else setNotice({error:true,text:t.resendFailed});
    setBusy(false);
  }
  return <div aria-busy={busy}>
    <h3>{t.resendTitle}</h3>
    <p className="flow-note">{t.resendNote}</p>
    {notice&&<p className={"flow-message "+(notice.error?"flow-error":"flow-success")} role={notice.error?"alert":"status"}>{notice.text}</p>}
    {mails.length===0?<p>{t.resendEmpty}</p>:<ul className="overview-list">
      {mails.map(mail=><li key={mail.id}>
        <p><bdi translate="no">{mail.companyName}</bdi> · <bdi translate="no">{mail.recipientEmail}</bdi> · <code>{mail.purpose}</code> · {day.format(new Date(mail.failedAt))}</p>
        <form onSubmit={event=>{event.preventDefault();const reason=String(new FormData(event.currentTarget).get("reason")??"");void resend(mail,reason);}}>
          <label>{t.resendReason} <input name="reason" required maxLength={500}/></label>
          <button type="submit" className="flow-secondary" disabled={busy}>{t.resend}</button>
        </form>
      </li>)}
    </ul>}
  </div>;
}
