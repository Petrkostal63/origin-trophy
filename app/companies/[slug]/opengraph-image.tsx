import { ImageResponse } from "next/og";
import { publicBoard } from "@/lib/preseason/runtime";
import { OgCard, OG_SIZE } from "@/lib/og/card";

export const size=OG_SIZE;
export const contentType="image/png";
export const alt="Origin Trophy sponsored company position";

/** The company's link preview: its name, sponsored position and support, from the live board only. */
export default async function Image({params}:{params:Promise<{slug:string}>}) {
  const [{slug},board]=await Promise.all([params,publicBoard()]);
  const company=board.rows.find(row=>row.slug===slug);
  if(!company)return new ImageResponse(<OgCard kicker="SPONSORED FOUNDING BOARD" title="Origin Trophy"
    lines={["The world board of companies."]}/>,size);
  const support=new Intl.NumberFormat("en-IE",{style:"currency",currency:"EUR"}).format(company.supportMinor/100);
  return new ImageResponse(<OgCard kicker="SPONSORED / COMMERCIAL" title={company.name}
    lines={[`${company.country} · ${company.sector}`.slice(0,60),`${support} confirmed promotional support`]}
    big={`#${company.rank}`} bigLabel="SPONSORED POSITION"/>,size);
}
