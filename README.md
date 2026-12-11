# Adobe Express for Education — White-Label Portal Template

A generic, config-driven, single-page web application (vanilla HTML + CSS + ES modules, zero build step, GitHub Pages ready) for regional and organisational **Adobe Express for Education** rollouts.

Launch new deployments for different states, districts, schools, or organisations by adding **one tenant config file** under `/config/tenants/` and dropping brand assets into `/assets/tenants/<slug>/` — without editing any shared UI code.

---

## Key Features

- **100% Config-Driven White-Label Architecture**: Branding, copy, theme colours, enabled audiences/routes, portal cards, videos, QR codes, store links, login steps, analytics, and optional i18n strings live exclusively in `/config/tenants/<slug>.js`.
- **Zero Build Step**: Pure HTML5, CSS custom properties, and native JavaScript ES modules — deploy directly to GitHub Pages or any static web host.
- **Adaptive Hash Router & Navigation**: Desktop sticky header, Student/Educator switch, mobile slide-out drawer, mobile bottom tab bar, and home quick-action cards adapt automatically when audiences or pages are toggled on/off. Disabled routes redirect cleanly to the first enabled route; unknown routes render a friendly 404 page.
- **Accessible Credential Lookup Flow**: 3-step wizard (`School` → `Class & Section` → `Name / Roll No` → `Credentials Modal`) with debounced search, skeleton loaders, masked password show/hide, one-click Copy ID / Copy Password with `"Copied!"` toasts, privacy note, and sliding-window client-side rate limiting. Can be turned off completely (`credentials.enabled: false`).
- **Privacy-First & PWA-Ready**: Dynamic runtime Web App Manifest, favicon, and Open Graph tags from the active tenant config; app-shell-only service worker that **never** caches student records or credentials; optional runtime GA4 tag injection.

---

## Folder Structure

```text
/
├── index.html                        # App shell, Google Fonts (Inter), commented GA4 placeholder
├── manifest.webmanifest              # Baseline PWA manifest (overridden at runtime per tenant)
├── sw.js                             # App-shell-only Service Worker (never caches credentials)
├── config/
│   ├── active.js                     # Single line selecting the default tenant slug
│   └── tenants/
│       ├── _template.js              # Fully commented template with every supported option
│       └── sample.js                 # Neutral default tenant ("Your Region X Adobe Express")
├── css/
│   ├── theme.css                     # All design tokens as CSS custom properties + reset + keyframes
│   ├── components.css                # Buttons, badges, cards, VideoPlayer, AppDownload, Modal, Toast
│   └── app.css                       # Header, drawer, bottom tab bar, footer, views, credential flow
├── js/
│   ├── main.js                       # App bootstrap (loads tenant config, mounts shell & router)
│   ├── config-loader.js              # ?tenant= resolution, fallback, theme overrides, meta/PWA/GA4
│   ├── router.js                     # Hash router with disabled-route redirect & 404 fallback
│   ├── components/                   # Navbar, Footer, Modal, VideoPlayer, ContentCard, AppDownload,
│   │                                 # SearchableSelect, Toast, Skeleton
│   ├── views/                        # studentHome, studentLogin, studentActivities, appDownload,
│   │                                 # educatorHome, educatorLogin, educatorCpd, notFound
│   ├── services/
│   │   ├── credentialsService.js     # Isolated async API + sliding-window rate limiter
│   │   └── adapters/
│   │       ├── mockAdapter.js        # Local JSON demo adapter
│   │       └── sheetsAdapter.js      # Google Sheets / Apps Script adapter (ready to wire up)
│   └── utils/                        # dom, icons (inline SVG), brand, clipboard, analytics, i18n
├── data/
│   └── mock/
│       ├── schools.json              # 5 neutral sample schools with 3 classes each
│       └── students.json             # 120 neutral sample student records (8 per class)
└── assets/
    ├── shared/                       # Generic fallback thumbnail & QR SVG placeholders
    └── tenants/
        └── sample/                   # Sample logo, favicon, og-image, card thumbnails, QR SVGs
```

