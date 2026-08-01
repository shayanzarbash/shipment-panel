# Shipment Operations Monitoring Workspace

Architecture documentation for a Next.js App Router workspace used by operations teams to monitor high-volume shipments, investigate exceptions, and resolve operational issues with real-time context.

## 1. Problem Understanding

The workspace models an operations desk where users need to keep thousands of shipments moving while reacting quickly to exceptions such as delays, customs holds, carrier capacity problems, damaged cargo, missing documentation, and address issues.

The business problem is not just displaying shipment records. The UI must help an operator answer several time-sensitive questions:

| Question | Workspace capability |
| --- | --- |
| Which shipments need attention right now? | Filterable, sortable, virtualized shipment grid |
| What changed on a shipment? | Detail panel with current status, metadata, exceptions, and event timeline |
| Is the data live or stale? | Network status indicator, stale flags, cached-data messaging |
| Can I safely take action? | RBAC, offline read-only mode, mutation guards, conflict handling |
| Did my resolution succeed? | Optimistic cache updates, rollback on conflict, accessible status messages |

The primary user journey is:

1. Open `/en/dashboard`.
2. Filter the shipment grid to exception shipments.
3. Select a shipment row.
4. Review shipment metadata, exception severity, and event timeline.
5. Receive live updates while keeping the selected shipment open.
6. Add a resolution note.
7. Resolve the exception.
8. See the list, detail panel, and event history update consistently.

Consistency and responsiveness matter because operators make decisions while data is changing. A selected shipment must not disappear due to a refetch. A duplicate event must not apply twice. An out-of-order update must not make the UI move backward in time. A network interruption must not make cached data look live. These concerns drive the architecture more than visual layout does.

## 2. Architecture and Feature Boundaries

The project uses feature-based architecture with a small shared platform layer. Shipment-specific behavior lives in `src/features/shipments`, while cross-cutting capabilities such as API transport, application errors, network status, generic hooks, security helpers, i18n, and UI primitives live under `src/shared`, `src/i18n`, and `src/providers`.

