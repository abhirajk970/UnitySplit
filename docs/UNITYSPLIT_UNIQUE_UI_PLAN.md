# UnitySplit UI Overhaul: The Common Ground System

## Decision

Replace the current Midnight Paper interface with **Common Ground**: a warm, editorial workspace that makes group money feel calm, legible, and human. It is not a reskin. It is a complete redesign of information hierarchy, navigation, visual language, responsive behavior, and reusable UI primitives while retaining every existing route and API contract.

The experience should feel like a beautifully organized shared travel journal crossed with a precise financial control room. The emotional arc is deliberate:

```text
Arrive -> understand your position -> add context -> agree on the record -> close the loop
```

The product should never look like a generic banking dashboard, nor like a playful sticker app. Its creativity comes from turning a shared ledger into a clear shared story.

## What Was Audited

This plan covers the current React/Vite UI in `frontend/src`, including:

- Auth: `/login`, `/register`, demo entry.
- Main workspace: dashboard, group creation/joining, pending personal IOUs.
- Group workspace: expense feed, members, receipt upload/review, chat, invite link, split selection, settlement entry point.
- Settlement Room: live transfer graph, proposed payments, saved versioned plans, CSV/PDF exports.
- Social/account: friends, requests, people search, profile, avatar, preferences, and password change.
- Existing desktop rail, mobile bottom navigation, legacy navbar, global CSS, loading/error/empty states, and socket-driven changes.

### Current UI findings to resolve

1. The dark indigo/violet system is visually competent but too uniform; financial state, hierarchy, and group identity compete for the same visual emphasis.
2. Navigation is split between `WorkspaceRail`, `MobileBottomNav`, and a legacy `Navbar`; visual behavior and account actions are not consistently represented.
3. Most page structure is composed from large page components plus inline styles. This makes state, spacing, and responsive behavior drift.
4. The dashboard hero uses a placeholder net balance. The new design must reserve an honest **“Balance summary unavailable”** state until a supported endpoint exists; it must never invent money data.
5. Friends currently injects demo records when the API is empty or unavailable. The redesign must visibly label demo mode and keep empty/error data states truthful.
6. The receipt review is feature-rich but visually dense: extracted facts, confidence, correction, assignment, and confirmation need a clearer decision sequence.
7. Settlement has the right concepts but treats a plan, a transfer, and a payment proposal as visually similar objects. Their status and consequence need separation.
8. `MobileBottomNav` references an out-of-scope `isActive` helper. Resolve this regression during the shell migration; the overhaul must not ship with a broken profile nav state.

## Brand Reboot

### Name treatment

Keep the product name **UnitySplit**. Change the voice from “neon financial app” to “a place where a group gets back to even.” Use short, concrete labels: **Your share**, **The tab**, **Settle up**, **Proof**, **Activity**.

### New logo: The Shared Loop

Replace the current faceted hexagon with a custom **Shared Loop** mark: two offset, continuous ribbons that pass through a central open diamond. From a distance it reads as a `U`; up close it represents people, money, and context returning to common ground.

```text
   ╭──╮
  ╱    ╲       two continuous paths
 │  ◇   │      central open diamond = agreement
  ╲    ╱
   ╰──╯
```

Implementation requirements:

- Create `src/components/brand/UnitySplitMark.jsx` as inline SVG, not an image dependency.
- Use `currentColor` and two SVG paths so the mark supports light, dark, high-contrast, loading, favicon, and monochrome contexts without duplicating assets.
- Supply three lockups: 24 px mark only, 32 px mark + wordmark, and a centered auth lockup.
- Use `aria-label="UnitySplit home"` on the linked lockup and `aria-hidden="true"` for decorative instances.
- Wordmark: `Manrope` (or a bundled/system fallback), 700 weight, modest tracking. Do not use a display serif for product navigation.

### Palette: Field Notes

Use a light-first surface designed for long reading, with a fully specified dark mode rather than translucent dark glass.

| Role | Light token | Dark token | Purpose |
|---|---:|---:|---|
| Canvas | `#F7F5EF` | `#161814` | page background |
| Paper | `#FFFEFA` | `#20231D` | cards and panels |
| Ink | `#1E241C` | `#F5F2E9` | primary text |
| Moss | `#2F6B4F` | `#8DD4A8` | primary action / money received |
| Clay | `#C75A3B` | `#FF9B7C` | money owed / destructive action |
| Marigold | `#C88A16` | `#FFD270` | attention / receipt review |
| Lake | `#2C6E8F` | `#89CDEC` | information / live state |
| Lavender | `#7457A8` | `#C9B4FC` | personal/group identity accent |

