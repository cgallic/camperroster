import type { Metadata } from "next";
import Content from "./Content";

const title = "CampDoc Alternative: Built-In eMAR | CamperRoster";
const description =
  "CampDoc starts at $355 a month and needs a second parent login. CamperRoster ships a built-in Health Lodge eMAR, one parent login, no parent ads.";
const url = "https://camperroster.com/campdoc-alternative";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, type: "article", siteName: "CamperRoster", images: ["/images/camp_hero.jpg"] }
};

export default function Page() {
  return <Content />;
}
