import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { copyText } from '../utils/clipboard.js';
import { toast as showToast } from '../components/Toast.js';
import { openModal } from '../components/Modal.js';
import { openVideoModal } from '../components/VideoPlayer.js';
import { openCertificateModal } from '../components/CertificateModal.js';
import { ContentCard, FeaturedContentCard } from '../components/ContentCard.js';
import { submitActivityResponse, markCertificateDownloaded } from '../services/activitySubmissionService.js';
import { trackEvent } from '../utils/analytics.js';

const DEFAULT_ALLOWED_LINK_PREFIXES = [
  'https://go.adobe.com/',
  'https://express.adobe.com/',
  'https://new.express.adobe.com/',
];

function isValidActivityLink(raw, allowedPrefixes = DEFAULT_ALLOWED_LINK_PREFIXES) {
  const value = String(raw || '').trim();
  if (!value) return false;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const lower = value.toLowerCase();
  const prefixes = Array.isArray(allowedPrefixes) && allowedPrefixes.length
    ? allowedPrefixes
    : DEFAULT_ALLOWED_LINK_PREFIXES;
  return prefixes.some((prefix) => {
    const p = String(prefix).toLowerCase();
    return lower.startsWith(p) && value.length > p.length;
  });
}

function openImageLightbox({ images = [], startIndex = 0, title = 'Demo Creation', captionLabel = '', captionText = '' }) {
  if (!images.length) return;
  let index = Math.max(0, Math.min(startIndex, images.length - 1));

  const imgEl = h('img', {
    class: 'lightbox-img',
    src: images[index].src,
    alt: images[index].alt || title,
  });
  const counterEl = images.length > 1
    ? h('span', { class: 'lightbox-counter' }, `${index + 1} / ${images.length}`)
    : null;

  const update = (next) => {
    index = (next + images.length) % images.length;
    imgEl.src = images[index].src;
    imgEl.alt = images[index].alt || title;
    if (counterEl) counterEl.textContent = `${index + 1} / ${images.length}`;
  };

  const navRow = images.length > 1
    ? h('div', { class: 'lightbox-nav' },
        h('button', {
          type: 'button',
          class: 'btn btn-secondary btn-sm',
          onClick: () => update(index - 1),
          'aria-label': 'Previous image',
        }, icon('chevron-left', { size: 16 }), h('span', null, 'Prev')),
        counterEl,
        h('button', {
          type: 'button',
          class: 'btn btn-secondary btn-sm',
          onClick: () => update(index + 1),
          'aria-label': 'Next image',
        }, h('span', null, 'Next'), icon('chevron-right', { size: 16 })))
    : null;

  const captionBox = captionText
    ? h('div', { class: 'lightbox-caption' },
        captionLabel ? h('strong', null, `${captionLabel} `) : null,
        captionText)
    : null;

  openModal({
    badge: '✨ Demo Preview',
    title,
    size: 'lg',
    className: 'modal-lightbox',
    content: h('div', { class: 'lightbox-body' },
      h('div', { class: 'lightbox-stage' }, imgEl),
      navRow,
      captionBox),
  });
}