Rules:

- Color never conveys a financial direction alone. Pair it with a sign, plain-language label, and icon where appropriate.
- Every group receives one stable accent from a curated accessible set; never infer it from list order alone.
- Reserve gradients for the Shared Loop launch/loading moment and one optional balance illustration. No gradient buttons, cards, or text.

### Type, texture, and motion

- UI and numerals: `Manrope`, 14/16/18/24/32 px scale; all money uses tabular numerals.
- Editorial moments only (auth intro and group cover): `Fraunces` or `Georgia` fallback, never smaller than 28 px.
- Add a near-invisible topographic-line texture to the canvas with CSS; it must disappear in high-contrast mode and never reduce text contrast.
- Motion is informative: new expense enters from the relevant timeline point; a confirmed payment resolves a connector; a saved plan gets a quiet stamp. Default 160–240 ms, never block input, and fully disable under `prefers-reduced-motion`.

## Experience Architecture

### One shell, one mental model

Retire the legacy top `Navbar`. All authenticated pages use one `AppShell` with:

- **Desktop:** a 272 px left “workspace index,” a centered page canvas (max 1440 px), and optional contextual right panel.
- **Tablet:** a 72 px icon rail plus an on-demand group switcher.
- **Mobile:** a four-item bottom dock: Home, Groups, Activity, You; the central floating **Add** action opens a context-aware action sheet.

The desktop index contains Home, Groups, Activity, People, a pinned group list, then account controls. It includes no duplicate notification bell: unread counts live beside **Activity**, where they are actionable.

### Global page anatomy

Every authenticated screen follows this order:

1. Breadcrumb/context line.
2. Clear page title and one sentence of current state.
3. One primary action.
4. The evidence/content area.
5. A contextual inspector only when it helps complete the current task.

Use page headers, not card headers, for page-level actions. Avoid a card inside a card unless the nested object has independent actions.

### Functional preservation matrix

| Existing capability | Redesigned home | Contract to preserve |
|---|---|---|
| Create/join group | Home and Groups action sheet | `/api/groups`, `/api/groups/join` |
| Group expenses and participants | Group ledger + “Add expense” flow | `/api/groups/:id`, `/api/groups/:id/expenses` |
| Receipt upload/review | Group ledger + Receipt Studio | `/api/receipts*` |
| Socket updates/chat/presence | Activity stream + group side panel | existing Socket.IO event names and message APIs |
| Transfers, plans, and payment proposals | Closeout Room | current settle, plan, payment, export routes |
| Personal IOUs | Activity inbox | `/api/transactions` approval/rejection calls |
| Friends/requests/search | People directory | current friend/auth-user routes |
| Profile/avatar/security | You / Settings | `/api/auth/me`, `/api/change-password` |

No redesign step changes request payloads, auth token handling, backend calculation, socket authorization, upload limits, or export URLs. New derived UI may only use data already returned by the listed contracts. A needed aggregate (for example, a true all-group net total) is a separately scoped API enhancement, not fabricated client data.

## Screen-by-Screen Blueprint

### 1. Entry and authentication: “Start from a shared moment”

Split layout on desktop; focused single column on mobile. The left panel is an editorial promise with the Shared Loop, one calm message, and three tiny proof points (receipts, fair splits, settlement). The right panel is the form.

- Login: email, password, show/hide control, sign in, then a bordered “Explore a demo group” action.
- Registration: same disciplined form, password expectations shown before submission, no decorative noise.
- Demo mode receives a persistent amber `Demo workspace` banner after entry so seeded data is never mistaken for live data.
- Validation happens inline beneath the relevant field; server errors receive a dedicated summary with focus management.

### 2. Home: “Your financial weather, stated plainly”

Replace the tide/placeholder hero with a **Today strip**:

```text
Good afternoon, Asha                  [New group]
2 groups need your attention          [Join with code]
-----------------------------------------------------
You owe  ₹1,240   |   You are owed  ₹820   |   3 items to review
```

If aggregate balance is unavailable, show `Balances live inside each group` rather than a zero. Below it:

- **Needs attention:** pending IOUs, proposed payments, low-confidence receipts, and friend requests in priority order.
- **Your groups:** asymmetric “place cards,” each with stable accent, member faces, most recent activity, your truthful balance if available, and a clear entry point.
- **Recent movement:** a compact feed only when the data exists; no empty decorative chart.
- Empty home is an illustrated checklist: create a group, invite someone, add a first expense.

### 3. Groups and Group Ledger: “The tab, with context”

The group page becomes a three-zone ledger workspace.

