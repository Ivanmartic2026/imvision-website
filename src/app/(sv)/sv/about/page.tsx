import type { Metadata } from "next";
import { AboutPageContent } from "@/components/sections/about/AboutPageContent";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageMeta, pageBreadcrumbLd } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  locale: "sv",
  path: "/about/",
  title: "Om oss — LED-leverantör i Sverige och Europa",
  description: "IM Vision designar, projekterar, installerar och servar avancerade LED-system — en ansvarig partner i Norden och Europa.",
});

export default function SwedishAboutPage() {
  return (
    <>
      <AboutPageContent locale="sv" />
      <JsonLd data={pageBreadcrumbLd("sv", "/about/", "Om IM Vision")} />
      {/* Namngiven grundare — tydligaste E-E-A-T-signalen (SEO-handlingsplan). */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: "Ivan Martic",
          jobTitle: "Grundare",
          url: "https://imvision.se/sv/about/",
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
