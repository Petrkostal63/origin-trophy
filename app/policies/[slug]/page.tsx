import Link from "next/link";
import { notFound } from "next/navigation";
import { policies } from "@/lib/preseason/policies";
export default async function PolicyPage({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;const policy=policies[slug];if(!policy)notFound();
  return <main className="inner-page policy-page"><Link href="/" className="back-link">Back to Origin Trophy</Link><p className="page-kicker">PRE-LAUNCH DRAFT · SUBJECT TO REVIEW</p><h1>{policy.title}</h1><p>This page explains the planned product. Final reviewed terms will be published before registration and payments open.</p>{policy.sections.map(s=><section key={s.title}><h2>{s.title}</h2><p>{s.text}</p></section>)}</main>;
}
