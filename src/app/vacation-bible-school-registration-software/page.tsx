import type { Metadata } from "next";
import Content from "./Content";

const title = "Vacation Bible School Registration Software | CamperRoster";
const description =
  "Online VBS registration with allergy and health info, arrival check-in, and volunteer applications with references. Free for your first 25 kids each year, then $3 per child.";
const url = "https://camperroster.com/vacation-bible-school-registration-software";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, type: "article", siteName: "CamperRoster", images: ["/images/camp_hero.jpg"] }
};

export default function Page() {
  return <Content />;
}
