import type { FleetVehicleId, LuggageSizeId } from "./vehicle-recommender";

export type DestinationCategory =
  | "coastal"
  | "temples"
  | "ghats"
  | "heritage"
  | "transit";

export interface TripDestination {
  id: string;
  name: string;
  shortName: string;
  regionLabel: string;
  category: DestinationCategory;
  lat: number;
  lng: number;
  imageSrc: string;
  imageAlt: string;
  terrain: "coastal" | "ghats" | "highway";
  suggestedVisitHours: string;
  highlights: string[];
  description: string;
}

export interface SearchableIndiaPlace {
  id: string;
  name: string;
  shortName: string;
  regionLabel: string;
  category: DestinationCategory;
  lat: number;
  lng: number;
  terrain: "coastal" | "ghats" | "highway";
  keywords?: string[];
  imageSrc?: string;
}

export interface ItineraryStop {
  uid: string;
  destinationId: string | null; // null when user adds an unmapped custom stop
  name: string;
  shortName: string;
  regionLabel: string;
  lat?: number;
  lng?: number;
  imageSrc?: string;
  imageAlt?: string;
  terrain: "coastal" | "ghats" | "highway" | "custom";
  isCustom: boolean;
}

export interface RouteLegEstimate {
  fromName: string;
  toName: string;
  isReturnLeg: boolean;
  isReliable: boolean;
  distanceKm: number | null;
  durationMinutes: number | null;
  durationLabel: string;
  roadCharacter: string;
}

export interface ItinerarySummary {
  legs: RouteLegEstimate[];
  mappedLegCount: number;
  unmappedLegCount: number;
  totalMappedDistanceKm: number;
  totalMappedDurationMinutes: number;
  totalDurationLabel: string;
  hasGhatTerrain: boolean;
  allLegsReliable: boolean;
}

export interface TripBookingDraft {
  source: "ride-finder" | "trip-planner";
  serviceType?: string;
  vehicleType?: string;
  vehicleId?: FleetVehicleId;
  members?: string;
  membersModal?: string;
  passengerCount?: number;
  tripDays?: string;
  tripDaysModal?: string;
  pickupLocation?: string;
  destination?: string;
  fromDate?: string;
  toDate?: string;
  pickupTime?: string;
  message?: string;
  createdAtMs: number;
}

const BOOKING_DRAFT_KEY = "rv_trip_booking_draft";
const WHATSAPP_NUMBER = "919845511169";

