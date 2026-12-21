"use client";

import { AlertCircle, Loader2, Plus, Sparkles, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, post } from "@/lib/api";
import type { GeneratedTags, TagLang, TagSet } from "@/lib/types";
import { cn } from "@/lib/utils";

export const TAG_LANGS: { lang: TagLang; label: string; hint: string; placeholder: string }[] = [
  { lang: "en", label: "English", hint: "English words", placeholder: "cotton kurti" },
  { lang: "hinglish", label: "Hinglish", hint: "Hindi in English letters", placeholder: "suti kurti" },
  { lang: "gujlish", label: "Gujlish", hint: "Gujarati in English letters", placeholder: "sutrau kurti" },
  { lang: "hi", label: "हिंदी", hint: "Hindi script", placeholder: "सूती कुर्ती" },
  { lang: "gu", label: "ગુજરાતી", hint: "Gujarati script", placeholder: "સુતરાઉ કુર્તી" },
];

const MAX_TAG_LEN = 40;
const MAX_PER_LANG = 15;

// Same rules as the backend (app/catalog/tags.py).
const LATIN = /^[a-z0-9 .&'+/-]+$/;
const SCRIPT: Record<TagLang, RegExp> = {
  en: LATIN,
  hinglish: LATIN,
  gujlish: LATIN,
  hi: /^[ऀ-ॿ ]+$/,
  gu: /^[઀-૿ ]+$/,
};
const SCRIPT_NAME: Record<TagLang, string> = {
  en: "English letters",
  hinglish: "English letters",
  gujlish: "English letters",
  hi: "Hindi (Devanagari) letters",
  gu: "Gujarati letters",
};

export const emptyTags = (): TagSet => ({ en: [], hi: [], gu: [], hinglish: [], gujlish: [] });

export function tagCount(tags: TagSet): number {
  return TAG_LANGS.reduce((n, { lang }) => n + tags[lang].length, 0);
}

const normalize = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase();

function tagProblem(lang: TagLang, tag: string): string | null {
  if (!tag) return null;
  if (tag.length > MAX_TAG_LEN) return `Keep each tag to ${MAX_TAG_LEN} characters`;
  if (!SCRIPT[lang].test(tag)) return `Use only ${SCRIPT_NAME[lang]} here`;
  return null;
}

function merge(a: TagSet, b: TagSet): TagSet {
  const out = emptyTags();
  for (const { lang } of TAG_LANGS) out[lang] = [...new Set([...a[lang], ...b[lang]])].slice(0, MAX_PER_LANG);
  return out;
}

/** Text the add box still holds is added on save too, so a typed tag is never lost. */
export function withPending(tags: TagSet, pending: Partial<Record<TagLang, string>>): TagSet {
  const out = { ...tags };
  for (const { lang } of TAG_LANGS) {
    const tag = normalize(pending[lang] ?? "");
    if (tag && !tagProblem(lang, tag) && !out[lang].includes(tag) && out[lang].length < MAX_PER_LANG) {
      out[lang] = [...out[lang], tag];
    }
  }
  return out;
}

/**
 * Multilingual search tags for one product or service (spec 008 US1). "Generate tags" asks our own
 * tag model for words in English, Hinglish, Gujlish, Hindi and Gujarati; the shopkeeper removes
 * wrong ones and adds their own. Nothing is saved until the item form is saved.
 */
export function TagEditor({
  name,
  description,
  tags,
  onChange,
  pending,
  onPendingChange,
  errors,
}: {
  name: string;
  description: string;
  tags: TagSet;
  onChange: (tags: TagSet) => void;
  pending: Partial<Record<TagLang, string>>;
  onPendingChange: (pending: Partial<Record<TagLang, string>>) => void;
  /** Server errors by language. */
  errors: Partial<Record<TagLang, string>>;
}) {
  const [generating, setGenerating] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [genError, setGenError] = useState<string | null>(null);
  const [offer, setOffer] = useState<TagSet | null>(null); // new tags waiting for "replace or add"
  const [localErrors, setLocalErrors] = useState<Partial<Record<TagLang, string>>>({});
  const mounted = useRef(true);
  const hintId = useId();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!generating) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [generating]);

  const canGenerate = name.trim().length >= 2 && !generating;
  const total = tagCount(tags);

  async function generate() {
    if (!canGenerate) return;
    setGenerating(true);
    setSeconds(0);
    setGenError(null);
    setOffer(null);
    try {
      const res = await post<GeneratedTags>("/shopkeeper/catalog/generate-tags", {
        name: name.trim(),
        description: description.trim() || null,
      });
      if (!mounted.current) return;
      if (total === 0) onChange(res.tags);
      else setOffer(res.tags);
    } catch (err) {
      if (!mounted.current) return;
      setGenError(
        err instanceof ApiError && err.status !== 0
          ? err.message
          : "Couldn't make tags right now. Check your connection, or type your own tags below.",
      );
    } finally {
      if (mounted.current) setGenerating(false);
    }
  }

  function add(lang: TagLang) {
    const tag = normalize(pending[lang] ?? "");
    if (!tag) return;
    const problem = tagProblem(lang, tag);
    if (problem) {
      setLocalErrors((e) => ({ ...e, [lang]: problem }));
      return;
    }
    if (tags[lang].length >= MAX_PER_LANG) {
      setLocalErrors((e) => ({ ...e, [lang]: `Up to ${MAX_PER_LANG} tags per language` }));
      return;
    }
    if (!tags[lang].includes(tag)) onChange({ ...tags, [lang]: [...tags[lang], tag] });
    onPendingChange({ ...pending, [lang]: "" });
  }

  function remove(lang: TagLang, tag: string) {
    onChange({ ...tags, [lang]: tags[lang].filter((t) => t !== tag) });
  }

  return (
    <fieldset className="grid gap-3 rounded-2xl border bg-muted/30 p-4">
      <legend className="sr-only">Search tags</legend>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold" aria-hidden="true">Search tags</p>
          <p id={hintId} className="mt-0.5 max-w-md text-xs text-muted-foreground">
            Helps customers find this when they type in Hindi, Gujarati, Hinglish or Gujlish, even with spelling mistakes.
            Customers don&apos;t see the tags.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => void generate()}
          disabled={!canGenerate}
          aria-describedby={hintId}
          className="min-h-11 border-primary/40 text-primary hover:bg-primary/5"
        >
          {generating ? (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Sparkles aria-hidden="true" />
          )}
          {generating ? "Making tags…" : total > 0 ? "Generate again" : "Generate tags"}
        </Button>
      </div>

      <div aria-live="polite" className="empty:hidden">
        {name.trim().length < 2 && !generating && (
          <p className="text-xs text-muted-foreground">Type the name first, then tap Generate tags.</p>
        )}
        {generating && (
          <p className="text-xs text-muted-foreground">
            Making tags in 5 languages… this usually takes 20 to 60 seconds{seconds >= 5 ? ` (${seconds} s)` : ""}. You can keep filling the form.
          </p>
        )}
      </div>

      {genError && (
        <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
          <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" /> {genError}
        </p>
      )}

      {offer && (
        <div role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-card p-3 text-sm">
          <span className="mr-auto font-medium">{tagCount(offer)} new tags are ready. Replace your current tags?</span>
          <Button type="button" size="sm" className="min-h-11" onClick={() => { onChange(offer); setOffer(null); }}>
            Replace
          </Button>
          <Button type="button" size="sm" variant="outline" className="min-h-11" onClick={() => { onChange(merge(tags, offer)); setOffer(null); }}>
            Add to mine
          </Button>
          <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={() => setOffer(null)}>
            Keep mine
          </Button>
        </div>
      )}

      <div className="grid gap-3">
        {TAG_LANGS.map(({ lang, label, hint, placeholder }) => {
          const err = localErrors[lang] ?? errors[lang];
          const inputId = `tag-${lang}`;
          return (
            <div key={lang} className="grid gap-1.5">
              <label htmlFor={inputId} className="text-xs font-semibold">
                {label} <span className="font-normal text-muted-foreground">· {hint}</span>
              </label>
              {tags[lang].length > 0 && (
                <ul className="flex flex-wrap gap-1.5" aria-label={`${label} tags`}>
                  {tags[lang].map((tag) => (
                    <li key={tag}>
                      <span className="inline-flex min-h-9 items-center rounded-full border bg-card pl-3 text-sm">
                        {tag}
                        <button
                          type="button"
                          onClick={() => remove(lang, tag)}
                          aria-label={`Remove tag ${tag}`}
                          className="-my-1 grid size-11 place-items-center rounded-full text-muted-foreground hover:text-destructive focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          <X className="size-3.5" aria-hidden="true" />
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <Input
                  id={inputId}
                  value={pending[lang] ?? ""}
                  onChange={(e) => {
                    onPendingChange({ ...pending, [lang]: e.target.value });
                    setLocalErrors((x) => ({ ...x, [lang]: undefined }));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      add(lang);
                    }
                  }}
                  maxLength={MAX_TAG_LEN}
                  placeholder={`Add a tag, like ${placeholder}`}
                  lang={lang === "hi" ? "hi" : lang === "gu" ? "gu" : undefined}
                  aria-invalid={err ? true : undefined}
                  aria-describedby={err ? `${inputId}-error` : undefined}
                  className={cn("h-11 rounded-xl bg-card", err && "border-destructive")}
                />
                <Button type="button" variant="outline" className="min-h-11" onClick={() => add(lang)} aria-label={`Add ${label} tag`}>
                  <Plus aria-hidden="true" />
                </Button>
              </div>
              {err && (
                <p id={`${inputId}-error`} className="flex items-center gap-1.5 text-xs font-medium text-destructive">
                  <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" /> {err}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
