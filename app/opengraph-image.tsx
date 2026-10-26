import { ImageResponse } from "next/og";
import { OgCard, OG_SIZE } from "@/lib/og/card";

export const size=OG_SIZE;
export const contentType="image/png";
export const alt="Origin Trophy";

/** The site's default link preview. */
export default function Image() {
  return new ImageResponse(<OgCard kicker="FOUNDING SEASON" title="This place is given out only once."
    lines={["A sponsored world board of companies. You can buy position, not quality."]}/>,size);
}