export const TRIP_DESTINATIONS: TripDestination[] = [
  {
    id: "udupi",
    name: "Udupi Sri Krishna Matha & Town",
    shortName: "Udupi",
    regionLabel: "Coastal Karnataka Hub",
    category: "temples",
    lat: 13.3409,
    lng: 74.7421,
    imageSrc: "/destinations/udupi-krishna-matha.jpg",
    imageAlt: "Udupi Sri Krishna Matha Temple",
    terrain: "coastal",
    suggestedVisitHours: "2–3 hrs",
    highlights: ["Sri Krishna Matha", "Car Street", "Kanakana Kindi"],
    description: "Sacred temple hub and headquarters of RV Tours & Travels.",
  },
  {
    id: "malpe-kapu",
    name: "Malpe Beach & Kapu Lighthouse",
    shortName: "Malpe & Kapu",
    regionLabel: "Udupi Coast",
    category: "coastal",
    lat: 13.3525,
    lng: 74.7037,
    imageSrc: "/destinations/udupi.jpg",
    imageAlt: "Kapu Lighthouse and Udupi Coastline",
    terrain: "coastal",
    suggestedVisitHours: "3–4 hrs",
    highlights: ["St. Mary's Island Ferry", "Kapu Lighthouse", "Sunset Beach"],
    description: "Golden Arabian Sea shores, basalt sea cliffs, and coastal lighthouse.",
  },
  {
    id: "mangalore-ixe",
    name: "Mangalore Airport (IXE) / City",
    shortName: "Mangalore (IXE)",
    regionLabel: "Airport & Transit Hub",
    category: "transit",
    lat: 12.9613,
    lng: 74.8901,
    imageSrc: "/packages/mangalore-airport-curbside.jpg",
    imageAlt: "Mangalore International Airport Terminal",
    terrain: "coastal",
    suggestedVisitHours: "Transfer",
    highlights: ["Flight-tracked pickup", "Curbside drop", "NH-66 Coastal Hwy"],
    description: "Punctual curbside airport transfers connecting Udupi & Manipal.",
  },
  {
    id: "kateel",
    name: "Kateel Durgaparameshwari Temple",
    shortName: "Kateel",
    regionLabel: "Nandini River Island",
    category: "temples",
    lat: 13.0504,
    lng: 74.878,
    imageSrc: "/packages/kateel-durgaparameshwari.jpg",
    imageAlt: "Kateel Shree Durgaparameshwari Temple",
    terrain: "coastal",
    suggestedVisitHours: "1.5–2 hrs",
    highlights: ["River-island shrine", "Morning & noon darshan", "Peaceful campus"],
    description: "Revered island shrine along the Nandini River near Mangalore.",
  },
  {
    id: "kumbasi",
    name: "Kumbasi Anegudde Vinayaka Temple",
    shortName: "Kumbasi",
    regionLabel: "Saptha Kshetra",
    category: "temples",
    lat: 13.5624,
    lng: 74.7024,
    imageSrc: "/temples/kumbasi-anegudde.jpg",
    imageAlt: "Anegudde Vinayaka Temple Kumbasi",
    terrain: "coastal",
    suggestedVisitHours: "1 hr",
    highlights: ["Siddhi Vinayaka Shrine", "NH-66 stopover", "Hilltop temple"],
    description: "Auspicious hilltop Ganapathi shrine between Udupi and Kundapura.",
  },
  {
    id: "koteshwara",
    name: "Koteshwara Kotilingeshwara Temple",
    shortName: "Koteshwara",
    regionLabel: "Saptha Kshetra",
    category: "temples",
    lat: 13.6114,
    lng: 74.6967,
    imageSrc: "/temples/koteshwara-kotilingeshwara.jpg",
    imageAlt: "Kotilingeshwara Temple Koteshwara",
    terrain: "coastal",
    suggestedVisitHours: "1 hr",
    highlights: ["4-acre Kotiteertha Lake", "Ancient Shiva shrine", "Kundapura corridor"],
    description: "Historic Shiva kshetra famed for its expansive sacred temple tank.",
  },
  {
    id: "sankaranarayana",
    name: "Sankaranarayana Temple",
    shortName: "Sankaranarayana",
    regionLabel: "Saptha Kshetra",
    category: "temples",
    lat: 13.6117,
    lng: 74.8878,
    imageSrc: "/temples/sankaranarayana.jpg",
    imageAlt: "Sri Shankaranarayana Temple",
    terrain: "ghats",
    suggestedVisitHours: "1–1.5 hrs",
    highlights: ["Harihara combined shrine", "Quiet forest foothills", "Ancient heritage"],
    description: "Serene foothill kshetra celebrating the unified Shiva-Vishnu shrine.",
  },
  {
    id: "kollur",
    name: "Kollur Sri Mookambika Temple",
    shortName: "Kollur",
    regionLabel: "Kodachadri Foothills",
    category: "temples",
    lat: 13.8638,
    lng: 74.8152,
    imageSrc: "/packages/kollur-mookambika.jpg",
    imageAlt: "Kollur Sri Mookambika Temple",
    terrain: "ghats",
    suggestedVisitHours: "2–3 hrs",
    highlights: ["Goddess Mookambika", "Kodachadri backdrop", "Early morning darshan"],
    description: "Lush Western Ghats foothills shrine revered across South India.",
  },
  {
    id: "murudeshwar",
    name: "Murudeshwar Shiva Temple & Beach",
    shortName: "Murudeshwar",
    regionLabel: "Arabian Sea Coast",
    category: "coastal",
    lat: 14.094,
    lng: 74.4845,
    imageSrc: "/destinations/murudeshwar.jpg",
    imageAlt: "Murudeshwar Shiva Statue and Coast",
    terrain: "coastal",
    suggestedVisitHours: "2–3 hrs",
    highlights: ["123-ft Shiva Statue", "20-story Raja Gopura", "Seaside cliffs"],
    description: "Iconic seaside temple promontory framed by the Arabian Sea.",
  },
  {
    id: "gokarna",
    name: "Gokarna & Om Beach",
    shortName: "Gokarna",
    regionLabel: "Uttara Kannada Coast",
    category: "coastal",
    lat: 14.5479,
    lng: 74.3188,
    imageSrc: "/packages/gokarna-om-beach-aerial.jpg",
    imageAlt: "Om Beach Gokarna Aerial View",
    terrain: "coastal",
    suggestedVisitHours: "4–6 hrs",
    highlights: ["Mahabaleshwar Atmalinga", "Om & Kudle Beaches", "Cliffside views"],
    description: "Dakshina Kashi temple town paired with crescent-shaped coastal coves.",
  },
  {
    id: "goa",
    name: "Goa (South & North Coast)",
    shortName: "Goa",
    regionLabel: "Interstate Coastal Route",
    category: "coastal",
    lat: 15.2993,
    lng: 74.124,
    imageSrc: "/destinations/goa-beach-shacks.jpg",
    imageAlt: "Goa Beach Coastline",
    terrain: "coastal",
    suggestedVisitHours: "1–3 Days",
    highlights: ["Palolem & Colva", "Old Goa Churches", "Panaji Heritage"],
    description: "Door-to-door interstate coastal journey up to North and South Goa.",
  },
  {
    id: "dharmasthala",
    name: "Dharmasthala Manjunatha Swamy",
    shortName: "Dharmasthala",
    regionLabel: "Dakshina Kannada",
    category: "temples",
    lat: 12.9489,
    lng: 75.3831,
    imageSrc: "/packages/dharmasthala.jpg",
    imageAlt: "Dharmasthala Sri Manjunatha Swamy Temple",
    terrain: "ghats",
    suggestedVisitHours: "2–3 hrs",
    highlights: ["Manjunatha Swamy Temple", "Bahubali Hill", "Annadana dining hall"],
    description: "Celebrated pilgrim town nestled in the foothills of Dakshina Kannada.",
  },
  {
    id: "kukke",
    name: "Kukke Sri Subramanya Temple",
    shortName: "Kukke Subramanya",
    regionLabel: "Kumaradhara Valley",
    category: "temples",
    lat: 12.6626,
    lng: 75.6152,
    imageSrc: "/packages/kukke-subramanya.jpg",
    imageAlt: "Kukke Sri Subrahmanya Temple",
    terrain: "ghats",
    suggestedVisitHours: "2–3 hrs",
    highlights: ["Kumaradhara River", "Kumara Parvatha backdrop", "Subramanya Shrine"],
    description: "Scenic rainforest valley shrine framed by Western Ghats peaks.",
  },
  {
    id: "chikmagalur",
    name: "Chikmagalur & Mullayanagiri",
    shortName: "Chikmagalur",
    regionLabel: "Malnad Coffee Highlands",
    category: "ghats",
    lat: 13.3161,
    lng: 75.772,
    imageSrc: "/destinations/western-ghats.jpg",
    imageAlt: "Western Ghats and Chikmagalur Peaks",
    terrain: "ghats",
    suggestedVisitHours: "1–2 Days",
    highlights: ["Mullayanagiri Peak", "Coffee Plantations", "Hebbe Falls"],
    description: "Misty coffee estates, winding ghat viewpoints, and cool highland air.",
  },
  {
    id: "coorg",
    name: "Coorg (Madikeri Highlands)",
    shortName: "Coorg",
    regionLabel: "Kodagu Hills",
    category: "ghats",
    lat: 12.4244,
    lng: 75.7382,
    imageSrc: "/packages/coorg-hills.jpg",
    imageAlt: "Coorg Misty Green Hills",
    terrain: "ghats",
    suggestedVisitHours: "1–2 Days",
    highlights: ["Raja's Seat", "Abbey Falls", "Talacauvery & Spice Estates"],
    description: "Lush hill-station retreats through picturesque Kodagu mountain passes.",
  },
  {
    id: "belur-halebidu",
    name: "Belur & Halebidu Hoysala Temples",
    shortName: "Belur & Halebidu",
    regionLabel: "Hassan Heritage",
    category: "heritage",
    lat: 13.1623,
    lng: 75.859,
    imageSrc: "/packages/belur-halebidu-temple.jpg",
    imageAlt: "Belur and Halebidu Hoysala Architecture",
    terrain: "highway",
    suggestedVisitHours: "3–4 hrs",
    highlights: ["Chennakesava Temple", "Hoysaleswara Carvings", "12th-century stone art"],
    description: "UNESCO-recognized Hoysala soapstone temple architecture.",
  },
  {
    id: "mysuru",
    name: "Mysuru Palace & Heritage",
    shortName: "Mysuru",
    regionLabel: "Royal Heritage City",
    category: "heritage",
    lat: 12.3052,
    lng: 76.6552,
    imageSrc: "/packages/mysore-palace-night.jpg",
    imageAlt: "Mysore Palace Illuminated at Night",
    terrain: "highway",
    suggestedVisitHours: "1–2 Days",
    highlights: ["Mysore Palace", "Chamundi Hills", "Brindavan Gardens"],
    description: "Royal palaces, boulevards, and cultural landmarks of old Mysuru.",
  },
  {
    id: "hampi",
    name: "Hampi UNESCO Heritage Ruins",
    shortName: "Hampi",
    regionLabel: "Vijayanagara Circuit",
    category: "heritage",
    lat: 15.335,
    lng: 76.46,
    imageSrc: "/packages/hampi-stone-chariot.jpg",
    imageAlt: "Hampi Stone Chariot at Vittala Temple",
    terrain: "highway",
    suggestedVisitHours: "1–2 Days",
    highlights: ["Stone Chariot", "Virupaksha Temple", "Tungabhadra Boulders"],
    description: "Monumental Vijayanagara temples set across dramatic boulder valleys.",
  },
  {
    id: "bengaluru",
    name: "Bengaluru City / Kempegowda Airport",
    shortName: "Bengaluru",
    regionLabel: "Capital Inter-City",
    category: "transit",
    lat: 12.9716,
    lng: 77.5946,
    imageSrc: "/hero-road.jpg",
    imageAlt: "Karnataka Highway to Bengaluru",
    terrain: "highway",
    suggestedVisitHours: "Inter-city",
    highlights: ["BLR Airport Connect", "Direct Expressways", "Outstation Drop"],
    description: "Comfortable long-distance highway drops and roundtrips to Bengaluru.",
  },
];

