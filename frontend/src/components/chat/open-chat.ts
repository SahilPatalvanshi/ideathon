/** Lets a page open the assistant from its own button (the Nearby side panel on computers). */
export const OPEN_CHAT_EVENT = "aaspass:open-chat";

export function openChat() {
  window.dispatchEvent(new Event(OPEN_CHAT_EVENT));
}