```mermaid
flowchart TB
  Operator["Operations User<br/>keyboard, pointer, screen reader"]
  Browser["Browser Runtime<br/>React 19 client UI, PWA service worker, public fonts"]

  subgraph AppRouter["src/app - Next.js App Router"]
    RootLayout["layout.tsx<br/>metadata, viewport, global CSS, AppProviders"]
    LocaleRoute["[locale]/dashboard/page.tsx<br/>locale validation and workspace entry"]
    ApiRoutes["Route Handlers<br/>/api/shipments, /api/shipments/[id], /events, /exceptions/resolve"]
    PwaRoutes["manifest, icon, apple-icon, offline page"]
  end

  subgraph Providers["src/providers - Application Providers"]
    LocaleProvider["LocaleProvider<br/>translations, lang, dir, RTL"]
    AuthProvider["AuthProvider<br/>mock identity"]
    QueryProvider["QueryProvider<br/>TanStack Query client"]
    NetworkProvider["NetworkStatusProvider<br/>online, offline, reconnecting"]
    RealtimeEngine["ShipmentRealtimeEngine<br/>batched live-event ingestion"]
  end

  subgraph ShipmentFeature["src/features/shipments - Shipment Operations Feature"]
    Workspace["OperationsWorkspace<br/>three-pane operations shell"]
    Filters["ShipmentFilters<br/>URL-backed filters, debounced search"]
    Grid["ShipmentGrid<br/>TanStack Table, virtual rows, keyboard selection"]
    Detail["ShipmentDetailPanel<br/>lazy loaded details and timeline"]
    Resolution["ResolutionForm<br/>RBAC, offline guard, validation, optimistic submit"]
    ShipmentHooks["useShipments, useShipment,<br/>useShipmentEvents, useResolveException"]
    RealtimeReducer["Realtime event classifier and reducer<br/>duplicates, ordering, sequence gaps"]
    MutationCache["Resolution cache policy<br/>snapshot, patch, rollback"]
  end

  subgraph AuthFeature["src/features/auth - Authentication and Authorization"]
    UserMenu["CurrentUserMenu"]
    RBAC["permissions by role<br/>viewer, operations-user, supervisor"]
  end

  subgraph SharedLayer["src/shared and src/i18n - Shared Application Layer"]
    SharedUI["Shared UI<br/>status badges, severity indicators, grid states"]
    SharedHooks["Shared hooks<br/>useDebouncedValue"]
    SharedNetwork["Network UI and service worker registration"]
    SharedSecurity["Security helpers<br/>safe ids, safe URLs, input normalization"]
    SharedErrors["ApplicationError model"]
    SharedApi["HTTP client<br/>API envelopes, query strings, ApiError"]
    I18n["i18n resources<br/>en, fa, formatters, labels"]
  end

  subgraph ServerState["TanStack Query Server-State Boundary"]
    QueryCache["Query Cache<br/>lists, details, events"]
    QueryInvalidation["Refetch, cancellation,<br/>reconnect recovery"]
  end

  subgraph ApiLayer["Shipment API Boundary"]
    Repository["ShipmentRepository<br/>maps transport errors to ApplicationError"]
    ApiClient["ShipmentApi<br/>typed endpoints and idempotency header"]
    MockBackend["Mock Backend<br/>50k shipments, latency, failures, idempotency"]
  end

  subgraph CrossCutting["Cross-Cutting Quality Gates"]
    A11y["Accessibility<br/>semantic grid, focus, ARIA, live regions"]
    Security["Frontend security<br/>XSS-safe rendering, CSP-ready, no token storage"]
    Storybook["Storybook<br/>documented UI states"]
    Tests["Tests<br/>colocated unit, integration, E2E"]
  end

  Operator --> Browser
  Browser --> RootLayout
  RootLayout --> LocaleRoute
  RootLayout --> PwaRoutes
  RootLayout --> Providers
  Providers --> Workspace
  Providers --> UserMenu
  LocaleProvider --> I18n
  AuthProvider --> RBAC
  QueryProvider --> QueryCache
  NetworkProvider --> SharedNetwork
  RealtimeEngine --> RealtimeReducer

  Workspace --> Filters
  Workspace --> Grid
  Workspace --> Detail
  Detail --> Resolution
  Grid --> ShipmentHooks
  Detail --> ShipmentHooks
  Resolution --> ShipmentHooks
  Filters --> SharedHooks

  ShipmentHooks --> QueryCache
  RealtimeReducer --> QueryCache
  MutationCache --> QueryCache
  QueryCache --> QueryInvalidation
  QueryCache --> Grid
  QueryCache --> Detail

  ShipmentHooks --> Repository
  Repository --> ApiClient
  Repository --> SharedErrors
  ApiClient --> SharedApi
  ApiClient --> SharedSecurity
  ApiClient --> ApiRoutes
  ApiRoutes --> MockBackend

  SharedUI --> Grid
  SharedUI --> Detail
  SharedUI --> Resolution
  RBAC --> Grid
  RBAC --> Resolution
  I18n --> Workspace
  I18n --> Grid
  I18n --> Detail
  SharedNetwork --> Workspace
  NetworkProvider --> QueryInvalidation
  NetworkProvider --> Resolution

  CrossCutting -. validates .-> ShipmentFeature
  CrossCutting -. validates .-> SharedLayer
  CrossCutting -. validates .-> AppRouter
```

The main dependency direction is inward from routes and UI toward feature hooks, then through the repository/API boundary into route handlers. Realtime events and mutations do not create parallel shipment stores; they patch the TanStack Query cache so the grid, detail panel, and event timeline stay synchronized.

