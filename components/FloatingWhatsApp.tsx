"use client";

import React, { useState } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { BUSINESS_INFO } from "@/lib/constants";
import WhatsAppIcon from "./WhatsAppIcon";
import { openTripBookingModal } from "./StickyQuoteTab";
import LiquidGlass from "./LiquidGlass";

export default function FloatingWhatsApp() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3 print:hidden">
      {/* Floating Prompt Tooltip / Quick Dialog */}
      {isOpen && (
        <LiquidGlass
          radius={16}
          bevelDepth={12}
          scale={28}
          frost={18}
          tint="obsidian"
          className="text-[#F6F3EC] p-4 w-72 sm:w-80 animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#383229] mb-3">
            <div className="flex items-center gap-2">
              <div className="relative h-8 aspect-[1024/682] rounded-md overflow-hidden bg-[#FAF7EF] border border-[#B08D3F] p-0.5 shadow-sm shrink-0">
                <Image
                  src="/logo.png"
                  alt="RV Tours & Travels Official Logo"
                  fill
                  sizes="60px"
                  className="object-contain"
                />
              </div>
              <div>
                <div className="font-display text-xs font-bold text-[#F6F3EC]">
                  {BUSINESS_INFO.proprietor}
                </div>
                <div className="font-body text-[10px] text-[#C9A227] flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2E6B6B]" />
                  <span>Online · RV Tours &amp; Travels</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => setIsOpen(false)}
              className="text-[#F6F3EC]/60 hover:text-[#F6F3EC] p-1 rounded"
              aria-label="Close message preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="font-body text-xs text-[#F6F3EC]/85 mb-3 leading-relaxed">
            Namaskara! Traveling to/from Udupi, Mangalore Airport, or planning a tour in Karnataka? Send me a message for instant rates.
          </p>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                openTripBookingModal();
              }}
              className="w-full h-11 px-4 bg-[#14120F] hover:bg-[#B08D3F] text-[#E0C068] hover:text-[#14120F] font-body text-xs uppercase tracking-wide rounded-lg font-bold flex items-center justify-center gap-2 transition-colors border border-[#B08D3F] hover:border-[#E0C068] cursor-pointer shadow-md whitespace-nowrap"
            >
              <WhatsAppIcon className="w-4 h-4 shrink-0" withOriginalColor />
              <span>Fill Form &amp; Send to WhatsApp</span>
            </button>

            <a
              href={BUSINESS_INFO.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setIsOpen(false)}
              className="w-full py-1.5 px-2 text-center text-[#E0C068] hover:text-white font-body text-xs font-medium block transition-colors"
            >
              Or direct WhatsApp chat without form ➔
            </a>
          </div>
        </LiquidGlass>
      )}

      {/* Main Floating Bubble Button */}
      <div className="relative group">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="relative w-14 h-14 liquid-glass-dark text-[#C9A227] !border-2 !border-[#B08D3F] rounded-full flex items-center justify-center hover:scale-105 hover:!border-[#E0C068] active:scale-95 transition-all duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#B08D3F]/50 cursor-pointer"
          aria-label="Contact R Ramesh on WhatsApp"
          title="Contact R Ramesh on WhatsApp"
        >
          <WhatsAppIcon className="w-7 h-7" withOriginalColor />
          
          {/* Pulsing indicator ring */}
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#C9A227] opacity-75" />
            <span className="relative inline-flex rounded-full h-4 w-4 bg-[#2E6B6B] border border-[#F6F3EC]" />
          </span>
        </button>

        {/* Quick Hover Tooltip */}
        <div className="absolute right-16 top-1/2 -translate-y-1/2 bg-[#14120F] text-[#F6F3EC] border border-[#383229] px-3 py-1.5 rounded-md font-body text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none shadow-lg hidden sm:block">
          Contact R Ramesh
        </div>
      </div>
    </div>
  );
}