/**
 * Extended Karnataka & All-India places for Google/YouTube-style instant search
 * autocomplete and Full-India map plotting.
 */
export const SEARCHABLE_INDIA_PLACES: SearchableIndiaPlace[] = [
  { id: "manipal", name: "Manipal University & End Point", shortName: "Manipal", regionLabel: "Udupi District, Karnataka", category: "coastal", lat: 13.3525, lng: 74.7868, terrain: "coastal", keywords: ["kmc", "mit", "mahe", "student"] },
  { id: "kundapura", name: "Kundapura & Maravanthe Beach", shortName: "Kundapura", regionLabel: "Coastal Karnataka", category: "coastal", lat: 13.6214, lng: 74.6901, terrain: "coastal", keywords: ["maravanthe", "nh66"] },
  { id: "agumbe", name: "Agumbe Rainforest & Sunset Point", shortName: "Agumbe", regionLabel: "Shivamogga Ghats, Karnataka", category: "ghats", lat: 13.5026, lng: 75.0906, terrain: "ghats", keywords: ["ghats", "sunset", "rainforest"] },
  { id: "sringeri", name: "Sringeri Sri Sharada Peetham", shortName: "Sringeri", regionLabel: "Chikkamagaluru, Karnataka", category: "temples", lat: 13.4184, lng: 75.2528, terrain: "ghats", keywords: ["sharada", "temple", "matha"] },
  { id: "horanadu", name: "Horanadu Annapoorneshwari Temple", shortName: "Horanadu", regionLabel: "Chikkamagaluru, Karnataka", category: "temples", lat: 13.2663, lng: 75.3447, terrain: "ghats", keywords: ["annapoorneshwari", "temple"] },
  { id: "kudremukh", name: "Kudremukh National Park & Peaks", shortName: "Kudremukh", regionLabel: "Western Ghats, Karnataka", category: "ghats", lat: 13.2248, lng: 75.2557, terrain: "ghats", keywords: ["trek", "hills", "kalasa"] },
  { id: "karkala", name: "Karkala Gomateshwara & Chaturmukha", shortName: "Karkala", regionLabel: "Udupi District, Karnataka", category: "temples", lat: 13.2151, lng: 74.9963, terrain: "coastal", keywords: ["bahubali", "jain"] },
  { id: "moodabidri", name: "Moodabidri Thousand Pillar Basadi", shortName: "Moodabidri", regionLabel: "Dakshina Kannada, Karnataka", category: "temples", lat: 13.0695, lng: 74.993, terrain: "coastal", keywords: ["basadi", "jain"] },
  { id: "mangalore-city", name: "Mangalore City & Panambur Beach", shortName: "Mangalore City", regionLabel: "Dakshina Kannada, Karnataka", category: "coastal", lat: 12.9141, lng: 74.856, terrain: "coastal", keywords: ["mangaluru", "railway", "junction", "central"] },
  { id: "karwar", name: "Karwar Beaches & Warship Museum", shortName: "Karwar", regionLabel: "Uttara Kannada, Karnataka", category: "coastal", lat: 14.8185, lng: 74.1416, terrain: "coastal", keywords: ["rabindranath", "devbagh"] },
  { id: "dandeli", name: "Dandeli Kali River & Wildlife", shortName: "Dandeli", regionLabel: "Uttara Kannada, Karnataka", category: "ghats", lat: 15.2361, lng: 74.6173, terrain: "ghats", keywords: ["rafting", "forest", "resort"] },
  { id: "jog-falls", name: "Jog Falls (Gerosoppa)", shortName: "Jog Falls", regionLabel: "Shivamogga, Karnataka", category: "ghats", lat: 14.2294, lng: 74.8124, terrain: "ghats", keywords: ["waterfall", "honnavar"] },
  { id: "shivamogga", name: "Shivamogga & Sakrebailu Camp", shortName: "Shivamogga", regionLabel: "Central Karnataka", category: "heritage", lat: 13.9299, lng: 75.5681, terrain: "highway", keywords: ["shimoga"] },
  { id: "hassan", name: "Hassan & Shravanabelagola", shortName: "Hassan", regionLabel: "South Karnataka", category: "heritage", lat: 13.0033, lng: 76.1004, terrain: "highway", keywords: ["shravanabelagola", "bahubali"] },
  { id: "kabini", name: "Kabini Wildlife & Backwaters", shortName: "Kabini", regionLabel: "HD Kote, Karnataka", category: "ghats", lat: 11.9416, lng: 76.3318, terrain: "ghats", keywords: ["safari", "nagarhole"] },
  { id: "bandipur", name: "Bandipur Tiger Reserve", shortName: "Bandipur", regionLabel: "Chamarajanagar, Karnataka", category: "ghats", lat: 11.6713, lng: 76.6345, terrain: "ghats", keywords: ["safari", "forest"] },
  { id: "hubballi", name: "Hubballi & Dharwad", shortName: "Hubballi", regionLabel: "North Karnataka", category: "transit", lat: 15.3647, lng: 75.124, terrain: "highway", keywords: ["hubli", "airport"] },
  { id: "badami", name: "Badami, Pattadakal & Aihole", shortName: "Badami", regionLabel: "Bagalkot Heritage, Karnataka", category: "heritage", lat: 15.9149, lng: 75.6768, terrain: "highway", keywords: ["caves", "chalukya"] },
  { id: "vijayapura", name: "Vijayapura (Bijapur) Gol Gumbaz", shortName: "Vijayapura", regionLabel: "North Karnataka", category: "heritage", lat: 16.8302, lng: 75.71, terrain: "highway", keywords: ["bijapur", "gol gumbaz"] },
  { id: "belagavi", name: "Belagavi & Gokak Falls", shortName: "Belagavi", regionLabel: "Northwest Karnataka", category: "heritage", lat: 15.8497, lng: 74.4977, terrain: "highway", keywords: ["belgaum"] },
  { id: "ooty", name: "Ooty & Coonoor (Nilgiris)", shortName: "Ooty", regionLabel: "Tamil Nadu Hills", category: "ghats", lat: 11.4102, lng: 76.695, terrain: "ghats", keywords: ["udhagamandalam", "coonoor", "nilgiris"] },
  { id: "wayanad", name: "Wayanad Hills & Edakkal Caves", shortName: "Wayanad", regionLabel: "North Kerala", category: "ghats", lat: 11.6854, lng: 76.132, terrain: "ghats", keywords: ["kalpetta", "kerala"] },
  { id: "kannur", name: "Kannur & Bekal Fort", shortName: "Kannur", regionLabel: "Malabar Coast, Kerala", category: "coastal", lat: 11.8745, lng: 75.3704, terrain: "coastal", keywords: ["kasaragod", "bekal", "kerala", "cnn"] },
  { id: "kochi", name: "Kochi & Fort Cochin", shortName: "Kochi", regionLabel: "Central Kerala", category: "coastal", lat: 9.9312, lng: 76.2673, terrain: "coastal", keywords: ["cochin", "ernakulam", "kerala", "cok"] },
  { id: "munnar", name: "Munnar Tea Plantations", shortName: "Munnar", regionLabel: "Idukki Hills, Kerala", category: "ghats", lat: 10.0889, lng: 77.0595, terrain: "ghats", keywords: ["tea", "kerala"] },
  { id: "alleppey", name: "Alleppey (Alappuzha) Backwaters", shortName: "Alleppey", regionLabel: "South Kerala", category: "coastal", lat: 9.4981, lng: 76.3388, terrain: "coastal", keywords: ["houseboat", "kumarakom", "kerala"] },
  { id: "trivandrum", name: "Thiruvananthapuram & Kovalam", shortName: "Trivandrum", regionLabel: "Kerala Capital", category: "coastal", lat: 8.5241, lng: 76.9366, terrain: "coastal", keywords: ["padmanabhaswamy", "kovalam", "varkala"] },
  { id: "kanyakumari", name: "Kanyakumari Triveni Sangam", shortName: "Kanyakumari", regionLabel: "Southern Tip of India, TN", category: "coastal", lat: 8.0883, lng: 77.5385, terrain: "coastal", keywords: ["vivekananda", "cape comorin"] },
  { id: "madurai", name: "Madurai Meenakshi Amman Temple", shortName: "Madurai", regionLabel: "Tamil Nadu Heritage", category: "temples", lat: 9.9252, lng: 78.1198, terrain: "highway", keywords: ["meenakshi", "temple"] },
  { id: "rameswaram", name: "Rameswaram & Dhanushkodi", shortName: "Rameswaram", regionLabel: "Ramanathapuram Coast, TN", category: "temples", lat: 9.2876, lng: 79.3129, terrain: "coastal", keywords: ["pamban", "jyotirlinga"] },
  { id: "kodaikanal", name: "Kodaikanal Hill Station", shortName: "Kodaikanal", regionLabel: "Palani Hills, Tamil Nadu", category: "ghats", lat: 10.2381, lng: 77.4892, terrain: "ghats", keywords: ["hills", "lake"] },
  { id: "chennai", name: "Chennai City & Mahabalipuram", shortName: "Chennai", regionLabel: "Tamil Nadu Coast", category: "transit", lat: 13.0827, lng: 80.2707, terrain: "highway", keywords: ["madras", "maa", "airport"] },
  { id: "pondicherry", name: "Puducherry (Pondicherry)", shortName: "Puducherry", regionLabel: "Coromandel Coast", category: "coastal", lat: 11.9416, lng: 79.8083, terrain: "coastal", keywords: ["auroville", "white town"] },
  { id: "tirupati", name: "Tirupati & Tirumala Balaji", shortName: "Tirupati", regionLabel: "Andhra Pradesh Pilgrimage", category: "temples", lat: 13.6288, lng: 79.4192, terrain: "highway", keywords: ["tirumala", "balaji", "venkateswara"] },
  { id: "hyderabad", name: "Hyderabad City & Ramoji", shortName: "Hyderabad", regionLabel: "Telangana Capital", category: "heritage", lat: 17.385, lng: 78.4867, terrain: "highway", keywords: ["charminar", "hyd", "telangana"] },
  { id: "kolhapur", name: "Kolhapur Mahalaxmi Temple", shortName: "Kolhapur", regionLabel: "South Maharashtra", category: "temples", lat: 16.705, lng: 74.2433, terrain: "highway", keywords: ["mahalaxmi", "ambabai"] },
  { id: "pune", name: "Pune City & Lonavala", shortName: "Pune", regionLabel: "Maharashtra", category: "heritage", lat: 18.5204, lng: 73.8567, terrain: "highway", keywords: ["lonavala", "khandala"] },
  { id: "mumbai", name: "Mumbai City & Airport", shortName: "Mumbai", regionLabel: "Maharashtra Coast", category: "transit", lat: 19.076, lng: 72.8777, terrain: "highway", keywords: ["bombay", "bom", "maharashtra"] },
  { id: "shirdi", name: "Shirdi Sai Baba Temple", shortName: "Shirdi", regionLabel: "Ahmednagar, Maharashtra", category: "temples", lat: 19.7645, lng: 74.4762, terrain: "highway", keywords: ["sai baba", "nashik", "trimbakeshwar"] },
  { id: "ahmedabad", name: "Ahmedabad & Gandhinagar", shortName: "Ahmedabad", regionLabel: "Gujarat", category: "heritage", lat: 23.0225, lng: 72.5714, terrain: "highway", keywords: ["gujarat", "sabarmati"] },
  { id: "jaipur", name: "Jaipur Pink City", shortName: "Jaipur", regionLabel: "Rajasthan", category: "heritage", lat: 26.9124, lng: 75.7873, terrain: "highway", keywords: ["rajasthan", "amber", "hawa mahal"] },
  { id: "new-delhi", name: "New Delhi NCR", shortName: "New Delhi", regionLabel: "National Capital", category: "transit", lat: 28.6139, lng: 77.209, terrain: "highway", keywords: ["delhi", "del", "agra", "ncr"] },
  { id: "varanasi", name: "Varanasi (Kashi Vishwanath)", shortName: "Varanasi", regionLabel: "Uttar Pradesh", category: "temples", lat: 25.3176, lng: 82.9739, terrain: "highway", keywords: ["kashi", "banaras", "ganga"] },
  { id: "kolkata", name: "Kolkata City", shortName: "Kolkata", regionLabel: "West Bengal", category: "heritage", lat: 22.5726, lng: 88.3639, terrain: "highway", keywords: ["calcutta", "bengal"] },
];

