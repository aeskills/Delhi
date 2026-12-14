/**
 * ============================================================================
 *  TENANT CONFIGURATION TEMPLATE
 * ============================================================================
 *  How to create a new regional / organisational deployment:
 *   1. Copy this file to /config/tenants/<slug>.js  (lowercase letters, numbers, - or _)
 *   2. Add your brand assets under /assets/tenants/<slug>/
 *      (logo.svg/png, favicon.svg/png, og-image.png/svg, card thumbnails, QR codes)
 *   3. Fill in the fields below. Leave optional fields empty ('') when unused.
 *   4. Point /config/active.js to your slug:  export const ACTIVE_TENANT = '<slug>';
 *      Or preview without editing active.js via: ?tenant=<slug>
 * ============================================================================
 */

export default {
  /* --------------------------------------------------------------------------
   * 1. BRANDING & METADATA
   *    Drives navbar lockup, drawer title, footer, document.title, favicon,
   *    Open Graph tags and PWA web manifest.
   * ----------------------------------------------------------------------- */
  brand: {
    appName: 'Your Region X Adobe Express for Education', // Full title (" X " is highlighted automatically)
    shortName: 'Your Region X Express',                   // Compact name for PWA home-screen icon
    regionName: 'Your Region',                            // Short region/client name used in copy
    tagline: 'Find your Adobe Express login, explore creative activities, train with educator CPD and download the app.',
    logo: 'assets/tenants/<slug>/logo.svg',               // Square logo shown beside appName
    logoLabel: 'Your Region X Adobe Express Logo',
    favicon: 'assets/tenants/<slug>/favicon.svg',         // SVG or PNG favicon
    ogImage: 'assets/tenants/<slug>/og-image.svg',        // 1200x630 social sharing preview
    footerText: 'Bringing Adobe Express creativity to every student and teacher in Your Region.',
    legalText: 'Adobe and Adobe Express are trademarks of Adobe.',
    supportEmail: '',                                     // Optional: e.g. 'support@example.edu'
    supportPhone: '',                                     // Optional: e.g. '+91 11 0000 0000'
    adobeExpressUrl: 'https://new.express.adobe.com/',    // Primary Adobe Express web launch URL
    /* Optional two-column regional map visual in the Hero Banner. Omit or set null for centered hero. */
    heroVisual: null,
    // heroVisual: {
    //   mapImage: 'assets/tenants/<slug>/region-map.svg',
    //   mapAlt: 'Map of Your Region',
    //   pins: [
    //     { title: 'North Zone', coords: '28.70° N, 77.10° E' },
    //     { title: 'South Zone', coords: '28.53° N, 77.21° E' },
    //   ],
    //   coordsLabel: 'YOUR REGION',
    //   coordsValue: '28.6139° N, 77.2090° E',
    // },
  },

  /* --------------------------------------------------------------------------
   * 2. THEME OVERRIDES (optional)
   *    Leave empty ({}) to keep the exact default reference look.
   *    Friendly keys: primary, primaryHover, accent, accentHover, bgMain,
   *    surface, surfaceSunken, textPrimary, textSecondary, radiusMd, radiusLg,
   *    radiusXl, fontHeading, fontBody, themeColor.
   *    You may also pass any raw CSS variable name, e.g. '--color-primary': '#0055cc'.
   * ----------------------------------------------------------------------- */
  theme: {},

  /* --------------------------------------------------------------------------
   * 2b. YOUTUBE CHANNEL PROMOTION (optional)
   *     Shows a "YouTube Tutorials" button beside the Student/Educator switch
   *     and displays a channel arrival modal on initial load / reload.
   *     Set enabled: false (or channelUrl: '') to disable.
   * ----------------------------------------------------------------------- */
  youtubePromo: {
    enabled: false,
    channelUrl: '',
    channelName: 'Create Joy Happiness',
    handle: '@createjoyhappiness',
    pillLabel: 'YOUTUBE CHANNEL',
    title: 'Explore Adobe Express Independently!',
    description: 'Subscribe to our YouTube channel for Adobe Express tutorials, AI design tips, and live learning sessions for students & teachers.',
    chips: ['🎬 Quick Tutorials', '✨ AI Creativity Tips', '📡 Live Sessions'],
    ctaLabel: 'Subscribe on YouTube',
    skipLabel: 'Continue to Portal →',
    navButtonLabel: 'YouTube Tutorials',
    navCalloutText: 'Subscribe on YouTube to explore Adobe Express independently.',
  },

  /* --------------------------------------------------------------------------
   * 3. SECTIONS & NAVIGATION TOGGLES
   *    Switch entire audiences (student / educator) or individual pages on/off.
   *    The navbar, home quick-action cards, mobile drawer, bottom tab bar and
   *    hash router adapt automatically. Disabled routes redirect to the first
   *    enabled route.
   * ----------------------------------------------------------------------- */
  sections: {
    student: {
      enabled: true,
      label: 'Student',
      groupLabel: 'For Students',
      items: {
        login: { enabled: true, label: 'How to Login', short: 'Login', icon: 'log-in' },
        activities: { enabled: true, label: 'Student Activities', short: 'Activities', icon: 'sparkles' },
        app: { enabled: true, label: 'Download the App', short: 'Get App', icon: 'smartphone' },
      },
    },
    educator: {
      enabled: true,
      label: 'Educator',
      groupLabel: 'For Educators',
      items: {
        login: { enabled: true, label: 'Teacher Login', short: 'Login', icon: 'log-in' },
        cpd: { enabled: true, label: 'Teacher Training / CPD', short: 'Training', icon: 'presentation' },
        app: { enabled: true, label: 'Download the App', short: 'Get App', icon: 'smartphone' },
      },
    },
  },

  /* --------------------------------------------------------------------------
   * 4. VIDEO URLS
   *    Leave '' to render the polished "Tutorial video coming soon" placeholder.
   *    Paste a YouTube (watch / youtu.be / shorts / embed), Google Drive
   *    (file/d/<id>/view), Vimeo, or direct .mp4 / .webm URL to auto-render
   *    a responsive 16:9 player.
   * ----------------------------------------------------------------------- */
  videos: {
    studentLogin: '', // Student > How to Login
    studentApp: '',   // Student > Download the App > Login help modal ('' falls back to studentLogin)
    educatorLogin: '', // Educator > Teacher Login
    educatorCpd: '',  // Educator > Teacher Training / CPD
    educatorApp: '',  // Educator > Download the App > Login help modal ('' falls back to educatorLogin)
  },

  /* --------------------------------------------------------------------------
   * 5. STUDENT COPY BLOCKS
   * ----------------------------------------------------------------------- */
  student: {
    home: {
      badge: 'For Students',
      title: 'Your Region X Adobe Express for Education',
      subtitle: 'Design posters, create videos and build presentations with Adobe Express. Find your login details, explore creative activities and download the app in one place.',
      primaryCtaLabel: 'Get my login details',
      secondaryCtaLabel: 'Download the App',
      quickHeading: 'What would you like to do?',
      quickSubheading: 'Choose a quick action below to get started.',
      quickDescriptions: {
        login: 'Watch the walkthrough and look up your Student ID and password.',
        activities: 'Explore creative tasks, guided challenges and learning portals.',
        app: 'Install Adobe Express on your Android phone, iPhone or tablet.',
      },
      quickCtas: {
        login: 'Get started',
        activities: 'Explore',
        app: 'Get the app',
      },
    },
    login: {
      badge: 'Student Login',
      title: 'How to Login',
      description: 'Watch the short video tutorial, follow the sign-in steps, or look up your school Student ID and password below.',
      videoHeading: 'Step-by-step tutorial',
      videoSub: 'Watch how to sign in to Adobe Express on school computers or personal devices.',
      videoTitle: 'Student login walkthrough',
      videoLabel: 'Step-by-Step Tutorial',
      videoBadge: 'Must Watch',
      videoPlaceholderTitle: 'Tutorial video coming soon',
      videoPlaceholderSub: 'The student sign-in walkthrough will appear here once published.',
      videoPoster: '', // Optional custom 16:9 poster image path
      loginCtaLabel: 'Open Adobe Express Login',
      stepsHeading: 'Steps to log in',
      stepsSub: 'Takes less than two minutes.',
      lookupHeading: 'Find your login details',
      lookupSub: 'Look up your Student ID and password in three quick steps.',
      stepLabels: ['School', 'Class', 'Find yourself'],
      schoolTitle: '1. Select your school',
      schoolLabel: 'School',
      schoolPlaceholder: 'Type your school name, town or code…',
      schoolHelp: 'Use ↑ and ↓ keys and press Enter to select your school.',
      schoolEmpty: 'No matching school found. Check the spelling or try a shorter word.',
      classTitle: '2. Select your class',
      classHelp: 'Choose your class and section.',
      classEmpty: 'No classes found for this school. Please contact your teacher.',
      findTitle: '3. Find yourself',
      findHelp: 'Search by your name or enter your Roll / Admission number.',
      nameTab: 'Search by name',
      rollTab: 'Roll / Admission No',
      nameLabel: 'Your name',
      namePlaceholder: 'Start typing your name (at least 2 letters)…',
      nameMinChars: 'Type at least 2 letters of your name to search.',
      rollLabel: 'Roll No or Admission No',
      rollPlaceholder: 'e.g. 12 or SCH01-012',
      rollRequired: 'Please enter your Roll No or Admission No.',
      findButton: 'Find me',
      studentEmpty: 'No student found. Please check your details or contact your teacher.',
      backButton: 'Back',
      startOverButton: 'Start over',
      fetchingText: 'Fetching your login details…',
      modalBadge: 'Login Details',
      modalTitle: 'Your Adobe Express Login',
      studentIdLabel: 'Student ID (Login Email)',
      passwordLabel: 'Password',
      copyIdLabel: 'Copy ID',
      copyPasswordLabel: 'Copy Password',
      copiedToast: 'Copied!',
      closeLabel: 'Close',
      errorMessage: 'We could not load this right now. Please check your connection and try again.',
    },
    activities: {
      badge: 'Learn by Creating',
      title: 'Student Activities',
      description: 'Discover curated creative portals, weekly challenges and classroom projects built on Adobe Express.',
      emptyMessage: 'Activities will be published here soon. Check back shortly!',
    },
    app: {
      // Optional page-level overrides; core copy lives in appDownload.student below
    },
  },

  /* --------------------------------------------------------------------------
   * 6. EDUCATOR COPY BLOCKS
   * ----------------------------------------------------------------------- */
  educator: {
    home: {
      badge: 'For Educators',
      title: 'Your Region X Adobe Express for Education',
      subtitle: 'Everything educators need to sign in, complete professional development (CPD) training and bring Adobe Express into every classroom.',
      primaryCtaLabel: 'Teacher Login',
      secondaryCtaLabel: 'Teacher Training / CPD',
      quickHeading: 'Get started',
      quickSubheading: 'Choose an educator resource below.',
      quickDescriptions: {
        login: 'Watch the educator walkthrough and follow the sign-in steps.',
        cpd: 'Build digital pedagogy skills and earn CPD certification.',
        app: 'Install Adobe Express on your Android phone, iPhone or tablet.',
      },
      quickCtas: {
        login: 'Sign in help',
        cpd: 'Start training',
        app: 'Get the app',
      },
    },
    login: {
      badge: 'For Teachers',
      title: 'Teacher Login',
      description: 'Watch the quick walkthrough and follow the steps below to sign in to Adobe Express for Education.',
      lead: 'Empower every classroom with creative templates and safe generative AI tools.',
      body: 'Use your official school or institution educator email to access Adobe Express for Education at no cost. Watch the video guide and follow the checklist below.',
      ctaLabel: 'Go to Adobe Express Login',
      videoHeading: 'Teacher walkthrough',
      videoSub: 'See every step of the educator sign-in process.',
      videoTitle: 'Educator login tutorial',
      videoLabel: 'Teacher Video Guide',
      videoBadge: 'Must Watch',
      videoPlaceholderTitle: 'Teacher tutorial video coming soon',
      videoPlaceholderSub: 'The educator sign-in video guide will appear here shortly.',
      videoPoster: '',
      stepsHeading: 'Steps to log in',
      stepsSub: 'Takes about two minutes.',
      helpNote: 'Need help accessing your educator account? Contact your school coordinator or programme help desk.',
    },
    cpd: {
      badge: 'Professional Development',
      title: 'Teacher Training / CPD',
      description: 'Strengthen your digital creativity practice with self-paced training videos and certified CPD programmes.',
      videoHeading: 'Educator overview',
      videoSub: 'An introduction to teaching with Adobe Express.',
      videoTitle: 'Teacher CPD introduction video',
      videoLabel: 'Teacher CPD Walkthrough',
      videoBadge: 'Recommended',
      videoPlaceholderTitle: 'Tutorial video coming soon',
      videoPlaceholderSub: 'The teacher training introduction video will appear here shortly.',
      videoPoster: '',
      portalsHeading: 'CPD Portals & Courses',
      portalsSub: 'Self-paced courses you can complete at your own convenience.',
      emptyMessage: 'Training portals will be listed here soon.',
    },
    app: {
      // Optional page-level overrides; core copy lives in appDownload.educator below
    },
  },

  /* --------------------------------------------------------------------------
   * 7. PORTAL CARDS (ContentCard arrays per section)
   *    Add any number of cards with any names and links (query strings allowed).
   *    Each item: { title, description, thumbnail, thumbnailAlt, link, buttonLabel,
   *                 badge?, badgeVariant?: 'red'|'blue'|'teal'|'amber', tags?: [] }
   * ----------------------------------------------------------------------- */
  portals: {
    studentActivities: [
      {
        title: 'Activity Implementation Portal',
        description: 'Explore weekly creative challenges, grade-wise classroom activities and guided digital storytelling projects built on Adobe Express.',
        thumbnail: 'assets/tenants/<slug>/activities-thumb.svg',
        thumbnailAlt: 'Activity Implementation Portal preview',
        link: 'https://new.express.adobe.com/?ref=sample-activities',
        buttonLabel: 'Open Activities Portal',
        badge: 'Featured Portal',
        badgeVariant: 'red',
        tags: ['Weekly Challenges', 'Guided Templates', 'All Grades'],
      },
    ],
    educatorCpd: [
      {
        title: 'Educator CPD Foundation Portal',
        description: 'Complete structured professional development modules, interactive digital pedagogy lessons and applied classroom projects to earn your CPD certificate.',
        thumbnail: 'assets/tenants/<slug>/cpd-thumb.svg',
        thumbnailAlt: 'Educator CPD Portal preview',
        link: 'https://new.express.adobe.com/?ref=sample-cpd',
        buttonLabel: 'Open CPD Portal',
        badge: 'For Teachers',
        badgeVariant: 'blue',
        tags: ['Official Certification', 'Self-Paced Modules', 'Classroom Pedagogy'],
      },
    ],
  },

  /* --------------------------------------------------------------------------
   * 8. DOWNLOAD THE APP (per audience — rendered by shared AppDownload component)
   * ----------------------------------------------------------------------- */
  appDownload: {
    student: {
      badge: 'Empowering Digital Creativity',
      heading: 'Create Amazing School Projects With Adobe Express',
      paragraph: 'Access classroom-safe generative AI tools, ready-to-use presentation templates, poster designs and video editing right from your phone or tablet.',
      playStorePrefix: 'Get it on',
      playStoreLabel: 'Google Play',
      playStoreUrl: 'https://play.google.com/store/apps/details?id=com.adobe.spark.post',
      appStorePrefix: 'Download on the',
      appStoreLabel: 'App Store',
      appStoreUrl: 'https://apps.apple.com/app/adobe-express-ai-photo-video/id1051937863',
      qrTitle: 'Scan to Download App',
      qrText: 'Point your phone camera at a code to open the store.',
      qrHint: 'Tap a code to enlarge it',
      qrAndroid: 'assets/tenants/<slug>/qr-android.svg',
      qrAndroidLabel: 'Android QR',
      qrAndroidAlt: 'QR code to download Adobe Express on Google Play',
      qrIos: 'assets/tenants/<slug>/qr-ios.svg',
      qrIosLabel: 'iOS QR',
      qrIosAlt: 'QR code to download Adobe Express on the App Store',
      loginHelpTitle: 'Need login help?',
      loginHelpText: 'Watch our step-by-step video guide to sign in easily on your device.',
      loginHelpButton: 'Watch Login Tutorial Video',
      loginHelpModalTitle: 'Student Login Tutorial',
      loginHelpVideo: '', // Optional override; falls back to videos.studentApp || videos.studentLogin
    },
    educator: {
      badge: 'Teach Anywhere',
      heading: 'Create Engaging Classroom Resources With Adobe Express',
      paragraph: 'Design lesson visuals, worksheets, presentations and short instructional videos on the move with the Adobe Express mobile app for educators.',
      playStorePrefix: 'Get it on',
      playStoreLabel: 'Google Play',
      playStoreUrl: 'https://play.google.com/store/apps/details?id=com.adobe.spark.post',
      appStorePrefix: 'Download on the',
      appStoreLabel: 'App Store',
      appStoreUrl: 'https://apps.apple.com/app/adobe-express-ai-photo-video/id1051937863',
      qrTitle: 'Scan to Download App',
      qrText: 'Point your phone camera at a code to open the store.',
      qrHint: 'Tap a code to enlarge it',
      qrAndroid: 'assets/tenants/<slug>/qr-android.svg',
      qrAndroidLabel: 'Android QR',
      qrAndroidAlt: 'QR code to download Adobe Express on Google Play',
      qrIos: 'assets/tenants/<slug>/qr-ios.svg',
      qrIosLabel: 'iOS QR',
      qrIosAlt: 'QR code to download Adobe Express on the App Store',
      loginHelpTitle: 'Need educator login help?',
      loginHelpText: 'Watch our step-by-step teacher sign-in walkthrough.',
      loginHelpButton: 'Watch Login Tutorial Video',
      loginHelpModalTitle: 'Educator Login Tutorial',
      loginHelpVideo: '', // Optional override; falls back to videos.educatorApp || videos.educatorLogin
    },
  },

  /* --------------------------------------------------------------------------
   * 9. EDITABLE "STEPS TO LOG IN" LIST (per audience)
   * ----------------------------------------------------------------------- */
  loginSteps: {
    student: [
      { title: 'Open Adobe Express', text: 'Visit new.express.adobe.com in your browser or launch the Adobe Express mobile app.' },
      { title: 'Choose “Log in”', text: 'Tap Log in and select “Continue with email”.' },
      { title: 'Enter your Student ID', text: 'Type the official Student ID email provided by your school or looked up on this portal.' },
      { title: 'Pick “Company or School Account”', text: 'If prompted to choose an account type, select Company or School Account.' },
      { title: 'Enter your password', text: 'Enter your assigned password carefully (watch out for uppercase and lowercase letters).' },
      { title: 'Start creating', text: 'You are signed in! Explore templates and start your first creative project.' },
    ],
    educator: [
      { title: 'Open Adobe Express', text: 'Go to new.express.adobe.com in your browser or open the Adobe Express app on your device.' },
      { title: 'Tap “Log in”', text: 'Choose Log in, then select “Continue with email”.' },
      { title: 'Enter your school email', text: 'Use the official teacher email ID registered for your institution.' },
      { title: 'Choose your school account', text: 'If asked, pick “Company or School Account” rather than “Personal Account”.' },
      { title: 'Enter your password', text: 'Sign in with your password. Update it if prompted on your first login.' },
      { title: 'Explore classroom tools', text: 'You are in! Browse education templates and assign your first creative lesson.' },
    ],
  },

  /* --------------------------------------------------------------------------
   * 10a. DEDICATED /getCredentials PORTAL (optional standalone route)
   *      When enabled: true, /getCredentials serves a self-contained Student
   *      CSV download + Teacher lookup page with zero navigation back.
   * ----------------------------------------------------------------------- */
  credentialsPortal: {
    enabled: false,
    pageTitle: 'Get Credentials',
    regionLabel: 'Your Region',
    indexUrl: '', // e.g. 'data/tenants/<slug>/credentials-index.json'
    dividerLabel: 'FOR EDUCATORS',
    privacyNote: 'For authorized school educators only. Keep credentials secure.',
    studentSection: {
      titlePrefix: 'Student ',
      titleAccent: 'Credentials',
      eyebrow: 'CHOOSE SCHOOL',
      schoolLabel: 'Select School',
      schoolPlaceholder: 'Choose a School...',
      downloadLabel: 'Download Student Credentials',
      helperText: 'Select a school to download all student IDs and passwords together (2 fields only: Student ID & Password).',
    },
    teacherSection: {
      titlePrefix: 'Teacher ',
      titleAccent: 'Credentials',
      eyebrow: 'CHOOSE SCHOOL & TEACHER',
      schoolLabel: 'Select School',
      schoolPlaceholder: 'Choose a School...',
      searchLabel: 'Select Teacher (Name or Employee ID)',
      inputPrefix: 'Teacher',
      searchPlaceholder: 'Name or Employee ID...',
      buttonLabel: 'Get Credentials',
      emptyRangeHint: 'Select a School first to search teachers by Name or Employee ID.',
      rangeHintTemplate: '{count} teachers available in {school} — pick your name or search by Employee ID.',
    },
  },

  /* --------------------------------------------------------------------------
   * 10. CREDENTIALS LOOKUP SETTINGS
   *     Set enabled: false if credentials are distributed offline; the Student
   *     Login page will automatically show only the video and login steps.
   * ----------------------------------------------------------------------- */
  credentials: {
    enabled: true,
    dataSource: 'mock', // 'mock' | 'sheets'
    sheetsEndpoint: '', // Paste deployed Google Apps Script Web App /exec URL when dataSource = 'sheets'
    mockData: {
      schoolsUrl: 'data/mock/schools.json',
      studentsUrl: 'data/mock/students.json',
      latencyMs: [120, 260],
    },
    searchDebounceMs: 250,
    minNameChars: 2,
    maxResults: 50,
    rateLimit: {
      max: 10,
      windowMinutes: 10,
      searchMax: 60,
      message: 'For your safety, login details can only be looked up {max} times in {window} minutes. Please try again in {retry}.',
      searchMessage: 'Too many searches in a short time. Please wait {retry} and try again.',
    },
    privacyNote: 'Your credentials are for your personal educational use only. Never share your Student ID or password with anyone.',
  },

  /* --------------------------------------------------------------------------
   * 11. ANALYTICS & PWA
   *     Leave ga4MeasurementId empty ('') to disable analytics completely.
   * ----------------------------------------------------------------------- */
  analytics: {
    ga4MeasurementId: '', // e.g. 'G-XXXXXXXXXX'
  },

  pwa: {
    enabled: true,
    registerOnLocalhost: false,
  },

  /* --------------------------------------------------------------------------
   * 12. 404 PAGE COPY
   * ----------------------------------------------------------------------- */
  notFound: {
    emoji: '🧭',
    title: 'Page not found',
    text: 'We could not find that page. It may have moved, or the link may be incomplete.',
    buttonLabel: 'Go home',
  },

  /* --------------------------------------------------------------------------
   * 13. OPTIONAL i18n DICTIONARY
   *     Add locale maps (e.g. en, hi, mr, ta) to override UI chrome strings.
   * ----------------------------------------------------------------------- */
  i18n: {
    defaultLocale: 'en',
    locales: {
      en: {
        'nav.skipToContent': 'Skip to main content',
        'nav.openMenu': 'Open menu',
        'nav.closeMenu': 'Close menu',
        'nav.homeShort': 'Home',
        'nav.switchLabel': 'Choose Student or Educator',
        'modal.close': 'Close',
        'modal.scanBadge': 'Scan to download',
        'modal.qrCaption': 'Open your phone camera and point it at the code.',
        'modal.openStorePrefix': 'Or open',
        'modal.videoBadge': 'Video guide',
        'card.opensNewTab': 'opens in a new tab',
        'cred.viewLogin': 'View login',
        'cred.showPassword': 'Show password',
        'cred.hidePassword': 'Hide password',
        'cred.copyError': 'Could not copy to clipboard',
      },
    },
  },
};
