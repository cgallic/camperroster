import type { Metadata } from "next";
import Content from "./Content";

const title = "Camp Check-In Software for Arrival Day | CamperRoster";
const description =
  "Camp check-in software for church and small camps: paperwork status, medications into the nurse's eMAR, cabin rosters and canteen balances ready before the first car pulls in.";
const url = "https://camperroster.com/camp-check-in-software";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, type: "article", siteName: "CamperRoster", images: ["/images/camp_hero.jpg"] }
};

export default function Page() {
  return <Content />;
}
