import { h, debounce, highlight } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { copyText } from '../utils/clipboard.js';
import { trackEvent } from '../utils/analytics.js';
import { t } from '../utils/i18n.js';
import { VideoPlayer } from '../components/VideoPlayer.js';
import { SearchableSelect } from '../components/SearchableSelect.js';
import { Skeleton } from '../components/Skeleton.js';
import { toast } from '../components/Toast.js';
import { openModal } from '../components/Modal.js';
import { credentialsService } from '../services/credentialsService.js';

function renderStepsSection(steps, heading, sub) {
  if (!Array.isArray(steps) || !steps.length) return null;
  return h('section', { class: 'section-card', 'aria-labelledby': 'student-login-steps-title' },
    h('div', { class: 'section-heading-row', style: { textAlign: 'left', marginBottom: '0.5rem' } },
      h('h2', { id: 'student-login-steps-title', class: 'section-title' }, heading || 'Steps to log in'),
      sub ? h('p', { class: 'section-desc', style: { marginBottom: 0 } }, sub) : null),
    h('ol', { class: 'steps-list' },
      ...steps.map((step, i) =>
        h('li', { class: 'step-item' },
          h('span', { class: 'step-num', 'aria-hidden': 'true' }, String(i + 1)),
          h('div', null,
            h('strong', null, step.title),
            h('p', null, step.text))))));
}

