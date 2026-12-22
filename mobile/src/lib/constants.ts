import type { Gender, Language, ReportReason } from "./types";

/** Cities a user can pick. Keep in step with backend/app/core/cities.py. */
export const CITIES = [
  "Ahmedabad",
  "Gandhinagar",
  "Vadodara",
  "Surat",
  "Rajkot",
  "Bhavnagar",
  "Jamnagar",
  "Anand",
  "Mehsana",
  "Mumbai",
  "Pune",
  "Delhi",
  "Bengaluru",
] as const;

export const DEFAULT_CITY = "Ahmedabad";

export const RADIUS_OPTIONS = [
  { value: 500, label: "500 m" },
  { value: 1000, label: "1 km" },
  { value: 3000, label: "3 km" },
  { value: 5000, label: "5 km" },
  { value: 10000, label: "10 km" },
] as const;

export const DEFAULT_RADIUS = 5000;

export type OfferFilter = "all" | "active" | "10" | "20" | "50";

export const OFFER_FILTERS: { value: OfferFilter; label: string }[] = [
  { value: "all", label: "All shops" },
  { value: "active", label: "With active offers" },
  { value: "10", label: "10% or more off" },
  { value: "20", label: "20% or more off" },
  { value: "50", label: "50% or more off" },
];

export const GENDERS: { value: Gender; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "non_binary", label: "Non-binary" },
  { value: "prefer_not", label: "Prefer not to say" },
];

export const LANGUAGES: { value: Language; label: string; native: string }[] = [
  { value: "en", label: "English", native: "English" },
  { value: "hi", label: "Hindi", native: "हिंदी" },
  { value: "gu", label: "Gujarati", native: "ગુજરાતી" },
];

export const INTERESTS: { value: string; label: string; icon: string }[] = [
  { value: "food-restaurants", label: "Food & Restaurants", icon: "utensils" },
  { value: "fashion-footwear", label: "Fashion & Footwear", icon: "shirt" },
  { value: "salon-beauty", label: "Salon & Beauty", icon: "scissors" },
  { value: "car-bike-service", label: "Car & Bike Service", icon: "car" },
  { value: "health-fitness", label: "Health & Fitness", icon: "dumbbell" },
];

export const MAX_INTERESTS = 5;
export const MAX_BIO = 160;
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

/** The latest date of birth we accept: 13 years ago today, as YYYY-MM-DD. */
export function latestBirthDate(today = new Date()): string {
  const d = new Date(today.getFullYear() - 13, today.getMonth(), today.getDate());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const REPORT_REASONS: { value: ReportReason; label: string; hint: string }[] = [
  { value: "spam", label: "Spam", hint: "Repeated, misleading or unrelated posts" },
  { value: "wrong_offer", label: "Wrong or fake offer", hint: "The offer isn't real or the shop won't honour it" },
  { value: "inappropriate", label: "Inappropriate content", hint: "Offensive, violent or adult content" },
  { value: "fake_shop", label: "Not a real shop", hint: "The shop doesn't exist at this place" },
  { value: "other", label: "Something else", hint: "Tell us what is wrong" },
];

export const SEARCH_EXAMPLES = ["kurti", "joota", "chappal", "haircut", "combo", "कुर्ती", "ચંપલ", "mithai"];
