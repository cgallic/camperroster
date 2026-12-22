import type { Metadata } from "next";

const title = "Camp Software Board Proposal Template";
const description =
  "A printable one-page board proposal for switching camp registration software: the problem, annual cost comparison, and operational improvements, ready to fill in with your camp's own numbers.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    title,
    description,
    url: "/board-proposal",
    type: "website",
    images: ["/images/camp_hero.jpg"]
  }
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
