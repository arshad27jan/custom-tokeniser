import React, { useEffect, useMemo, useState } from "react";

/**
 * Simple Encode/Decode UI (only React). No extra UI elements.
 * - Pre-trains tokenizer on a small built-in corpus so it works out of the box.
 * - Shows straightforward mappings:
 *   Encode: Text -> Tokens -> IDs
 *   Decode: IDs -> Tokens -> Text
 */

// ---------------- Tokenizer core (same as before, trimmed options) ----------------
const DEFAULT_SPECIALS = ["<pad>", "<unk>", "<bos>", "<eos>"];
const TOKEN_REGEX = /\p{L}+(?:'\p{L}+)?|\d+(?:\.\d+)?|[^\s\p{L}\d]/gu;
const isPunct = (t) => t?.length === 1 && /[^\p{L}\d\s]/u.test(t);
const needsSpace = (prevTok, curTok) => {
  if (!prevTok) return false;
  if (isPunct(curTok)) return false;
  if (isPunct(prevTok)) return true;
  return true;
};

class Tokenizer {
  constructor() {
    this.lowercase = true;
    this.minFreq = 1;
    this.maxVocabSize = Infinity;
    this.specialTokens = [...DEFAULT_SPECIALS];
    this.freqs = new Map();
    this.id2tok = [];
    this.tok2id = new Map();
  }
  tokenize(text) {
    const src = String(text || "").toLowerCase();
    return Array.from(src.matchAll(TOKEN_REGEX), (m) => m[0]);
  }
  fit(corpus) {
    this.freqs.clear();
    const docs = Array.isArray(corpus) ? corpus : [corpus];
    for (const doc of docs) {
      if (!doc) continue;
      for (const t of this.tokenize(doc)) this.freqs.set(t, (this.freqs.get(t) || 0) + 1);
    }
    this.id2tok = [];
    this.tok2id.clear();
    // specials first
    for (const t of this.specialTokens) this._addToVocab(t);
    // by freq desc then lexicographic
    const entries = Array.from(this.freqs.entries())
      .filter(([_, f]) => f >= this.minFreq)
      .sort((a, b) => (b[1] - a[1]) || (a[0] < b[0] ? -1 : 1));
    for (const [tok] of entries) if (!this.tok2id.has(tok)) this._addToVocab(tok);
  }
  _addToVocab(tok) {
    const id = this.id2tok.length;
    this.id2tok.push(tok);
    this.tok2id.set(tok, id);
  }
  get unkId() { return this.tok2id.get("<unk>"); }
  get bosId() { return this.tok2id.get("<bos>"); }
  get eosId() { return this.tok2id.get("<eos>"); }
  encode(text, { autoAdd = true } = {}) {
  // Tokenize first
  const toks = this.tokenize(text);

  // NEW: grow vocab on the fly so unknowns don't become <unk>
  if (autoAdd) {
    for (const t of toks) {
      if (!this.tok2id.has(t)) this._addToVocab(t);
    }
  }

  // Map to IDs
  const core = toks.map((t) => this.tok2id.get(t) ?? this.unkId);

  // Add <bos>/<eos>
  return [this.bosId, ...core, this.eosId];
}
  decode(ids) {
    const toks = (ids || []).map((id) => this.id2tok[id]).filter((x) => x != null);
    const specials = new Set(this.specialTokens);
    let out = "";
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (specials.has(t)) continue;
      const prevTok = i > 0 ? toks[i - 1] : "";
      if (out && needsSpace(prevTok, t)) out += " ";
      out += t;
    }
    return { text: out, tokens: toks };
  }
}