| Area | Location | Responsibility | Reasoning |
| --- | --- | --- | --- |
| App routes | `src/app/` | Next layouts, locale dashboard route, API routes, PWA manifest, offline page | Keeps routing and framework-specific files inside the source tree while root config stays at the project boundary |
| Workspace feature | `src/features/shipments` | Shipment grid, filters, detail panel, resolution form, realtime processing, query hooks | Shipment operations has enough behavior to deserve a feature boundary |
| Auth feature | `src/features/auth` | Mock identity, role-to-permission mapping, current user menu | Separates authentication identity from authorization decisions |
| Domain models | `src/entities` | Shipment, exception, and current-user types | Gives UI and feature logic stable domain language |
| Shared API | `src/shared/api` | Fetch wrapper, envelopes, query strings, transport errors | Prevents components from knowing transport details |
| Shared errors | `src/shared/errors` | `ApplicationError` model | Ensures UI works with domain-friendly failure states |
| Shared network | `src/shared/network` | Online/offline state, reconnect handling, service worker registration | Centralizes network resilience concerns |
| Shared security | `src/shared/security` | Identifier validation, safe URL helpers, plain-text normalization | Avoids duplicated defensive input handling |
| Shared hooks | `src/shared/hooks` | Generic React hooks such as debounced values | Keeps application-wide React utilities reusable without pulling in feature dependencies |
| Shared UI | `src/shared/ui` | Status badges and reusable indicators | Promotes consistent accessibility and visual semantics |
| i18n | `src/i18n` | Locale routing, translations, date/number formatting, RTL direction | Keeps locale concerns out of business logic |
| Tests | `tests/` | Unit, integration, and E2E coverage | Protects event processing, filters, RBAC, mutations, and workflows |
| Storybook | `.storybook`, `*.stories.tsx` | Living documentation for reusable UI states | Documents edge cases, accessibility states, and operational scenarios |

The key separation is: React components render workflows, hooks own server-state lifecycle, repositories translate infrastructure errors, and shared helpers handle cross-cutting security/network concerns.

## 3. Next.js Rendering Decisions

The project uses Next.js App Router with a deliberate split between route-level server work and highly interactive client work.

| Strategy | Where | Decision |
| --- | --- | --- |
| Server Components | `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/[locale]/dashboard/page.tsx`, API route files | Route validation, metadata, redirects, and static shell concerns stay server-side where possible |
| Client Components | `OperationsWorkspace`, grid, filters, detail panel, providers, auth, network, realtime | The workspace is interaction-heavy: filters, row selection, virtualized scrolling, live events, offline state, and mutations require browser state |
| SSR | Dashboard route renders the workspace entry through the App Router | Provides a routeable shell and validates locale before client interactivity starts |
| CSR | Shipment data is fetched through TanStack Query from the browser | Preserves filter transitions, refetch-on-reconnect, optimistic mutation behavior, and cache patching |
| Route layouts | Root layout installs metadata, viewport theme color, global CSS, and `AppProviders` | Centralizes app-wide providers without duplicating setup in feature components |
| Suspense | Workspace wraps filters, grid, and detail panel with fallbacks | Keeps route composition resilient and gives loading skeletons for major regions |
| Dynamic imports | `ShipmentDetailPanel` is imported dynamically from `OperationsWorkspace` | The detail panel is secondary until a shipment is selected, so it should not increase the initial workspace bundle |
| Streaming | No custom streaming data boundary is implemented | The current realtime source is client-side mock events; production SSE/WebSocket streaming would plug into the realtime engine boundary |

The workspace intentionally avoids pushing server-state fetching into Server Components because the main value is a live, mutable, resilient operations UI. TanStack Query gives the client control over cancellation, stale data, reconnection, optimistic updates, and cache patching.

## 4. Server-State Strategy

Server state is managed with TanStack Query in `src/features/shipments/hooks/use-shipments.ts`, backed by `ShipmentRepository`.

Query keys are centralized in `ShipmentQueryKeys`:

