import { ImageResponse } from "next/og";
import { publicBoard } from "@/lib/preseason/runtime";
import { OgCard, OG_SIZE } from "@/lib/og/card";

export const size=OG_SIZE;
export const contentType="image/png";
export const alt="Origin Trophy sponsored company board";

/** The board's link preview: the live podium, or the honest empty board. */
export default async function Image() {
  const board=await publicBoard();
  const podium=board.rows.filter(row=>row.rank<=3).slice(0,3);
  if(!podium.length)return new ImageResponse(<OgCard kicker="SPONSORED FOUNDING BOARD" title="Place number one is free."
    lines={["No company has entered yet. The first ten keep the Founding Ten badge."]}/>,size);
  return new ImageResponse(<OgCard kicker="SPONSORED FOUNDING BOARD · PODIUM" title={`#1 ${podium[0].name}`}
    lines={podium.slice(1).map(row=>`#${row.rank} ${row.name}`.slice(0,50))}/>,size);
}
