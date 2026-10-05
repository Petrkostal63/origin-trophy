import type { ReactNode } from "react";
import { SiteLink, type SitePath } from "@/components/site-link";
import { euro } from "@/components/sponsored-board";

export type StandingItem={key:string;href:SitePath;name:string;count:number;supportMinor:number;leader:string;mine?:boolean};

/**
 * The board by country or by sector, in the order of confirmed support: each
 * place with its companies, its support and the company that leads it, linked
 * to the board filtered to it. When a group is missing - nothing on the board
 * yet, or not the visitor's own country - `invite` says so plainly instead.
 */
export function StandingsView({items,locale,labels,invite}:{
  items:StandingItem[]; locale:string;
  labels:{companies:string;support:string;leads:string;mine:string};
  invite?:ReactNode;
}) {
  const number=new Intl.NumberFormat(locale);
  return <div className="standings">
    {invite}
    {/* role="list": Safari drops list semantics from a list without bullets. */}
    {items.length>0&&<ol className="standings-list" role="list">{items.map((item,index)=><li key={item.key} data-mine={item.mine||undefined}>
      <SiteLink className="standing-card" href={item.href}>
        <span className="standing-place" aria-hidden="true">{number.format(index+1)}</span>
        <span className="standing-body">
          {item.mine&&<small className="standing-mine">{labels.mine}</small>}
          <strong className="standing-name"><bdi>{item.name}</bdi></strong>
          <span className="standing-leader">{labels.leads}: <bdi translate="no">{item.leader}</bdi></span>
        </span>
        <span className="standing-figures">
          <span>{labels.companies}: {number.format(item.count)}</span>
          <span>{labels.support}: <bdi>{euro(item.supportMinor,locale)}</bdi></span>
        </span>
      </SiteLink>
    </li>)}</ol>}
  </div>;
}
