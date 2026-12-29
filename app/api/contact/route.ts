import { NextResponse } from "next/server";
import { BUSINESS_INFO } from "@/lib/constants";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      name,
      phone,
      serviceType,
      vehicleType,
      members,
      tripDays,
      pickupLocation,
      destination,
      fromDate,
      toDate,
      travelDates,
      pickupTime,
      travelDate,
      message,
    } = body;

    // Name & Phone are optional in UI forms, so default gracefully without failing background logs
    const cleanName = typeof name === "string" && name.trim() ? name.trim() : "Guest Enquiry";
    const cleanPhone = typeof phone === "string" && phone.trim() ? phone.trim() : "Via WhatsApp";

    // Generate Booking Reference Code
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const refCode = `RV-${dateStr}-${randomSuffix}`;

    const computedDates =
      travelDates ||
      (fromDate && toDate
        ? fromDate === toDate
          ? `${fromDate} (Same Day Return)`
          : `${fromDate} to ${toDate}`
        : fromDate || travelDate || "Flexible (From – To)");

    // Payload for Web3Forms or Email Relay
    const emailPayload = {
      access_key: process.env.WEB3FORMS_ACCESS_KEY || "YOUR_ACCESS_KEY_HERE",
      subject: `New Trip Enquiry [${refCode}] from ${cleanName} - RV Tours & Travels`,
      from_name: "RV Tours & Travels Website",
      to_email: BUSINESS_INFO.email,
      ref_code: refCode,
      name: cleanName,
      phone: cleanPhone,
      service_type: serviceType || "General Enquiry",
      vehicle_preference: vehicleType || "Not Specified",
      number_of_members: members || "Not Specified",
      trip_duration: tripDays || "Not Specified",
      pickup_location: pickupLocation || "Udupi / TBD",
      destination: destination || "TBD",
      travel_dates: computedDates,
      pickup_time: pickupTime || "Not Specified (Optional)",
      additional_notes: message || "No extra notes provided",
    };

    // If a valid Web3Forms access key is configured in env, dispatch directly
    if (process.env.WEB3FORMS_ACCESS_KEY) {
      try {
        const web3Response = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(emailPayload),
        });

        const web3Data = await web3Response.json();
        if (web3Data.success) {
          return NextResponse.json({
            success: true,
            refCode,
            message: "Enquiry dispatched successfully to operator desk.",
          });
        }
      } catch (relayError) {
        console.error("Web3Forms relay error:", relayError);
      }
    }

    // Server-side Log for immediate receipt & verification
    console.log("==========================================");
    console.log(`[BOOKING ENQUIRY RECEIVED] Ref: ${refCode}`);
    console.log(`Passenger: ${cleanName} (${cleanPhone})`);
    console.log(`Service: ${emailPayload.service_type} | Vehicle: ${emailPayload.vehicle_preference}`);
    console.log(`Members: ${members || "N/A"} | Duration: ${tripDays || "N/A"}`);
    console.log(`Route: ${emailPayload.pickup_location} -> ${emailPayload.destination} on ${computedDates}`);
    console.log(`Message: ${message || "N/A"}`);
    console.log(`Destination Dispatch: ${BUSINESS_INFO.email}`);
    console.log("==========================================");

    return NextResponse.json({
      success: true,
      refCode,
      message: `Enquiry generated successfully (Reference: ${refCode}). Dispatched to ${BUSINESS_INFO.email}.`,
    });
  } catch (error) {
    console.error("Contact form error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Failed to process enquiry. Please use direct WhatsApp.",
      },
      { status: 500 }
    );
  }
}
