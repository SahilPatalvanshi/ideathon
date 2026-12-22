import { router } from "expo-router";
import { ArrowLeft, ArrowUp, History, LocateFixed, SquarePen } from "lucide-react-native";
import { useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChatCards, ChatHistory, SeeAll } from "@/components/chat-parts";
import { OfferDetailSheet } from "@/components/offer-detail-sheet";
import { Button, FormAlert, IconButton, Skeleton, Txt } from "@/components/ui";
import { locate, MAX_QUESTION, useChat } from "@/hooks/use-chat";
import { useAuth } from "@/lib/auth";
import { FONTS, useTheme } from "@/lib/theme";

const EXAMPLES = ["Veg thali under 200 within 3 km", "Aaj ke sabse acche offers dikhao", "हेयरकट कहाँ सस्ता है?", "સારી કુર્તી બતાવો"];

function Mine({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.bubble, styles.mine, { backgroundColor: colors.primary }]} accessibilityLabel={`You: ${text}`} accessible>
      <Txt color={colors.primaryForeground}>{text}</Txt>
    </View>
  );
}

/** The assistant, full screen (spec 014). Same chats as on the website. */
export default function ChatScreen() {
  const { user } = useAuth();
  // Only customers can open this screen; the user is briefly empty while logging out.
  return user ? <Chat userId={user.id} /> : null;
}

