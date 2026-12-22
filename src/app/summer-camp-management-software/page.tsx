import type { Metadata } from "next";
import Content from "./Content";

const title = "Summer Camp Management Software: One Platform";
const description =
  "One platform for summer camp registration, Health Lodge eMAR, bunk notes, and canteen POS. $0 in your off-season months and $3 per registered camper, first 25 free every year.";
const url = "https://camperroster.com/summer-camp-management-software";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, type: "article", siteName: "CamperRoster", images: ["/images/camp_hero.jpg"] }
};

export default function Page() {
  return <Content />;
}
