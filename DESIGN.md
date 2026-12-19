# DESIGN.md — CollabSpace (Current UI/UX State)

> Baseline design specification extracted from the live React + Tailwind CSS codebase (`client/src/`) for importing into **Google Stitch**. It reflects what the UI currently looks like—including visual tokens, components, active screens, overlays, and known inconsistencies to address during redesign.

---

## 1. Product Overview

- **App Name:** CollabSpace
- **Category:** Real-time collaborative whiteboard, UML diagramming, and AI-assisted canvas workspace
- **Visual Style:** Hybrid dark-entry / light-workspace UI inspired by clean minimalist productivity tools (floating frosted surfaces, crisp `1px` borders, soft layered shadows, generous border radii)
- **Active Routes (`client/src/App.jsx`):**
  1. `/` — **Auth** (Guest username entry)
  2. `/dashboard` — **Dashboard** (Project / board launcher)
  3. `/whiteboard?room=<uuid>` — **Whiteboard** (Full-viewport collaborative canvas)
- **Unrouted Legacy Files:** `client/src/login.jsx` and `client/src/MainMenu.jsx` exist in source but are not part of active routing.
- **Tech Stack:** React, React Router, Tailwind CSS (`tailwind.config.js` uses default theme with no custom overrides), `lucide-react` icons, HTML5 Canvas, Socket.IO.

---

## 2. Color Palette & Tokens

> Note: Tailwind defaults are used directly with no custom CSS color variables.

### Surfaces & Neutrals
| Role | Tailwind Class | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Auth Backdrop | `bg-slate-950` | `#020617` | Full-screen dark background behind particles on `/` |
| App / Canvas Backdrop | `bg-slate-50` | `#F8FAFC` | Dashboard background and Whiteboard canvas base |
| Elevated Surface | `bg-white` | `#FFFFFF` | Cards, modals, drawers, empty states, floating toolbars |
| Frosted Surface (Auth Card) | `bg-white/80` + `backdrop-blur-md` | `rgba(255,255,255,0.80)` | Glass-effect login card overlay |
| Frosted Surface (Navbar) | `bg-white/80` + `backdrop-blur-xl` | `rgba(255,255,255,0.80)` | Sticky Dashboard navbar |
| Frosted Surface (Toolbar) | `bg-white/95` + `backdrop-blur-md` | `rgba(255,255,255,0.95)` | Bottom floating Whiteboard toolbar |
| Subtle Surface / Inputs | `bg-gray-50` | `#F9FAFB` | Form inputs, chat tab background, icon wells |
| Hover / Active Pill | `bg-gray-100` | `#F3F4F6` | Active tool button, secondary hover state |
| Default Border | `border-gray-200` | `#E5E7EB` | Cards, navbar, toolbars, modals, inputs |
| Divider / Hairline | `border-gray-100` | `#F3F4F6` | Internal modal/drawer/card separators |
| Text Primary | `text-gray-900` / `text-black` | `#111827` / `#000000` | Headings, active labels, canvas UI |
| Text Secondary | `text-gray-500` | `#6B7280` | Subtitles, metadata, inactive toolbar icons |
| Text Muted / Placeholder | `text-gray-400` | `#9CA3AF` | Placeholders, IDs, micro-labels, disclaimers |

### Accents (Currently 4 Competing Accent Families)
| Feature Area | Primary | Hover / Dark | Soft Tint | Hex Values |
| :--- | :--- | :--- | :--- | :--- |
| **Brand / Auth / Dashboard** | `blue-600` | `blue-700` | `blue-100` / `blue-200` | `#2563EB` / `#1D4ED8` / `#DBEAFE` |
| **Canvas Primary Actions** | `black` | `gray-800` | `gray-100` | `#000000` / `#1F2937` / `#F3F4F6` |
| **Whiteboard AI Assistant** | `purple-600` | `purple-700` | `purple-500` ring | `#9333EA` / `#7E22CE` / `#A855F7` |
| **UML Diagrams Panel & Modal** | `indigo-600` | `indigo-700` | `indigo-50` | `#4F46E5` / `#4338CA` / `#EEF2FF` |

### Auth Particle Colors
- `#ffffff` (White)
- `#60a5fa` (Blue 400)
- `#3b82f6` (Blue 500)