```text
Group cover: Goa, 12–16 May · 6 people · [Share] [Add expense]
Tabs: Ledger | Balances | Receipts | People
---------------------------------------------------------------
Ledger timeline                    Balance board / activity inspector
date separators + expenses         what you owe / are owed + settle CTA
```

- Cover: group accent, editable cover emoji/image only when a supported field exists, group name, dates/status as optional client-side presentation, member stack, invite action.
- Ledger tab: chronological expense rows with payer, participants, receipt/proof signal, date, total, and **Your share**. Selecting an expense opens an accessible right-side inspector; it does not force a modal for routine reading.
- Balances tab: clear directional cards and a small transfer path. `Settle up` is visible only for eligible outstanding edges.
- Receipts tab: receipt cards grouped as Needs review, Confirmed, and Processing. Existing upload and demo upload actions move here.
- People tab: members, presence, invite code, and lightweight group chat thread. The existing chat socket flow remains intact; chat is a panel, never a floating overlap that obscures the ledger.

### 4. Add Expense: “One decision at a time”

Replace the large generic modal with a guided sheet that retains the current equal-split payload.

1. **What was it?** Description, optional category, amount, currency, date.
2. **Who paid and who shares?** Payer defaults to current user, participant chips use real checkboxes, and the live equal-share result is shown.
3. **Save the record.** A small review lists total, payer, people, and what each owes.

The primary CTA reads `Add ₹1,840 expense`, not `Submit`. Keyboard focus is trapped in the sheet, Escape closes it after warning about unsaved work, and all selection controls have labels.

### 5. Receipt Studio: “Confirm evidence before it changes the ledger”

Preserve `ONE_EXPENSE` and `ITEM_SPLIT`, but make the review unmistakable:

- Left: original image/PDF preview with zoom; fallback placeholder if no preview URL is supplied.
- Center: extracted receipt facts and items. Each uncertain field gets an explanation such as `Could be a phone number; please confirm` rather than only a red badge.
- Right: a sticky **Split draft** with mode, people, per-person preview, and confirm CTA.
- On mobile, this becomes a vertical stepper: Receipt -> Check amounts -> Choose split -> Confirm.
- The confirmation screen names the consequence: `This creates 1 expense in Goa Trip` or `This creates 4 linked expenses`. It never implies OCR has already saved money data.

### 6. Closeout Room: “Turn a knot of debts into a small plan”

Rename the visible experience to **Closeout Room** while keeping the current `/group/:id/settle` route.

- Header: group context, current ledger version, refresh, export menu, and Save snapshot.
- Top: `You need to pay`, `You will receive`, `Open transfers`; show `All clear` only when the server returns no settlement edges.
- Main canvas: transfer cards in a readable vertical sequence (`Asha pays Ravi ₹640`) rather than a decorative network. Each contains action `Propose payment`.
- Right/secondary panel: payment proposals requiring action first, then saved snapshots. A snapshot shows `Current` or `Outdated`, its ledger version, creator, date, and transfer count.
- Propose Payment preserves existing UPI payload logic; the UI calls it a proposal until the recipient confirms. QR, reference note, confirmation and rejection states are explicit.
- Export actions become one labelled menu: `Download audit PDF` and `Download spreadsheet`.

### 7. Activity and People

- **Activity** unifies pending personal IOUs, payment proposals, receipt review reminders, friend requests, and live group updates. Filters: For you, Groups, Payments, Receipts. Each item has one sensible next action.
- **People** replaces the tab-heavy Friends page. It has a search-first directory, Friends list, Incoming, and Sent sections. Empty API responses use helpful real empty states—not hard-coded people. Demo records appear only behind the visible demo banner.

### 8. You / Settings

Use a simple two-column settings screen: identity/profile card on the left; preferences and security sections on the right. Avatar upload preview must revoke temporary object URLs on replacement/unmount. Keep the current name, bio, currency, timezone, public-profile, avatar, and password APIs unchanged.

## Component System and Code Shape

Create a small system before rewriting pages. Avoid another single global stylesheet with page-specific rules.

```text
src/
  components/
    brand/UnitySplitMark.jsx
    shell/{AppShell,WorkspaceIndex,MobileDock,ContextPanel}.jsx
    ui/{Button,IconButton,Card,Money,Avatar,StatusChip,EmptyState,Field}.jsx
    ledger/{GroupCover,ExpenseRow,BalanceCard,TransferCard,ReceiptStatus}.jsx
    overlays/{Dialog,Sheet,ActionMenu,Toast}.jsx
  styles/
    tokens.css  base.css  utilities.css  components.css
  pages/
    auth/  home/  groups/  receipts/  closeout/  people/  settings/
```