---

## Step-by-Step Deployment Guide

### 1. Create a New Deployment from `_template.js`

1. Choose a lowercase URL-safe slug for your region or organisation (letters, numbers, hyphens, or underscores), e.g. `delhi` or `metro-schools`.
2. Copy `/config/tenants/_template.js` to `/config/tenants/<slug>.js`.
3. Update `brand` (`appName`, `shortName`, `regionName`, `tagline`, `footerText`, optional `supportEmail` / `supportPhone`) and the `student` / `educator` copy blocks.
4. Select your new tenant in `/config/active.js`:
   ```js
   export const ACTIVE_TENANT = 'delhi';
   ```
5. **Preview without editing `active.js`**: Open the site with `?tenant=<slug>`, e.g. `https://your-site.github.io/portal/?tenant=delhi#/student`. If an unknown slug is passed, the loader logs a warning in the console and falls back safely to `sample`.

---

### 2. Add Tenant Assets Under `/assets/tenants/<slug>/`

Create `/assets/tenants/<slug>/` and place your deployment-specific images inside it, then update the paths in `/config/tenants/<slug>.js`:

| Asset | Config Key | Recommended Spec |
|---|---|---|
| Brand logo | `brand.logo` | Square SVG or transparent PNG (`128×128` or larger) |
| Favicon | `brand.favicon` | Square SVG or PNG (`32×32` / `192×192`) |
| Social preview card | `brand.ogImage` | `1200×630` PNG or SVG |
| Portal card thumbnails | `portals.studentActivities[i].thumbnail`, `portals.educatorCpd[i].thumbnail` | `16:9` (`640×360` or `1280×720`) PNG/JPG/SVG |
| Android QR image | `appDownload.<audience>.qrAndroid` | High-contrast square PNG or SVG (`512×512`) |
| iOS QR image | `appDownload.<audience>.qrIos` | High-contrast square PNG or SVG (`512×512`) |
| Optional video posters | `student.login.videoPoster`, `educator.login.videoPoster`, `educator.cpd.videoPoster` | `16:9` custom click-to-play preview image |

> If a logo, thumbnail, or QR image is missing or fails to load, the UI renders a clean built-in fallback automatically.

---

### 3. Switch Sections and Nav Items On / Off

Edit the `sections` block in `/config/tenants/<slug>.js`:

```js
sections: {
  student: {
    enabled: true,
    label: 'Student',
    groupLabel: 'For Students',
    items: {
      login:      { enabled: true,  label: 'How to Login',       short: 'Login',      icon: 'log-in' },
      activities: { enabled: false, label: 'Student Activities', short: 'Activities', icon: 'sparkles' },
      app:        { enabled: true,  label: 'Download the App',   short: 'Get App',    icon: 'smartphone' },
    },
  },
  educator: {
    enabled: false, // Hides Educator entirely from switch, drawer, and router
    label: 'Educator',
    groupLabel: 'For Educators',
    items: {
      login: { enabled: true, label: 'Teacher Login',          short: 'Login',    icon: 'log-in' },
      cpd:   { enabled: true, label: 'Teacher Training / CPD', short: 'Training', icon: 'presentation' },
      app:   { enabled: true, label: 'Download the App',       short: 'Get App',  icon: 'smartphone' },
    },
  },
}
```

Automatic effects when an audience or item is disabled:
- The **Student / Educator switch** hides automatically when only one audience is enabled.
- Disabled items vanish from the **desktop navbar**, **mobile drawer**, **mobile bottom tab bar**, and **home quick-action cards** (the home grid automatically switches between 3, 2, or 1 columns).
- Visiting a disabled hash route directly redirects to the first enabled route.
- Setting `credentials.enabled: false` removes the 3-step student lookup wizard and displays only the tutorial video and editable login steps on `#/student/login`.

---

### 4. Add Portal Cards, Videos, QR Codes & Store Links

