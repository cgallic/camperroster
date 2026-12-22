import type { Metadata } from "next";
import Content from "./Content";

const title = "CampBrain Alternative: No Setup Fee | CamperRoster";
const description =
  "A CampBrain alternative with a published price: no setup fee and no annual retainer. Pay $3 per registered camper (first 25 free every year), get help moving your roster, launch in 3 minutes.";
const url = "https://camperroster.com/campbrain-alternative";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, type: "article", siteName: "CamperRoster", images: ["/images/camp_hero.jpg"] }
};

export default function Page() {
  return <Content />;
}
