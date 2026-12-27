"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  Phone,
  Menu,
  X,
  ArrowUpRight,
  ChevronDown,
  Compass,
  Car,
  Route,
  Briefcase,
  UserCheck,
  HelpCircle,
} from "lucide-react";
import { BUSINESS_INFO } from "@/lib/constants";
import WhatsAppIcon from "./WhatsAppIcon";
import { openTripBookingModal } from "./StickyQuoteTab";

interface NavChildItem {
  label: string;
  description: string;
  href: string;
  icon: React.ReactNode;
}

interface NavGroupItem {
  id: string;
  label: string;
  href?: string;
  matchPaths: string[];
  children?: NavChildItem[];
}

const NAV_GROUPS: NavGroupItem[] = [
  {
    id: "overview",
    label: "Overview",
    href: "/",
    matchPaths: ["/"],
  },
  {
    id: "explore",
    label: "Explore",
    matchPaths: ["/services", "/packages", "/plan-trip"],
    children: [
      {
        label: "Services & Routes",
        description: "Airport drops, outstation & coastal cabs",
        href: "/services",
        icon: <Briefcase className="w-4 h-4 text-[#C9A227]" />,
      },
      {
        label: "Tour Packages 2026",
        description: "Curated Karnataka & temple circuits",
        href: "/packages",
        icon: <Compass className="w-4 h-4 text-[#C9A227]" />,
      },
      {
        label: "Plan Your Own Trip",
        description: "Interactive Full-India route map & builder",
        href: "/plan-trip",
        icon: <Route className="w-4 h-4 text-[#C9A227]" />,
      },
    ],
  },
  {
    id: "fleet",
    label: "Fleet",
    matchPaths: ["/fleet"],
    children: [
      {
        label: "Find Your Perfect Ride",
        description: "Smart passenger & luggage vehicle match",
        href: "/fleet#find-your-ride",
        icon: <Car className="w-4 h-4 text-[#C9A227]" />,
      },
      {
        label: "Vehicle Fleet & Specs",
        description: "Sedans, Innova Crysta & Tempo Travellers",
        href: "/fleet#fleet",
        icon: <Compass className="w-4 h-4 text-[#C9A227]" />,
      },
    ],
  },
  {
    id: "about",
    label: "About",
    matchPaths: ["/about", "/faq"],
    children: [
      {
        label: "About R Ramesh",
        description: "15+ years owner-supervised hospitality",
        href: "/about",
        icon: <UserCheck className="w-4 h-4 text-[#C9A227]" />,
      },
      {
        label: "Frequently Asked Questions",
        description: "Pricing, airport pickups & route answers",
        href: "/faq",
        icon: <HelpCircle className="w-4 h-4 text-[#C9A227]" />,
      },
    ],
  },
  {
    id: "contact",
    label: "Contact",
    href: "/contact",
    matchPaths: ["/contact"],
  },
];

