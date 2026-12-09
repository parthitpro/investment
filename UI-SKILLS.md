# UI / UX / Motion "Skills" Inventory

> Everything researched and collected on 27 Nov 2026 for **WealthPath**.
> Installable packages are installed. Copy-paste libraries and references are documented for use at build time.
> **No app feature code has been written yet** — see `PLAN.md` for the product scope.

---

## 1. Installed npm packages

| Package | Version | Why |
|---|---|---|
| `react` / `react-dom` | ^19 | App framework |
| `vite` + `@vitejs/plugin-react` | ^7 / ^5 | Dev server and build |
| `tailwindcss` + `@tailwindcss/vite` | ^4 | Styling (shadcn-compatible) |
| `recharts` | ^3 | All charts; shadcn Chart wraps this exact version |
| `@radix-ui/react-*` | slot, dialog, dropdown-menu, select, separator, slider, switch, tabs, tooltip | Accessible primitives behind shadcn components |
| `class-variance-authority`, `clsx`, `tailwind-merge` | ^0.7 / ^2 / ^3 | shadcn component styling helpers (`cn()`, variants) |
| `lucide-react` | ^0.468 | Icons |
| `sonner` | ^2 | Toasts |
| `framer-motion` | ^12 | Page/step transitions, layout animation |
| **`@number-flow/react`** | ^0.6.2 | **Odometer-style rolling digits** for live summary numbers (MIT, 3.2M weekly downloads) |
| **`react-day-picker`** | ^10.0.2 | Powers shadcn `Calendar` (DOB field + backtest start date) |
| **`date-fns`** | ^4.4.0 | Date formatting for the calendar |

> Note: `react-day-picker` v10 is installed — verify the shadcn `Calendar` component against its API when added at build time.

**Pending:** esbuild postinstall script is not approved (`npm install-scripts approve esbuild`) — needed only when running Vite.

---

## 2. Copy-paste CSS libraries (no package needed)

### Kinetics — https://kinetics.colorion.co/
162 spring-animation examples; free CSS snippets, React examples, and AI prompts. Pro (typed components) is waitlist-only.

Effects selected for this app:
- **Tab Pill Glide** — wizard steps / timeframe tabs
- **Accordion Spring** — year table and month-editor expansion
- **Rubber-band Slider** — SIP amount and return-% sliders
- **Number Counter bump** — delta badges (`+₹`, `+%`)
- **Toast Overshoot** — "Plan saved" confirmations
- **Card Resize** — expanding month rows

Signature curves: spring `cubic-bezier(.34, 1.56, .64, 1)`, glide `cubic-bezier(.16, 1, .3, 1)`.

### Text Effects Colorion — https://text-effects.colorion.co/
123 pure-CSS text effects, MIT licensed, no JS, respects `prefers-reduced-motion`, uses `--ink` color tokens.

Effects selected (subtle only):
- **Aurora / Mesh gradient text** — hero headline or final corpus number
- **Ghostwrite shimmer** — loading skeletons while NAV data loads
- **Curtain-Call masked reveal** — wizard step transitions

Deliberately skipped: glitch, neon, shatter, CRT, marquee — too flashy for a trust-first finance app.

---

## 3. NameThatUI references (names + prompts, no install)

- [Number animations](https://namethatui.com/web/number-animations) — choose **odometer (NumberFlow)** for rolling digits; always set `font-variant-numeric: tabular-nums`; guard against digit-width jitter, carry rolls, screen-reader chatter, and motion under reduced-motion.
- [Date picker](https://namethatui.com/web/date-picker) — shadcn pattern is Popover + Calendar wrapping `DayPicker`; store civil dates as `yyyy-mm-dd` (avoid UTC off-by-one); keep keyboard grid navigation.
- [Easing](https://namethatui.com/web/easing) — `cubic-bezier(.4, 0, .2, 1)` for UI moves, ease-out on enter, 150–300ms, never linear unless a continuous loop.

---

## 4. Investing UI/UX research (to apply, not install)

- [Lollypop — Investment Dashboard UX 2026](https://lollypop.design/blog/2026/may/investment-dashboard-ux-design-guide/) — progressive disclosure; sticky summary header; line/donut/bar charts matched to the question; sparklines on cards; absolute ₹ ↔ % toggle; **progress framing toward a named goal instead of daily P&L**; never show a loss without benchmark context; accessible color (arrows, not red/green alone); empty state as guided onboarding.
- [shadcn-fintech](https://github.com/abderrahimghazali/shadcn-fintech) — best visual reference for a shadcn fintech dashboard (investments pages, cards, dark mode).
- [Ghostfolio](https://github.com/ghostfolio/ghostfolio) — borrow **Zen Mode** (privacy blur) and minimalist wealth tracking.
- [Actual Budget](https://github.com/actualbudget/actual) — borrow tabular number alignment and clutter-free dark theme.
- [Tremor](https://blocks.tremor.so) — borrow KPI-card patterns only; don't install (chart overlap with Recharts).
- [Untitled UI React](https://www.untitledui.com/react/components) — optional free component source if more polish is needed.
- [ACM: Design Patterns of Investing Apps and Their Effects on Investing Behaviors](https://dl.acm.org/doi/fullHtml/10.1145/3461778.3462008) — behavioral guidelines for healthy investing behavior (full text blocked, abstract reviewed).

---

## 5. Rules to follow in the build

1. Numbers: `tabular-nums`, Indian grouping (`₹1,00,000` / `₹1.2 Cr`), absolute ₹ ↔ % toggle.
2. Motion: subtle, 150–300ms, ease-out arrivals; springs only for playful micro-interactions.
3. Accessibility: `prefers-reduced-motion`, color-independent gain/loss (↑/↓), keyboard-navigable calendar, screen-reader-safe number animations.
4. Emotional design: lead with **plan → goal progress**, not daily P&L; show market uncertainty via scenario range; "a plan, not a promise" note.
5. No second chart library, no full external template — custom design built on shadcn + Recharts.

---

## 6. Explicitly not used

Tremor / Unovis as installed libraries; cruip Mosaic and Flowbite admin templates; Ghostfolio app itself; Kinetics Pro (waitlist); flashy text effects; OpenCode agent skills (`opencode`, `report`) — unrelated to UI.