// ---------------- Simple App ----------------
export default function App() {
  const [tok, setTok] = useState(null);

  // Pre-train on a tiny built-in corpus so UI works immediately
  useEffect(() => {
    const t = new Tokenizer();
    const corpus = [
      "Hello world! This is a tiny example corpus for a tokenizer demo.",
      "It supports words, numbers like 3.14, and punctuation.",
      "Encode to IDs and decode back to text."
    ].join(" ");
    t.fit(corpus);
    setTok(t);
  }, []);

  // Encode state
  const [encInput, setEncInput] = useState("Hello, tokenizer!");
  const [encTokens, setEncTokens] = useState([]);
  const [encIds, setEncIds] = useState([]);

  // Decode state
  const [decInput, setDecInput] = useState("1 2 3 4");
  const [decTokens, setDecTokens] = useState([]);
  const [decText, setDecText] = useState("");

  function onEncode() {
    if (!tok) return;
    const ids = tok.encode(encInput);
    const tokens = ids.map((id) => tok.id2tok[id]);
    setEncTokens(tokens);
    setEncIds(ids);
  }

  function onDecode() {
    if (!tok) return;
    const ids = parseIds(decInput);
    const { text, tokens } = tok.decode(ids);
    setDecTokens(tokens);
    setDecText(text);
  }

  function parseIds(s) {
    try { if (s.trim().startsWith("[")) return JSON.parse(s); } catch {}
    return s.split(/[\s,]+/).filter(Boolean).map(Number).filter((n) => Number.isInteger(n) && n >= 0);
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h2 style={styles.h2}>Encode</h2>
        <label style={styles.label}>Text</label>
        <textarea value={encInput} onChange={(e) => setEncInput(e.target.value)} style={styles.textarea} />
        <button onClick={onEncode} style={styles.button} disabled={!tok}>Encode →</button>

        {encIds.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <Row title="Text →" value={encInput} mono={false} />
            <Row title="Tokens →" value={encTokens.join(" ")} />
            <Row title="IDs →" value={JSON.stringify(encIds)} />
            <Pairs title="Token ↔ ID" pairs={encTokens.map((t, i) => [t, encIds[i]])} />
          </div>
        )}
      </div>

      <div style={styles.card}>
        <h2 style={styles.h2}>Decode</h2>
        <label style={styles.label}>IDs</label>
        <input value={decInput} onChange={(e) => setDecInput(e.target.value)} style={styles.input} placeholder="e.g., 1 2 3 4 or [1,2,3,4]" />
        <button onClick={onDecode} style={styles.button} disabled={!tok}>Decode →</button>

        {decText && (
          <div style={{ marginTop: 12 }}>
            <Row title="IDs →" value={decInput} />
            <Row title="Tokens →" value={decTokens.join(" ")} />
            <Row title="Text →" value={decText} mono={false} />
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ title, value, mono=true }) {
  return (
    <div style={styles.row}>
      <div style={styles.title}>{title}</div>
      <div style={{...styles.value, ...(mono ? styles.mono : {})}}>{String(value)}</div>
    </div>
  );
}

function Pairs({ title, pairs }) {
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ ...styles.title, marginBottom: 6 }}>{title}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {pairs.map(([t, id], i) => (
          <span key={i} style={styles.pill}>{JSON.stringify(t)} → {id}</span>
        ))}
      </div>
    </div>
  );
}

// Minimal inline styles for clarity
const styles = {
  page: {
    minHeight: "100vh",
    background: "#0b1020",
    color: "#e8eef7",
    padding: 20,
    display: "grid",
    gap: 16,
    gridTemplateColumns: "1fr",
    fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans, Helvetica Neue, Arial"
  },
  card: {
    background: "#11182a",
    border: "1px solid #223152",
    borderRadius: 14,
    padding: 16,
    boxShadow: "0 8px 18px rgba(0,0,0,.25)"
  },
  h2: { margin: "0 0 8px 0", fontSize: 18 },
  label: { display: "block", fontSize: 13, marginBottom: 6, color: "#a7b5cd" },
  textarea: {
    width: "100%",
    minHeight: 90,
    background: "#0e1426",
    color: "#e8eef7",
    border: "1px solid #223152",
    borderRadius: 10,
    padding: "10px 12px",
    outline: "none"
  },
  input: {
    width: "100%",
    background: "#0e1426",
    color: "#e8eef7",
    border: "1px solid #223152",
    borderRadius: 10,
    padding: "10px 12px",
    outline: "none"
  },
  button: {
    marginTop: 10,
    background: "linear-gradient(90deg,#1d9df5,#7bdeff)",
    color: "#0a0f1f",
    border: "none",
    borderRadius: 10,
    padding: "10px 14px",
    cursor: "pointer"
  },
  row: { display: "flex", gap: 8, alignItems: "center", marginTop: 8 },
  title: { minWidth: 90, color: "#a7b5cd", fontSize: 13 },
  value: {
    flex: 1,
    background: "#0e1426",
    border: "1px solid #223152",
    borderRadius: 10,
    padding: "8px 10px"
  },
  mono: { fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, Liberation Mono, Courier New, monospace" },
  pill: {
    display: "inline-block",
    background: "#0e1426",
    border: "1px solid #223152",
    borderRadius: 999,
    padding: "4px 10px",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, Liberation Mono, Courier New, monospace",
    fontSize: 12
  }
};
