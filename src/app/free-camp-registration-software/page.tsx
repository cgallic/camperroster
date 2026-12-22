import type { Metadata } from "next";
import Content from "./Content";

const title = "Free Camp Registration Software for Small Camps | CamperRoster";
const description =
  "CamperRoster is free for your first 25 campers every camp year, then $3 per camper. No setup fee, no monthly minimum. See the cost at 25, 40, 80 and 150 campers.";
const url = "https://camperroster.com/free-camp-registration-software";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, type: "article", siteName: "CamperRoster", images: ["/images/camp_hero.jpg"] }
};

export default function Page() {
  return <Content />;
}