export default function Header() {
  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [mobileExpandedId, setMobileExpandedId] = useState<string | null>("explore");
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navContainerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenDropdownId(null);
        setMobileMenuOpen(false);
      }
    };
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        navContainerRef.current &&
        !navContainerRef.current.contains(e.target as Node)
      ) {
        setOpenDropdownId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  const handleOpenDropdown = (id: string) => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpenDropdownId(id);
  };

  const handleScheduleClose = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setOpenDropdownId(null);
    }, 150);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 transition-all duration-300 pointer-events-none px-3 sm:px-6 pt-2.5 sm:pt-3.5">
      {/* Floating Liquid Glass Dynamic Island */}
      <div
        className={`pointer-events-auto max-w-7xl mx-auto rounded-2xl sm:rounded-full transition-all duration-300 ${
          isScrolled
            ? "py-2 px-4 sm:px-6 bg-[#0F0D0A]/92 backdrop-blur-2xl backdrop-saturate-150 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.7),inset_0_1px_1px_rgba(255,255,255,0.18)]"
            : "py-2.5 px-4 sm:px-6 bg-[#16130F]/88 backdrop-blur-xl backdrop-saturate-150 border border-[#B08D3F]/40 shadow-[0_12px_36px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.12)]"
        } flex items-center justify-between gap-3 sm:gap-4`}
      >
        {/* Left: Brand Logo & Wordmark */}
        <Link
          href="/"
          className="group flex items-center gap-2.5 sm:gap-3 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3F] rounded-full"
          aria-label={`${BUSINESS_INFO.name} Home`}
        >
          <div className="relative h-10 sm:h-11 aspect-[1024/682] rounded-lg overflow-hidden bg-[#FAF7EF] border border-[#B08D3F]/70 shadow-[0_2px_10px_rgba(176,141,63,0.2)] p-0.5 group-hover:border-[#E0C068] group-hover:shadow-[0_0_15px_rgba(201,162,39,0.35)] transition-all shrink-0">
            <Image
              src="/logo.png"
              alt="RV Tours & Travels Official Logo"
              fill
              priority
              sizes="100px"
              className="object-contain"
            />
          </div>

          <div className="flex flex-col">
            <span className="font-display text-sm sm:text-base font-bold tracking-wider text-[#F6F3EC] leading-tight group-hover:text-[#E0C068] transition-colors whitespace-nowrap">
              RV TOURS &amp; TRAVELS
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2E6B6B] animate-pulse" />
              <span className="font-body text-[10px] tracking-wider text-[#B08D3F] uppercase font-semibold">
                {BUSINESS_INFO.tagline} · UDUPI
              </span>
            </div>
          </div>
        </Link>

        {/* Center: Streamlined Nested Navigation Dynamic Island */}
        <nav
          ref={navContainerRef}
          className="hidden lg:flex items-center p-1 bg-white/[0.06] border border-white/[0.12] rounded-full shadow-[inset_0_1px_2px_rgba(0,0,0,0.6)] backdrop-blur-md shrink-0 gap-1"
          aria-label="Main Navigation"
        >
          {NAV_GROUPS.map((group) => {
            const isActive = group.matchPaths.includes(pathname);
            const isOpen = openDropdownId === group.id;

            if (!group.children && group.href) {
              return (
                <Link
                  key={group.id}
                  href={group.href}
                  onMouseEnter={() => setOpenDropdownId(null)}
                  className="relative px-4 py-1.5 text-xs font-body font-semibold uppercase tracking-wide rounded-full transition-colors duration-200 flex items-center gap-1 whitespace-nowrap focus:outline-none"
                >
                  {isActive && (
                    <motion.div
                      layoutId="activeNavPill"
                      className="absolute inset-0 bg-[#B08D3F]/35 border border-[#B08D3F]/80 rounded-full shadow-[0_0_14px_rgba(176,141,63,0.35)]"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 30,
                      }}
                    />
                  )}
                  <span
                    className={`relative z-10 font-bold transition-colors duration-200 ${
                      isActive ? "text-[#E0C068]" : "text-white/85 hover:text-white"
                    }`}
                  >
                    {group.label}
                  </span>
                </Link>
              );
            }

            return (
              <div
                key={group.id}
                className="relative"
                onMouseEnter={() => handleOpenDropdown(group.id)}
                onMouseLeave={handleScheduleClose}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                  onClick={() =>
                    setOpenDropdownId(isOpen ? null : group.id)
                  }
                  className="relative px-4 py-1.5 text-xs font-body font-semibold uppercase tracking-wide rounded-full transition-colors duration-200 flex items-center gap-1.5 whitespace-nowrap focus:outline-none cursor-pointer"
                >
                  {isActive && (
                    <motion.div
                      layoutId="activeNavPill"
                      className="absolute inset-0 bg-[#B08D3F]/35 border border-[#B08D3F]/80 rounded-full shadow-[0_0_14px_rgba(176,141,63,0.35)]"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 30,
                      }}
                    />
                  )}
                  <span
                    className={`relative z-10 font-bold flex items-center gap-1 transition-colors duration-200 ${
                      isActive || isOpen
                        ? "text-[#E0C068]"
                        : "text-white/85 hover:text-white"
                    }`}
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-[#E0C068]" : ""
                      }`}
                    />
                  </span>
                </button>

                {/* Collapsible Hover/Click Floating Dropdown */}
                <AnimatePresence>
                  {isOpen && group.children && (
                    <motion.div
                      initial={
                        shouldReduceMotion
                          ? false
                          : { opacity: 0, y: 6, scale: 0.98 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={
                        shouldReduceMotion
                          ? undefined
                          : { opacity: 0, y: 4, scale: 0.98 }
                      }
                      transition={{ duration: 0.16, ease: "easeOut" }}
                      className="absolute left-1/2 -translate-x-1/2 top-full pt-2.5 w-72 z-50"
                      role="menu"
                    >
                      <div className="bg-[#14120F]/95 backdrop-blur-2xl border border-[#B08D3F]/50 rounded-2xl p-2 shadow-[0_20px_50px_rgba(0,0,0,0.8)] space-y-1">
                        {group.children.map((child) => {
                          const childBasePath = child.href.split("#")[0];
                          const isChildActive = pathname === childBasePath;
                          return (
                            <Link
                              key={child.href}
                              href={child.href}
                              role="menuitem"
                              onClick={() => setOpenDropdownId(null)}
                              className={`flex items-start gap-3 p-2.5 rounded-xl transition-all group/item ${
                                isChildActive
                                  ? "bg-[#B08D3F]/20 border border-[#B08D3F]/45"
                                  : "hover:bg-white/[0.07] border border-transparent"
                              }`}
                            >
                              <div className="w-8 h-8 rounded-lg bg-[#1C1914] border border-[#383229] group-hover/item:border-[#B08D3F] flex items-center justify-center shrink-0 mt-0.5 transition-colors">
                                {child.icon}
                              </div>
                              <div className="min-w-0">
                                <div className="font-body text-xs font-bold text-[#F6F3EC] group-hover/item:text-[#E0C068] transition-colors flex items-center gap-1">
                                  <span>{child.label}</span>
                                  <ArrowUpRight className="w-3 h-3 opacity-0 group-hover/item:opacity-100 transition-opacity" />
                                </div>
                                <div className="font-body text-[11px] text-[#F6F3EC]/65 leading-snug mt-0.5">
                                  {child.description}
                                </div>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>

        {/* Right: Quick Action CTAs */}
        <div className="hidden sm:flex items-center gap-2 xl:gap-3 shrink-0">
          <a
            href={`tel:${BUSINESS_INFO.phoneClean}`}
            className="hidden xl:flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/[0.12] text-xs font-body font-medium text-[#F6F3EC] hover:border-[#B08D3F] hover:bg-white/[0.1] hover:text-[#E0C068] transition-all shadow-sm whitespace-nowrap shrink-0 group"
            title="Call R Ramesh directly"
          >
            <div className="w-4 h-4 rounded-full bg-[#14120F] border border-[#B08D3F]/60 flex items-center justify-center shrink-0 group-hover:border-[#E0C068]">
              <Phone className="w-2.5 h-2.5 text-[#C9A227]" />
            </div>
            <span className="font-bold tracking-tight whitespace-nowrap">
              {BUSINESS_INFO.phoneDisplay}
            </span>
          </a>

          <a
            href={`tel:${BUSINESS_INFO.phoneClean}`}
            className="hidden lg:flex xl:hidden p-2 rounded-full bg-white/[0.06] border border-white/[0.12] text-[#C9A227] hover:border-[#B08D3F] hover:bg-white/[0.1] hover:text-[#E0C068] transition-all shrink-0"
            title={`Call R Ramesh: ${BUSINESS_INFO.phoneDisplay}`}
            aria-label="Call R Ramesh"
          >
            <Phone className="w-3.5 h-3.5 text-[#C9A227]" />
          </a>

          <button
            type="button"
            onClick={() => openTripBookingModal()}
            className="group relative inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#14120F] hover:bg-[#B08D3F] text-[#E0C068] hover:text-[#14120F] border border-[#B08D3F] hover:border-[#E0C068] hover:shadow-[0_4px_20px_rgba(176,141,63,0.35)] transition-all duration-200 font-body text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 cursor-pointer"
          >
            <WhatsAppIcon className="w-4 h-4 shrink-0" withOriginalColor />
            <span>Quick Quote</span>
          </button>
        </div>

        {/* Mobile Action & Hamburger Toggle */}
        <div className="flex items-center gap-2 lg:hidden shrink-0">
          <a
            href={`tel:${BUSINESS_INFO.phoneClean}`}
            className="p-2 bg-white/[0.06] border border-white/[0.1] rounded-full text-[#C9A227] hover:border-[#B08D3F] transition-colors sm:hidden"
            aria-label="Call R Ramesh"
          >
            <Phone className="w-4 h-4" />
          </a>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            type="button"
            className="p-2 bg-white/[0.06] border border-white/[0.1] text-[#F6F3EC] hover:text-[#C9A227] hover:border-[#B08D3F] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3F] rounded-full transition-colors"
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu with Nested Accordions */}
      {mobileMenuOpen && (
        <div className="pointer-events-auto lg:hidden max-w-7xl mx-auto mt-2 bg-[#12100D]/95 backdrop-blur-2xl border border-white/12 rounded-2xl p-4 space-y-3 animate-in slide-in-from-top-3 duration-200 shadow-2xl max-h-[82vh] overflow-y-auto">
          <div className="flex flex-col divide-y divide-white/10 font-body text-sm">
            {NAV_GROUPS.map((group) => {
              const isActive = group.matchPaths.includes(pathname);
              if (!group.children && group.href) {
                return (
                  <Link
                    key={group.id}
                    href={group.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`py-3 flex items-center justify-between uppercase tracking-wider font-semibold ${
                      isActive ? "text-[#E0C068]" : "text-white hover:text-[#E0C068]"
                    }`}
                  >
                    <span>{group.label}</span>
                    <ArrowUpRight className="w-4 h-4 text-[#E0C068]" />
                  </Link>
                );
              }

              const expanded = mobileExpandedId === group.id;
              return (
                <div key={group.id} className="py-1">
                  <button
                    type="button"
                    onClick={() =>
                      setMobileExpandedId(expanded ? null : group.id)
                    }
                    className={`w-full py-2.5 flex items-center justify-between uppercase tracking-wider font-semibold cursor-pointer ${
                      isActive ? "text-[#E0C068]" : "text-white"
                    }`}
                    aria-expanded={expanded}
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#E0C068] transition-transform ${
                        expanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {expanded && group.children && (
                    <div className="pb-2 pl-3 space-y-1.5">
                      {group.children.map((child) => (
                        <Link
                          key={child.href}
                          href={child.href}
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center justify-between py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-[#F6F3EC]"
                        >
                          <span className="flex items-center gap-2">
                            {child.icon}
                            <span>{child.label}</span>
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#E0C068]" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openTripBookingModal();
              }}
              className="w-full py-3 px-4 bg-[#14120F] hover:bg-[#B08D3F] border border-[#B08D3F] hover:border-[#E0C068] text-[#E0C068] hover:text-[#14120F] font-body text-xs uppercase font-bold tracking-wide flex items-center justify-center gap-2 rounded-xl transition-all shadow-lg cursor-pointer"
            >
              <WhatsAppIcon className="w-4 h-4 shrink-0" withOriginalColor />
              <span>Quick Trip Quote</span>
            </button>

            <a
              href={`tel:${BUSINESS_INFO.phoneClean}`}
              className="w-full py-3 px-4 bg-white/[0.05] border border-white/10 text-[#F6F3EC] font-body text-xs uppercase tracking-wide font-medium flex items-center justify-center gap-2.5 rounded-xl hover:border-[#B08D3F] whitespace-nowrap transition-colors"
            >
              <Phone className="w-4 h-4 text-[#B08D3F] shrink-0" />
              <span className="whitespace-nowrap font-bold">
                Direct Call: {BUSINESS_INFO.phoneDisplay}
              </span>
            </a>
          </div>

          <div className="text-center pt-1 font-body text-xs text-[#B08D3F]/80 uppercase tracking-wider flex items-center justify-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#2E6B6B]" />
            <span>{BUSINESS_INFO.proprietor} · Udupi, Karnataka</span>
          </div>
        </div>
      )}
    </header>
  );
}
