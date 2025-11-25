## gpt-mail-guard

The default Bedframe setup generates a production-ready Popup extension BED setup complete with sensible default configurations for:

- **Required**: base framework configuration (e.g. Vite + React with TypeScript)
- **Recommended**: linting & formating (w/ eslint + prettier w/ lint-staged)
- **Recommended**: source control (w/ git)
  - publish/ release workflows (ci/cd w/ github actions)
  - automated dependency updates (w/ dependapot workflows)
  - conventional commits and git hooks (commitizen + commitlint)
  - changesets (w/ changesets)
    - conventional changelog
- **Optional**: tests (unit testing w/ Vitest)

## Bedframe (default) project structure

```bash
  >_ bedframe-project/
  ├ .git/
  ├ .github/
  │ ├ ○ assets/
  │ │ └ ○ fonts/
  ├ .changeset/
  ├ .husky/
  ├ ○ public/
  │ ├ ○ assets/
  │ │ ├ ○ fonts/
  │ │ └ ○ icons/
  ├ ○ src/
  │ ├ ○ _config/
  │ │ ├ ○ bedframe.config.ts
  │ │ └ ○ tests.config.ts
  │ ├ ○ components/
  │ ├ ○ manifests/
  │ │ ├ ○ chrome.ts
  │ │ ├ ○ brave.ts
  │ │ ├ ○ opera.ts
  │ │ ├ ○ edge.ts
  │ │ ├ ○ firefox.ts
  │ │ └ ○ safari.ts
  │ ├ ○ pages/
  │ │ ├ ○ newtab/
  │ │ └ ○ options/
  │ ├ ○ scripts/
  │ ├ └ ○ service-worker.ts
  │ └ ○ styles/
  ├ .gitignore
  ├ .prettierignore
  ├ ○ package.json
  ├ ○ README.md
  ├ ○ tsconfig.json
  ├ ○ tsconfig.node.json
  └ ○ vite.config.ts
```

## Build & Run

1. `npm install` – installs extension dependencies (React, Redux Toolkit, shadcn UI, etc.).
2. `npm run dev` – launches Bedframe’s Vite dev server and watcher for hot reloading during extension development.
3. `npm run build` – creates production artifacts under `dist/` for all targets defined in the manifests.
4. `npm run zip` – optional helper that archives the latest build for store submissions.

The resulting Chrome/Edge/Brave package lives in `dist/chrome`. Load it via **chrome://extensions → Developer mode → Load unpacked** and point to that folder.

## Modal Demo

![Modal demo showing Issues and History tabs](docs/modal-demo.svg)

The Issues tab surfaces active, non-dismissed emails that were anonymised before reaching ChatGPT. History keeps every detection with dismissal indicators that survive reloads.

## Implementation Notes

- **Prompt interception** – The content script (`src/scripts/content.tsx`) watches ChatGPT’s compose form, extracts valid emails via a strict regex, deduplicates them, anonymises non-dismissed entries in-place, and logs every detection to `chrome.storage.local`.
- **State management** – The iframe UI bootstraps a Redux Toolkit store (`src/store/`) to keep the Issues + History state source of truth. Storage hydration happens once the iframe loads, ensuring historical detections are available even if the modal wasn’t open when they occurred.
- **Dismiss for 24h** – Dismissals are stored per normalised email with an expiry timestamp. Dismissed emails bypass alerts/anonymisation during the active window and are labelled in the History tab. Users can restore alerts early.
- **Persistence & messaging** – Both the content script and the React app share storage helpers (`src/shared/storage.ts`) so the modal, background logic, and dismissal data stay in sync. Communication between the iframe and the host page uses `postMessage` with the `gpt-mail-guard` source namespace to keep the overlay lifecycle deterministic.
- **UI/UX** – The modal is rendered directly inside ChatGPT via an iframe overlay, with responsive styling (Tailwind v4 + shadcn button) and accessible tab navigation.

## Cross-Browser Support

- Bedframe already scaffolds manifest variants for Chrome, Edge, Brave, Firefox, Opera, and Safari under `src/manifests/`. The detection logic lives in a content script that avoids Chrome-only APIs, so Chromium-based builds work out of the box.
- Storage, dismissal timers, and messaging rely on the standard `chrome.*` APIs that map to `browser.*` via Bedframe’s transforms for Firefox/Safari. No MV3-incompatible APIs are used.
- The UI is encapsulated inside an iframe (plus a dark overlay) to minimise CSS clashes with host pages, which is particularly important on Safari/WebKit where global styles can leak.

