# InterNote Interpreter

Build InterNote AI, a lightweight bilingual predictive notepad for professional interpreters, recreating our HTML prototype as React/TypeScript. Main screen is the editor, minimal clean desktop-friendly UI, English/Spanish/Auto toggle, medical/general/legal vocabulary, instant offline prefix dictionary suggestions and contextual ghost text, Tab accepts, Escape dismisses, arrow keys select, clear notes with Ctrl+Shift+X. OpenRouter BYOK only: user enters their own masked API key and model ID in settings; keep key in memory only, direct browser fetch to https://openrouter.ai/api/v1/chat/completions, no proxy/backend/database/auth/local LLM/Ollama. Remote prediction disabled by default, explicit opt-in with warning that context is sent to external provider and only use fictional training text unless employer authorizes provider and privacy safeguards. Send at most 450 preceding characters, debounce 350ms, abort stale requests, ignore responses if cursor/text changed, short suffix suggestions only, never auto-insert or fabricate clinical facts/numbers/negations. Dictionary fallback on errors. No notes persistence, analytics or microphone recording. Include test connection using synthetic text, show loading/error state, word count and keyboard help. Use accessible responsive UI. Validate build and keyboard interactions. Do not publish yet. This is a recreation of the prior prototype specification, not a literal file import.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/e4e1dcc9-24ac-4191-bb77-6c29df5f881f).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
