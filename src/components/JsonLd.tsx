export default function JsonLd() {
  const softwareSchema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "name": "CamperRoster",
    "applicationCategory": "BusinessApplication",
    "operatingSystem": "Web, iOS, Android",
    "url": "https://camperroster.com",
    "description": "Modern camp registration software and operations platform with zero off-season retainers, health lodge eMAR, and cashless canteen POS.",
    "offers": {
      "@type": "Offer",
      "price": "3.00",
      "priceCurrency": "USD",
      "unitText": "per registered camper",
      "description": "$3 per registered camper, first 25 campers free every camp year; $0/month when nobody registers"
    },
    "featureList": [
      "5-Step Camper Registration Wizard",
      "Camper Health Records and Immunization Uploads",
      "Health Lodge Electronic Medication Administration Records (eMAR)",
      "Cabin Assignments by Grade and Gender",
      "Volunteer Applications with Reference Checks",
      "Cashless Canteen Point of Sale (POS)",
      "Opening-Day Gate Check-In",
      "Daily Bunk Notes Batch Printing",
      "Counselor Mobile Cabin Roster"
    ]
  };

  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "CamperRoster Inc.",
    "url": "https://camperroster.com",
    "logo": "https://camperroster.com/icons/icon-512x512.png",
    "sameAs": [
      "https://github.com/cgallic/camperroster"
    ],
    "contactPoint": {
      "@type": "ContactPoint",
      "contactType": "customer support",
      "email": "director@camperroster.com",
      "url": "https://camperroster.com"
    }
  };

  // FAQPage schema is emitted per page by <FaqJsonLd> from the FAQs that page
  // actually shows. A sitewide copy here put the homepage FAQs on every route.

  // NOTE: a campSessionsSchema ItemList used to publish "Camp Hope" July 2027 sessions
  // here as bookable schema.org/Event records with InStock availability. Camp Hope is our
  // demo camp, so those events do not exist and were removed rather than shipped to search
  // engines as real, purchasable dates.

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />
    </>
  );
}
