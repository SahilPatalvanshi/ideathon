"use client";

import { Dialog } from "@base-ui/react/dialog";
import { ArrowLeft, ArrowUp, History, Loader2, LocateFixed, MessageCircleMore, SquarePen, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChatCards, SeeAll } from "@/components/chat/chat-cards";
import { ChatHistory } from "@/components/chat/chat-history";
import { OPEN_CHAT_EVENT } from "@/components/chat/open-chat";
import { MAX_QUESTION, useChat } from "@/components/chat/use-chat";
import { OfferDetailSheet } from "@/components/offers/offer-detail-sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { rememberLocation, roundCoord } from "@/lib/geo";
import type { ChatMessage } from "@/lib/types";
import { cn } from "@/lib/utils";

const EXAMPLES = ["Veg thali under 200 within 3 km", "Aaj ke sabse acche offers dikhao", "हेयरकट कहाँ सस्ता है?", "સારી કુર્તી બતાવો"];

const WIDE = "(min-width: 1024px)";
function useWide(): boolean {
  return useSyncExternalStore(
    (listener) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", listener);
      return () => query.removeEventListener("change", listener);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

/** Ask the browser where the customer is and remember it for this tab. False when it won't say. */
function locate(): Promise<boolean> {
  return new Promise((resolve) => {
    if (!window.isSecureContext || !("geolocation" in navigator)) return resolve(false);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        rememberLocation({ latitude: roundCoord(pos.coords.latitude), longitude: roundCoord(pos.coords.longitude) });
        resolve(true);
      },
      () => resolve(false),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  });
}

function Bubble({ children }: { children: string }) {
  return (
    <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-primary-foreground">
      <span className="sr-only">You: </span>
      {children}
    </p>
  );
}

function Answer({
  message,
  onOffer,
  onLeave,
  onLocate,
}: {
  message: ChatMessage;
  onOffer: (id: number) => void;
  onLeave: () => void;
  /** Set on the last answer only. */
  onLocate: (() => void) | null;
}) {
  return (
    <div className="grid grid-cols-1 gap-2">
      <p className="w-fit max-w-[92%] whitespace-pre-wrap break-words rounded-2xl rounded-bl-md bg-muted px-4 py-2.5">
        <span className="sr-only">Assistant: </span>
        {message.text}
      </p>
      {message.cards.length > 0 && <ChatCards cards={message.cards} onOffer={onOffer} onLeave={onLeave} />}
      {message.more && <SeeAll more={message.more} onLeave={onLeave} />}
      {message.gone > 0 && (
        <p className="text-xs text-muted-foreground">
          {message.gone} {message.gone === 1 ? "result is" : "results are"} no longer available.
        </p>
      )}
      {message.ask_location && onLocate && (
        <Button variant="outline" className="h-11 w-fit" onClick={onLocate}>
          <LocateFixed aria-hidden="true" /> Use my location
        </Button>
      )}
    </div>
  );
}

function Thinking() {
  return (
    <div role="status" className="flex w-fit items-center gap-2 rounded-2xl rounded-bl-md bg-muted px-4 py-2.5 text-muted-foreground">
      <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Looking…
    </div>
  );
}

/** Above the phone's bottom bar; moved where a page has its own controls in that corner. */
function buttonPlace(pathname: string): string {
  if (pathname.startsWith("/customer/reels")) return "right-2 top-44 lg:bottom-6 lg:right-6 lg:top-auto";
  if (pathname.startsWith("/customer/nearby")) {
    // Over the bottom sheet on phones (not over an open shop card). On computers the side panel has its own chat button.
    return "right-3 bottom-[calc(10.5rem+env(safe-area-inset-bottom))] max-lg:in-[body:has([data-shop-preview])]:hidden lg:hidden";
  }
  return "right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-6 lg:right-6";
}

/** The assistant's round button and its panel, on every customer page (spec 014). */
export function ChatLauncher() {
  const pathname = usePathname();
  const wide = useWide();
  const chat = useChat();
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState(false);
  const [draft, setDraft] = useState("");
  const [offerId, setOfferId] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const lastQuestion = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);

  const { messages, asking } = chat;
  const empty = messages.length === 0 && !asking && !chat.loading && !chat.error;
  const lastAsked = messages.findLastIndex((m) => m.role === "user");

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_CHAT_EVENT, show);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, show);
  }, []);

  // While waiting, show the newest line; then the question on top, so a long answer is read from its start.
  useEffect(() => {
    if (!open || history) return;
    (asking ? end : lastQuestion).current?.scrollIntoView({ block: asking ? "end" : "start" });
  }, [open, history, asking, messages.length]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || asking || chat.loading) return;
    setDraft("");
    if (!(await chat.ask(question))) setDraft((now) => now || question);
    box.current?.focus({ preventScroll: true });
  }

  async function askWithLocation() {
    setLocating(true);
    const found = await locate();
    setLocating(false);
    if (found) await send(messages[lastAsked]?.text ?? "");
    else chat.setError("Your browser didn't share your location. Write the name of your area instead, for example: near Satellite.");
  }

  const startNew = () => {
    chat.reset();
    setHistory(false);
    setDraft("");
  };
  // On phones the chat covers the page, so opening a result closes it. It is still there when opened again.
  const leave = () => {
    if (!wide) setOpen(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen} modal={!wide} disablePointerDismissal>
      <Dialog.Trigger
        aria-label="Ask the AasPass assistant"
        title="Ask the AasPass assistant"
        className={cn(
          "fixed z-40 grid size-14 cursor-pointer place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
          buttonPlace(pathname),
          open && "invisible",
        )}
      >
        <MessageCircleMore className="size-7" aria-hidden="true" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup
          initialFocus={box}
          className="fixed inset-0 z-50 flex flex-col bg-background text-foreground outline-none transition duration-200 data-ending-style:translate-y-10 data-ending-style:opacity-0 data-starting-style:translate-y-10 data-starting-style:opacity-0 motion-reduce:transition-none lg:inset-y-3 lg:left-auto lg:right-3 lg:w-[26rem] lg:rounded-3xl lg:border lg:shadow-2xl"
        >
          <header className="flex items-center gap-1 border-b py-2 pl-4 pr-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
            {history && (
              <Button variant="ghost" size="icon" className="-ml-2 size-11" aria-label="Back to the chat" onClick={() => setHistory(false)}>
                <ArrowLeft aria-hidden="true" />
              </Button>
            )}
            <Dialog.Title className="mr-auto font-heading text-lg font-bold">{history ? "Your chats" : "Ask AasPass"}</Dialog.Title>
            {!history && (
              <>
                {!empty && (
                  <Button variant="ghost" size="icon" className="size-11" aria-label="New chat" title="New chat" onClick={startNew}>
                    <SquarePen aria-hidden="true" />
                  </Button>
                )}
                <Button variant="ghost" size="icon" className="size-11" aria-label="Your chats" title="Your chats" onClick={() => setHistory(true)}>
                  <History aria-hidden="true" />
                </Button>
              </>
            )}
            <Dialog.Close render={<Button variant="ghost" size="icon" className="size-11" aria-label="Close" />}>
              <X aria-hidden="true" />
            </Dialog.Close>
          </header>

          {history ? (
            <div className="flex-1 overflow-y-auto p-4">
              <ChatHistory
                onOpen={(id) => {
                  setHistory(false);
                  void chat.open(id);
                }}
                onDeleted={(id) => id === chat.chatId && chat.reset()}
              />
            </div>
          ) : (
            <>
              <div role="log" aria-label="Chat" className="flex flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-4 text-[15px] leading-relaxed">
                {empty && (
                  <div className="my-auto grid gap-4">
                    <div>
                      <p className="font-heading text-xl font-bold">What are you looking for?</p>
                      <p className="mt-1 text-muted-foreground">
                        Products, services, offers, shops and reels near you. Write in English, Hindi, Gujarati or a mix.
                      </p>
                    </div>
                    <ul className="grid gap-2">
                      {EXAMPLES.map((example) => (
                        <li key={example}>
                          <button
                            type="button"
                            onClick={() => void send(example)}
                            className="min-h-11 w-full rounded-2xl border bg-card px-4 py-2.5 text-left font-medium hover:border-primary/40 hover:bg-accent/50 focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            {example}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {chat.loading && (
                  <div className="grid gap-3" aria-busy="true">
                    <Skeleton className="ml-auto h-11 w-2/3 rounded-2xl" />
                    <Skeleton className="h-20 rounded-2xl" />
                  </div>
                )}
                {messages.map((m, i) =>
                  m.role === "user" ? (
                    <div key={m.id} ref={i === lastAsked ? lastQuestion : undefined} className="scroll-mt-4">
                      <Bubble>{m.text}</Bubble>
                    </div>
                  ) : (
                    <Answer
                      key={m.id}
                      message={m}
                      onOffer={setOfferId}
                      onLeave={leave}
                      onLocate={i === messages.length - 1 && !asking && !locating ? () => void askWithLocation() : null}
                    />
                  ),
                )}
                {asking && <Bubble>{asking}</Bubble>}
                {(asking || locating) && <Thinking />}
                {chat.error && (
                  <p role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
                    {chat.error}
                  </p>
                )}
                <div ref={end} />
              </div>

              <form
                className="border-t px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(draft);
                }}
              >
                <div className="flex items-end gap-2">
                  <label htmlFor="chat-question" className="sr-only">Your question</label>
                  <Textarea
                    id="chat-question"
                    ref={box}
                    value={draft}
                    maxLength={MAX_QUESTION}
                    rows={1}
                    placeholder="Ask for anything near you"
                    className="max-h-32 min-h-12 resize-none rounded-3xl bg-card px-4 py-3 md:text-base"
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      // Enter sends, Shift+Enter makes a new line; while an Indic keyboard is composing, Enter is its own.
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        void send(draft);
                      }
                    }}
                  />
                  <Button type="submit" size="icon" className="size-12 shrink-0 rounded-full" disabled={!draft.trim() || asking !== null} aria-label="Send">
                    <ArrowUp className="size-5" aria-hidden="true" />
                  </Button>
                </div>
                <p className="mt-1.5 px-2 text-center text-xs text-muted-foreground">
                  AI can make mistakes. Messages go to an AI service, so don&apos;t share private details.
                </p>
              </form>
            </>
          )}
          <OfferDetailSheet offerId={offerId} onClose={() => setOfferId(null)} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