| Query | Key shape | Notes |
| --- | --- | --- |
| Shipment list | `["shipments", "list", filters]` | Filter, pagination, and sorting state are part of the cache identity |
| Shipment detail | `["shipments", "detail", shipmentId]` | Enabled only when a sanitized shipment id exists |
| Shipment events | `["shipments", "detail", shipmentId, "events", filters]` | Kept separate from detail data to avoid unnecessary detail refetches |

Default query behavior is configured in `src/providers/query-provider.tsx`:

| Setting | Value | Why |
| --- | --- | --- |
| `staleTime` | `30_000` | Reduces churn during active monitoring while still treating data as refreshable |
| `gcTime` | `10 * 60_000` | Keeps recently viewed data available for back/selection and short offline interruptions |
| `refetchOnReconnect` | `true` | Automatically recovers after browser connectivity returns |
| `retry` | `2` | Handles transient failures without hiding persistent problems |
| `retryDelay` | Exponential up to 8 seconds | Avoids aggressive retry storms |
| `refetchOnWindowFocus` | `false` | Prevents noisy refetches in an operational dashboard |
| Mutation `networkMode` | `always` | Allows mutation functions to perform their own offline/authorization policy checks |

Important implementation details:

- `placeholderData: keepPreviousData` keeps prior grid data visible while filters/pages transition.
- `notifyOnChangeProps` narrows query subscriptions so metadata changes do not rerender every consumer.
- Query functions receive `AbortSignal`, allowing React Query to cancel obsolete requests.
- Realtime and mutation code update the same query cache instead of maintaining duplicate global shipment state.
- Raw `ApiError`, HTTP status codes, and backend error envelope details are translated into `ApplicationError` before they reach UI components.

Server state is kept separate from UI state because they have different lifecycles. Shipment data can be refetched, invalidated, patched, rolled back, or reconciled. UI state such as selected shipment, focused row, open panel, filters, and form dirtiness belongs closer to the component or URL that owns the interaction.

## 5. Real-Time Event Strategy

`ShipmentRealtimeEngine` is the live-update boundary. In this project it uses a browser-side mock event generator and an E2E-only custom event hook. In production, the same boundary is where a WebSocket or SSE client would be connected.

The engine is deliberately cache-oriented:

1. Events are enqueued.
2. Visual flushes are throttled.
3. Events are classified sequentially.
4. Valid events are grouped by shipment id.
5. List, detail, and event-history query caches are patched incrementally.
6. Components rerender from TanStack Query cache updates.

```mermaid
sequenceDiagram
  participant Event as Live Event
  participant Validation as Validation
  participant Duplicate as Duplicate Detection
  participant Ordering as Ordering Check
  participant Reducer as Reducer / Patch Logic
  participant Cache as Query Cache
  participant UI as UI

  Event->>Validation: Receive event payload
  Validation->>Duplicate: Extract shipment id and event id
  Duplicate->>Ordering: Ignore previously seen ids
  Ordering->>Reducer: Apply valid ordered event
  Ordering-->>Cache: Mark stale and reconcile on sequence gap
  Reducer->>Cache: Patch list, detail, and events
  Cache->>UI: Notify subscribed components
```

Live events currently support shipment status changes, ETA updates, port changes, holds, created/updated shipments, created/updated exceptions, and resolved exceptions. The reducer is intentionally incremental: it updates affected shipment objects instead of replacing the full shipment list.

## 6. Duplicate and Ordering Handling

Event correctness is handled in `classifyEvent` inside `shipment-realtime-engine.tsx`.

| Concern | Implementation | Why it matters |
| --- | --- | --- |
| Missing shipment id | Event is ignored | The cache cannot safely apply an event without a target shipment |
| Duplicate event id | `seenEventIds` set ignores repeat ids | Prevents double-applied status changes or duplicate timeline entries |
| Event id memory growth | Set is capped at 5,000 ids | Keeps duplicate tracking bounded |
| Older sequence | Event ignored when `sequence <= lastSequence` | Prevents the UI from rolling back to stale state |
| Older timestamp | Event ignored if `occurredAt < cached.updated_at` | Protects against late-arriving stale payloads |
| Sequence gap | Shipment is marked stale and reconciled from repository | Avoids pretending an incomplete event stream is authoritative |