- **Portal Cards** (`portals.studentActivities` and `portals.educatorCpd`): Add any number of card objects with any external URL (including query strings):
  ```js
  {
    title: 'Creative Challenge Hub',
    description: 'Weekly Adobe Express classroom challenges and showcase tasks.',
    thumbnail: 'assets/tenants/delhi/challenge-thumb.png',
    thumbnailAlt: 'Creative Challenge Hub preview',
    link: 'https://example.org/challenges?region=delhi&term=1',
    buttonLabel: 'Open Challenge Hub',
    badge: 'Featured',        // Optional corner/top badge
    badgeVariant: 'red',      // 'red' | 'blue' | 'teal' | 'amber'
    tags: ['Grades 6–10', 'Self-Paced'], // Optional chips
  }
  ```
  A single card renders in a wide horizontal featured layout; 2 or more cards render in a balanced responsive grid. Every card is clickable as a whole and opens in a new tab (`rel="noopener noreferrer"`).

- **Videos** (`videos`):
  - Leave any entry as `''` to show the built-in **"Tutorial video coming soon"** slot.
  - Paste a **YouTube** (`youtube.com/watch?v=...`, `youtu.be/...`, `/shorts/...`, `/embed/...`), **Google Drive** (`drive.google.com/file/d/<id>/view`), **Vimeo**, or direct **`.mp4` / `.webm`** URL to auto-render a responsive lazy-loaded 16:9 player.

- **QR Codes & Store Links** (`appDownload.student` and `appDownload.educator`):
  - Update `playStoreUrl`, `appStoreUrl`, `qrAndroid`, `qrIos`, `loginHelpText`, and optional `loginHelpVideo`.
  - Tapping any QR tile opens a focus-trapped enlarge modal with a direct store fallback link.

- **Editable Login Steps** (`loginSteps.student` and `loginSteps.educator`):
  - Add, reorder, or edit `{ title, text }` entries freely per audience.

---

### 5. Change Theme Colours Safely

Leave `theme: {}` empty to use the exact default palette (`#eb1000` primary, `#5448ff` indigo accent, Inter typography). To re-skin a tenant safely without touching CSS files, override only the keys you need:

```js
theme: {
  primary: '#0f766e',      // Primary buttons, active switch/nav underline, focus ring, X highlight
  accent: '#2563eb',       // Badges, step bubbles, focus borders, hover accents
  bgMain: '#f8fafc',       // Base background canvas
  surface: '#ffffff',      // Card & modal surface
  radiusLg: '16px',        // Standard card corner radius
  radiusXl: '24px',        // Hero / modal / section corner radius
  fontBody: "'Inter', sans-serif",
  fontHeading: "'Inter', sans-serif",
  themeColor: '#ffffff',   // Browser toolbar / PWA theme-color
}
```

When `primary` or `accent` is set, hover/deep/soft companion tints and focus shadows are derived automatically via CSS `color-mix()`. You may also pass any raw CSS custom property from `css/theme.css` (e.g. `'--color-text-primary': '#0f172a'`). Always check contrast ratios (`>= 4.5:1` for text on surfaces and white text on `primary`).

---

### 6. Connect Real Student Data (JSON Shape & Google Sheet Columns)

All data fetching is isolated in `js/services/credentialsService.js`:
- `getSchools(query?)`
- `getClasses(schoolId)`
- `getStudents(schoolId, classId, query?)` — **strictly strips credentials**; never returns login email or password.
- `getCredentials(studentId)` — fetched on demand only when a student is clicked, guarded by the client-side rate limiter.

#### Mock Adapter JSON Shape (`data/mock/`)

`data/mock/schools.json`:
```json
[
  {
    "id": "sch-01",
    "name": "Sample Government High School, Central Town",
    "district": "Central District",
    "town": "Central Town",
    "code": "SCH01",
    "classes": [
      { "id": "sch-01-6a", "label": "Class 6 - A", "grade": "6", "section": "A", "studentCount": 8 }
    ]
  }
]
```

