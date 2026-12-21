import type { Gender, Language } from "@/lib/types";

/** Optional profile details (spec 010). Values match backend/app/users/profile.py. */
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
