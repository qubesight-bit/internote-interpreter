import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildContext, completionSuffix, currentPrefix, mergeRemote, rankCandidates, resolveLang, wordCount,
  type Domain, type Lang,
} from "@/lib/predict";
import { fetchRemoteSuggestion } from "@/lib/openrouter";

type RemoteState = "idle" | "loading" | "error";

const seg = "rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const segOn = "bg-primary text-primary-foreground";
const segOff = "text-muted-foreground hover:bg-secondary";

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-lg border bg-card p-1">
      {options.map((o) => (
        <button key={o.v} type="button" role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)} className={`${seg} ${value === o.v ? segOn : segOff}`}>
          {o.l}
        </button>
      ))}
    </div>
  );
}

export function NotepadEditor() {
  const [text, setText] = useState("");
  const [cursor, setCursor] = useState(0);
  const [lang, setLang] = useState<Lang>("auto");
  const [domain, setDomain] = useState<Domain>("medical");
  const [selected, setSelected] = useState(0);
  const [dismissedAt, setDismissedAt] = useState<string | null>(null);
  const [remoteGhost, setRemoteGhost] = useState<{ text: string; cursor: number; value: string } | null>(null);
  const [remoteState, setRemoteState] = useState<RemoteState>("idle");
  const [remoteError, setRemoteError] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("openai/gpt-4o-mini");
  const [remoteEnabled, setRemoteEnabled] = useState(false);
  const [testMsg, setTestMsg] = useState<{ ok: boolean; msg: string } | null>(null);
  const [testing, setTesting] = useState(false);

  const taRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const latest = useRef({ text, cursor });
  latest.current = { text, cursor };

  const effLang = resolveLang(lang, text.slice(0, cursor));
  const prefix = currentPrefix(text, cursor);
  const stateKey = `${text}|${cursor}`;
  const dismissed = dismissedAt === stateKey;
  const local = useMemo(() => (dismissed || cursor < 0 ? [] : rankCandidates(text.slice(0, cursor), effLang, domain)), [text, cursor, effLang, domain, dismissed]);
  const remoteValid = !!remoteGhost && remoteGhost.text === text && remoteGhost.cursor === cursor && !dismissed;
  const suggestions = remoteValid ? mergeRemote(local, remoteGhost!.value, prefix) : local;
  const sel = Math.min(selected, Math.max(0, suggestions.length - 1));
  const current = suggestions[sel];
  const ghost = cursor < 0 || !current || current.fix ? "" : completionSuffix(prefix, current.word);

  useEffect(() => setSelected(0), [prefix]);

  // Remote prediction: debounce 350ms, abort stale, ignore if text/cursor changed.
  useEffect(() => {
    abortRef.current?.abort();
    if (!remoteEnabled || !apiKey.trim() || !model.trim() || dismissed || !prefix || cursor < 0) {
      setRemoteState("idle");
      return;
    }
    const snap = { text, cursor };
    const t = setTimeout(async () => {
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setRemoteState("loading");
      try {
        const value = await fetchRemoteSuggestion({ apiKey: apiKey.trim(), model: model.trim(), context: buildContext(snap.text, snap.cursor), lang: resolveLang(lang, snap.text.slice(0, snap.cursor)), domain, signal: ctrl.signal });
        if (latest.current.text !== snap.text || latest.current.cursor !== snap.cursor) return;
        setRemoteGhost(value ? { ...snap, value } : null);
        setRemoteState("idle");
        setRemoteError("");
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setRemoteState("error");
        setRemoteError((e as Error).message || "Request failed");
      }
    }, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, cursor, remoteEnabled, apiKey, model, lang, domain, dismissed, prefix]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const syncCursor = () => {
    const ta = taRef.current;
    if (ta) setCursor(ta.selectionStart === ta.selectionEnd ? ta.selectionStart : -1);
  };

  const accept = useCallback(() => {
    if (!current || cursor < 0) return false;
    const after = text.slice(cursor);
    const space = /^\s/.test(after) ? "" : " ";
    const start = cursor - prefix.length;
    const word = current.fix ? current.word : prefix + completionSuffix(prefix, current.word);
    const next = text.slice(0, start) + word + space + after;
    const pos = start + word.length + 1;
    setText(next);
    setCursor(pos);
    setRemoteGhost(null);
    requestAnimationFrame(() => taRef.current?.setSelectionRange(pos, pos));
    return true;
  }, [current, prefix, text, cursor]);

  const clearNotes = () => {
    setText(""); setCursor(0); setRemoteGhost(null); abortRef.current?.abort();
    taRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "x") { e.preventDefault(); clearNotes(); return; }
    if (e.key === "Tab" && current) { e.preventDefault(); accept(); return; }
    if (e.key === "Escape" && (ghost || suggestions.length)) { e.preventDefault(); setDismissedAt(stateKey); abortRef.current?.abort(); return; }
    if (suggestions.length > 1 && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const d = e.key === "ArrowDown" ? 1 : -1;
      setSelected((sel + d + suggestions.length) % suggestions.length);
    }
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "x" && document.activeElement !== taRef.current) { e.preventDefault(); clearNotes(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const testConnection = async () => {
    setTesting(true); setTestMsg(null);
    try {
      const v = await fetchRemoteSuggestion({ apiKey: apiKey.trim(), model: model.trim(), context: "The fictional patient arrived at the clinic and the interpreter", lang: "en", domain: "general" });
      setTestMsg({ ok: true, msg: `Connected. Sample: “…${v || "(empty)"}”` });
    } catch (e) {
      setTestMsg({ ok: false, msg: (e as Error).message || "Connection failed" });
    } finally { setTesting(false); }
  };

  const showGhost = cursor >= 0 && ghost;

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <header className="flex flex-wrap items-center gap-3 border-b bg-card px-4 py-3 sm:px-6">
        <h1 className="mr-auto text-lg font-semibold tracking-tight">InterNote <span className="text-primary">AI</span></h1>
        <Segmented label="Language" value={lang} onChange={setLang} options={[{ v: "en", l: "EN" }, { v: "es", l: "ES" }, { v: "auto", l: "Auto" }]} />
        <Segmented label="Vocabulary" value={domain} onChange={setDomain} options={[{ v: "medical", l: "Medical" }, { v: "general", l: "General" }, { v: "legal", l: "Legal" }]} />
        <button type="button" onClick={() => setHelpOpen((v) => !v)} aria-expanded={helpOpen} className={`${seg} border ${segOff}`}>Keys</button>
        <button type="button" onClick={() => setSettingsOpen((v) => !v)} aria-expanded={settingsOpen} className={`${seg} border ${settingsOpen ? segOn : segOff}`}>Settings</button>
      </header>

      {helpOpen && (
        <section aria-label="Keyboard help" className="border-b bg-muted px-6 py-3 text-sm">
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {[["Tab", "Accept word + space"], ["Esc", "Dismiss"], ["↑ / ↓", "Choose suggestion"], ["Ctrl+Shift+X", "Clear notes"]].map(([k, d]) => (
              <li key={k}><kbd className="rounded border bg-card px-1.5 py-0.5 font-mono text-xs">{k}</kbd> <span className="text-muted-foreground">{d}</span></li>
            ))}
          </ul>
        </section>
      )}

      {settingsOpen && (
        <section aria-label="Remote prediction settings" className="border-b bg-card px-6 py-4">
          <div className="mx-auto grid max-w-4xl gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">OpenRouter API key</span>
              <input type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="sk-or-…" className="rounded-md border bg-background px-3 py-2 font-mono text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              <span className="text-xs text-muted-foreground">Kept in memory only. Cleared when you close or reload the tab.</span>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Model ID</span>
              <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="provider/model" className="rounded-md border bg-background px-3 py-2 font-mono text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </label>
            <div role="note" className="rounded-md bg-warning p-3 text-sm text-warning-foreground md:col-span-2">
              <strong>Privacy warning:</strong> when enabled, up to 450 characters of text before your cursor are sent to OpenRouter and the selected model provider. Use only fictional training text unless your employer has authorized this provider and the required privacy safeguards.
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={remoteEnabled} onChange={(e) => setRemoteEnabled(e.target.checked)} className="h-4 w-4 accent-primary" />
              I understand — enable remote prediction
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" disabled={!apiKey.trim() || !model.trim() || testing} onClick={testConnection} className={`${seg} ${segOn} disabled:opacity-50`}>
                {testing ? "Testing…" : "Test connection"}
              </button>
              {testMsg && <span role="status" className={`text-sm ${testMsg.ok ? "text-primary" : "text-destructive"}`}>{testMsg.msg}</span>}
            </div>
          </div>
        </section>
      )}

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:px-6">
        <div className="relative flex-1 overflow-hidden rounded-lg border bg-card shadow-sm focus-within:ring-2 focus-within:ring-ring">
          <div ref={mirrorRef} aria-hidden className="editor-surface pointer-events-none absolute inset-0 overflow-hidden text-transparent">
            {text.slice(0, showGhost ? cursor : text.length)}
            {showGhost && <span className="text-ghost">{ghost}</span>}
            {showGhost && text.slice(cursor)}
            {"\u200b"}
          </div>
          <textarea
            ref={taRef}
            aria-label="Interpreter notes"
            aria-describedby="sugg-status"
            spellCheck={false}
            autoFocus
            value={text}
            placeholder="Start typing notes… (fictional text only for remote prediction)"
            onChange={(e) => { setText(e.target.value); setCursor(e.target.selectionStart); }}
            onSelect={syncCursor}
            onClick={syncCursor}
            onKeyDown={onKeyDown}
            onKeyUp={(e) => { if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key) || (!suggestions.length && ["ArrowUp", "ArrowDown"].includes(e.key))) syncCursor(); }}
            onScroll={(e) => { if (mirrorRef.current) mirrorRef.current.scrollTop = e.currentTarget.scrollTop; }}
            className="editor-surface relative block h-full min-h-[60vh] w-full resize-none bg-transparent text-foreground caret-primary placeholder:text-muted-foreground focus:outline-none"
          />
        </div>

        <div className="mt-3 flex min-h-9 flex-wrap items-center gap-2" aria-live="polite" id="sugg-status">
          {suggestions.length > 0 ? (
            <ul role="listbox" aria-label="Suggestions" className="flex flex-wrap gap-1.5">
              {suggestions.map((c, i) => (
                <li key={c.word} role="option" aria-selected={i === sel}>
                  <button type="button" tabIndex={-1} onMouseDown={(e) => { e.preventDefault(); setSelected(i); }} className={`rounded-md border px-2.5 py-1 font-mono text-sm ${i === sel ? "border-primary bg-accent text-accent-foreground" : "bg-card text-muted-foreground"}`}>{c.fix ? `→ ${c.word}` : c.word}</button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </main>

      <footer className="flex flex-wrap items-center gap-4 border-t bg-card px-6 py-2 text-xs text-muted-foreground">
        <span>{wordCount(text)} words</span>
        <span>Lang: {effLang.toUpperCase()}{lang === "auto" ? " (auto)" : ""}</span>
        <span>
          Remote: {!remoteEnabled ? "off (dictionary only)" : remoteState === "loading" ? "loading…" : remoteState === "error" ? <span className="text-destructive">error — using dictionary ({remoteError})</span> : "on"}
        </span>
        <span className="ml-auto">Notes are never saved. Ctrl+Shift+X clears.</span>
      </footer>
    </div>
  );
}