### Semantic Colors
| Meaning | Class | Hex | Usage |
| :--- | :--- | :--- | :--- |
| Success / Online | `bg-green-500` | `#22C55E` | Online user indicator, toast check badge |
| Away / Idle | `bg-amber-400` | `#FBBF24` | Idle collaborator status dot |
| Destructive / Error | `text-red-500` / `hover:bg-red-50` | `#EF4444` / `#FEF2F2` | Login errors, Clear canvas, Delete board icon |

### Canvas Background Texture
- Whiteboard renders an inline CSS radial-gradient dot grid (`rgba(0,0,0,0.1) 1px, transparent 1px`, `background-size: 32px 32px`, `opacity: 0.4`) over `bg-slate-50`.
- `client/src/index.css` also defines unused utility classes `.bg-dot-pattern` (`24px`) and `.bg-dot-pattern-small` (`16px`).

---

## 3. Typography

- **Primary Font:** Tailwind default `font-sans` (system UI sans-serif stack; no custom webfont loaded in `client/index.html`)
- **Monospace Font:** Tailwind default `font-mono` (used for room UUIDs on Dashboard cards, share link field, and UML attributes/methods textareas)
- **Antialiasing:** `antialiased` applied on `body`

| Role | Size | Weight | Tracking / Notes |
| :--- | :--- | :--- | :--- |
| Dashboard Hero Title | `text-4xl` (36px) | `font-bold` (700) | `tracking-tight`, username highlighted in `text-blue-600` |
| Auth Brand Heading | `text-3xl` (30px) | `font-bold` (700) | `tracking-tight` |
| Modal / Empty State Title | `text-xl` (20px) / `text-lg` (18px) | `font-bold` (700) | Card titles, Share & UML modals |
| Navbar Brand | `text-lg` (18px) | `font-bold` (700) | `tracking-tight` |
| Primary Button / Input (Auth) | `text-lg` (18px) | `font-bold` / `font-medium` | Generous vertical padding (`py-3`) |
| Body / Subtitles | `text-base` (16px) / `text-sm` (14px) | `font-medium` (500) | `leading-relaxed` in chat bubbles |
| Toolbar / Floating Action Labels | `text-sm` (14px) | `font-bold` (700) | Projects, Chat, AI, Share, Clear |
| Micro-labels / Badges / Cursors | `text-xs` (12px) / `text-[10px]` (10px) | `font-bold` (700) | Often `uppercase tracking-wider` or `tracking-widest` |

---

## 4. Spacing, Shape & Elevation

### Border Radii
- **Pills / Circular:** `rounded-full` (logo badge, color swatches, user avatars, status dots, unread counter)
- **Auth Card:** `rounded-3xl` (`24px`)
- **Major Containers:** `rounded-2xl` (`16px`) — Dashboard cards, floating toolbar, Share/UML modals, UML panel, AI overlay, chat bubbles
- **Controls / Floating Buttons:** `rounded-xl` (`12px`) — inputs, CTAs, top-bar action pills, tool buttons, toasts
- **Nested Inputs / Small Buttons:** `rounded-lg` (`8px`) — UML modal inputs, shape picker buttons, icon close buttons

### Elevation & Shadows
- **Flat / Subtle (`shadow-sm`):** Inputs, idle cards, chat bubbles, people cards, color swatches
- **Medium (`shadow-md` / `shadow-lg`):** Floating top action buttons, primary CTAs, Share button, toast icon
- **High (`shadow-xl`):** Hovered Dashboard cards (`hover:shadow-blue-500/10`), active text-box options bar
- **Maximum (`shadow-2xl`):** Bottom floating toolbar, Chat drawer, Share modal, UML panel & modal, AI chatbox, toast banner
- **Custom Auth Card Shadow:** `shadow-[0_20px_50px_rgba(0,0,0,0.3)]`

### Z-Index Layering (Whiteboard)
- `z-10` — Drawing `<canvas>` and live SVG shape/text preview layer
- `z-20` — Remote collaborator cursors
- `z-30` — Top-left/top-right floating action bars & centered bottom toolbar
- `z-40` — Active text/sticky textarea & UML Diagram panel
- `z-50` — Active text formatting bar & right Chat/People slide-over drawer
- `z-[60]` — Toast notification banner
- `z-[100]` — Share modal, UML Class Config modal, and AI Chatbox overlay

