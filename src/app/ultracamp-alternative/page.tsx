import type { Metadata } from "next";
import Content from "./Content";

const title = "UltraCamp Alternative: $0 Off-Season | CamperRoster";
const description =
  "Skip UltraCamp's $299 setup fee and $1,200 annual minimum. CamperRoster is $0 setup, $0 off-season and $3 per registered camper (first 25 free every year), with free help moving your roster over.";
const url = "https://camperroster.com/ultracamp-alternative";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, type: "article", siteName: "CamperRoster", images: ["/images/camp_hero.jpg"] }
};

export default function Page() {
  return <Content />;
}
