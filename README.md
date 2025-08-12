# Tokenizer — Simple Encode/Decode (React)

A minimal UI that only shows **Encoding** and **Decoding** with clear mappings:

- **Encode:** Text → Tokens → IDs (plus token↔ID pairs)
- **Decode:** IDs → Tokens → Text

It uses a tiny built-in corpus to pre-train the tokenizer so it works immediately.
No runtime libraries other than **React** and **ReactDOM**.

## Run
```bash
npm install
npm run dev
# open http://localhost:5173
```