### Scrollbars
- Custom thin webkit scrollbar (`.custom-scrollbar`): `6px` wide, transparent track, `rgba(0,0,0,0.1)` rounded pill thumb (`0.2` on hover).

---

## 5. Screen-by-Screen UI/UX Inventory

### Screen 1: Auth (`/` — `Auth.jsx`)
- **Layout:** Full-viewport centered flex layout (`min-h-screen`), dark `bg-slate-950`, `overflow-hidden`.
- **Background:** Full-bleed interactive `<Particles />` canvas (250 particles, hover movement enabled, white/blue palette).
- **Centerpiece:** `TiltedCard` (`max-w-[460px]`, `540px` height) with 3D mouse-tracking perspective (`rotateAmplitude={12}`, `scaleOnHover={1.02}`).
- **Card Contents:**
  - Circular `64×64px` blue pencil icon badge with rotated stroke pen SVG and blue drop shadow
  - Heading: `"CollabSpace"`
  - Subtitle: `"Enter a username to join the workspace"`
  - Single text input (`placeholder="Ex: John Doe"`, focus blue ring)
  - Optional inline red validation/error text
  - Full-width blue CTA: `"Continue Environment"` with right arrow icon (or spinner when loading)
  - Footer disclaimer: `"By continuing, you agree to start a guest session. Your data is stored locally."`

### Screen 2: Dashboard (`/dashboard` — `Dashboard.jsx`)
- **Layout:** Light `bg-slate-50` vertical page with sticky `h-16` frosted white navbar (`max-w-[1200px]` inner container).
- **Navbar:**
  - Left: `32×32px` blue circular logo + `"CollabSpace"` + vertical divider + current username
  - Right: Ghost `"Sign Out"` button
- **Main Header:**
  - Left: `"Welcome back, <username>"` + subtitle `"Create or resume your collaborative projects here."`
  - Right: Blue `"New Board"` button with `+` icon
- **Body (Two States):**
  - **Empty State:** Large white dashed-border container (`border-2 border-dashed border-gray-200 rounded-2xl p-20`), centered icon well (`Box`), `"No projects found"`, helper text, white bordered `"Create Project"` button.
  - **Populated State:** Responsive grid (`1 / 2 / 3` columns, `gap-6`) of `200px`-tall white cards with hover lift (`hover:-translate-y-1`), blue border highlight, title + circular arrow icon (turns blue on hover), clock + `"Edited <date>"`, bottom divider with truncated monospace UUID and red-on-hover trash icon button.

### Screen 3: Whiteboard (`/whiteboard?room=<uuid>` — `whiteboard.jsx` + `umlHelpers.jsx`)
- **Canvas:** Full-screen `h-screen w-screen overflow-hidden` over light dotted grid. Custom SVG cursors for pencil (`.cursor-pencil`) and eraser (`.cursor-eraser`), crosshair for others.
- **Live Collaborator Cursors:** Black `MousePointer2` arrow with small black pill label (`text-[10px]`) displaying remote username.
- **Top-Left Floating Action (`top-6 left-6`):** White bordered `"Projects"` button with back arrow (navigates to `/dashboard`).
- **Top-Right Floating Actions (`top-6 right-6`):**
  - `"Chat"` button (only rendered when `roomUsers.length > 1`) with bouncing blue unread count badge
  - `"AI"` button with purple icon/label (adds `ring-2 ring-purple-500` when open)
  - Solid black `"Share"` button
- **Bottom Centered Floating Toolbar (`bottom-10 left-1/2 -translate-x-1/2`):**
  - Tools: `Select`, `Brush`, `Eraser`, `Text`, `Sticky`
  - Divider
  - `Shapes` button (hover popup directly above: `Rectangle`, `Circle`, `Triangle`, `Star`)
  - `UML Diagrams` toggle button
  - Divider
  - Circular color picker (`28×28px`) + stroke size range slider (`1–24px`, `accent-black`)
  - Divider
  - `Undo` (`Ctrl+Z`), `Redo` (`Ctrl+Y`)
  - Divider
  - Text button: red `"Clear"`
