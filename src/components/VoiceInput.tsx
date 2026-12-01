import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "./toast";

/** Speak a task instead of typing it: the browser's own speech recognition (Chrome / Edge, incl. Chrome on
 *  Android) writes the words into the box — the user checks them and presses Send. Nothing is sent by itself.
 *  English, Tamil or Hindi; the choice is remembered in this browser. */

const LANGS = [
  { code: "en-IN", label: "English" },
  { code: "ta-IN", label: "தமிழ்" },
  { code: "hi-IN", label: "हिंदी" },
];
const KEY = "sa-voice-lang";
const Recognition: any =
  typeof window !== "undefined" ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : undefined;
const ANDROID = typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);

const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(" ");

const ERRORS: Record<string, string> = {
  "not-allowed": "Allow the microphone for this site (the 🔒 icon next to the address) to speak your task.",
  "service-not-allowed": "Allow the microphone for this site (the 🔒 icon next to the address) to speak your task.",
  "audio-capture": "No microphone found — plug one in or check your sound settings.",
  "network": "Voice typing needs an internet connection — try again.",
  "language-not-supported": "This browser can't do voice typing in that language — try English or use Chrome.",
  "no-speech": "Didn't hear anything — tap the mic and speak again.",
};

export function VoiceInput({ value, onChange, maxLength = 500 }: {
  value: string; onChange: (text: string) => void; maxLength?: number;
}) {
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState(() => {
    try { return localStorage.getItem(KEY) || "en-IN"; } catch { return "en-IN"; }
  });
  const rec = useRef<any>(null);
  const base = useRef("");
  const heard = useRef("");

  useEffect(() => () => { try { rec.current?.abort(); } catch { /* already stopped */ } }, []);

  const pickLang = (code: string) => {
    setLang(code);
    try { localStorage.setItem(KEY, code); } catch { /* private window */ }
  };

  const start = () => {
    if (!Recognition) {
      toast.info("Voice typing works in Chrome or Edge — open Super Agent there to speak your task.");
      return;
    }
    const r = new Recognition();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = !ANDROID;               // Chrome on Android repeats words in continuous mode
    r.maxAlternatives = 1;
    base.current = value;
    heard.current = "";
    r.onresult = (e: any) => {
      let finals = "", interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const t = e.results[i][0]?.transcript ?? "";
        if (e.results[i].isFinal) finals += t + " "; else interim += t;
      }
      heard.current = finals;
      onChange(join(base.current, finals + interim).slice(0, maxLength));
    };
    r.onerror = (e: any) => {
      if (e.error !== "aborted") toast.err(ERRORS[e.error] ?? "Voice typing stopped — try again.");
    };
    r.onend = () => {
      setListening(false);
      rec.current = null;
      if (heard.current.trim()) onChange(join(base.current, heard.current).slice(0, maxLength));
    };
    try {
      r.start();
      rec.current = r;
      setListening(true);
    } catch {
      toast.err("Couldn't start the microphone — try again.");
    }
  };

  const stop = () => { try { rec.current?.stop(); } catch { setListening(false); } };

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={listening ? stop : start}
        title={listening ? "Stop listening" : "Speak your task"}
        aria-label={listening ? "Stop listening" : "Speak your task"}
        aria-pressed={listening}
        className={cn(
          "flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs cursor-pointer",
          listening ? "animate-pulse border-err/50 bg-err/10 text-err" : "border-border text-muted hover:border-accent/50 hover:text-fg",
        )}
      >
        {listening ? <Square className="size-3.5" /> : <Mic className="size-3.5" />}
        {listening && <span>Listening…</span>}
      </button>
      <select
        value={lang}
        onChange={(e) => pickLang(e.target.value)}
        disabled={listening}
        aria-label="Voice language"
        title="Language you'll speak in"
        className="h-8 rounded-lg border border-border bg-transparent px-1.5 text-xs text-muted outline-none hover:text-fg cursor-pointer disabled:opacity-50"
      >
        {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
      </select>
    </div>
  );
}
