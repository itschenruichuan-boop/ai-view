# AGENTS.md

## Commands
- `npm run dev` — Vite dev server (tests run automatically in dev via `main.tsx`)
- `npm run build` — typecheck (`tsc -b`) then `vite build`; failures at either step block the build
- `npm run lint` — `eslint .`
- `npm run preview` — preview production build
- No separate test command; tests are `console.assert`-based in `src/utils/tests.ts`, run on page load in DEV mode

## Architecture
- **MindSchema Studio** — visual schema/config editor for JSON/YAML/XML
- 4 collapsible panels: Explorer (FileBrowser), Structure (MindMap via reactflow), Editor (FormEditor via @rjsf/core), Preview (DataViewer via Monaco)
- Single Zustand store (`src/store/useStore.ts`) holds all state — schema, data, files, UI toggles, auth, storage mode

## Schema/Data flow (critical)
- `SchemaNode` tree → `toJsonSchema()` → JSON Schema → `@rjsf/core` form → data
- **`syncDataWithSchema(data, schema)` is called automatically** whenever `setSchema`, `updateNode`, `addNode`, or `removeNode` fires — do NOT manually sync data after schema ops
- `setData` is used only for initial load (import, file select) and form edits

## Storage modes
- **local**: persists files to `localStorage` key `files_data`; no server required
- **mount**: files served from the filesystem via Express server (`server/index.ts`); runs on port 3001 Docker copies `/workspace` dir
- Switch triggers `fetchFiles()` re-read
- In dev mode, Vite proxies `/api/*` to `localhost:3001`; run the server separately via `npx tsx server/index.ts`
- Mount mode file operations (read/write/create/delete) go through the Express REST API
- localStorage keys: `files_data`, `storage_mode`, `panel_collapsed`, `is_auth`, `app_password`

## TypeScript rules
- `verbatimModuleSyntax: true` — all type-only imports MUST use `import type { ... }`
- `noUnusedLocals`, `noUnusedParameters` enabled
- Project references: `tsconfig.app.json` (src/) and `tsconfig.node.json` — build uses `tsc -b`

## Tailwind v4
- Uses `@tailwindcss/vite` plugin (configured in `vite.config.ts`)
- CSS entry: `src/index.css` with `@import "tailwindcss"` (NOT `@tailwind base/components/utilities`)
- `cn()` via clsx + tailwind-merge for class merging; defined inline per-component, not extracted

## File operations
- `createFile` auto-detects format: no extension → `.json`; `.yaml`/`.yml` → yaml; `.xml` → xml
- `saveCurrentFile` persists `data` into the file node's `data` field via `updateFileInTree`, then writes to localStorage in local mode
- New files start with `data: undefined` (renders as `null`)
- Delete removes from tree + clears `currentFile` if it was the deleted file

## Known constraints
- **FormEditor array editing is disabled** (`addable: false, orderable: false, removable: false`) because @rjsf array ops don't sync with `SchemaNode.children`. See `ENHANCEMENT_PLAN.md` for the planned approach.
- Auth: default password `HC!r0cks`, stored in localStorage
- Toast: auto-dismiss 2.5s, top-center fixed position, success/error variants

## Component conventions
- React functional components as `React.FC<Props>` with typed props interfaces
- Icons from `lucide-react` use `size` prop (numeric), not `width`/`height`
- Panels use shared `<Panel>` wrapper from `App.tsx` (title, icon, onClose, children)