Rules of construction:

- Use semantic HTML first: `nav`, `main`, `aside`, `section`, `article`, `button`, `dialog` behavior, labels, lists, and headings in order.
- Move repeated inline style blocks into components/classes. Page files compose flows and state; they do not define a second visual system.
- Keep all routes and current page exports initially; introduce new components underneath them to avoid a risky route migration.
- Centralize `formatAmount`, date formatting, initials, confidence labels, and status mapping. Always use `amountMinor` when supplied; the legacy decimal fallback remains isolated and temporary.
- Add a `data-theme` light/dark/system implementation that defaults to system preference and stores only the chosen preference locally.

## Interaction, Accessibility, and Responsiveness

### Non-negotiable accessibility

- WCAG 2.2 AA contrast, including every status chip and focus ring.
- Visible keyboard focus in Moss or Lake; never remove outlines without a replacement.
- Dialogs/sheets: focus trap, focus return, Escape behavior, labelled title, and no click-only control.
- Use real checkboxes/radios for split choices; visual chips enhance them rather than replace their semantics.
- Announce socket-driven balance/payment updates with a polite live region and do not steal focus.
- Respect `prefers-reduced-motion`, 200% zoom, narrow screens, and touch targets of at least 44 px.

### Breakpoints

| Width | Shell behavior |
|---|---|
| 1280 px+ | Full index + optional context panel; 12-column canvas |
| 900–1279 px | Compact icon index; context panel becomes a slide-over |
| 600–899 px | No permanent index; page toolbar and bottom dock |
| Under 600 px | Single column, sticky action bar, sheets instead of centered modals |

Avoid horizontal scrolling for financial comparisons. Tables collapse to labelled rows. Sticky controls must account for mobile safe-area insets.

## Implementation Plan (Safe, Incremental)

### Phase 0 — Baseline and contracts

1. Capture screenshots for all authenticated/unauthed routes at desktop and mobile widths.
2. Inventory current API payloads, socket event names, IDs used by test/automation (`btn-add-expense`, `btn-upload-receipt`, `btn-save-plan`), and route paths.
3. Fix the mobile `isActive` scope bug and label/remove untruthful demo fallback outside explicit demo mode.
4. Run existing lint/build before styling changes and preserve behavior as the baseline.

### Phase 1 — Foundation and brand

1. Add the Shared Loop SVG, Field Notes tokens, theme behavior, typography, focus styles, and motion policy.
2. Build primitive UI components and an accessible dialog/sheet layer.
3. Rebuild `AppShell`, desktop index, and mobile dock; remove the legacy Navbar only after Friends and Profile are moved to the shell.

### Phase 2 — Highest-value workflows

1. Rebuild Home with honest balance availability states and actionable attention list.
2. Rebuild Group Ledger, expense inspector, add-expense sheet, group chat panel, and member/invite panel.
3. Rebuild Receipt Studio with confidence explanations, original-document preview, and responsive stepper.

### Phase 3 — Closure and account workflows

1. Rebuild Closeout Room around transfers, payment proposals, and versioned snapshots.
2. Rebuild Activity, People, Profile/Settings, Login, and Register.
3. Add empty/loading/error/success/offline variants for every changed surface.

### Phase 4 — Verification and polish

1. Test all listed route/API contracts, including upload, expense creation, item split, payment confirmation/rejection, export, chat, friend actions, profile update, logout, and demo entry.
2. Test keyboard-only completion of sign-in, add expense, receipt confirmation, propose payment, and profile save.
3. Test 320 px, 375 px, 768 px, 1024 px, and 1440 px widths; light/dark/system theme; reduced motion; slow network; empty states; and socket reconnect.
4. Run lint and production build. Compare before/after functional acceptance screenshots; do not consider the redesign complete until no route, action, or live update regresses.

## Acceptance Criteria

The overhaul is complete when:

- The Shared Loop appears consistently in loading, auth, desktop, mobile, and favicon-ready contexts.
- A first-time user can create/join a group, add an expense, upload/review a receipt, understand their balance, propose/confirm a payment, and find friends without needing an explanation.
- Every existing functional route, API call, socket update, export, and uploaded-file flow still works.
- Financial state is always stated in plain language, never inferred from color, animation, or client-side placeholders.
- The visual system is componentized, responsive, accessible, and stable in light and dark mode.
- The product is immediately recognizable from one group-ledger or closeout screenshot: warm paper, grounded color, clear money direction, and the Shared Loop mark.