`data/mock/students.json`:
```json
[
  {
    "id": "stu-sch01-6a-01",
    "schoolId": "sch-01",
    "classId": "sch-01-6a",
    "className": "Class 6 - A",
    "rollNo": 1,
    "admissionNo": "SCH01-6A-01",
    "name": "Aarav Verma",
    "loginId": "aarav.01.sch01@edu.example.org",
    "password": "Edu#016A01!"
  }
]
```

#### Connecting Google Sheets / Apps Script (`sheetsAdapter.js`)

1. Create a Google Sheet with three tabs and these exact column headers:
   - **`Schools` tab**: `school_id` | `school_name` | `district` | `town` | `school_code`
   - **`Classes` tab**: `class_id` | `school_id` | `class_label` | `grade` | `section` | `student_count`
   - **`Students` tab**: `student_record_id` | `school_id` | `class_id` | `class_label` | `roll_no` | `admission_no` | `student_name` | `student_login_id` | `password`
2. Attach a Google Apps Script implementing `doGet(e)` for four actions returning `{ ok: true, data: ... }`:
   - `?action=getSchools&q=<query>` → array of `{ id, name, district, town, code }`
   - `?action=getClasses&schoolId=<id>` → array of `{ id, label, grade, section, studentCount }`
   - `?action=getStudents&schoolId=<id>&classId=<id>&q=<query>` → array of `{ id, name, rollNo, admissionNo, classId, className }` (**omit `student_login_id` and `password`**!)
   - `?action=getCredentials&studentId=<id>` → `{ id, name, schoolName, className, rollNo, studentId, password }` (also enforce server-side rate limiting in Apps Script)
3. Deploy the Apps Script as a Web App (`Execute as: Me`, `Who has access: Anyone`) and copy its `/exec` URL.
4. In `/config/tenants/<slug>.js`, set:
   ```js
   credentials: {
     enabled: true,
     dataSource: 'sheets',
     sheetsEndpoint: 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec',
     rateLimit: { max: 10, windowMinutes: 10 },
     privacyNote: 'Your credentials are only for your personal use. Do not share them.',
   }
   ```
5. Review the `TODO` comments in `js/services/adapters/sheetsAdapter.js` if your Apps Script requires additional parameters or origin validation.

---

### 7. Deploy to GitHub Pages

Because this app uses relative paths, native ES modules, and hash routing (`#/student`, `#/educator`), it works out of the box from any subpath on GitHub Pages with no build pipeline.

#### Option A — One Repository per Deployment (Recommended for distinct domains/repos)
1. Fork or duplicate this template into a new repository (e.g. `org/delhi-express-portal`).
2. Add `/config/tenants/delhi.js` and `/assets/tenants/delhi/`.
3. Set `export const ACTIVE_TENANT = 'delhi';` in `/config/active.js`.
4. (Optional) Update the static fallback `<title>` and `og:*` tags in `index.html` and `manifest.webmanifest` so non-JavaScript social link scrapers also display your tenant name.
5. Push to `main` → **Repository Settings → Pages → Source: Deploy from a branch (`main` / `/ (root)`)**.
6. Your portal is live at `https://<org>.github.io/<repo>/`.

#### Option B — Single Multi-Tenant Repository Using `?tenant=`
1. Keep one shared GitHub Pages repository hosting multiple files under `/config/tenants/` (e.g. `delhi.js`, `kerala.js`, `punjab.js`) and their assets under `/assets/tenants/<slug>/`.
2. Leave `/config/active.js` pointing to your default tenant (`sample` or your primary hub).
3. Share tenant-specific URLs directly:
   - `https://<org>.github.io/<repo>/?tenant=delhi#/student`
   - `https://<org>.github.io/<repo>/?tenant=kerala#/educator`

---

## Local Development

ES modules require HTTP rather than `file://`. Run any static server from the project root:

```bash
npx serve .
# or
python -m http.server 8080
```

Then open `http://localhost:8080/` (or `http://localhost:8080/?tenant=sample`).

> Note: Service worker registration is skipped on `localhost` by default (`pwa.registerOnLocalhost: false`) so your edits appear immediately on reload.
