import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "UltraCamp Alternative With No Setup Fee or Annual Minimum",
  description: "UltraCamp charges a $299 setup fee and a $1,200 annual minimum whether or not you fill. CamperRoster has no setup fee or minimum, charges $0/month in winter and only when campers register, with a mobile-first parent checkout.",
  alternates: { canonical: "/ultracamp-alternative" },
  openGraph: {
    title: "UltraCamp Alternative With No Setup Fee or Annual Minimum",
    description: "UltraCamp charges a $299 setup fee and a $1,200 annual minimum whether or not you fill. CamperRoster has no setup fee or minimum, charges $0/month in winter and only when campers register, with a mobile-first parent checkout.",
    url: "/ultracamp-alternative",
    type: "website"
  }
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
