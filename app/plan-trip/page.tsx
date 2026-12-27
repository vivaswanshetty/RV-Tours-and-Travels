import React, { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";
import TripPlannerStudio from "@/components/TripPlannerStudio";
import { Compass, ChevronRight, Phone } from "lucide-react";
import { BUSINESS_INFO } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Plan Your Own Trip | Interactive Route Builder | RV Tours and Travels",
  description:
    "Design your custom Karnataka road itinerary with multi-stop ordering, interactive route map, travel distance & duration estimates, smart vehicle matching, and instant WhatsApp booking.",
  keywords: [
    "custom karnataka trip planner",
    "udupi itinerary builder",
    "coastal karnataka route planner",
    "rv tours and travels trip planner",
    "book custom temple tour cab udupi",
  ],
  alternates: {
    canonical: "https://rvtravelsudupi.com/plan-trip",
  },
  openGraph: {
    title: "Plan Your Own Trip | RV Tours and Travels Udupi",
    description:
      "Interactive Karnataka itinerary builder with route map, estimated travel times, smart ride matching, and direct WhatsApp dispatch.",
    url: "https://rvtravelsudupi.com/plan-trip",
  },
};

export default function PlanTripPage() {
  return (
    <main className="min-h-screen bg-[#F6F3EC] text-[#14120F] relative selection:bg-[#B08D3F] selection:text-[#14120F]">
      <Header />

      {/* Atmospheric Hero Header */}
      <section className="pt-32 sm:pt-36 lg:pt-40 pb-14 bg-[#14120F] text-[#F6F3EC] relative overflow-hidden border-b border-[#383229]">
        <div className="absolute inset-0 z-0 pointer-events-none">
          <Image
            src="/hero-coastal-sunset.jpg"
            alt="Scenic coastal Karnataka highway at sunset - RV Tours & Travels Trip Planner"
            fill
            priority
            className="object-cover object-center opacity-45 filter brightness-95 contrast-105"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#14120F]/75 via-[#14120F]/55 to-[#14120F]/95" />
        </div>

        <div className="absolute inset-0 z-0 bg-route-dots opacity-10 pointer-events-none" />
        <div className="absolute top-0 right-0 z-0 w-96 h-96 bg-[#B08D3F]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <nav
            className="flex items-center gap-2 font-mono text-xs text-[#E0C068] mb-6"
            aria-label="Breadcrumb"
          >
            <Link href="/" className="hover:text-white transition-colors">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-[#B08D3F]" />
            <span className="text-[#F6F3EC] font-bold">Plan Your Own Trip</span>
          </nav>

          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#1C1914] border border-[#B08D3F]/50 rounded text-xs font-mono tracking-widest text-[#E0C068] uppercase">
              <Compass className="w-3.5 h-3.5 text-[#C9A227]" />
              <span>INTERACTIVE ITINERARY STUDIO · COASTAL &amp; ALL-KARNATAKA</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#F6F3EC]">
              Plan Your Own Trip
            </h1>

            <p className="font-body text-base sm:text-lg text-[#F6F3EC]/80 leading-relaxed">
              Select destinations, arrange multiple stops in your ideal order, explore live distances on the interactive route map, match the right vehicle to your passengers and luggage, and send your entire custom itinerary directly to R Ramesh on WhatsApp.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <a
                href={`tel:${BUSINESS_INFO.phoneClean}`}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/[0.06] border border-white/[0.12] text-xs font-mono text-[#F6F3EC] hover:border-[#B08D3F] hover:text-[#E0C068] transition-all"
              >
                <Phone className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>Need route advice? Call {BUSINESS_INFO.phoneDisplay}</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <Suspense
        fallback={
          <div className="max-w-7xl mx-auto px-4 py-20 text-center font-mono text-sm text-[#14120F]/60">
            Loading interactive trip studio...
          </div>
        }
      >
        <TripPlannerStudio />
      </Suspense>

      <Footer />
      <FloatingWhatsApp />
    </main>
  );
}