Ordering matters because operations decisions depend on current state. If a delayed shipment receives an older `in_transit` event after a newer exception, applying it would erase the operational alert. Sequence-gap detection is conservative: when the client suspects it missed an event, it marks the shipment stale and refetches the authoritative shipment detail.

## 7. Performance Strategy

The workspace is optimized for large result sets and bursty updates without changing business logic.

| Optimization | Implementation | Expected impact |
| --- | --- | --- |
| Virtualized grid | `@tanstack/react-virtual` in `ShipmentGrid` | Renders only visible rows plus overscan instead of thousands of DOM rows |
| Memoized rows | Row components use `React.memo` and stable primitive props | Reduces rerenders when query metadata or unrelated rows change |
| Selector-style query subscriptions | `notifyOnChangeProps` in query hooks | Prevents broad rerender cascades from unused query fields |
| Previous data retention | `placeholderData: keepPreviousData` | Avoids grid blanking during filter/page transitions |
| Event batching | Events flush at most every `100ms` through `requestAnimationFrame` | Converts 100 events/sec into roughly 10 visual cache updates/sec |
| Incremental patching | Events grouped by shipment id and patched into existing caches | Updates affected rows/details without rebuilding unrelated state |
| Request cancellation | Query functions consume React Query `AbortSignal` | Prevents obsolete responses from racing current filters/detail selection |
| Lazy detail panel | `next/dynamic` for `ShipmentDetailPanel` | Reduces initial bundle pressure |
| Deferred detail work | `useDeferredValue` for event-derived timeline/exception state | Keeps interactions responsive during event bursts |
| Transitioned filter navigation | `startTransition` around filter URL replacement | Gives input responsiveness priority |

The mock backend generates 50,000 shipments, while the target workload calls for 5,000 matching records, 200 visible virtualized rows, and 100 events/sec. The UI is designed to stay responsive under that target by bounding DOM size and reducing update frequency.

Validation already performed in the project:

```bash
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run build-storybook
```

Scaling beyond the current target would require more than React tuning. At sustained 1,000 events/sec, the next step would be worker-thread event processing, server-side aggregation, explicit event backpressure, viewport-scoped subscriptions, and indexed cache lookup maps.

## 8. Concurrency and Idempotency

Exception resolution is intentionally guarded because two operators or a live backend process may act on the same exception.

The mutation flow is implemented in `useResolveException` and `resolve-exception-cache.ts`:

1. The UI checks permission, offline mode, and already-resolved state before submit.
2. The mutation generates an idempotency key.
3. Active detail and list queries are cancelled.
4. A cache snapshot is captured.
5. List, detail, and events caches are patched optimistically.
6. On success, caches are patched with the server response timestamp.
7. On error, the snapshot is restored.
8. Conflict errors are surfaced through `ApplicationError` and displayed as user-friendly form errors.

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Editing: Enter resolution note
  Editing --> Submitting: Submit
  Submitting --> Success: Server accepts
  Success --> Resolved: Cache and UI reflect resolved exception
  Submitting --> Conflict: Already resolved or version conflict
  Conflict --> Retry: Operator reviews latest state
  Retry --> Editing: Update note if needed
  Submitting --> Idle: Network/server failure rollback
  Resolved --> [*]
