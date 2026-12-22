import type { Metadata } from "next";

const title = "Camp Software Pricing: $3 per Camper, First 25 Free";
const description =
  "$3 per registered camper, and the first 25 campers are free each camp year. No setup fee, and $0 in the off-season when nobody is registering.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/pricing" },
  openGraph: {
    title,
    description,
    url: "/pricing",
    type: "website",
    images: ["/images/camp_hero.jpg"]
  }
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
