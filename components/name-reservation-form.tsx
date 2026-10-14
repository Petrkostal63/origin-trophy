"use client";
import { useState } from "react";
import { apiPost } from "@/lib/client/api";
import type { ReserveCopy } from "@/lib/i18n/people-reserve";

type Reserved={displayName:string;foundingOrdinal:number|null};
type State={kind:"idle"}|{kind:"working"}|{kind:"error";message:string};

/**
 * The People name reservation form. The server decides everything: whether the
 * name is valid, free and allowed, and the Founding Member number. The page
 * shows the reservation only once the server has recorded it.
 */
export function NameReservationForm({copy,locale,onReserved}:{copy:ReserveCopy;locale:string;onReserved?:(r:Reserved)=>void}) {
  const [name,setName]=useState("");
  const [adult,setAdult]=useState(false);
  const [state,setState]=useState<State>({kind:"idle"});
  const [reserved,setReserved]=useState<Reserved|null>(null);
  const working=state.kind==="working";

  async function submit(event:React.FormEvent) {
    event.preventDefault();
    if(working)return;
    if(!adult){setState({kind:"error",message:copy.adult_required});return;}
    setState({kind:"working"});
    const result=await apiPost<{reservation:Reserved}>("/api/people/reservation",{displayName:name,adult:true});
    if(result.ok) {
      const reservation=result.data.reservation;
      setReserved(reservation);onReserved?.(reservation);setState({kind:"idle"});return;
    }
    const code=result.error as keyof ReserveCopy|undefined;
    const known=["invalid_name","name_blocked","name_taken","adult_required","already_reserved"];
    setState({kind:"error",message:code&&known.includes(code)?copy[code]:result.error==="rate_limited"?copy.busy:copy.failed});
  }

  if(reserved)return <div className="reservation-card" role="status">
    <p className="flow-message flow-success">{copy.done}</p>
    <p className="reservation-name">{reserved.displayName}</p>
    {reserved.foundingOrdinal!==null&&<p className="reservation-badge">{copy.founding.replace("{n}",new Intl.NumberFormat(locale).format(reserved.foundingOrdinal))}<small>{copy.foundingNote}</small></p>}
  </div>;

  const failed=state.kind==="error";
  return <form className="flow-form" onSubmit={submit} noValidate>
    <label className="flow-field">
      <span>{copy.nameLabel}</span>
      <input name="displayName" value={name} maxLength={40} autoComplete="nickname" disabled={working} required
        aria-invalid={failed||undefined} aria-describedby="reserve-hint" onChange={event=>{setName(event.target.value);if(failed)setState({kind:"idle"});}}/>
      <small id="reserve-hint">{copy.nameHint}</small>
    </label>
    <label className="flow-check">
      <input type="checkbox" name="adult" checked={adult} disabled={working} onChange={event=>setAdult(event.target.checked)}/>
      <span>{copy.adult}</span>
    </label>
    <p className="flow-note">{copy.rules}</p>
    {failed&&<p className="flow-message flow-error" role="alert">{state.message}</p>}
    <button type="submit" className="nav-cta" disabled={working}>{working?copy.sending:copy.submit}</button>
  </form>;
}
