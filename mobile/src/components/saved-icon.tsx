import { createLucideIcon } from "lucide-react-native";

/** The one icon for "Saved" everywhere, same as the website: a bold bookmark with a deep notch. Filled when saved. */
export const SavedIcon = createLucideIcon("saved", [
  ["path", { d: "M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16l-8-6.2z", strokeWidth: "2.4", key: "saved" }],
]);