function renderActivitiesProgram(config, standalone) {
  const program = config.student.activities.program;
  const slug = config._slug || 'default';
  const storageKey = `ae_edu_activities_v1_${slug}`;

  const loadDraft = () => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };
  const saveDraft = (data) => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(data));
    } catch {
      // Ignore storage quota / private mode issues
    }
  };

  const draft = loadDraft();
  const state = {
    name: draft.name || '',
    school: draft.school || '',
    grade: draft.grade || '',
    section: draft.section || '',
    consent: Boolean(draft.consent),
    links: { ...(draft.links || {}) },
    submitted: { ...(draft.submitted || {}) },
  };
  const persist = () => saveDraft(state);

  const activities = Array.isArray(program.activities) ? program.activities : [];
  const totalCount = activities.length;
  const allowedPrefixes = Array.isArray(program.allowedLinkPrefixes) && program.allowedLinkPrefixes.length
    ? program.allowedLinkPrefixes
    : DEFAULT_ALLOWED_LINK_PREFIXES;
  const invalidLinkMsg = 'Link must start with https://go.adobe.com/, https://express.adobe.com/, or https://new.express.adobe.com/';

  // Header
  const HeadingTag = standalone ? 'h1' : 'h2';
  const titleEl = h(HeadingTag, {
    class: standalone ? 'page-title activities-program-title' : 'stream-section-title activities-program-title',
  },
  program.titlePrefix || '',
  program.titleHighlight ? h('span', { class: 'activities-title-accent' }, program.titleHighlight) : null);

  const header = h('div', { class: standalone ? 'page-header activities-header' : 'stream-section-header activities-header' },
    program.badge ? h('span', { class: 'hero-badge' }, program.badge) : null,
    titleEl,
    program.subtitle ? h('p', { class: standalone ? 'page-lead' : 'stream-section-lead' }, program.subtitle) : null,
    program.statusPill
      ? h('div', { class: 'activities-status-pill' },
          h('span', { class: 'activities-status-dot', 'aria-hidden': 'true' }),
          h('span', null, program.statusPill))
      : null);

  // Student Details Card
  const detailsCfg = program.studentDetails || {};
  const schoolListId = `activities-school-list-${slug}`;
  const schoolDatalist = h('datalist', { id: schoolListId });

  if (config.credentials?.mockData?.schoolsUrl) {
    fetch(config.credentials.mockData.schoolsUrl)
      .then((res) => (res.ok ? res.json() : null))
      .then((list) => {
        if (!Array.isArray(list)) return;
        list.forEach((sc) => {
          if (sc?.name) schoolDatalist.append(h('option', { value: sc.name }));
        });
      })
      .catch(() => {});
  }

  const nameInput = h('input', {
    id: 'act-student-name',
    type: 'text',
    class: 'act-input',
    placeholder: detailsCfg.namePlaceholder || 'Enter your full name (for certificate)',
    value: state.name,
    autocomplete: 'off',
    required: true,
    onInput: (e) => {
      state.name = e.target.value;
      clearValidationError();
      persist();
    },
  });

  const schoolInput = h('input', {
    id: 'act-student-school',
    type: 'text',
    class: 'act-input',
    list: schoolListId,
    placeholder: detailsCfg.schoolPlaceholder || 'Enter your school name',
    value: state.school,
    required: true,
    onInput: (e) => {
      state.school = e.target.value;
      clearValidationError();
      persist();
    },
  });

  const grades = Array.isArray(detailsCfg.grades) && detailsCfg.grades.length
    ? detailsCfg.grades
    : ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'];

  const gradeSelect = h('select', {
    id: 'act-student-grade',
    class: 'act-input act-select',
    required: true,
    onChange: (e) => {
      state.grade = e.target.value;
      clearValidationError();
      persist();
    },
  },
  h('option', { value: '' }, detailsCfg.gradePlaceholder || 'Select Grade / Class…'),
  ...grades.map((g) => h('option', { value: g, selected: state.grade === g ? true : null }, g)));

  const sectionInput = h('input', {
    id: 'act-student-section',
    type: 'text',
    class: 'act-input',
    placeholder: detailsCfg.sectionPlaceholder || 'e.g. A, B, C (optional)',
    value: state.section,
    maxlength: 12,
    onInput: (e) => {
      state.section = e.target.value;
      persist();
    },
  });

  const consentCheckbox = h('input', {
    id: 'act-student-consent',
    type: 'checkbox',
    class: 'act-checkbox',
    checked: state.consent ? true : null,
    onChange: (e) => {
      state.consent = e.target.checked;
      clearValidationError();
      persist();
    },
  });

  const detailsCard = h('div', { class: 'activity-details-card' },
    h('div', { class: 'activity-details-head' },
      h('span', { class: 'activity-details-icon', 'aria-hidden': 'true' }, icon('star', { size: 18 })),
      h('div', { class: 'activity-details-titles' },
        h('h3', { class: 'activity-details-title' }, detailsCfg.title || 'Student Details'),
        detailsCfg.subtitle ? h('p', { class: 'activity-details-sub' }, detailsCfg.subtitle) : null)),
    h('div', { class: 'activity-details-grid' },
      h('div', { class: 'act-field' },
        h('label', { class: 'act-label', for: 'act-student-name' },
          detailsCfg.nameLabel || 'Name of the Student',
          h('span', { class: 'act-req', 'aria-hidden': 'true' }, ' *')),
        h('div', { class: 'act-input-wrap' },
          h('span', { class: 'act-input-icon', 'aria-hidden': 'true' }, icon('user', { size: 16 })),
          nameInput)),
      h('div', { class: 'act-field' },
        h('label', { class: 'act-label', for: 'act-student-school' },
          detailsCfg.schoolLabel || 'Name of the School',
          h('span', { class: 'act-req', 'aria-hidden': 'true' }, ' *')),
        h('div', { class: 'act-input-wrap' },
          h('span', { class: 'act-input-icon', 'aria-hidden': 'true' }, icon('school', { size: 16 })),
          schoolInput,
          schoolDatalist)),
      h('div', { class: 'act-field' },
        h('label', { class: 'act-label', for: 'act-student-grade' },
          detailsCfg.gradeLabel || 'Grade / Class',
          h('span', { class: 'act-req', 'aria-hidden': 'true' }, ' *')),
        h('div', { class: 'act-input-wrap act-select-wrap' },
          gradeSelect,
          h('span', { class: 'act-select-chevron', 'aria-hidden': 'true' }, icon('chevron-down', { size: 16 })))),
      h('div', { class: 'act-field' },
        h('label', { class: 'act-label', for: 'act-student-section' },
          detailsCfg.sectionLabel || 'Section'),
        h('div', { class: 'act-input-wrap no-icon' }, sectionInput))),
    h('label', { class: 'act-consent-bar', for: 'act-student-consent' },
      consentCheckbox,
      h('span', null,
        detailsCfg.consentLabel || 'I agree that my name will be used for my completion certificate.',
        h('span', { class: 'act-req', 'aria-hidden': 'true' }, ' *'))));

  // Track submission inputs & live progress indicator
  const linkControls = new Map();
  const progressText = h('span', { class: 'cert-progress-text', 'aria-live': 'polite' });
  const validationAlert = h('div', { class: 'flow-message is-error act-validation-alert', role: 'alert', hidden: true });
  const certBtnLabel = program.certificate?.buttonLabel || 'Get Certificate';
  const getCertBtn = h('button', {
    type: 'button',
    class: 'btn btn-accent btn-lg get-cert-btn',
    onClick: () => handleGetCertificate(),
  },
  icon('award', { size: 19 }),
  h('span', null, certBtnLabel));
  let isSubmittingForm = false;

  function clearValidationError() {
    validationAlert.hidden = true;
    validationAlert.textContent = '';
  }

  function updateProgress() {
    const done = activities.filter((act) => state.submitted[act.id] && isValidActivityLink(state.links[act.id], allowedPrefixes)).length;
    progressText.textContent = done === totalCount
      ? `All ${totalCount} of ${totalCount} activities submitted — ready for your certificate!`
      : `${done} of ${totalCount} activities submitted`;
    progressText.classList.toggle('is-complete', done === totalCount);
  }

  function buildDemoPanel(act) {
    const demo = act.demo || {};
    let mediaEl = null;

    if (demo.type === 'image' && demo.image) {
      mediaEl = h('button', {
        type: 'button',
        class: 'demo-image-btn',
        'aria-label': `Enlarge ${demo.alt || act.title}`,
        onClick: () => openImageLightbox({
          images: [{ src: demo.image, alt: demo.alt || act.title }],
          title: act.title,
          captionLabel: demo.captionLabel,
          captionText: demo.captionText,
        }),
      },
      h('img', {
        src: demo.image,
        alt: demo.alt || act.title,
        class: 'demo-single-img',
        loading: 'lazy',
        decoding: 'async',
      }),
      h('span', { class: 'demo-enlarge-pill' },
        icon('zoom-in', { size: 14 }),
        h('span', null, demo.enlargeLabel || 'Click to enlarge')));
    } else if (demo.type === 'collage' && Array.isArray(demo.images) && demo.images.length) {
      mediaEl = h('div', { class: 'demo-collage-grid' },
        ...demo.images.map((imgItem, idx) =>
          h('button', {
            type: 'button',
            class: 'demo-collage-tile',
            'aria-label': `Enlarge ${imgItem.alt || `Demo image ${idx + 1}`}`,
            onClick: () => openImageLightbox({
              images: demo.images,
              startIndex: idx,
              title: act.title,
              captionLabel: demo.captionLabel,
              captionText: demo.captionText,
            }),
          },
          h('img', {
            src: imgItem.src,
            alt: imgItem.alt || `${act.title} demo ${idx + 1}`,
            loading: 'lazy',
            decoding: 'async',
          }),
          h('span', { class: 'demo-tile-zoom', 'aria-hidden': 'true' }, icon('zoom-in', { size: 14 })))));
    } else if (demo.type === 'video' && demo.videoSrc) {
      mediaEl = h('div', { class: 'demo-video-wrap' },
        h('video', {
          class: 'demo-video',
          src: demo.videoSrc,
          controls: true,
          playsinline: true,
          preload: 'metadata',
          'aria-label': `${act.title} demo video`,
        }));
    }

    const badgeIcon = demo.type === 'video' ? 'video' : 'sparkles';

    return h('div', { class: 'activity-demo-panel' },
      h('span', { class: 'demo-panel-badge' },
        icon(badgeIcon, { size: 13 }),
        h('span', null, demo.badge || 'Demo Creation')),
      mediaEl,
      demo.captionText
        ? h('div', { class: 'demo-caption-box' },
            demo.captionLabel ? h('strong', null, `${demo.captionLabel} `) : null,
            demo.captionText)
        : null);
  }

  function buildActivityCard(act, idx) {
    const isLast = idx === activities.length - 1;
    const savedLink = state.links[act.id] || '';
    const isSubmitted = Boolean(state.submitted[act.id] && isValidActivityLink(savedLink, allowedPrefixes));

    const inputId = `act-link-${act.id}`;
    const linkInput = h('input', {
      id: inputId,
      type: 'url',
      class: 'act-link-input',
      placeholder: act.submissionPlaceholder || 'https://new.express.adobe.com/...',
      value: savedLink,
      autocomplete: 'off',
      spellcheck: false,
      onInput: (e) => {
        state.links[act.id] = e.target.value;
        if (state.submitted[act.id]) {
          state.submitted[act.id] = false;
          syncSubmitButton();
          updateProgress();
        }
        clearValidationError();
        persist();
      },
    });

    const submitFeedback = h('span', { class: 'act-submit-status', 'aria-live': 'polite' });
    const submitBtn = h('button', {
      type: 'button',
      class: 'btn btn-primary act-submit-btn',
      onClick: () => submitLink(true),
    });

    const submitBar = h('div', { class: `activity-submit-bar ${isSubmitted ? 'is-submitted' : ''}`.trim() },
      h('label', { class: 'act-submit-label', for: inputId },
        h('span', { class: 'act-submit-dot', 'aria-hidden': 'true' }),
        h('span', null,
          act.submissionLabel || `Paste Your Activity ${act.number || idx + 1} Adobe Express Link`,
          h('span', { class: 'act-req', 'aria-hidden': 'true' }, ' *'))),
      h('div', { class: 'act-submit-row' }, linkInput, submitBtn),
      submitFeedback);

    function syncSubmitButton() {
      const done = Boolean(state.submitted[act.id] && isValidActivityLink(state.links[act.id], allowedPrefixes));
      submitBar.classList.toggle('is-submitted', done);
      submitBtn.classList.toggle('is-saved', done);
      submitBtn.replaceChildren(
        icon(done ? 'check-circle' : 'check', { size: 16 }),
        h('span', null, done ? 'Submitted' : 'Submit'),
      );
      submitFeedback.textContent = done ? 'Link saved for your certificate.' : '';
      submitFeedback.classList.toggle('is-error', false);
    }

    function submitLink(announce = false) {
      const val = String(linkInput.value || '').trim();
      state.links[act.id] = val;
      if (!isValidActivityLink(val, allowedPrefixes)) {
        state.submitted[act.id] = false;
        syncSubmitButton();
        updateProgress();
        submitFeedback.textContent = invalidLinkMsg;
        submitFeedback.classList.add('is-error');
        if (announce) {
          showToast(invalidLinkMsg, { type: 'warning' });
          linkInput.focus();
        }
        return false;
      }
      state.submitted[act.id] = true;
      persist();
      syncSubmitButton();
      updateProgress();
      clearValidationError();
      if (announce) {
        showToast(`Activity ${act.number} link submitted!`, { type: 'success' });
        trackEvent('activity_link_submitted', { activity_id: act.id });
      }
      return true;
    }

    linkInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitLink(true);
      }
    });

    syncSubmitButton();
    linkControls.set(act.id, { input: linkInput, submitLink, syncSubmitButton });

    // Ideas list with one-click Copy
    const ideas = Array.isArray(act.ideas) ? act.ideas : [];
    const ideasList = ideas.length
      ? h('div', { class: 'activity-ideas-block' },
          act.ideasHeading ? h('p', { class: 'activity-ideas-heading' }, act.ideasHeading) : null,
          h('div', { class: 'activity-ideas-scroll', tabindex: '0', role: 'region', 'aria-label': act.ideasHeading || 'Activity ideas' },
            ...ideas.map((idea, ideaIdx) => {
              const fullIdeaText = idea.title ? `${idea.title}: ${idea.text}` : idea.text;
              const copyBtn = h('button', {
                type: 'button',
                class: 'idea-copy-btn',
                'aria-label': `Copy idea ${ideaIdx + 1}: ${idea.title || ''}`,
                onClick: async () => {
                  const ok = await copyText(fullIdeaText);
                  if (ok) {
                    showToast('Copied!', { type: 'success' });
                    copyBtn.classList.add('is-copied');
                    copyBtn.replaceChildren(icon('check', { size: 13 }), h('span', null, 'Copied'));
                    setTimeout(() => {
                      copyBtn.classList.remove('is-copied');
                      copyBtn.replaceChildren(icon('copy', { size: 13 }), h('span', null, 'Copy'));
                    }, 1800);
                    trackEvent('activity_idea_copied', { activity_id: act.id, idea: idea.title || String(ideaIdx + 1) });
                  } else {
                    showToast('Could not copy automatically.', { type: 'error' });
                  }
                },
              }, icon('copy', { size: 13 }), h('span', null, 'Copy'));

              return h('div', { class: 'idea-item' },
                h('span', { class: 'idea-num', 'aria-hidden': 'true' }, String(ideaIdx + 1)),
                h('p', { class: 'idea-text' },
                  idea.title ? h('strong', null, `${idea.title}: `) : null,
                  idea.text),
                copyBtn);
            })))
      : null;

    // Action buttons (Adobe Express CTA + optional Video Tutorial)
    const actionsRow = h('div', { class: 'activity-cta-row' },
      act.ctaUrl
        ? h('a', {
            href: act.ctaUrl,
            target: '_blank',
            rel: 'noopener noreferrer',
            class: 'btn btn-primary activity-primary-cta',
            onClick: () => trackEvent('activity_launch_click', { activity_id: act.id }),
          },
          h('span', null, act.ctaLabel || 'Open in Adobe Express'),
          icon('external', { size: 16 }))
        : null,
      act.tutorialUrl
        ? h('button', {
            type: 'button',
            class: 'btn btn-secondary activity-tutorial-btn',
            onClick: () => openVideoModal({
              url: act.tutorialUrl,
              title: act.tutorialModalTitle || `${act.title} Tutorial`,
              modalTitle: act.tutorialModalTitle || 'Video Tutorial',
            }),
          },
          icon('play', { size: 14 }),
          h('span', null, act.tutorialLabel || 'Watch Video Tutorial'))
        : null);

    // Certificate bar appended to bottom of the final activity card
    const certFooter = isLast
      ? h('div', { class: 'activity-cert-footer' },
          validationAlert,
          h('div', { class: 'activity-cert-row' },
            progressText,
            getCertBtn))
      : null;

    return h('article', { class: 'activity-card', id: `card-${act.id}` },
      h('div', { class: 'activity-card-grid' },
        h('div', { class: 'activity-info-col' },
          h('div', { class: 'activity-title-row' },
            h('span', { class: 'activity-num-badge', 'aria-hidden': 'true' }, String(act.number || idx + 1)),
            h('h3', { class: 'activity-card-title' }, act.title)),
          Array.isArray(act.skills) && act.skills.length
            ? h('div', { class: 'activity-skills-row' },
                h('span', { class: 'activity-skills-label' }, 'Skills in focus:'),
                ...act.skills.map((skill) => h('span', { class: 'activity-skill-chip' }, skill)))
            : null,
          act.instructions ? h('p', { class: 'activity-instructions' }, act.instructions) : null,
          ideasList,
          actionsRow),
        buildDemoPanel(act)),
      submitBar,
      certFooter);
  }

  function showValidation(msg, focusEl) {
    validationAlert.replaceChildren(icon('alert-circle', { size: 17 }), h('span', null, msg));
    validationAlert.hidden = false;
    showToast(msg, { type: 'warning' });
    if (focusEl) {
      focusEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => focusEl.focus?.(), 260);
    }
  }

  function resetAllFields() {
    state.name = '';
    state.school = '';
    state.grade = '';
    state.section = '';
    state.consent = false;
    state.links = {};
    state.submitted = {};

    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage restrictions
    }

    nameInput.value = '';
    schoolInput.value = '';
    gradeSelect.value = '';
    sectionInput.value = '';
    consentCheckbox.checked = false;

    for (const ctrl of linkControls.values()) {
      ctrl.input.value = '';
      ctrl.syncSubmitButton();
    }

    clearValidationError();
    updateProgress();
  }

  async function handleGetCertificate() {
    if (isSubmittingForm) return;
    clearValidationError();
    if (!state.name.trim()) {
      showValidation('Please enter your full name in Student Details before generating your certificate.', nameInput);
      return;
    }
    if (!state.school.trim()) {
      showValidation('Please enter your school name in Student Details.', schoolInput);
      return;
    }
    if (!state.grade.trim()) {
      showValidation('Please select your Grade / Class in Student Details.', gradeSelect);
      return;
    }
    if (!state.consent) {
      showValidation('Please check the consent box to confirm your name for the certificate.', consentCheckbox);
      return;
    }

    for (const act of activities) {
      const ctrl = linkControls.get(act.id);
      if (!ctrl) continue;
      if (!state.submitted[act.id] || !isValidActivityLink(state.links[act.id], allowedPrefixes)) {
        const autoSaved = ctrl.submitLink(false);
        if (!autoSaved) {
          showValidation(`Activity ${act.number}: ${invalidLinkMsg}`, ctrl.input);
          return;
        }
      }
    }

    const submissionPayload = {
      studentName: state.name.trim(),
      schoolName: state.school.trim(),
      grade: state.grade.trim(),
      section: state.section.trim(),
      activity1Link: String(state.links[activities[0]?.id] || '').trim(),
      activity2Link: String(state.links[activities[1]?.id] || '').trim(),
      activity3Link: String(state.links[activities[2]?.id] || '').trim(),
      agreedForCertificate: true,
      certificateDownloaded: false,
    };

    const endpoint = String(program.submissionEndpoint || '').trim();
    let sheetRowNumber = null;
    let savedToSheet = false;

    if (endpoint) {
      isSubmittingForm = true;
      getCertBtn.disabled = true;
      getCertBtn.replaceChildren(
        icon('loader', { size: 18, cls: 'is-spinning' }),
        h('span', null, 'Saving submission…'),
      );
      try {
        const res = await submitActivityResponse(endpoint, submissionPayload);
        savedToSheet = Boolean(res?.ok);
        sheetRowNumber = res?.rowNumber || null;
      } catch {
        savedToSheet = false;
      } finally {
        isSubmittingForm = false;
        getCertBtn.disabled = false;
        getCertBtn.replaceChildren(
          icon('award', { size: 19 }),
          h('span', null, certBtnLabel),
        );
      }
    }

    trackEvent('activity_form_submitted', {
      grade: submissionPayload.grade,
      saved_to_sheet: savedToSheet ? 'yes' : (endpoint ? 'fallback' : 'not_configured'),
    });

    const certificateDetails = {
      studentName: submissionPayload.studentName,
      schoolName: submissionPayload.schoolName,
      grade: submissionPayload.grade,
      section: submissionPayload.section,
      certCfg: program.certificate || {},
      onDownloaded: endpoint
        ? () => markCertificateDownloaded(endpoint, {
            rowNumber: sheetRowNumber,
            studentName: submissionPayload.studentName,
            schoolName: submissionPayload.schoolName,
            activity1Link: submissionPayload.activity1Link,
          })
        : null,
    };

    // Reset all fields and clear stored draft immediately so the form is ready for the next student
    resetAllFields();

    openCertificateModal(certificateDetails);
  }

  const activityCards = activities.map((act, idx) => buildActivityCard(act, idx));
  updateProgress();

  // AIM Portal Capsule (below Activity 3)
  const aimCfg = program.aimCapsule;
  const aimCapsule = aimCfg?.url
    ? h('div', { class: 'aim-portal-capsule' },
        h('div', { class: 'aim-capsule-left' },
          h('span', { class: 'aim-capsule-icon', 'aria-hidden': 'true' }, icon('star', { size: 22 })),
          h('div', { class: 'aim-capsule-copy' },
            h('div', { class: 'aim-capsule-heading-row' },
              h('strong', { class: 'aim-capsule-title' },
                aimCfg.titlePrefix || 'To Explore more activities, ',
                aimCfg.titleHighlight ? h('span', { class: 'aim-capsule-highlight' }, aimCfg.titleHighlight) : null),
              aimCfg.badge ? h('span', { class: 'aim-capsule-badge' }, aimCfg.badge) : null),
            aimCfg.subtitle ? h('p', { class: 'aim-capsule-sub' }, aimCfg.subtitle) : null)),
        h('a', {
          href: aimCfg.url,
          target: '_blank',
          rel: 'noopener noreferrer',
          class: 'btn btn-primary aim-capsule-cta',
          onClick: () => trackEvent('aim_portal_click', { section: 'student' }),
        },
        h('span', null, aimCfg.buttonLabel || 'Click Here'),
        icon('external', { size: 16 })))
    : null;

  return h('section', {
    class: `student-activities-view activities-program-view ${standalone ? '' : 'stream-section'}`.trim(),
    id: 'student-activities',
  },
  header,
  h('div', { class: 'activities-program-stack' },
    detailsCard,
    ...activityCards,
    aimCapsule));
}