export function searchIndianPlaces(query: string, limit = 7): SearchableIndiaPlace[] {
  const allPlaces: SearchableIndiaPlace[] = [
    ...TRIP_DESTINATIONS.map((d) => ({
      id: d.id,
      name: d.name,
      shortName: d.shortName,
      regionLabel: d.regionLabel,
      category: d.category,
      lat: d.lat,
      lng: d.lng,
      terrain: d.terrain,
      keywords: d.highlights,
      imageSrc: d.imageSrc,
    })),
    ...SEARCHABLE_INDIA_PLACES,
  ];

  const q = query.trim().toLowerCase();
  if (!q) {
    // Popular trending suggestions when user focuses empty search bar
    const featuredIds = ["sringeri", "agumbe", "horanadu", "ooty", "wayanad", "tirupati", "mumbai"];
    return featuredIds
      .map((id) => allPlaces.find((p) => p.id === id))
      .filter((p): p is SearchableIndiaPlace => Boolean(p))
      .slice(0, limit);
  }

  const scored = allPlaces
    .map((place) => {
      const nameL = place.name.toLowerCase();
      const shortL = place.shortName.toLowerCase();
      const regionL = place.regionLabel.toLowerCase();
      const kw = (place.keywords ?? []).join(" ").toLowerCase();

      let score = 0;
      if (shortL.startsWith(q)) score = 100;
      else if (nameL.startsWith(q)) score = 90;
      else if (shortL.includes(q)) score = 75;
      else if (nameL.includes(q)) score = 65;
      else if (kw.includes(q)) score = 45;
      else if (regionL.includes(q)) score = 35;

      return { place, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.place.shortName.localeCompare(b.place.shortName));

  return scored.slice(0, limit).map((item) => item.place);
}

export function searchablePlaceToStop(place: SearchableIndiaPlace, uidSuffix: string): ItineraryStop {
  return {
    uid: `${place.id}-${uidSuffix}`,
    destinationId: place.id,
    name: place.name,
    shortName: place.shortName,
    regionLabel: place.regionLabel,
    lat: place.lat,
    lng: place.lng,
    imageSrc: place.imageSrc,
    imageAlt: place.name,
    terrain: place.terrain,
    isCustom: false,
  };
}

export const STARTING_POINTS = [
  { id: "udupi", label: "Udupi City / Car Street", destinationId: "udupi" },
  { id: "manipal", label: "Manipal University Area", destinationId: "udupi" },
  { id: "mangalore-ixe", label: "Mangalore Airport (IXE)", destinationId: "mangalore-ixe" },
  { id: "malpe-kapu", label: "Malpe / Kapu Coast", destinationId: "malpe-kapu" },
] as const;

export interface PresetItinerary {
  id: string;
  label: string;
  subtitle: string;
  stopIds: string[];
  isRoundTrip: boolean;
}

export const PRESET_ITINERARIES: PresetItinerary[] = [
  {
    id: "coastal-pilgrimage",
    label: "Coastal Temple Trail",
    subtitle: "Udupi → Kumbasi → Kollur → Murudeshwar",
    stopIds: ["udupi", "kumbasi", "kollur", "murudeshwar"],
    isRoundTrip: true,
  },
  {
    id: "dakshina-yatra",
    label: "Dharmasthala & Kukke",
    subtitle: "Udupi → Kateel → Dharmasthala → Kukke",
    stopIds: ["udupi", "kateel", "dharmasthala", "kukke"],
    isRoundTrip: true,
  },
  {
    id: "ghats-highlands",
    label: "Western Ghats & Hills",
    subtitle: "Udupi → Chikmagalur → Belur → Coorg",
    stopIds: ["udupi", "chikmagalur", "belur-halebidu", "coorg"],
    isRoundTrip: true,
  },
  {
    id: "coastal-gokarna-goa",
    label: "Arabian Sea Coast",
    subtitle: "Udupi → Murudeshwar → Gokarna → Goa",
    stopIds: ["udupi", "murudeshwar", "gokarna", "goa"],
    isRoundTrip: false,
  },
];

export const TRAVEL_STYLES = [
  "Relaxed Family Pace",
  "Early Morning Temple Darshan",
  "Scenic & Photo Stopovers",
  "Direct Express Transfer",
] as const;

export const PREFERENCE_TAGS = [
  "Senior Citizen Comfort",
  "Full AC Throughout",
  "Flexible Meal Halts",
  "Kannada / Hindi / English Driver",
  "Roof Carrier for Extra Bags",
  "Flight / Train Time Sync",
] as const;

/**
 * Curated road leg estimates (km and drive minutes) for key Karnataka pairs.
 * Stored canonically with alphabetically ordered key "a|b" so lookup is bidirectional.
 */
const VERIFIED_ROUTE_LEGS: Record<string, { km: number; mins: number; road: string }> = {
  "kumbasi|udupi": { km: 28, mins: 40, road: "NH-66 Coastal Highway" },
  "koteshwara|udupi": { km: 34, mins: 48, road: "NH-66 Coastal Highway" },
  "koteshwara|kumbasi": { km: 7, mins: 12, road: "NH-66 Coastal Highway" },
  "kollur|udupi": { km: 76, mins: 105, road: "NH-66 & Kundapura Foothill Rd" },
  "kollur|koteshwara": { km: 44, mins: 65, road: "Kundapura–Kollur Rd" },
  "kollur|kumbasi": { km: 50, mins: 70, road: "Kundapura–Kollur Rd" },
  "kollur|murudeshwar": { km: 62, mins: 90, road: "Byndoor–Bhatkal Coast" },
  "murudeshwar|udupi": { km: 104, mins: 135, road: "NH-66 Maravanthe Sea Drive" },
  "gokarna|murudeshwar": { km: 78, mins: 105, road: "NH-66 Uttara Kannada Coast" },
  "gokarna|udupi": { km: 178, mins: 225, road: "NH-66 Coastal Highway" },
  "goa|gokarna": { km: 142, mins: 185, road: "NH-66 Karwar–Canacona Coast" },
  "mangalore-ixe|udupi": { km: 58, mins: 75, road: "NH-66 Coastal Express" },
  "kateel|mangalore-ixe": { km: 22, mins: 35, road: "Bajpe–Kateel Rd" },
  "kateel|udupi": { km: 48, mins: 65, road: "Padubidri–Kinnikambla Rd" },
  "dharmasthala|kateel": { km: 68, mins: 100, road: "Moodabidri–Belthangady Foothills" },
  "dharmasthala|udupi": { km: 105, mins: 145, road: "Karkala–Belthangady Ghat Corridor" },
  "dharmasthala|kukke": { km: 56, mins: 85, road: "Western Ghats Forest Pass" },
  "kukke|udupi": { km: 145, mins: 205, road: "Karkala–Uppinangady–Subramanya Rd" },
  "chikmagalur|udupi": { km: 168, mins: 240, road: "Agumbe / Kudremukh Ghat Pass" },
  "belur-halebidu|chikmagalur": { km: 35, mins: 50, road: "Malnad Heritage Corridor" },
  "belur-halebidu|coorg": { km: 155, mins: 215, road: "Hassan–Kushalnagar Highland Rd" },
  "chikmagalur|coorg": { km: 165, mins: 235, road: "Sakleshpur–Somwarpet Ghat Rd" },
  "coorg|udupi": { km: 215, mins: 315, road: "Mangalore–Sullia–Madikeri Pass" },
  "coorg|mysuru": { km: 118, mins: 160, road: "Kushalnagar–Hunsur Highway" },
  "mysuru|udupi": { km: 315, mins: 420, road: "Shiradi / Madikeri–Mysuru Corridor" },
  "hampi|udupi": { km: 420, mins: 510, road: "Agumbe–Shivamogga–Chitradurga Hwy" },
  "bengaluru|udupi": { km: 405, mins: 500, road: "Agumbe / Shiradi–Hassan Expressway" },
  "bengaluru|mysuru": { km: 145, mins: 170, road: "Bengaluru–Mysuru Expressway" },
  "malpe-kapu|udupi": { km: 14, mins: 25, road: "Udupi Coastal Drive" },
  "koteshwara|sankaranarayana": { km: 24, mins: 38, road: "Halady Foothill Rd" },
  "kollur|sankaranarayana": { km: 36, mins: 55, road: "Vandse–Siddapura Forest Rd" },
  "sankaranarayana|udupi": { km: 46, mins: 65, road: "Brahmavar–Hebri Rd" },
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDuration(totalMinutes: number): string {
  const mins = Math.max(1, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} hr`;
  return `${h} hr ${m} min`;
}

export function calculateLegEstimate(
  from: ItineraryStop,
  to: ItineraryStop,
  isReturnLeg = false
): RouteLegEstimate {
  if (from.destinationId && to.destinationId && from.destinationId === to.destinationId) {
    return {
      fromName: from.shortName,
      toName: to.shortName,
      isReturnLeg,
      isReliable: true,
      distanceKm: 10,
      durationMinutes: 25,
      durationLabel: "25 min",
      roadCharacter: "Local sightseeing loop",
    };
  }

  if (from.destinationId && to.destinationId) {
    const key = [from.destinationId, to.destinationId].sort().join("|");
    const verified = VERIFIED_ROUTE_LEGS[key];
    if (verified) {
      return {
        fromName: from.shortName,
        toName: to.shortName,
        isReturnLeg,
        isReliable: true,
        distanceKm: verified.km,
        durationMinutes: verified.mins,
        durationLabel: formatDuration(verified.mins),
        roadCharacter: verified.road,
      };
    }
  }

  if (
    typeof from.lat === "number" &&
    typeof from.lng === "number" &&
    typeof to.lat === "number" &&
    typeof to.lng === "number"
  ) {
    const straightKm = haversineKm(from.lat, from.lng, to.lat, to.lng);
    const hasGhats = from.terrain === "ghats" || to.terrain === "ghats";
    const roadFactor = hasGhats ? 1.38 : 1.26;
    const avgSpeedKmh = hasGhats ? 37 : 46;
    const distanceKm = Math.max(8, Math.round(straightKm * roadFactor));
    const durationMinutes = Math.max(15, Math.round((distanceKm / avgSpeedKmh) * 60));

    return {
      fromName: from.shortName,
      toName: to.shortName,
      isReturnLeg,
      isReliable: true,
      distanceKm,
      durationMinutes,
      durationLabel: formatDuration(durationMinutes),
      roadCharacter: hasGhats ? "Ghat & foothill highway (est.)" : "Regional highway (est.)",
    };
  }

  return {
    fromName: from.shortName,
    toName: to.shortName,
    isReturnLeg,
    isReliable: false,
    distanceKm: null,
    durationMinutes: null,
    durationLabel: "Confirmed on WhatsApp",
    roadCharacter: "Custom location — distance confirmed by R Ramesh",
  };
}

export function calculateItinerarySummary(
  stops: ItineraryStop[],
  isRoundTrip: boolean
): ItinerarySummary {
  const legs: RouteLegEstimate[] = [];

  for (let i = 0; i < stops.length - 1; i++) {
    legs.push(calculateLegEstimate(stops[i], stops[i + 1], false));
  }

  if (isRoundTrip && stops.length >= 2) {
    legs.push(calculateLegEstimate(stops[stops.length - 1], stops[0], true));
  }

  let mappedLegCount = 0;
  let unmappedLegCount = 0;
  let totalMappedDistanceKm = 0;
  let totalMappedDurationMinutes = 0;

  for (const leg of legs) {
    if (leg.isReliable && leg.distanceKm !== null && leg.durationMinutes !== null) {
      mappedLegCount += 1;
      totalMappedDistanceKm += leg.distanceKm;
      totalMappedDurationMinutes += leg.durationMinutes;
    } else {
      unmappedLegCount += 1;
    }
  }

  const hasGhatTerrain = stops.some((s) => s.terrain === "ghats");

  return {
    legs,
    mappedLegCount,
    unmappedLegCount,
    totalMappedDistanceKm,
    totalMappedDurationMinutes,
    totalDurationLabel: totalMappedDurationMinutes > 0 ? formatDuration(totalMappedDurationMinutes) : "—",
    hasGhatTerrain,
    allLegsReliable: unmappedLegCount === 0,
  };
}

export function buildMappedRouteKey(stops: ItineraryStop[], isRoundTrip: boolean): string {
  const mapped = stops.filter(
    (s) => typeof s.lat === "number" && typeof s.lng === "number"
  );
  if (mapped.length < 2) return "";
  const seq = isRoundTrip ? [...mapped, mapped[0]] : mapped;
  return `${isRoundTrip ? "RT" : "OW"}:${seq
    .map((s) => `${s.lat!.toFixed(5)},${s.lng!.toFixed(5)}`)
    .join(";")}`;
}

export function destinationToStop(dest: TripDestination, uidSuffix: string): ItineraryStop {
  return {
    uid: `${dest.id}-${uidSuffix}`,
    destinationId: dest.id,
    name: dest.name,
    shortName: dest.shortName,
    regionLabel: dest.regionLabel,
    lat: dest.lat,
    lng: dest.lng,
    imageSrc: dest.imageSrc,
    imageAlt: dest.imageAlt,
    terrain: dest.terrain,
    isCustom: false,
  };
}

export function createCustomStop(name: string, uidSuffix: string): ItineraryStop {
  const clean = name.trim();
  return {
    uid: `custom-${uidSuffix}`,
    destinationId: null,
    name: clean,
    shortName: clean,
    regionLabel: "Custom Stop",
    terrain: "custom",
    isCustom: true,
  };
}

export function buildGoogleMapsRouteUrl(stops: ItineraryStop[], isRoundTrip: boolean): string {
  if (stops.length === 0) return "https://www.google.com/maps/search/Udupi,+Karnataka";
  const ordered = isRoundTrip && stops.length > 1 ? [...stops, stops[0]] : stops;
  const segments = ordered.map((stop) =>
    typeof stop.lat === "number" && typeof stop.lng === "number"
      ? `${stop.lat},${stop.lng}`
      : encodeURIComponent(`${stop.name}, Karnataka`)
  );
  return `https://www.google.com/maps/dir/${segments.join("/")}`;
}

export interface CustomItineraryWhatsAppParams {
  passengerName?: string;
  passengerPhone?: string;
  stops: ItineraryStop[];
  isRoundTrip: boolean;
  summary: ItinerarySummary;
  fromDate: string;
  toDate: string;
  pickupTime: string;
  passengers: number;
  luggageCount: number;
  luggageSize: LuggageSizeId;
  selectedVehicleName: string;
  isRecommendedMatch: boolean;
  travelStyle: string;
  preferences: string[];
  notes: string;
}

export function formatDateRangeLabel(fromDate: string, toDate: string): string {
  if (fromDate && toDate) {
    return fromDate === toDate ? `${fromDate} (Same Day)` : `${fromDate} to ${toDate}`;
  }
  if (fromDate) return `${fromDate} (One-Way / Return TBA)`;
  if (toDate) return `Until ${toDate}`;
  return "Flexible / To be decided";
}

export function buildTripItineraryWhatsAppUrl(params: CustomItineraryWhatsAppParams): string {
  const routeChain = params.stops.map((s, idx) => `${idx + 1}. ${s.shortName}`).join(" ➔ ");
  const fullChain =
    params.isRoundTrip && params.stops.length > 1
      ? `${routeChain} ➔ Return to ${params.stops[0].shortName}`
      : routeChain;

  const distLine =
    params.summary.mappedLegCount > 0
      ? params.summary.allLegsReliable
        ? `~${params.summary.totalMappedDistanceKm} km (Est. drive: ~${params.summary.totalDurationLabel})`
        : `~${params.summary.totalMappedDistanceKm} km across mapped stops (+ custom stops)`
      : "To be estimated by R Ramesh";

  const bagText =
    params.luggageCount === 0
      ? "Handbags only"
      : `${params.luggageCount} × ${params.luggageSize} bags`;

  const lines = [
    `Hello Ramesh, I built a Custom Trip Itinerary on RV Tours & Travels and would like a quote.`,
    ``,
    `*Custom Itinerary Route (${params.isRoundTrip ? "Round Trip" : "One-Way"}):*`,
    fullChain || "Custom Route (To be discussed)",
    `• *Est. Distance & Drive:* ${distLine}`,
    ``,
    `*Schedule & Ride Details:*`,
    ...(params.passengerName?.trim() ? [`• *Name:* ${params.passengerName.trim()}`] : []),
    ...(params.passengerPhone?.trim() ? [`• *Phone:* ${params.passengerPhone.trim()}`] : []),
    `• *Travel Dates:* ${formatDateRangeLabel(params.fromDate, params.toDate)}`,
    `• *Pickup Time:* ${params.pickupTime?.trim() || "Flexible / Optional"}`,
    `• *Passengers & Luggage:* ${params.passengers} ${params.passengers === 1 ? "Member" : "Members"}, ${bagText}`,
    `• *Vehicle Selected:* ${params.selectedVehicleName}${params.isRecommendedMatch ? " (Smart Match)" : ""}`,
    `• *Trip Pace:* ${params.travelStyle}`,
    ...(params.preferences.length > 0 ? [`• *Preferences:* ${params.preferences.join(", ")}`] : []),
    ...(params.notes.trim() ? [``, `*Notes:* ${params.notes.trim()}`] : []),
    ``,
    `Please confirm vehicle availability and transparent tariff estimate.`,
  ];

  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function saveTripBookingDraft(draft: TripBookingDraft): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(BOOKING_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage failures in private browsing
  }
}

export function loadTripBookingDraft(): TripBookingDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(BOOKING_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TripBookingDraft;
    // Expire stale drafts older than 2 hours
    if (!parsed.createdAtMs || Date.now() - parsed.createdAtMs > 2 * 60 * 60 * 1000) {
      sessionStorage.removeItem(BOOKING_DRAFT_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearTripBookingDraft(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(BOOKING_DRAFT_KEY);
  } catch {
    // Ignore
  }
}