```

Idempotency is represented by the `Idempotency-Key` request header. The mock backend stores responses by key so repeated submissions return the same result. Production would also enforce idempotency and optimistic concurrency on the server, usually with version numbers, event sequence numbers, or conditional writes.

User input is protected by form dirtiness tracking and a `beforeunload` guard while editing. The resolution note is not queued offline because automatic write queues can create operational ambiguity when conflicts are common.

## 9. Network Resilience

Network resilience is centralized in `src/shared/network`.

| Feature | Implementation |
| --- | --- |
| Online/offline detection | `navigator.onLine`, `online`/`offline` events, TanStack `onlineManager` |
| Reconnecting state | Set when browser returns online until active shipment queries refetch |
| Last online time | Captured after initial online snapshot and successful reconnect refetch |
| Connection type | Reads `navigator.connection.effectiveType` or `type` when available |
| UI indicator | `ConnectionStatusIndicator` with `role="status"` and visible state text |
| Read-only offline mode | Resolution controls are disabled and form submit is policy-guarded |
| Active recovery | On reconnect, active shipment queries are refetched |
| Live update pause | Realtime engine clears queued events and stops generating events while offline |
| PWA shell | Manifest, icons, offline page, production service worker registration |

The service worker uses conservative caching:

| Resource | Strategy | Reasoning |
| --- | --- | --- |
| App shell | Precache/network-first navigation fallback | Allows the dashboard/offline route to load after prior visits |
| Static assets | Cache first | Versioned Next assets are safe to reuse |
| Shipment list/detail GETs | Network first | Prefer fresh operational data, fall back to cached data during interruption |
| Live events | Network only | Event streams should not be replayed from HTTP cache |
| Mutations | Network only | Write requests are never cached or queued by the service worker |

During a network interruption, previously loaded list/detail data remains readable when present, but the UI communicates that data may be stale. Mutation actions are disabled and guarded. When the network returns, active queries refetch and the realtime engine resumes.

## 10. Multilingual and RTL Design

The i18n layer lives under `src/i18n`.

| Concern | Implementation |
| --- | --- |
| Locale routing | `/[locale]/dashboard`; invalid locale calls `notFound()` |
| Supported locales | `en`, `fa` |
| Translation resources | JSON dictionaries in `src/i18n/messages` |
| Locale provider | Reads locale from pathname and exposes `t`, `changeLocale`, direction, available locales |
| RTL support | `getDirection(locale)` sets `document.documentElement.dir` |
| Date formatting | `Intl.DateTimeFormat` through `useDateTimeFormatter` |
| Number formatting | `Intl.NumberFormat` through `useNumberFormatter` |
| Label formatting | Domain helpers such as `formatShipmentStatus` and `formatExceptionSeverity` |

Adding another language requires:

1. Add the locale to `locales` in `src/i18n/config.ts`.
2. Add a complete message file matching the English keys.
3. Add display text to the language switcher.
4. Define direction with `getDirection`.
5. Verify grid, filters, detail panel, and Storybook stories in the new locale.

The UI uses Tailwind utility classes; future RTL hardening should prefer CSS logical properties for spacing and alignment where direction-specific layout becomes more complex.

## 11. Accessibility

Accessibility is treated as a production concern rather than a pass after visual completion.

Implemented accessibility features include:

| Area | Implementation | WCAG 2.1 AA consideration |
| --- | --- | --- |
| Grid semantics | Table/grid roles, column headers, row labels, selected state, sortable header state | 1.3.1 Info and Relationships, 2.1.1 Keyboard |
| Keyboard selection | Rows support keyboard activation and focus-visible styling | 2.1.1 Keyboard, 2.4.7 Focus Visible |
| Filter controls | Visible labels, fieldset/legend, native inputs/selects, Escape clears filters | 1.3.1, 3.3.2 Labels or Instructions |
| Detail panel | Landmark-like aside, heading hierarchy, labelled sections | 1.3.1, 2.4.6 Headings and Labels |
| Resolution form | Required field, `aria-invalid`, `aria-describedby`, `role="alert"`, live status | 3.3.1 Error Identification, 3.3.3 Error Suggestion, 4.1.3 Status Messages |
| Status indicators | Visible text plus dot/tone and accessible labels | 1.4.1 Use of Color |
| Network updates | `role="status"` and polite live announcements | 4.1.3 Status Messages |
| Focus styling | Global `:focus-visible` outline for buttons, links, inputs, selects, textareas, tab targets | 2.4.7 Focus Visible |
| Storybook docs | Stories cover visual states, edge cases, and accessibility notes | Supports review and regression prevention |

The implementation prefers native controls over custom ARIA-heavy widgets. ARIA is used where native HTML does not fully communicate dynamic state, error relationships, or live updates.

## 12. Security

Frontend security is implemented as defense-in-depth, with clear boundaries around what the client can and cannot enforce.

| Concern | Implementation |
| --- | --- |
| XSS prevention | React text rendering; no `dangerouslySetInnerHTML`, `innerHTML`, or `outerHTML` in app code |
| Input normalization | Resolution notes and filters are trimmed, capped, and stripped of control characters |
| Identifier safety | Shipment/user IDs are validated before route/search/API/DOM use |
| Safe URLs | Internal navigation uses `URLSearchParams` and safe relative URL helpers |
| Error safety | API/transport errors are translated into `ApplicationError` before UI rendering |
| Token exposure | Mock auth stores only a mock user id preference; no access/refresh tokens in JavaScript storage |
| Authorization UX | Buttons and submit paths check RBAC permissions |
| Secure logging | App code avoids console logging sensitive payloads |
| Headers | `next.config.ts` sets nosniff, referrer policy, frame denial, permissions policy, HSTS, and CSP report-only |
| Service worker safety | Mutation requests and live event endpoints are not cached |

Important limitation: frontend authorization is not a security boundary. Users can manipulate JavaScript, localStorage, React state, and network calls. Production must enforce authentication, role checks, object-level permissions, CSRF protection, idempotency, and audit logging on the backend.

Recommended production auth architecture:

- OpenID Connect with Keycloak or another identity provider.
- BFF or server-managed session layer.
- `HttpOnly`, `Secure`, `SameSite` cookies.
- Server-side authorization on every API mutation.
- CSRF tokens plus Origin/Referer validation for cookie-authenticated writes.
- Enforced CSP with nonce/hash support after report-only monitoring.

## 13. Testing Strategy

The project uses a layered testing strategy.

| Layer | Location | Purpose | Examples |
| --- | --- | --- | --- |
| Unit tests | `src/**/*.test.cjs` colocated beside implementation files | Protect deterministic business logic | Permission evaluation, error mapping, filter query generation, realtime reducer behavior |
| Integration tests | `tests/integration/shipment-workflows.test.cjs` | Verify query cache, mutation, rollback, offline, and authorization behavior together | Live event affects only correct row, resolution updates list/detail/event caches |
| E2E tests | `tests/e2e/workspace-flow.spec.ts` | Validate realistic operator behavior in a browser | Open workspace, filter exception shipments, select row, dispatch live update, resolve exception |
| Storybook | `.storybook`, `*.stories.tsx` | Document reusable UI states and edge cases | Status badges, connection indicator, severity indicator, grid empty/error states, resolution form states |

Critical business logic is tested because these are the areas most likely to create operational regressions:

- Duplicate events must not update state twice.
- Out-of-order events must not roll the UI backward.
- Sequence gaps must trigger reconciliation.
- Resolution conflicts must roll back optimistic state.
- Offline/viewer flows must block mutation before cache writes.
- Permission checks must be deterministic across roles.

E2E tests avoid fixed sleeps. They wait for URL state, API responses, ready flags, visible UI outcomes, and dispatched live events, which keeps the workflow deterministic.

## 14. Observability

The current project does not include a production observability SDK. The architecture leaves clear integration points:

| Signal | Production approach | Integration point |
| --- | --- | --- |
| Error reporting | Sentry or equivalent | Error boundaries, repository error mapper, mutation `onError` paths |
| Performance monitoring | Web Vitals, browser long tasks, React render profiling | App providers, workspace root, virtualized grid |
| Event-stream health | Event rate, duplicate count, ignored count, sequence gaps, reconciliation failures | `processRealtimeEvents` summary and realtime engine |
| Network health | Offline duration, reconnect latency, refetch failures | `NetworkStatusProvider` and TanStack Query callbacks |
| API tracing | OpenTelemetry trace propagation | `HttpClient` request wrapper |
| User behavior analytics | Privacy-conscious workflow events | Filter changes, row selection, resolution submit/success/conflict |
| Service worker health | Registration failures, cache fallback usage | `ServiceWorkerRegistrar` and service worker fetch handlers |

Secure observability should redact shipment-sensitive text, tokens, cookies, authorization headers, and internal stack traces before sending telemetry. Event processing metrics are especially valuable because they reveal whether the client is keeping up with live operational load.

## 15. Trade-offs

| Decision | Why chosen | Alternative | Trade-off |
| --- | --- | --- | --- |
| TanStack Query | Strong server-state primitives: cache keys, cancellation, reconnect refetch, optimistic updates | Custom context/store or Redux server-state handling | Adds a dependency but avoids rebuilding mature cache behavior |
| Feature-based architecture | Keeps shipment operations behavior together and shared concerns reusable | Flat component folder or strict layered architecture only | Requires discipline to keep shared code truly generic |
| Client-side workspace data fetching | Enables live cache patching, offline indicators, optimistic updates, and URL-driven filters | Server Component data fetching | Loses some initial data SSR benefits |
| Virtualized grid | Required for thousands of rows and smooth scrolling | Paginated table only | Adds complexity for keyboard/focus semantics |
| Optimistic resolution updates | Gives immediate operational feedback | Wait for server before updating UI | Requires snapshot/rollback and conflict handling |
| Conservative service worker | Improves resilience without pretending full offline support exists | Full offline-first queue/sync | Read-only offline mode is simpler and safer for exception workflows |
| Mock authentication | Demonstrates identity and RBAC without external infrastructure | Real Keycloak/OIDC integration | Not a security boundary and must be replaced for production |
| Mock realtime engine | Allows local and E2E validation of event processing | Real WebSocket/SSE server | Simulates behavior but not network backpressure or server cursors |
| CSP report-only | Surfaces CSP compatibility without breaking framework-managed scripts | Enforced CSP now | Production needs nonce/hash support before enforcement |
| Storybook added after components | Documents actual reusable surfaces | Design stories first | Some components needed extraction to become storyable |

The common theme is pragmatic production awareness: build the boundaries that matter, keep business logic unchanged, and document where backend infrastructure is required for real enforcement.

## 16. Production Improvements

Before production deployment, the following should be added or hardened:

| Area | Recommended improvement |
| --- | --- |
| Authentication | Replace mock auth with Keycloak or another OIDC provider |
| Session architecture | Use a BFF or server-managed session with `HttpOnly Secure SameSite` cookies |
| Backend authorization | Enforce permissions and object-level access on every API endpoint |
| Realtime transport | Replace mock interval/custom events with WebSocket or SSE using reconnect cursors |
| Event reliability | Add server sequence guarantees, dropped-event reconciliation, and backpressure |
| CSRF | Add backend-validated CSRF tokens and Origin/Referer checks |
| CSP | Move from report-only to enforced CSP with nonce/hash support |
| Observability | Add Sentry/OpenTelemetry, Web Vitals, event-stream metrics, and redacted logs |
| CI/CD | Run lint, unit, integration, E2E, Storybook build, and production build in CI |
| Load testing | Validate API, realtime, and UI behavior at target and peak event rates |
| Offline support | Add explicit offline sync only if product requirements justify queued writes |
| Accessibility | Add automated axe checks and manual screen-reader testing |
| Bundle analysis | Add a bundle analyzer workflow for dependency and chunk review |
| Data contracts | Generate DTO types from OpenAPI or another backend contract source |
| Audit trail | Persist resolution actions, user identity, idempotency keys, and conflict outcomes server-side |

## Local Commands

```bash
npm run dev
npm run lint
npm test
npm run build
npm run storybook
npm run build-storybook
npm run test:e2e
```

Open the workspace at:

```text
http://localhost:3000/en/dashboard
```