- **Overlays & Panels:**
  1. **Active Text / Sticky Note Editor:** Dashed-border (text) or drop-shadow solid-fill (sticky) resizable `<textarea>` + floating horizontal toolbar above it (`Color` picker, `Size` slider `12–96px`, `Note Base` color picker for sticky notes, black `"Done"` button).
  2. **UML Diagrams Panel (`560px` wide, `bottom-28` centered):** Soft indigo gradient header, 6 tabs (`Class`, `Activity`, `Use Case`, `Sequence`, `State`, `Deploy`), 5-column element picker grid with SVG previews, active placement pulse hint (`"Click anywhere on the canvas to place"`).
  3. **UML Class Config Modal (`max-w-sm`):** Indigo gradient header, inputs for Class Name, Attributes (monospace textarea), Methods (monospace textarea), Cancel + indigo `"Place on Canvas"` buttons.
  4. **Chat / People Slide-Over Drawer (`400px` wide, right edge, light theme):** Underline tab bar (`Chat` / `People` with user count pill). Chat tab shows right-aligned blue outgoing bubbles and left-aligned white incoming bubbles with sender/time + bottom composer with black send button. People tab lists online users with 2-letter initials avatar, green/amber presence dot, and Active/Away subtitle.
  5. **Share Modal (`max-w-md`):** Centered frosted backdrop (`bg-black/40 backdrop-blur-sm`). Email invitation input + blue `"Send"` button (loading spinner supported), divider, read-only monospace URL box + black `"Copy"` button.
  6. **Whiteboard AI Chatbox (`340×450px`, bottom-right):** Scales/fades in from `origin-bottom-right`. Solid purple header (`"Whiteboard AI"`), slate-50 message stream (white AI bubbles, purple user bubbles), bottom input (`"E.g. change circle to red"`) + purple send button.
  7. **Toast Notification (bottom-right):** Solid black pill with green circular checkmark icon and bold white status text (slides up from below).

---

## 6. Key Component Rules (Current Pattern)

- **Buttons:** Heavy use of `font-bold`, `rounded-xl`, `transition-all duration-200`, subtle shadows. Hover states either darken the solid fill or shift from `bg-gray-50`/`bg-white` to `bg-gray-100`.
- **Inputs:** `bg-gray-50` with `border-gray-200`, transitioning to white or colored focus rings (`focus:ring-2` or `focus:ring-4`).
- **Cards:** White surface, `1px` `border-gray-200`, `rounded-2xl`, soft shadow escalating on hover.
- **Iconography:** Exclusively `lucide-react` outline icons (14–20px in chrome, 32px in empty states), plus custom inline SVGs for the rotated pencil brand mark and UML diagram previews.

---

## 7. Known UX & Visual Inconsistencies (Redesign Opportunities)

Use these notes when asking Stitch to refine the UI:
1. **Fragmented Accent Colors:** Auth/Dashboard use **Blue**, Canvas primary actions use **Black**, AI uses **Purple**, and UML uses **Indigo**—unifying into a single primary palette with intentional semantic accents will make the app feel cohesive.
2. **Dark-to-Light Jarring Transition:** Auth (`/`) is a dramatic dark particle scene (`slate-950`), while Dashboard and Whiteboard suddenly switch to bright `slate-50`. Also, Whiteboard has no dark-mode toggle.
3. **Missing Board Metadata & Management:** Dashboard cards show a generic `"Untitled Diagram"` name, raw UUID string, and no board preview thumbnails, search/filter bar, rename action, or join-by-link input.
4. **No Collaborator Presence on Canvas Header:** Users cannot see who is currently online or active room info without opening the Chat drawer, and the `"Chat"` button is hidden entirely when alone (`roomUsers.length <= 1`), which makes the UI jump when a second user joins.
5. **Bottom Toolbar Density & Collision Risk:** On smaller laptops/mobile viewports, the single-row floating toolbar (`12+` controls + slider) can overflow or collide with the bottom-right AI chatbox and toast notifications; the UML panel (`560px` fixed width) is not mobile-responsive.
6. **Shape Picker Discoverability:** Shapes only appear on CSS hover (`group-hover:flex`), which is unusable on touch devices and easy to miss.
7. **Generic HTML Title & System Font:** `client/index.html` still has `<title>client</title>` and no intentional display/body webfont (e.g., Inter, Plus Jakarta Sans, or Geist).
8. **Overlapping Bottom-Right Overlays:** AI chatbox (`bottom-6 right-6`) and Toast (`bottom-8 right-8`) occupy the same corner, and opening the Chat drawer covers the AI chatbox trigger area.
