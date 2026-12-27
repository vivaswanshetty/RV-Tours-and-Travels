import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";
import { BUSINESS_INFO, SERVICES } from "@/lib/constants";
import TicketButton from "@/components/TicketButton";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import TripEnquiryButton from "@/components/TripEnquiryButton";
import { Plane, MapPin, Car, ShieldCheck, Clock, CheckCircle2, ChevronRight, Phone, Navigation } from "lucide-react";

export const metadata: Metadata = {
  title: "Chauffeur Services & Taxi Routes | RV Tours and Travels Udupi",
  description: "Explore our premium taxi and tour services in Udupi: Airport transfers to Mangalore (IXE), All-Karnataka outstation cabs, temple pilgrimage circuits, and local sightseeing.",
  keywords: [
    "udupi taxi service",
    "mangalore airport taxi",
    "mangalore airport drop udupi",
    "karnataka outstation taxi",
    "temple tour cab udupi",
    "car rental with driver udupi",
    "innova cab booking udupi",
  ],
  alternates: {
    canonical: "https://rvtravelsudupi.com/services",
  },
  openGraph: {
    title: "Chauffeur Services & Taxi Routes | RV Tours and Travels",
    description: "Reliable, owner-supervised road transport across Karnataka. Airport transfers, pilgrimage yatras, and outstation trips.",
    url: "https://rvtravelsudupi.com/services",
  },
};

const serviceIcons: Record<string, React.ReactNode> = {
  Plane: <Plane className="w-6 h-6 text-[#C9A227]" />,
  MapPin: <MapPin className="w-6 h-6 text-[#C9A227]" />,
  Car: <Car className="w-6 h-6 text-[#C9A227]" />,
  ShieldCheck: <ShieldCheck className="w-6 h-6 text-[#C9A227]" />,
};

