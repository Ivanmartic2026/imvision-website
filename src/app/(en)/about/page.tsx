import type { Metadata } from "next";
import { AboutPageContent } from "@/components/sections/about/AboutPageContent";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageMeta, pageBreadcrumbLd } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  locale: "en",
  path: "/about/",
  title: "About Us — LED Display Partner Across Europe",
  description:
    "IM Vision designs, engineers, installs and services advanced LED display solutions — one accountable partner across the Nordics and Europe.",
});

export default function AboutPage() {
  return (
    <>
      <AboutPageContent locale="en" />
      <JsonLd data={pageBreadcrumbLd("en", "/about/", "About IM Vision")} />
      {/* Named founder — the site's clearest E-E-A-T signal (SEO action plan). */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: "Ivan Martic",
          jobTitle: "Founder",
          url: "https://imvision.se/about/",
          worksFor: {
            "@type": "Organization",
            name: "IM Vision Group AB",
            url: "https://imvision.se/",
          },
        }}
      />
    </>
  );
}