export default function renderStudentLogin({ config, standalone = true }) {
  const copy = config.student?.login || {};
  const credsCfg = config.credentials || {};
  const loginSteps = config.loginSteps?.student || [];
  const videoUrl = config.videos?.studentLogin || '';
  const adobeUrl = config.brand?.adobeExpressUrl || 'https://new.express.adobe.com/';

  const cleanups = [];

  /* 1. Section / Page Header */
  const pageHeader = standalone
    ? h('section', { class: 'page-header' },
        copy.badge ? h('span', { class: 'hero-badge' }, copy.badge) : null,
        h('h1', { class: 'page-title' }, copy.title || 'How to Login'),
        copy.description ? h('p', { class: 'page-lead' }, copy.description) : null)
    : h('div', { class: 'stream-section-header' },
        copy.badge ? h('span', { class: 'hero-badge' }, copy.badge) : null,
        h('h2', { class: 'stream-section-title' }, copy.title || 'How to Login'),
        copy.description ? h('p', { class: 'stream-section-lead' }, copy.description) : null);

  /* 2. Tutorial Video Showcase */
  const videoSection = h('section', { class: 'showcase-card', 'aria-label': copy.videoHeading || 'Login video tutorial' },
    VideoPlayer({
      url: videoUrl,
      title: copy.videoTitle || 'Student login tutorial',
      label: copy.videoLabel || 'Step-by-Step Tutorial',
      badge: copy.videoBadge || 'Must Watch',
      poster: copy.videoPoster || '',
      placeholderText: copy.videoPlaceholderTitle || 'Tutorial video coming soon',
      placeholderSub: copy.videoPlaceholderSub || 'The step-by-step video guide will appear here shortly.',
      framed: copy.videoFramed !== false,
    }),
    h('div', { class: 'showcase-copy' },
      h('h3', { class: 'showcase-lead' }, copy.videoHeading || 'Watch the tutorial'),
      h('p', { class: 'showcase-body' }, copy.videoSub || 'A quick walkthrough of signing in to Adobe Express.'),
      h('div', { class: 'showcase-actions' },
        h('a', {
          class: 'btn btn-primary btn-pill',
          href: adobeUrl,
          target: '_blank',
          rel: 'noopener noreferrer',
          onClick: () => trackEvent('adobe_login_click', { section: 'student', location: 'student_login' }),
        }, copy.loginCtaLabel || 'Open Adobe Express Login', icon('external', { size: 16 })))));

  /* 3. Steps to Log In */
  const stepsSection = renderStepsSection(loginSteps, copy.stepsHeading, copy.stepsSub);

  /* If credentials lookup is disabled in tenant config, show only video + steps */
  if (credsCfg.enabled === false) {
    return h('section', { class: `student-login-view ${standalone ? '' : 'stream-section'}`.trim(), id: 'how-to-login' },
      pageHeader,
      videoSection,
      stepsSection);
  }

  /* 4. Three-Step Credentials Lookup Flow: School -> Class -> Find Yourself -> Modal */
  const state = {
    step: 1,
    school: null,
    cls: null,
    classes: [],
    searchMode: 'name', // 'name' | 'roll'
    loadingClasses: false,
    classesError: '',
    searchQuery: '',
    searchResults: [],
    searchStatus: 'idle', // 'idle' | 'hint' | 'loading' | 'empty' | 'error' | 'ready'
    searchMessage: '',
    fetchingCredsId: null,
    flowError: '',
  };

  let searchSeq = 0;
  let classesSeq = 0;

  const stepLabels = Array.isArray(copy.stepLabels) && copy.stepLabels.length === 3
    ? copy.stepLabels
    : ['School', 'Class', 'Find yourself'];

  const stepBarProgress = h('div', { class: 'step-bar-progress', style: { width: '0%' } });
  const stepNodes = stepLabels.map((lbl, idx) =>
    h('div', { class: 'step-node', dataset: { step: String(idx + 1) } },
      h('span', { class: 'step-bubble', 'aria-hidden': 'true' }, String(idx + 1)),
      h('span', { class: 'step-label' }, lbl)));
  const stepBar = h('div', { class: 'step-bar', role: 'list', 'aria-label': 'Credential lookup progress' },
    stepBarProgress,
    ...stepNodes);

  const flowAlert = h('div', { class: 'flow-message is-error', role: 'alert', hidden: true });
  const stepContainer = h('div', { class: 'flow-content' });
  const liveAnnouncer = h('div', { class: 'visually-hidden', role: 'status', 'aria-live': 'polite' });

  function setFlowError(msg) {
    state.flowError = msg || '';
    if (!msg) {
      flowAlert.hidden = true;
      flowAlert.replaceChildren();
    } else {
      flowAlert.hidden = false;
      flowAlert.replaceChildren(icon('alert-circle', { size: 18 }), h('span', null, msg));
    }
  }

  function updateStepBar() {
    const pct = state.step === 1 ? '0%' : state.step === 2 ? 'calc(50% - 32px)' : 'calc(100% - 64px)';
    stepBarProgress.style.width = pct;
    stepNodes.forEach((node, idx) => {
      const n = idx + 1;
      node.classList.toggle('is-active', n === state.step);
      node.classList.toggle('is-complete', n < state.step);
      const bubble = node.querySelector('.step-bubble');
      if (bubble) {
        if (n < state.step) bubble.replaceChildren(icon('check', { size: 16 }));
        else bubble.textContent = String(n);
      }
      if (n === state.step) node.setAttribute('aria-current', 'step');
      else node.removeAttribute('aria-current');
    });
  }

  function startOver() {
    searchSeq++;
    classesSeq++;
    state.step = 1;
    state.school = null;
    state.cls = null;
    state.classes = [];
    state.classesError = '';
    state.searchMode = 'name';
    state.searchQuery = '';
    state.searchResults = [];
    state.searchStatus = 'idle';
    state.searchMessage = '';
    state.fetchingCredsId = null;
    setFlowError('');
    schoolSelect.clear({ focus: false });
    renderCurrentStep();
    requestAnimationFrame(() => schoolSelect.focus());
  }

  /* Reusable SearchableSelect instance for Step 1 */
  const schoolSelect = SearchableSelect({
    label: copy.schoolLabel || 'School',
    placeholder: copy.schoolPlaceholder || 'Type your school name, town or code…',
    hint: '',
    emptyText: copy.schoolEmpty || 'No school found.',
    minChars: 0,
    debounceMs: Number(credsCfg.searchDebounceMs || 250),
    maxResults: Number(credsCfg.maxResults || 50),
    async fetchOptions(query) {
      const schools = await credentialsService.getSchools(query);
      return schools.map((s) => ({
        value: s.id,
        label: s.name,
        meta: [s.town, s.district, s.code].filter(Boolean).join(' • '),
        data: s,
      }));
    },
    onSelect(opt) {
      state.school = opt.data;
      state.cls = null;
      state.classes = [];
      state.classesError = '';
      setFlowError('');
      goToStep2();
    },
    onClear() {
      state.school = null;
    },
  });
  cleanups.push(() => schoolSelect.destroy());

  async function goToStep2() {
    state.step = 2;
    state.loadingClasses = true;
    state.classesError = '';
    renderCurrentStep();

    const myReq = ++classesSeq;
    try {
      const list = await credentialsService.getClasses(state.school.id);
      if (myReq !== classesSeq) return;
      state.classes = list;
      state.loadingClasses = false;
      renderCurrentStep();
      liveAnnouncer.textContent = `${list.length} classes loaded for ${state.school.name}.`;
    } catch (err) {
      if (myReq !== classesSeq) return;
      state.loadingClasses = false;
      state.classesError = err?.userMessage || copy.errorMessage || 'Could not load classes.';
      renderCurrentStep();
    }
  }

  function goToStep3(cls) {
    state.cls = cls;
    state.step = 3;
    state.searchMode = 'name';
    state.searchQuery = '';
    state.searchResults = [];
    state.searchStatus = 'idle';
    state.searchMessage = '';
    setFlowError('');
    renderCurrentStep();
  }

  /* Credentials Reveal Modal */
  function openCredentialsModal(creds) {
    let passwordMasked = true;

    openModal({
      title: copy.modalTitle || 'Your login details',
      badge: copy.modalBadge || '🔑 Login details',
      size: 'md',
      content: (modalApi) => {
        const pwdDisplay = h('div', { class: 'credential-display is-masked' }, '••••••••••••');

        const togglePwdBtn = h('button', {
          type: 'button',
          class: 'btn btn-secondary btn-sm',
          'aria-label': t('cred.showPassword', 'Show password'),
          'aria-pressed': 'false',
        }, icon('eye', { size: 18 }));

        togglePwdBtn.addEventListener('click', () => {
          passwordMasked = !passwordMasked;
          if (passwordMasked) {
            pwdDisplay.textContent = '••••••••••••';
            pwdDisplay.classList.add('is-masked');
            togglePwdBtn.replaceChildren(icon('eye', { size: 18 }));
            togglePwdBtn.setAttribute('aria-label', t('cred.showPassword', 'Show password'));
            togglePwdBtn.setAttribute('aria-pressed', 'false');
          } else {
            pwdDisplay.textContent = creds.password;
            pwdDisplay.classList.remove('is-masked');
            togglePwdBtn.replaceChildren(icon('eye-off', { size: 18 }));
            togglePwdBtn.setAttribute('aria-label', t('cred.hidePassword', 'Hide password'));
            togglePwdBtn.setAttribute('aria-pressed', 'true');
          }
        });

        const copyIdBtn = h('button', {
          type: 'button',
          class: 'btn btn-secondary btn-sm',
        }, icon('copy', { size: 16 }), copy.copyIdLabel || 'Copy ID');

        copyIdBtn.addEventListener('click', async () => {
          const ok = await copyText(creds.studentId);
          if (ok) toast(copy.copiedToast || 'Copied!');
          else toast(t('cred.copyError', 'Could not copy'), { type: 'error' });
        });

        const copyPwdBtn = h('button', {
          type: 'button',
          class: 'btn btn-secondary btn-sm',
        }, icon('copy', { size: 16 }), copy.copyPasswordLabel || 'Copy Password');

        copyPwdBtn.addEventListener('click', async () => {
          const ok = await copyText(creds.password);
          if (ok) toast(copy.copiedToast || 'Copied!');
          else toast(t('cred.copyError', 'Could not copy'), { type: 'error' });
        });

        return h('div', { class: 'credentials-modal-body' },
          h('div', { class: 'student-name-banner' },
            h('strong', null, creds.name),
            h('span', null, `${creds.schoolName} • ${creds.className} (Roll No: ${creds.rollNo})`)),

          h('div', { class: 'credential-field' },
            h('label', { class: 'field-label' }, copy.studentIdLabel || 'Student ID (Login Email)'),
            h('div', { class: 'credential-row' },
              h('div', { class: 'credential-display', dataset: { field: 'studentId' } }, creds.studentId),
              copyIdBtn)),

          h('div', { class: 'credential-field' },
            h('label', { class: 'field-label' }, copy.passwordLabel || 'Password'),
            h('div', { class: 'credential-row' },
              pwdDisplay,
              togglePwdBtn,
              copyPwdBtn)),

          credsCfg.privacyNote
            ? h('div', { class: 'privacy-note' },
                icon('lock', { size: 18, cls: 'privacy-note-icon' }),
                h('span', null, credsCfg.privacyNote))
            : null,

          h('div', { class: 'modal-actions-row' },
            h('a', {
              href: adobeUrl,
              target: '_blank',
              rel: 'noopener noreferrer',
              class: 'btn btn-primary btn-pill',
            }, copy.loginCtaLabel || 'Open Adobe Express Login', icon('external', { size: 16 })),
            h('button', {
              type: 'button',
              class: 'btn btn-secondary btn-pill',
              onClick: () => modalApi.close('button'),
            }, copy.closeLabel || t('modal.close', 'Close'))));
      },
    });
  }

  async function selectStudentAndReveal(student, buttonEl) {
    if (state.fetchingCredsId) return;
    setFlowError('');
    state.fetchingCredsId = student.id;

    const ctaEl = buttonEl?.querySelector('.student-item-cta');
    const prevCta = ctaEl ? ctaEl.innerHTML : '';
    if (buttonEl) buttonEl.disabled = true;
    if (ctaEl) {
      ctaEl.replaceChildren(
        icon('loader', { size: 16, cls: 'is-spinning' }),
        h('span', null, copy.fetchingText || 'Loading…'),
      );
    }

    try {
      const creds = await credentialsService.getCredentials(student.id);
      trackEvent('credentials_revealed', { section: 'student' });
      openCredentialsModal(creds);
    } catch (err) {
      const msg = err?.userMessage || copy.errorMessage || 'Could not retrieve login details.';
      setFlowError(msg);
      toast(msg, { type: 'error' });
    } finally {
      state.fetchingCredsId = null;
      if (buttonEl) buttonEl.disabled = false;
      if (ctaEl) ctaEl.innerHTML = prevCta;
    }
  }

  /* Step Renderers */
  function renderStep1() {
    return h('div', { class: 'flow-step' },
      h('div', { class: 'flow-step-header' },
        h('h3', { class: 'flow-step-title' }, copy.schoolTitle || 'Select your school'),
        h('p', { class: 'flow-step-help' }, copy.schoolHelp || 'Search for your school to continue.')),
      schoolSelect.el,
      h('div', { class: 'flow-controls' },
        h('span', null),
        h('button', {
          type: 'button',
          class: 'btn btn-ghost btn-sm',
          onClick: startOver,
        }, icon('rotate-ccw', { size: 15 }), copy.startOverButton || 'Start over')));
  }

  function renderStep2() {
    let body;
    if (state.loadingClasses) {
      body = Skeleton({ variant: 'row', count: 3, label: 'Loading classes…' });
    } else if (state.classesError) {
      body = h('div', { class: 'flow-message is-error', role: 'alert' },
        icon('alert-circle', { size: 18 }),
        h('span', null, state.classesError));
    } else if (!state.classes.length) {
      body = h('div', { class: 'flow-empty' },
        icon('school', { size: 28 }),
        h('p', null, copy.classEmpty || 'No classes found for this school.'));
    } else {
      body = h('div', { class: 'class-grid' },
        ...state.classes.map((cls) =>
          h('button', {
            type: 'button',
            class: 'class-btn',
            onClick: () => goToStep3(cls),
          },
          h('span', null, cls.label),
          cls.studentCount
            ? h('span', { class: 'class-btn-meta' }, `${cls.studentCount} students`)
            : null)));
    }

    return h('div', { class: 'flow-step' },
      h('div', { class: 'selected-breadcrumb' },
        icon('school', { size: 14 }),
        h('span', null, state.school?.name || '')),
      h('div', { class: 'flow-step-header' },
        h('h3', { class: 'flow-step-title' }, copy.classTitle || 'Select your class'),
        h('p', { class: 'flow-step-help' }, copy.classHelp || 'Choose your class and section.')),
      body,
      h('div', { class: 'flow-controls' },
        h('button', {
          type: 'button',
          class: 'btn btn-secondary btn-sm',
          onClick: () => {
            state.step = 1;
            setFlowError('');
            renderCurrentStep();
            requestAnimationFrame(() => schoolSelect.focus());
          },
        }, icon('arrow-left', { size: 16 }), copy.backButton || 'Back'),
        h('button', {
          type: 'button',
          class: 'btn btn-ghost btn-sm',
          onClick: startOver,
        }, icon('rotate-ccw', { size: 15 }), copy.startOverButton || 'Start over')));
  }

  function renderStep3() {
    const minChars = Number(credsCfg.minNameChars || 2);
    const resultsHost = h('div', { class: 'student-results-host', 'aria-live': 'polite' });

    function paintResults() {
      if (state.searchStatus === 'loading') {
        resultsHost.replaceChildren(
          h('div', { style: { marginTop: '1rem' } },
            Skeleton({ variant: 'row', count: 3, label: 'Searching students…' })),
        );
        return;
      }
      if (state.searchStatus === 'error') {
        resultsHost.replaceChildren(
          h('div', { class: 'flow-message is-error', role: 'alert', style: { marginTop: '1rem' } },
            icon('alert-circle', { size: 18 }),
            h('span', null, state.searchMessage)),
        );
        return;
      }
      if (state.searchStatus === 'hint') {
        resultsHost.replaceChildren(
          h('div', { class: 'flow-message is-info', style: { marginTop: '1rem' } },
            icon('info', { size: 18 }),
            h('span', null, state.searchMessage)),
        );
        return;
      }
      if (state.searchStatus === 'empty') {
        resultsHost.replaceChildren(
          h('div', { class: 'flow-empty', style: { marginTop: '1rem' } },
            icon('user', { size: 26 }),
            h('p', null, state.searchMessage || copy.studentEmpty || 'No student found.')),
        );
        return;
      }
      if (state.searchStatus === 'ready') {
        resultsHost.replaceChildren(
          h('div', { class: 'student-results-list' },
            ...state.searchResults.map((student) => {
              const btn = h('button', {
                type: 'button',
                class: 'student-item',
              },
              h('div', { class: 'student-item-info' },
                h('span', { class: 'student-item-name' }, highlight(student.name, state.searchQuery)),
                h('span', { class: 'student-item-meta' },
                  `Roll No: ${student.rollNo}${student.admissionNo ? ` • Adm: ${student.admissionNo}` : ''} • ${student.className}`)),
              h('span', { class: 'student-item-cta' },
                t('cred.viewLogin', 'View login'),
                icon('arrow-right', { size: 15 })));

              btn.addEventListener('click', () => selectStudentAndReveal(student, btn));
              return btn;
            })),
        );
        return;
      }
      resultsHost.replaceChildren();
    }

    async function runStudentLookup(rawQuery) {
      const q = String(rawQuery || '').trim();
      state.searchQuery = q;
      const myReq = ++searchSeq;

      if (state.searchMode === 'name') {
        if (!q) {
          state.searchStatus = 'idle';
          state.searchResults = [];
          paintResults();
          return;
        }
        if (q.length < minChars) {
          state.searchStatus = 'hint';
          state.searchMessage = copy.nameMinChars || `Type at least ${minChars} letters of your name.`;
          paintResults();
          return;
        }
      } else if (!q) {
        state.searchStatus = 'error';
        state.searchMessage = copy.rollRequired || 'Please enter your Roll No or Admission No.';
        paintResults();
        return;
      }

      state.searchStatus = 'loading';
      paintResults();

      try {
        const list = await credentialsService.getStudents(state.school.id, state.cls.id, q);
        if (myReq !== searchSeq) return;
        if (!list.length) {
          state.searchStatus = 'empty';
          state.searchMessage = copy.studentEmpty || 'No student found, please contact your teacher.';
          state.searchResults = [];
        } else {
          state.searchStatus = 'ready';
          state.searchResults = list;
        }
        paintResults();
      } catch (err) {
        if (myReq !== searchSeq) return;
        state.searchStatus = 'error';
        state.searchMessage = err?.userMessage || copy.errorMessage || 'Could not search right now.';
        paintResults();
      }
    }

    const debouncedNameSearch = debounce(runStudentLookup, Number(credsCfg.searchDebounceMs || 250));
    cleanups.push(() => debouncedNameSearch.cancel());

    const nameTabBtn = h('button', {
      type: 'button',
      class: `search-tab-btn ${state.searchMode === 'name' ? 'is-active' : ''}`,
      role: 'tab',
      'aria-selected': state.searchMode === 'name' ? 'true' : 'false',
      onClick: () => {
        if (state.searchMode === 'name') return;
        state.searchMode = 'name';
        state.searchQuery = '';
        state.searchResults = [];
        state.searchStatus = 'idle';
        setFlowError('');
        renderCurrentStep();
      },
    }, copy.nameTab || 'Search by name');

    const rollTabBtn = h('button', {
      type: 'button',
      class: `search-tab-btn ${state.searchMode === 'roll' ? 'is-active' : ''}`,
      role: 'tab',
      'aria-selected': state.searchMode === 'roll' ? 'true' : 'false',
      onClick: () => {
        if (state.searchMode === 'roll') return;
        state.searchMode = 'roll';
        state.searchQuery = '';
        state.searchResults = [];
        state.searchStatus = 'idle';
        setFlowError('');
        renderCurrentStep();
      },
    }, copy.rollTab || 'Roll / Admission No');

    let searchControls;
    if (state.searchMode === 'name') {
      const nameInput = h('input', {
        id: 'student-name-search',
        type: 'text',
        class: 'ss-input',
        placeholder: copy.namePlaceholder || 'Start typing your name…',
        value: state.searchQuery,
        autocomplete: 'off',
      });
      nameInput.addEventListener('input', () => {
        setFlowError('');
        const val = nameInput.value.trim();
        if (val.length >= minChars) {
          state.searchStatus = 'loading';
          paintResults();
          debouncedNameSearch(val);
        } else {
          debouncedNameSearch.cancel();
          runStudentLookup(val);
        }
      });

      searchControls = h('div', null,
        h('label', { class: 'field-label', for: 'student-name-search' }, copy.nameLabel || 'Your name'),
        h('div', { class: 'ss-control' }, icon('search', { size: 20, cls: 'ss-icon' }), nameInput),
        h('p', { class: 'field-hint' }, copy.nameMinChars || `Type at least ${minChars} letters of your name.`));

      requestAnimationFrame(() => nameInput.focus({ preventScroll: true }));
    } else {
      const rollInput = h('input', {
        id: 'student-roll-search',
        type: 'text',
        class: 'ss-input',
        placeholder: copy.rollPlaceholder || 'e.g. 1 or SCH01-6A-01',
        value: state.searchQuery,
        autocomplete: 'off',
      });
      const findBtn = h('button', {
        type: 'button',
        class: 'btn btn-primary btn-pill',
        onClick: () => runStudentLookup(rollInput.value),
      }, icon('search', { size: 17 }), copy.findButton || 'Find me');

      rollInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          runStudentLookup(rollInput.value);
        }
      });

      searchControls = h('div', null,
        h('label', { class: 'field-label', for: 'student-roll-search' }, copy.rollLabel || 'Roll No or Admission No'),
        h('div', { class: 'roll-search-row' },
          h('div', { class: 'ss-control' }, icon('user', { size: 20, cls: 'ss-icon' }), rollInput),
          findBtn));

      requestAnimationFrame(() => rollInput.focus({ preventScroll: true }));
    }

    paintResults();

    return h('div', { class: 'flow-step' },
      h('div', { class: 'selected-breadcrumb' },
        icon('school', { size: 14 }),
        h('span', null, state.school?.name || ''),
        h('span', { class: 'breadcrumb-sep', 'aria-hidden': 'true' }, '›'),
        h('strong', null, state.cls?.label || '')),
      h('div', { class: 'flow-step-header' },
        h('h3', { class: 'flow-step-title' }, copy.findTitle || 'Find yourself'),
        h('p', { class: 'flow-step-help' }, copy.findHelp || 'Search by name or Roll / Admission No.')),
      h('div', { class: 'search-tabs', role: 'tablist' }, nameTabBtn, rollTabBtn),
      searchControls,
      resultsHost,
      h('div', { class: 'flow-controls' },
        h('button', {
          type: 'button',
          class: 'btn btn-secondary btn-sm',
          onClick: () => {
            searchSeq++;
            state.step = 2;
            setFlowError('');
            renderCurrentStep();
          },
        }, icon('arrow-left', { size: 16 }), copy.backButton || 'Back'),
        h('button', {
          type: 'button',
          class: 'btn btn-ghost btn-sm',
          onClick: startOver,
        }, icon('rotate-ccw', { size: 15 }), copy.startOverButton || 'Start over')));
  }

  function renderCurrentStep() {
    updateStepBar();
    if (state.step === 1) stepContainer.replaceChildren(renderStep1());
    else if (state.step === 2) stepContainer.replaceChildren(renderStep2());
    else stepContainer.replaceChildren(renderStep3());
  }

  renderCurrentStep();

  const credentialsSection = h('section', { class: 'credentials-flow', 'aria-labelledby': 'credentials-lookup-heading' },
    h('div', { class: 'credentials-card' },
      h('div', { class: 'credentials-card-head' },
        h('h2', { id: 'credentials-lookup-heading', class: 'section-title' }, copy.lookupHeading || 'Get your login details'),
        copy.lookupSub ? h('p', { class: 'section-desc', style: { marginBottom: 0 } }, copy.lookupSub) : null),
      stepBar,
      flowAlert,
      stepContainer,
      credsCfg.privacyNote
        ? h('div', { class: 'privacy-note' },
            icon('lock', { size: 18, cls: 'privacy-note-icon' }),
            h('span', null, credsCfg.privacyNote))
        : null,
      liveAnnouncer));

  const root = h('section', { class: `student-login-view ${standalone ? '' : 'stream-section'}`.trim(), id: 'how-to-login' },
    pageHeader,
    credentialsSection,
    videoSection,
    stepsSection);

  return {
    el: root,
    destroy() {
      searchSeq++;
      classesSeq++;
      cleanups.forEach((fn) => fn());
    },
  };
}