export default function ServicesPage() {
  return (
    <main className="min-h-screen bg-[#F6F3EC] text-[#14120F] relative selection:bg-[#B08D3F] selection:text-[#14120F]">
      <Header />

      {/* Hero Header */}
      <section className="pt-32 sm:pt-36 lg:pt-40 pb-16 bg-[#14120F] text-[#F6F3EC] relative overflow-hidden border-b border-[#383229]">
        {/* Atmospheric Cinematic Header Background Image & Gradient */}
        <div className="absolute inset-0 z-0 pointer-events-none">
          <Image
            src="/headers/services-header.jpg"
            alt="Scenic Karnataka coastal highway along the Arabian Sea at sunset - RV Tours & Travels"
            fill
            priority
            className="object-cover object-center opacity-45 filter brightness-95 contrast-105"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#14120F]/75 via-[#14120F]/50 to-[#14120F]/95" />
        </div>

        <div className="absolute inset-0 z-0 bg-route-dots opacity-10 pointer-events-none" />
        <div className="absolute top-0 right-0 z-0 w-96 h-96 bg-[#B08D3F]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 font-mono text-xs text-[#E0C068] mb-6" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-white transition-colors">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-[#B08D3F]" />
            <span className="text-[#F6F3EC] font-bold">Services &amp; Routes</span>
          </nav>

          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 liquid-glass-pill border-[#B08D3F]/60 rounded-full text-xs font-mono tracking-widest text-[#E0C068] uppercase">
              <Navigation className="w-3.5 h-3.5 text-[#C9A227]" />
              <span>CHAUFFEUR SERVICES · COASTAL KARNATAKA</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#F6F3EC]">
              Chauffeur Services &amp; Routes
            </h1>

            <p className="font-body text-base sm:text-lg text-[#F6F3EC]/80 leading-relaxed">
              From punctual airport terminal transfers to bespoke multi-day road yatras across Karnataka, every booking is handled with owner-supervised care by proprietor R Ramesh.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <TripEnquiryButton
                variant="primary-gold"
                size="md"
                icon={<WhatsAppIcon className="w-4 h-4" withOriginalColor />}
              >
                Plan Your Journey
              </TripEnquiryButton>

              <Link
                href="/contact"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full liquid-glass-pill text-xs font-mono text-[#F6F3EC] hover:border-[#B08D3F] hover:text-[#E0C068] transition-all"
              >
                <span>Trip Enquiry Form ➔</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Detailed Services Grid */}
      <section className="py-20 sm:py-24 bg-[#F6F3EC] text-[#14120F] relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute top-20 right-1/4 w-96 h-96 rounded-full bg-[#B08D3F]/10 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute bottom-32 left-1/4 w-96 h-96 rounded-full bg-[#1F4C4C]/10 blur-3xl" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16 relative z-10">
          {SERVICES.map((service, index) => (
            <div
              key={service.id}
              id={service.id}
              className="liquid-glass-paper hover:border-[#B08D3F] rounded-2xl p-6 sm:p-10 transition-all duration-300 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              {/* Left Column (8 cols) */}
              <div className="lg:col-span-8 space-y-6">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#14120F] border border-[#B08D3F] flex items-center justify-center shrink-0">
                    {serviceIcons[service.icon] || <Car className="w-6 h-6 text-[#C9A227]" />}
                  </div>
                  <div>
                    <span className="font-mono text-xs text-[#1F4C4C] uppercase tracking-widest font-bold block">
                      SERVICE · 0{index + 1}
                    </span>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14120F]">
                      {service.title}
                    </h2>
                  </div>
                </div>

                <p className="font-mono text-xs text-[#B08D3F] uppercase tracking-wider font-semibold">
                  — {service.subtitle}
                </p>

                <p className="font-body text-base sm:text-lg text-[#14120F]/85 leading-relaxed">
                  {service.description}
                </p>

                <div className="space-y-3 pt-2">
                  <span className="font-mono text-xs text-[#14120F] uppercase tracking-widest font-bold block">
                    SERVICE HIGHLIGHTS &amp; INCLUSIONS:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {service.features.map((feat, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 font-body text-sm text-[#14120F]/80">
                        <CheckCircle2 className="w-4 h-4 text-[#2E6B6B] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Quick Booking Card (4 cols) */}
              <div className="lg:col-span-4 p-6 liquid-glass-dark text-[#F6F3EC] rounded-2xl space-y-4">
                <span className="font-mono text-[10px] text-[#E0C068] uppercase tracking-widest font-bold block">
                  INSTANT ROUTE DISPATCH
                </span>
                <h3 className="font-display text-xl font-bold text-[#F6F3EC]">
                  Book This Service
                </h3>
                <p className="font-body text-xs text-[#F6F3EC]/70 leading-relaxed">
                  Direct coordination with proprietor R Ramesh. Get instant vehicle availability and transparent fixed pricing.
                </p>
                <div className="pt-2 space-y-2.5">
                  <TripEnquiryButton
                    destination={service.title}
                    interest={service.title}
                    variant="primary-gold"
                    size="sm"
                    icon={<WhatsAppIcon className="w-3.5 h-3.5" withOriginalColor />}
                    className="w-full justify-center"
                  >
                    Enquire Route
                  </TripEnquiryButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pre-Footer Call to Action */}
      <section className="py-16 bg-[#16130F] text-[#F6F3EC] border-t border-[#383229]">
        <div className="max-w-4xl mx-auto px-4 text-center space-y-6">
          <span className="font-mono text-xs text-[#C9A227] uppercase tracking-widest font-bold">
            24/7 ALL-KARNATAKA COVERAGE
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-bold">
            Ready to Reserve Your Chauffeur?
          </h2>
          <p className="font-body text-base text-[#F6F3EC]/80 max-w-xl mx-auto leading-relaxed">
            Whether for an early morning airport drop or a multi-day family temple tour, we guarantee punctual arrivals and spotless air-conditioned vehicles.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
            <TripEnquiryButton
              variant="primary-gold"
              size="md"
              className="px-6 py-3 font-mono text-xs font-bold uppercase tracking-wider rounded-lg transition-colors shadow-lg"
            >
              Plan Your Trip Now ➔
            </TripEnquiryButton>
            <TripEnquiryButton
              variant="secondary-outline"
              size="md"
              icon={<WhatsAppIcon className="w-4 h-4" withOriginalColor />}
            >
              Enquire on WhatsApp
            </TripEnquiryButton>
          </div>
        </div>
      </section>

      <Footer />
      <FloatingWhatsApp />
    </main>
  );
}