function Chat({ userId }: { userId: number }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const chat = useChat(userId);
  const [history, setHistory] = useState(false);
  const [draft, setDraft] = useState("");
  const [offerId, setOfferId] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);

  const { messages, asking } = chat;
  const empty = messages.length === 0 && !asking && !chat.loading && !chat.error;
  const lastAsked = messages.findLastIndex((m) => m.role === "user");

  async function send(text: string) {
    const question = text.trim();
    if (!question || asking || chat.loading) return;
    setDraft("");
    if (!(await chat.ask(question))) setDraft((now) => now || question);
  }

  async function askWithLocation() {
    setLocating(true);
    const found = await locate();
    setLocating(false);
    if (found) await send(messages[lastAsked]?.text ?? "");
    else chat.setError("Your phone didn't share your location. Write the name of your area instead, for example: near Satellite.");
  }

  function back() {
    if (history) setHistory(false);
    else if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.header, { paddingTop: insets.top + 6, borderBottomColor: colors.border }]}>
        <IconButton icon={ArrowLeft} label={history ? "Back to the chat" : "Back"} onPress={back} />
        <Txt heading size={19} weight="700" style={{ flex: 1 }} accessibilityRole="header">
          {history ? "Your chats" : "Ask AasPass"}
        </Txt>
        {!history && !empty ? (
          <IconButton
            icon={SquarePen}
            label="New chat"
            onPress={() => {
              chat.reset();
              setDraft("");
            }}
          />
        ) : null}
        {!history ? <IconButton icon={History} label="Your chats" onPress={() => setHistory(true)} /> : null}
      </View>

      {history ? (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 16 }]}>
          <ChatHistory
            onOpen={(id) => {
              setHistory(false);
              chat.open(id);
            }}
            onDeleted={(id) => id === chat.chatId && chat.reset()}
          />
        </ScrollView>
      ) : (
        <>
          <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {empty ? (
              <View style={{ gap: 16 }}>
                <View style={{ gap: 4 }}>
                  <Txt heading size={21} weight="700">
                    What are you looking for?
                  </Txt>
                  <Txt muted>Products, services, offers, shops and reels near you. Write in English, Hindi, Gujarati or a mix.</Txt>
                </View>
                {EXAMPLES.map((example) => (
                  <Pressable
                    key={example}
                    onPress={() => void send(example)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.example, { backgroundColor: colors.card, borderColor: pressed ? colors.primary : colors.border }]}
                  >
                    <Txt weight="500">{example}</Txt>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {chat.loading ? <Skeleton height={90} /> : null}
            {messages.map((m, i) =>
              m.role === "user" ? (
                <View
                  key={m.id}
                  // The newest question goes on top, so a long answer is read from its start.
                  onLayout={i === lastAsked ? (e) => list.current?.scrollTo({ y: e.nativeEvent.layout.y - 16, animated: true }) : undefined}
                >
                  <Mine text={m.text} />
                </View>
              ) : (
                <View key={m.id} style={{ gap: 8 }} accessibilityLiveRegion={i === messages.length - 1 ? "polite" : "none"}>
                  <View style={[styles.bubble, styles.theirs, { backgroundColor: colors.muted }]}>
                    <Txt selectable>{m.text}</Txt>
                  </View>
                  {m.cards.length > 0 ? <ChatCards cards={m.cards} onOffer={setOfferId} /> : null}
                  {m.more ? <SeeAll more={m.more} /> : null}
                  {m.gone > 0 ? (
                    <Txt size={12} muted>
                      {m.gone} {m.gone === 1 ? "result is" : "results are"} no longer available.
                    </Txt>
                  ) : null}
                  {m.ask_location && i === messages.length - 1 && !asking && !locating ? (
                    <Button
                      title="Use my location"
                      icon={LocateFixed}
                      variant="outline"
                      onPress={() => void askWithLocation()}
                      style={{ alignSelf: "flex-start" }}
                    />
                  ) : null}
                </View>
              ),
            )}
            {asking || locating ? (
              <View style={{ gap: 16 }} onLayout={() => list.current?.scrollToEnd({ animated: true })}>
                {asking ? <Mine text={asking} /> : null}
                <View style={[styles.bubble, styles.theirs, styles.thinking, { backgroundColor: colors.muted }]}>
                  <ActivityIndicator size="small" color={colors.mutedForeground} />
                  <Txt muted>Looking…</Txt>
                </View>
              </View>
            ) : null}
            {chat.error ? <FormAlert message={chat.error} /> : null}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 8) }]}>
            <View style={styles.row}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                maxLength={MAX_QUESTION}
                multiline
                submitBehavior="submit"
                returnKeyType="send"
                onSubmitEditing={() => void send(draft)}
                placeholder="Ask for anything near you"
                placeholderTextColor={colors.mutedForeground}
                accessibilityLabel="Your question"
                style={[styles.input, { backgroundColor: colors.field, borderColor: colors.input, color: colors.foreground, fontFamily: FONTS.body["400"] }]}
              />
              <Pressable
                onPress={() => void send(draft)}
                disabled={!draft.trim() || asking !== null}
                accessibilityRole="button"
                accessibilityLabel="Send"
                style={[styles.send, { backgroundColor: colors.primary, opacity: !draft.trim() || asking !== null ? 0.5 : 1 }]}
              >
                <ArrowUp size={22} color={colors.primaryForeground} />
              </Pressable>
            </View>
            <Txt size={12} muted center>
              AI can make mistakes. Messages go to an AI service, so don&apos;t share private details.
            </Txt>
          </View>
        </>
      )}
      <OfferDetailSheet offerId={offerId} onClose={() => setOfferId(null)} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingBottom: 6, borderBottomWidth: 1 },
  content: { padding: 16, gap: 16 },
  bubble: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 18 },
  mine: { alignSelf: "flex-end", maxWidth: "85%", borderBottomRightRadius: 6 },
  theirs: { alignSelf: "flex-start", maxWidth: "92%", borderBottomLeftRadius: 6 },
  thinking: { flexDirection: "row", alignItems: "center", gap: 10 },
  example: { minHeight: 48, justifyContent: "center", borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 10 },
  footer: { borderTopWidth: 1, paddingHorizontal: 12, paddingTop: 10, gap: 6 },
  row: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  input: { flex: 1, minHeight: 48, maxHeight: 130, borderWidth: 1, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12, fontSize: 16 },
  send: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
});