export default function renderStudentActivities({ config, standalone = true }) {
  if (config.student?.activities?.program) {
    return renderActivitiesProgram(config, standalone);
  }

  const copy = config.student?.activities || {};
  const cards = Array.isArray(config.portals?.studentActivities)
    ? config.portals.studentActivities
    : [];

  const header = standalone
    ? h('section', { class: 'page-header' },
        copy.badge ? h('span', { class: 'hero-badge' }, copy.badge) : null,
        h('h1', { class: 'page-title' }, copy.title || 'Student Activities'),
        copy.description ? h('p', { class: 'page-lead' }, copy.description) : null)
    : h('div', { class: 'stream-section-header' },
        copy.badge ? h('span', { class: 'hero-badge' }, copy.badge) : null,
        h('h2', { class: 'stream-section-title' }, copy.title || 'Student Activities'),
        copy.description ? h('p', { class: 'stream-section-lead' }, copy.description) : null);

  let body;
  if (!cards.length) {
    body = h('div', { class: 'flow-empty' },
      icon('sparkles', { size: 30 }),
      h('p', null, copy.emptyMessage || 'Activities will be listed here soon.'));
  } else if (cards.length === 1) {
    body = h('div', { class: 'section-block' },
      FeaturedContentCard(cards[0], { section: 'student' }));
  } else {
    const gridClass = cards.length === 2 || cards.length === 4 ? 'cards-grid-2' : 'cards-grid-3';
    body = h('div', { class: `section-block ${gridClass}` },
      ...cards.map((card) => ContentCard(card, { section: 'student' })));
  }

  return h('section', {
    class: `student-activities-view ${standalone ? '' : 'stream-section'}`.trim(),
    id: 'student-activities',
  }, header, body);
}
