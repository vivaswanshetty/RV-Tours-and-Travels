/**
 * Simplified geographic coordinates ([lat, lng]) for rendering the interactive
 * Full-India and Karnataka cartographic map without external tile dependencies.
 */

export const INDIA_OUTLINE_GEO: [number, number][] = [
  [8.09, 77.54], // Kanyakumari
  [8.8, 78.15],
  [9.29, 79.31], // Rameswaram
  [10.76, 79.85],
  [11.94, 79.83], // Puducherry
  [13.08, 80.28], // Chennai
  [14.45, 80.18],
  [15.85, 80.55],
  [16.5, 81.9],
  [17.69, 83.22], // Visakhapatnam
  [19.26, 84.91],
  [19.8, 85.83], // Puri
  [20.8, 86.9],
  [21.65, 87.55],
  [21.65, 88.25], // Sundarbans
  [22.9, 88.85],
  [24.3, 88.2],
  [25.3, 88.9],
  [26.2, 89.8], // Assam neck
  [25.2, 90.0], // Meghalaya south
  [25.1, 92.2],
  [23.7, 91.2], // Tripura
  [22.0, 92.9], // Mizoram south
  [24.1, 94.3], // Manipur
  [25.8, 95.1], // Nagaland
  [27.4, 97.1], // Arunachal east
  [28.2, 97.4],
  [29.1, 96.0],
  [28.3, 94.1],
  [27.8, 91.8], // Tawang
  [26.8, 89.8],
  [27.3, 88.9], // Sikkim
  [27.85, 88.15],
  [26.7, 88.1],
  [26.5, 86.0], // Bihar-Nepal
  [27.6, 83.5],
  [28.7, 81.0],
  [30.2, 80.4], // Uttarakhand
  [31.3, 78.9],
  [32.7, 78.9],
  [34.2, 79.3], // Ladakh east
  [35.4, 78.0],
  [36.9, 75.5], // Karakoram
  [36.1, 73.9],
  [34.5, 73.6], // Kashmir west
  [33.1, 74.2],
  [32.2, 75.2], // Pathankot
  [31.6, 74.6], // Amritsar
  [30.1, 73.8],
  [28.2, 72.6], // Bikaner
  [26.9, 69.6], // Jaisalmer west
  [24.6, 71.1],
  [23.9, 68.5], // Kutch west
  [23.1, 68.6],
  [22.2, 69.0], // Dwarka
  [20.8, 70.4], // Diu
  [21.6, 72.2], // Gulf of Khambhat
  [21.1, 72.7], // Surat
  [19.08, 72.83], // Mumbai
  [17.8, 73.0],
  [16.9, 73.28], // Ratnagiri
  [15.8, 73.62],
  [15.5, 73.79], // Goa
  [14.82, 74.12], // Karwar
  [14.09, 74.47], // Murudeshwar
  [13.35, 74.69], // Udupi
  [12.87, 74.82], // Mangalore
  [11.87, 75.37], // Kannur
  [9.93, 76.26], // Kochi
  [8.52, 76.94], // Trivandrum
];

export const SRI_LANKA_OUTLINE_GEO: [number, number][] = [
  [9.82, 80.15],
  [8.9, 81.05],
  [7.4, 81.85],
  [6.02, 80.6],
  [6.9, 79.85],
  [8.6, 79.88],
];

export const KARNATAKA_OUTLINE_GEO: [number, number][] = [
  [18.4, 77.3], // Bidar north
  [17.8, 77.6],
  [16.9, 77.4], // Kalaburagi / Yadgir
  [16.0, 77.5], // Raichur
  [15.1, 77.1], // Ballari
  [14.1, 77.3], // Chitradurga east
  [13.3, 78.5], // Kolar east
  [12.6, 77.8], // Bengaluru south
  [11.6, 77.2], // Chamarajanagar
  [11.8, 76.1], // Kodagu south
  [12.45, 75.35], // Dakshina Kannada border
  [12.87, 74.82], // Mangalore coast
  [13.35, 74.69], // Udupi coast
  [14.09, 74.47], // Murudeshwar coast
  [14.82, 74.12], // Karwar coast
  [15.5, 74.32], // Belagavi west
  [16.3, 74.4],
  [16.9, 75.2], // Vijayapura
  [17.7, 76.4],
];

export const GHATS_RIDGE_GEO: [number, number][] = [
  [19.2, 73.7],
  [17.5, 73.75],
  [15.6, 74.25],
  [14.6, 74.65],
  [13.9, 74.95],
  [13.3, 75.3],
  [12.6, 75.65],
  [11.6, 76.4],
  [10.2, 77.3],
];

export interface IndiaMapLandmark {
  id: string;
  label: string;
  lat: number;
  lng: number;
  tier: "national" | "regional";
}

export const INDIA_MAP_LANDMARKS: IndiaMapLandmark[] = [
  { id: "new-delhi", label: "New Delhi", lat: 28.6139, lng: 77.209, tier: "national" },
  { id: "jaipur", label: "Jaipur", lat: 26.9124, lng: 75.7873, tier: "national" },
  { id: "varanasi", label: "Varanasi", lat: 25.3176, lng: 82.9739, tier: "national" },
  { id: "ahmedabad", label: "Ahmedabad", lat: 23.0225, lng: 72.5714, tier: "national" },
  { id: "kolkata", label: "Kolkata", lat: 22.5726, lng: 88.3639, tier: "national" },
  { id: "mumbai", label: "Mumbai", lat: 19.076, lng: 72.8777, tier: "national" },
  { id: "pune", label: "Pune", lat: 18.5204, lng: 73.8567, tier: "regional" },
  { id: "hyderabad", label: "Hyderabad", lat: 17.385, lng: 78.4867, tier: "national" },
  { id: "chennai", label: "Chennai", lat: 13.0827, lng: 80.2707, tier: "national" },
  { id: "tirupati", label: "Tirupati", lat: 13.6288, lng: 79.4192, tier: "regional" },
  { id: "kochi", label: "Kochi", lat: 9.9312, lng: 76.2673, tier: "national" },
  { id: "kanyakumari", label: "Kanyakumari", lat: 8.0883, lng: 77.5385, tier: "regional" },
];
