# ShopSight UI – Copilot Instructions

## Big picture
- Single-page React app built with Vite and React Router. Entry is [src/main.jsx](src/main.jsx); routes live in [src/App.jsx](src/App.jsx) and render inside the shell layout from [src/components/Layout.jsx](src/components/Layout.jsx).
- Data is fetched from a backend API via a shared Axios client in [src/api/api.jsx](src/api/api.jsx). A fixed `x-tenant-id` header is attached for every request.
- The UI is largely stateful and client-side computed (e.g., risk bands, margin warnings) in pages such as [src/pages/Jobs.jsx](src/pages/Jobs.jsx) and [src/pages/JobDetail.jsx](src/pages/JobDetail.jsx).

## Dev workflows
- Start dev server: `npm run dev` (Vite). Build: `npm run build`. Preview: `npm run preview` (see [package.json](package.json)).
- API proxy: Vite forwards `/api` to `http://localhost:4000` (see [vite.config.js](vite.config.js)). Frontend requests should use relative `/api` paths via the shared `api` client.

## Conventions & patterns (project-specific)
- API calls go through the shared Axios instance `api` from [src/api/api.jsx](src/api/api.jsx). Don’t call `fetch` directly unless there’s a strong reason.
- Route structure follows `/jobs`, `/jobs/:jobNumber`, `/alerts` with a shared shell layout; see [src/App.jsx](src/App.jsx).
- Pages import their own CSS files (plain CSS, not CSS modules). Examples: [src/pages/Jobs.jsx](src/pages/Jobs.jsx) uses [src/pages/jobs.css](src/pages/jobs.css) and [src/pages/JobDetail.jsx](src/pages/JobDetail.jsx) uses [src/pages/jobDetail.css](src/pages/jobDetail.css) and [src/pages/jobTabs.css](src/pages/jobTabs.css).
- UI logic often computes derived fields (risk, closed status, margins) in `useMemo` rather than relying on API data shape. See computed logic in [src/pages/Jobs.jsx](src/pages/Jobs.jsx) and [src/pages/JobDetail.jsx](src/pages/JobDetail.jsx).

## Integration points
- Backend endpoints used today:
  - `GET /api/jobs` for the jobs list ([src/pages/Jobs.jsx](src/pages/Jobs.jsx)).
  - `GET /api/jobs/:jobNumber` for job details and `POST /api/jobs/:jobNumber/recalc` ([src/pages/JobDetail.jsx](src/pages/JobDetail.jsx)).
  - `GET /api/jobs/:jobNumber/bom` and `GET /api/jobs/:jobNumber/routing/rollup` for tab data ([src/pages/JobDetail.jsx](src/pages/JobDetail.jsx)).
  - `GET /api/alerts?openOnly=1` for alerts ([src/pages/Alerts.jsx](src/pages/Alerts.jsx)).

## Examples to follow
- For new data-driven screens, follow the Jobs list pattern: fetch in `useEffect`, derive display fields in `useMemo`, and keep filters/sorting local to the page ([src/pages/Jobs.jsx](src/pages/Jobs.jsx)).
- For tabbed detail views, follow the lazy-load tabs pattern in `JobDetail` (load on tab switch, store in local state, show `tabLoading`) in [src/pages/JobDetail.jsx](src/pages/JobDetail.jsx).

## Notes
- There are no test runners configured in this repo; avoid adding test commands unless you also wire them into [package.json](package.json).