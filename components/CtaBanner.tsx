"use client";

import Link from "next/link";
import { Phone, ArrowRight, Compass, Car, Route } from "lucide-react";
import { BUSINESS_INFO } from "@/lib/constants";
import TicketButton from "./TicketButton";
import WhatsAppIcon from "./WhatsAppIcon";
import { openTripBookingModal } from "./StickyQuoteTab";

export default function CtaBanner() {
  return (
    <section className="py-16 sm:py-20 bg-[#F6F3EC] relative overflow-hidden border-b border-[#DCD4C4]">
      <div aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/3 -translate-y-1/2 w-[30rem] h-72 rounded-full bg-[#B08D3F]/10 blur-3xl" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 relative z-10">
        {/* Interactive Trip Tools Gateway Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link
            href="/fleet#find-your-ride"
            className="group liquid-glass-dark text-[#F6F3EC] hover:border-[#B08D3F] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-4 transition-all duration-300 hover:-translate-y-0.5"
          >
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#E0C068]">
                <Car className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>SMART FLEET MATCHMAKER</span>
              </div>
              <h3 className="font-display text-2xl font-bold text-[#F6F3EC] group-hover:text-[#E0C068] transition-colors">
                Find Your Perfect Ride
              </h3>
              <p className="font-body text-sm text-[#F6F3EC]/75 leading-relaxed">
                Select passengers, luggage count, and suitcase size to see our best vehicle match with clear capacity reasoning and instant booking handoff.
              </p>
            </div>
            <div className="pt-3 border-t border-[#383229] flex items-center justify-between font-mono text-xs font-bold uppercase tracking-wider text-[#E0C068]">
              <span>Launch Ride Finder</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/plan-trip"
            className="group liquid-glass-dark text-[#F6F3EC] hover:border-[#B08D3F] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-4 transition-all duration-300 hover:-translate-y-0.5"
          >
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#E0C068]">
                <Route className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>INTERACTIVE ROUTE STUDIO</span>
              </div>
              <h3 className="font-display text-2xl font-bold text-[#F6F3EC] group-hover:text-[#E0C068] transition-colors">
                Plan Your Own Trip
              </h3>
              <p className="font-body text-sm text-[#F6F3EC]/75 leading-relaxed">
                Build a custom multi-stop itinerary with an interactive route map, distance &amp; drive time estimates, smart ride match, and direct WhatsApp export.
              </p>
            </div>
            <div className="pt-3 border-t border-[#383229] flex items-center justify-between font-mono text-xs font-bold uppercase tracking-wider text-[#E0C068]">
              <span>Open Trip Planner</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        </div>

        <div className="relative liquid-glass-paper text-[#14120F] border-[#B08D3F]/55 rounded-2xl p-6 sm:p-12 overflow-hidden">
          {/* Background Grid & Vignette */}
          <div className="absolute inset-0 bg-route-dots opacity-5 pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="space-y-3 text-center lg:text-left max-w-2xl">
              <div className="inline-flex items-center gap-2 font-body text-xs text-[#1F4C4C] tracking-wider uppercase font-semibold">
                <Compass className="w-3.5 h-3.5" />
                <span>DIRECT CHAUFFEUR BOOKING</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#14120F]">
                Ready to Plan Your Next Journey?
              </h2>
              <p className="font-body text-base text-[#14120F]/80 leading-relaxed font-light">
                Send your travel dates, passenger count, and route for an immediate, transparent quote directly from proprietor R Ramesh.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 shrink-0 w-full sm:w-auto">
              <TicketButton
                onClick={() => openTripBookingModal()}
                variant="primary-gold"
                size="lg"
                icon={<WhatsAppIcon className="w-5 h-5" withOriginalColor />}
                className="w-full sm:w-auto shadow-md"
              >
                Plan Your Trip
              </TicketButton>

              <TicketButton
                href={`tel:${BUSINESS_INFO.phoneClean}`}
                isExternal
                variant="paper-ticket"
                size="lg"
                icon={<Phone className="w-5 h-5 shrink-0 text-[#1F4C4C]" />}
                className="w-full sm:w-auto whitespace-nowrap"
              >
                <span className="whitespace-nowrap font-bold">Call: {BUSINESS_INFO.phoneDisplay}</span>
              </TicketButton>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
