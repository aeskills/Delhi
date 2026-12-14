import { getConfig } from '../config-loader.js';
import { h, highlight, normalize, template } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { copyText } from '../utils/clipboard.js';
import { trackEvent } from '../utils/analytics.js';
import { t } from '../utils/i18n.js';
import { openModal } from '../components/Modal.js';
import { Skeleton } from '../components/Skeleton.js';
import { toast } from '../components/Toast.js';

const indexCache = new Map();
const shardCache = new Map();

async function fetchJsonNoStore(url, cacheMap) {
  if (!url) throw new Error('Credentials data URL is not configured.');
  if (cacheMap.has(url)) return cacheMap.get(url);

  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
  const json = await res.json();
  cacheMap.set(url, json);
  return json;
}

function escapeCsvCell(val) {
  const str = String(val ?? '');
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function makeSafeFilenamePart(name) {
  return String(name || 'School')
    .trim()
    .replace(/[^a-z0-9]+/gi, '_')
    .replace(/^_+|_+$/g, '') || 'School';
}

function triggerCsvDownload(filename, headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function expandStudentRows(shard) {
  const list = Array.isArray(shard?.students) ? shard.students : [];
  const defaultPw = String(shard?.defaultPw ?? '');
  return list
    .map((item) => {
      if (typeof item === 'string') return [item, defaultPw];
      if (Array.isArray(item)) return [String(item[0] ?? ''), String(item[1] ?? defaultPw)];
      if (item && typeof item === 'object') return [String(item.id ?? ''), String(item.pw ?? defaultPw)];
      return null;
    })
    .filter((pair) => pair && pair[0]);
}

function expandTeacherRecords(shard) {
  const list = Array.isArray(shard?.teachers) ? shard.teachers : [];
  const defaultPw = String(shard?.defaultPw ?? '');
  return list
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const id = String(item.id ?? '').trim();
      if (!id) return null;
      const empId = String(item.empId || id.split('@')[0] || '').trim();
      const name = String(item.name || empId).trim();
      const pw = String(item.pw ?? defaultPw);
      return {
        name,
        empId,
        id,
        pw,
        searchName: normalize(name),
        searchEmp: normalize(empId),
        searchId: normalize(id),
      };
    })
    .filter(Boolean);
}

function formatCount(n) {
  return Number(n || 0).toLocaleString('en-IN');
}

function buildSectionHeading(prefix, accent, id) {
  return h('div', { class: 'gc-section-head' },
    h('h2', { id, class: 'gc-section-title' },
      prefix || '',
      accent ? h('span', { class: 'gc-title-accent' }, accent) : null),
    h('div', { class: 'gc-title-underline', 'aria-hidden': 'true' }));
}

export default function renderGetCredentials({ config } = {}) {
  const cfg = config || getConfig();
  const portalCfg = cfg.credentialsPortal || {};
  const studentCfg = portalCfg.studentSection || {};
  const teacherCfg = portalCfg.teacherSection || {};
  const regionLabel = portalCfg.regionLabel || cfg.brand?.regionName || 'Delhi';
  const indexUrl = portalCfg.indexUrl || portalCfg.dataUrl;

  let destroyed = false;
  const cleanups = [];

  const container = h('div', { class: 'gc-page' },
    h('h1', { class: 'visually-hidden' }, `${cfg.brand?.appName || 'Delhi X Adobe Express for Education'} — Get Credentials`),
    h('div', { class: 'gc-loading-card' },
      Skeleton({ variant: 'card', count: 2, label: 'Loading credentials directory...' })));

  function renderDataset(dataset) {
    const allSchools = Array.isArray(dataset?.schools) ? dataset.schools : [];
    const studentSchools = allSchools.filter((s) => (s.studentCount ?? s.students?.length ?? 0) > 0);
    const teacherSchools = allSchools.filter((s) => (s.teacherCount ?? s.teachers?.length ?? 0) > 0);

    /* ========================================================================
     * SECTION 1: STUDENT CREDENTIALS (School Selection -> Full 2-Field CSV)
     * ====================================================================== */
    let selectedStudentSchool = null;
    let isDownloadingStudents = false;

    const studentSelect = h('select', {
      id: 'gc-student-school',
      class: 'gc-select',
      'aria-required': 'true',
    },
    h('option', { value: '' }, studentCfg.schoolPlaceholder || 'Choose a School...'),
    ...studentSchools.map((s) => h('option', { value: s.id }, s.name)));

    const studentHelperDefault = studentCfg.helperText
      || `Select a ${regionLabel} school to download all student IDs and passwords together (2 fields only: Student ID & Password).`;

    const studentMetaNote = h('p', {
      class: 'gc-helper-text',
      role: 'status',
      'aria-live': 'polite',
    }, studentHelperDefault);

    const studentErrorBox = h('div', { class: 'gc-inline-error', role: 'alert', hidden: true });

    const studentBtnLabel = h('span', null, studentCfg.downloadLabel || 'Download Student Credentials');
    const studentDownloadBtn = h('button', {
      type: 'button',
      class: 'btn btn-pill gc-action-btn gc-download-btn',
    },
    icon('download', { size: 16 }),
    studentBtnLabel);

    const studentResetBtn = h('button', {
      type: 'button',
      class: 'gc-reset-btn',
      onClick: () => {
        selectedStudentSchool = null;
        studentSelect.value = '';
        studentSelect.classList.remove('is-invalid');
        studentErrorBox.hidden = true;
        syncStudentSection();
      },
    }, icon('rotate-ccw', { size: 14 }), 'Reset');

    function showStudentError(msg) {
      studentErrorBox.replaceChildren(icon('alert-circle', { size: 16 }), h('span', null, msg));
      studentErrorBox.hidden = false;
    }

    function syncStudentSection() {
      studentErrorBox.hidden = true;
      const isReady = Boolean(selectedStudentSchool) && !isDownloadingStudents;
      studentDownloadBtn.classList.toggle('is-ready', isReady);
      studentDownloadBtn.disabled = isDownloadingStudents;

      if (selectedStudentSchool) {
        const count = selectedStudentSchool.studentCount ?? selectedStudentSchool.students?.length ?? 0;
        studentMetaNote.replaceChildren(
          h('span', { class: 'gc-ready-badge' },
            icon('check-circle', { size: 14 }),
            h('strong', null, `${formatCount(count)} student accounts`),
            ' • Ready to download (.csv with Student ID & Password only)'));
      } else {
        studentMetaNote.textContent = studentHelperDefault;
      }
    }

    studentSelect.addEventListener('change', () => {
      const id = studentSelect.value;
      selectedStudentSchool = studentSchools.find((s) => s.id === id) || null;
      studentSelect.classList.remove('is-invalid');
      syncStudentSection();
    });

    studentDownloadBtn.addEventListener('click', async () => {
      if (isDownloadingStudents) return;
      if (!selectedStudentSchool) {
        studentSelect.classList.add('is-invalid');
        showStudentError('Please select a school first to download student credentials.');
        studentSelect.focus();
        return;
      }

      studentErrorBox.hidden = true;
      isDownloadingStudents = true;
      studentDownloadBtn.disabled = true;
      studentBtnLabel.textContent = 'Preparing CSV…';

      try {
        let rows;
        if (selectedStudentSchool.studentFile) {
          const shard = await fetchJsonNoStore(selectedStudentSchool.studentFile, shardCache);
          rows = expandStudentRows(shard);
        } else {
          rows = expandStudentRows(selectedStudentSchool);
        }

        if (destroyed) return;
        if (!rows.length) {
          showStudentError('No student credentials found for the selected school.');
          return;
        }

        const filename = `${makeSafeFilenamePart(selectedStudentSchool.name)}_Student_Credentials.csv`;
        triggerCsvDownload(filename, ['Student ID', 'Password'], rows);

        trackEvent('student_credentials_bulk_download', {
          school_id: selectedStudentSchool.id,
          count: rows.length,
        });
        toast(`Downloaded ${formatCount(rows.length)} student credentials!`, { type: 'success' });
      } catch (err) {
        if (!destroyed) {
          console.error('[getCredentials] Student shard load failed:', err);
          showStudentError('Could not load student credentials right now. Please check your connection and try again.');
        }
      } finally {
        if (!destroyed) {
          isDownloadingStudents = false;
          studentBtnLabel.textContent = studentCfg.downloadLabel || 'Download Student Credentials';
          syncStudentSection();
        }
      }
    });

    syncStudentSection();

    const studentCard = h('section', {
      class: 'gc-section',
      'aria-labelledby': 'gc-student-heading',
    },
    buildSectionHeading(
      studentCfg.titlePrefix || 'Student ',
      studentCfg.titleAccent || 'Credentials',
      'gc-student-heading',
    ),
    h('div', { class: 'gc-card' },
      h('div', { class: 'gc-card-bar', 'aria-hidden': 'true' }),
      h('div', { class: 'gc-card-header' },
        h('span', { class: 'gc-card-eyebrow' }, studentCfg.eyebrow || 'CHOOSE SCHOOL'),
        studentResetBtn),
      h('hr', { class: 'gc-divider' }),
      h('div', { class: 'gc-field-block' },
        h('label', { class: 'gc-step-label', for: 'gc-student-school' },
          h('span', { class: 'gc-step-badge', 'aria-hidden': 'true' }, '1'),
          h('span', null,
            studentCfg.schoolLabel || 'Select School',
            ' ',
            h('span', { class: 'gc-req-star', 'aria-hidden': 'true' }, '*'))),
        h('div', { class: 'gc-student-controls' },
          h('div', { class: 'gc-select-wrap' },
            studentSelect,
            icon('chevron-down', { size: 17, cls: 'gc-select-chevron' })),
          studentDownloadBtn),
        studentMetaNote,
        studentErrorBox)));

    /* ========================================================================
     * SECTION DIVIDER ("FOR EDUCATORS")
     * ====================================================================== */
    const sectionDivider = h('div', { class: 'gc-section-divider', role: 'separator' },
      h('span', { class: 'gc-divider-line', 'aria-hidden': 'true' }),
      h('div', { class: 'gc-educator-pill' },
        icon('presentation', { size: 14 }),
        h('span', null, portalCfg.dividerLabel || 'FOR EDUCATORS')),
      h('span', { class: 'gc-divider-line', 'aria-hidden': 'true' }));

    /* ========================================================================
     * SECTION 2: TEACHER CREDENTIALS (School + Name/Employee ID -> Modal)
     * ====================================================================== */
    let selectedTeacherSchool = null;
    let schoolTeachers = [];
    let selectedTeacher = null;
    let isLoadingTeachers = false;
    let filteredTeachers = [];
    let activeOptionIdx = -1;
    let listOpen = false;
    let teacherLoadSeq = 0;

    const teacherSelect = h('select', {
      id: 'gc-teacher-school',
      class: 'gc-select',
      'aria-required': 'true',
    },
    h('option', { value: '' }, teacherCfg.schoolPlaceholder || 'Choose a School...'),
    ...teacherSchools.map((s) => h('option', { value: s.id }, s.name)));

    const teacherSearchInput = h('input', {
      id: 'gc-teacher-search',
      type: 'text',
      autocomplete: 'off',
      spellcheck: 'false',
      role: 'combobox',
      'aria-autocomplete': 'list',
      'aria-expanded': 'false',
      'aria-controls': 'gc-teacher-listbox',
      'aria-describedby': 'gc-teacher-range-hint',
      'aria-required': 'true',
      class: 'gc-teacher-num-input',
      placeholder: teacherCfg.searchPlaceholder || 'Name or Employee ID…',
    });

    const clearTeacherBtn = h('button', {
      type: 'button',
      class: 'gc-input-clear',
      'aria-label': 'Clear teacher search',
      hidden: true,
      onClick: () => {
        selectedTeacher = null;
        teacherSearchInput.value = '';
        teacherSearchInput.classList.remove('is-invalid');
        teacherErrorBox.hidden = true;
        updateFilteredTeachers();
        if (selectedTeacherSchool && schoolTeachers.length) {
          openListbox();
        }
        syncTeacherSection();
        teacherSearchInput.focus();
      },
    }, icon('x', { size: 15 }));

    const teacherListbox = h('div', {
      id: 'gc-teacher-listbox',
      class: 'gc-teacher-listbox',
      role: 'listbox',
      'aria-label': 'Matching teachers',
      hidden: true,
    });

    const teacherInputWrap = h('div', { class: 'gc-teacher-input-wrap' },
      h('span', { class: 'gc-teacher-prefix', 'aria-hidden': 'true' }, teacherCfg.inputPrefix || 'Teacher'),
      teacherSearchInput,
      clearTeacherBtn);

    const teacherComboWrap = h('div', { class: 'gc-teacher-combo' },
      teacherInputWrap,
      teacherListbox);

    const teacherEmptyHint = teacherCfg.emptyRangeHint
      || 'Select a School first to search teachers by Name or Employee ID.';

    const teacherRangeHint = h('p', {
      id: 'gc-teacher-range-hint',
      class: 'gc-helper-text',
      role: 'status',
      'aria-live': 'polite',
    }, teacherEmptyHint);

    const teacherErrorBox = h('div', { class: 'gc-inline-error', role: 'alert', hidden: true });

    const teacherLookupBtn = h('button', {
      type: 'button',
      class: 'btn btn-pill gc-action-btn gc-get-creds-btn',
    },
    icon('key', { size: 16 }),
    h('span', null, teacherCfg.buttonLabel || 'Get Credentials'));

    const teacherResetBtn = h('button', {
      type: 'button',
      class: 'gc-reset-btn',
      onClick: () => {
        teacherLoadSeq++;
        selectedTeacherSchool = null;
        schoolTeachers = [];
        selectedTeacher = null;
        isLoadingTeachers = false;
        teacherSelect.value = '';
        teacherSearchInput.value = '';
        teacherSelect.classList.remove('is-invalid');
        teacherInputWrap.classList.remove('is-invalid');
        teacherErrorBox.hidden = true;
        closeListbox();
        syncTeacherSection();
      },
    }, icon('rotate-ccw', { size: 14 }), 'Reset');

    function showTeacherError(msg) {
      teacherErrorBox.replaceChildren(icon('alert-circle', { size: 16 }), h('span', null, msg));
      teacherErrorBox.hidden = false;
    }

    function syncListboxPlacement() {
      const rect = teacherInputWrap.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const preferUp = spaceBelow < 290 && spaceAbove > spaceBelow;
      teacherListbox.classList.toggle('is-dropup', preferUp);
    }

    function openListbox() {
      if (!selectedTeacherSchool || isLoadingTeachers || !schoolTeachers.length) return;
      listOpen = true;
      syncListboxPlacement();
      teacherListbox.hidden = false;
      teacherSearchInput.setAttribute('aria-expanded', 'true');
      renderListbox();
    }

    function closeListbox() {
      listOpen = false;
      activeOptionIdx = -1;
      teacherListbox.hidden = true;
      teacherListbox.classList.remove('is-dropup');
      teacherSearchInput.setAttribute('aria-expanded', 'false');
      teacherSearchInput.removeAttribute('aria-activedescendant');
    }

    function selectTeacherRecord(rec) {
      selectedTeacher = rec;
      teacherSearchInput.value = `${rec.name} (${rec.empId})`;
      teacherInputWrap.classList.remove('is-invalid');
      teacherErrorBox.hidden = true;
      closeListbox();
      syncTeacherSection();
    }

    function filterTeachersByQuery(rawQuery) {
      const q = normalize(rawQuery);
      if (!q) return schoolTeachers;

      const tokens = q.split(' ').filter(Boolean);
      return schoolTeachers.filter((rec) => {
        if (rec.searchEmp.includes(q) || rec.searchId.includes(q) || rec.searchName.includes(q)) {
          return true;
        }
        return tokens.every((tok) => rec.searchName.includes(tok) || rec.searchEmp.includes(tok));
      });
    }

    function updateFilteredTeachers() {
      const raw = teacherSearchInput.value;
      filteredTeachers = filterTeachersByQuery(raw);
      activeOptionIdx = filteredTeachers.length ? 0 : -1;
      if (listOpen) renderListbox();
    }

    function renderListbox() {
      const rawQuery = teacherSearchInput.value.trim();
      const visible = filteredTeachers.slice(0, 80);

      if (!visible.length) {
        teacherListbox.replaceChildren(
          h('div', { class: 'gc-listbox-empty' },
            icon('search', { size: 15 }),
            h('span', null, `No teacher found matching "${rawQuery}"`)));
        teacherSearchInput.removeAttribute('aria-activedescendant');
        return;
      }

      const nodes = visible.map((rec, idx) => {
        const optId = `gc-teacher-opt-${idx}`;
        const isSelected = selectedTeacher && selectedTeacher.id === rec.id;
        const isActive = idx === activeOptionIdx;
        return h('div', {
          id: optId,
          class: `gc-listbox-option${isActive ? ' is-active' : ''}${isSelected ? ' is-selected' : ''}`,
          role: 'option',
          'aria-selected': String(Boolean(isSelected)),
          onMousedown: (e) => {
            e.preventDefault();
            selectTeacherRecord(rec);
          },
        },
        h('span', { class: 'gc-listbox-name' }, rawQuery ? highlight(rec.name, rawQuery) : rec.name),
        h('span', { class: 'gc-listbox-emp' }, rawQuery ? highlight(rec.empId, rawQuery) : rec.empId));
      });

      if (filteredTeachers.length > visible.length) {
        nodes.push(h('div', { class: 'gc-listbox-footer' },
          `Showing ${visible.length} of ${filteredTeachers.length} teachers — type more letters or Employee ID to narrow down.`));
      }

      teacherListbox.replaceChildren(...nodes);
      if (activeOptionIdx >= 0 && activeOptionIdx < visible.length) {
        const activeId = `gc-teacher-opt-${activeOptionIdx}`;
        teacherSearchInput.setAttribute('aria-activedescendant', activeId);
        const activeEl = document.getElementById(activeId);
        activeEl?.scrollIntoView({ block: 'nearest' });
      } else {
        teacherSearchInput.removeAttribute('aria-activedescendant');
      }
    }

    function resolveDirectTeacherMatch() {
      if (selectedTeacher) return { status: 'found', teacher: selectedTeacher };
      const raw = teacherSearchInput.value.trim();
      if (!raw || !schoolTeachers.length) return { status: 'empty' };

      const q = normalize(raw);
      // 1. Exact Employee ID or Login Email match
      const exactId = schoolTeachers.find(
        (rec) => rec.searchEmp === q || rec.searchId === q || `${rec.searchName} (${rec.searchEmp})` === q,
      );
      if (exactId) return { status: 'found', teacher: exactId };

      // 2. Exact full name match (check for duplicate names in same school)
      const exactNames = schoolTeachers.filter((rec) => rec.searchName === q);
      if (exactNames.length === 1) return { status: 'found', teacher: exactNames[0] };
      if (exactNames.length > 1) return { status: 'ambiguous', matches: exactNames };

      // 3. Single fuzzy match
      const fuzzy = filterTeachersByQuery(raw);
      if (fuzzy.length === 1) return { status: 'found', teacher: fuzzy[0] };
      if (fuzzy.length > 1) return { status: 'ambiguous', matches: fuzzy };

      return { status: 'none' };
    }

    function syncTeacherSection() {
      clearTeacherBtn.hidden = teacherSearchInput.value.length === 0;
      const direct = resolveDirectTeacherMatch();
      const isReady = Boolean(selectedTeacherSchool) && !isLoadingTeachers && direct.status === 'found';
      teacherLookupBtn.classList.toggle('is-ready', isReady);

      if (!selectedTeacherSchool) {
        teacherRangeHint.textContent = teacherEmptyHint;
        return;
      }

      if (isLoadingTeachers) {
        teacherRangeHint.textContent = `Loading teachers for ${selectedTeacherSchool.name}…`;
        return;
      }

      if (selectedTeacher) {
        teacherRangeHint.replaceChildren(
          h('span', { class: 'gc-ready-badge' },
            icon('check-circle', { size: 14 }),
            h('strong', null, `${selectedTeacher.name} (${selectedTeacher.empId})`),
            ' • Ready to view credentials'));
        return;
      }

      const count = schoolTeachers.length || selectedTeacherSchool.teacherCount || 0;
      const tpl = teacherCfg.rangeHintTemplate
        || '{count} teachers available in {school} — pick your name or search by Employee ID.';
      teacherRangeHint.textContent = template(tpl, {
        count: formatCount(count),
        school: selectedTeacherSchool.name,
      });
    }

    function openTeacherCredentialsModal(school, teacherRecord) {
      let revealed = false;

      const pwdDisplay = h('div', { class: 'credential-display is-masked' }, '•'.repeat(10));
      const toggleBtn = h('button', {
        type: 'button',
        class: 'btn btn-secondary btn-sm',
        'aria-pressed': 'false',
        'aria-label': t('cred.showPassword', 'Show password'),
      }, icon('eye', { size: 16 }), h('span', null, 'Show'));

      toggleBtn.addEventListener('click', () => {
        revealed = !revealed;
        pwdDisplay.classList.toggle('is-masked', !revealed);
        pwdDisplay.textContent = revealed ? teacherRecord.pw : '•'.repeat(10);
        toggleBtn.setAttribute('aria-pressed', String(revealed));
        toggleBtn.setAttribute(
          'aria-label',
          revealed ? t('cred.hidePassword', 'Hide password') : t('cred.showPassword', 'Show password'),
        );
        toggleBtn.replaceChildren(
          icon(revealed ? 'eye-off' : 'eye', { size: 16 }),
          h('span', null, revealed ? 'Hide' : 'Show'),
        );
      });

      const copyIdBtn = h('button', {
        type: 'button',
        class: 'btn btn-secondary btn-sm',
      }, icon('copy', { size: 16 }), 'Copy ID');

      copyIdBtn.addEventListener('click', async () => {
        const ok = await copyText(teacherRecord.id);
        toast(ok ? 'Copied!' : t('cred.copyError', 'Could not copy'), {
          type: ok ? 'success' : 'error',
        });
      });

      const copyPwdBtn = h('button', {
        type: 'button',
        class: 'btn btn-secondary btn-sm',
      }, icon('copy', { size: 16 }), 'Copy Password');

      copyPwdBtn.addEventListener('click', async () => {
        const ok = await copyText(teacherRecord.pw);
        toast(ok ? 'Copied!' : t('cred.copyError', 'Could not copy'), {
          type: ok ? 'success' : 'error',
        });
      });

      const loginUrl = cfg.brand?.adobeExpressUrl || 'https://new.express.adobe.com/';

      openModal({
        badge: 'Teacher Credentials',
        title: `${teacherRecord.name} Login Details`,
        size: 'md',
        className: 'gc-teacher-modal',
        content: h('div', { class: 'credentials-modal-body' },
          h('div', { class: 'student-name-banner' },
            h('strong', null, teacherRecord.name),
            h('span', null, [
              school.name,
              teacherRecord.empId ? `Emp ID: ${teacherRecord.empId}` : null,
              regionLabel,
            ].filter(Boolean).join(' • '))),

          h('div', { class: 'credential-field' },
            h('label', { class: 'field-label' }, 'Teacher ID (Login Email)'),
            h('div', { class: 'credential-row' },
              h('div', { class: 'credential-display' }, teacherRecord.id),
              copyIdBtn)),

          h('div', { class: 'credential-field' },
            h('label', { class: 'field-label' }, 'Password'),
            h('div', { class: 'credential-row' },
              pwdDisplay,
              toggleBtn,
              copyPwdBtn)),

          h('div', { class: 'privacy-note', style: { marginTop: '0.25rem' } },
            icon('lock', { size: 18, cls: 'privacy-note-icon' }),
            h('span', null,
              portalCfg.privacyNote
                || 'For authorized CM SHRI Delhi school educators only. Keep your Teacher ID, password, and student downloads secure.')),

          h('div', { class: 'gc-modal-actions' },
            h('a', {
              href: loginUrl,
              target: '_blank',
              rel: 'noopener noreferrer',
              class: 'btn btn-primary btn-pill',
              onClick: () => trackEvent('adobe_login_click', {
                location: 'get_credentials_teacher_modal',
                section: 'educator',
              }),
            }, 'Login to Adobe Express', icon('external', { size: 16 })))),
      });
    }

    function handleTeacherLookup() {
      teacherSelect.classList.remove('is-invalid');
      teacherInputWrap.classList.remove('is-invalid');
      teacherErrorBox.hidden = true;

      if (!selectedTeacherSchool) {
        teacherSelect.classList.add('is-invalid');
        showTeacherError('Please select a school first.');
        teacherSelect.focus();
        return;
      }

      if (isLoadingTeachers) {
        showTeacherError('Still loading teachers for this school. Please try again in a moment.');
        return;
      }

      const rawVal = teacherSearchInput.value.trim();
      if (!rawVal) {
        teacherInputWrap.classList.add('is-invalid');
        showTeacherError('Please select a teacher or enter a Teacher Name / Employee ID.');
        openListbox();
        teacherSearchInput.focus();
        return;
      }

      const resolved = resolveDirectTeacherMatch();
      if (resolved.status === 'found') {
        selectTeacherRecord(resolved.teacher);
        trackEvent('teacher_credential_lookup', { school_id: selectedTeacherSchool.id });
        openTeacherCredentialsModal(selectedTeacherSchool, resolved.teacher);
        return;
      }

      if (resolved.status === 'ambiguous') {
        teacherInputWrap.classList.add('is-invalid');
        showTeacherError(
          `Multiple teachers match "${rawVal}". Please select your entry with the matching Employee ID from the list below.`,
        );
        updateFilteredTeachers();
        openListbox();
        teacherSearchInput.focus();
        return;
      }

      teacherInputWrap.classList.add('is-invalid');
      showTeacherError(
        `No teacher matching "${rawVal}" was found in ${selectedTeacherSchool.name}. Try searching by first name or Employee ID.`,
      );
      teacherSearchInput.focus();
    }

    teacherSelect.addEventListener('change', async () => {
      const id = teacherSelect.value;
      const reqId = ++teacherLoadSeq;
      selectedTeacherSchool = teacherSchools.find((s) => s.id === id) || null;
      selectedTeacher = null;
      schoolTeachers = [];
      filteredTeachers = [];
      teacherSearchInput.value = '';
      teacherSelect.classList.remove('is-invalid');
      teacherInputWrap.classList.remove('is-invalid');
      teacherErrorBox.hidden = true;
      closeListbox();

      if (!selectedTeacherSchool) {
        isLoadingTeachers = false;
        syncTeacherSection();
        return;
      }

      isLoadingTeachers = true;
      syncTeacherSection();

      try {
        let records;
        if (selectedTeacherSchool.teacherFile) {
          const shard = await fetchJsonNoStore(selectedTeacherSchool.teacherFile, shardCache);
          records = expandTeacherRecords(shard);
        } else {
          records = expandTeacherRecords(selectedTeacherSchool);
        }
        if (destroyed || reqId !== teacherLoadSeq) return;
        schoolTeachers = records;
        filteredTeachers = records;
        isLoadingTeachers = false;
        syncTeacherSection();
      } catch (err) {
        if (destroyed || reqId !== teacherLoadSeq) return;
        console.error('[getCredentials] Teacher shard load failed:', err);
        isLoadingTeachers = false;
        syncTeacherSection();
        showTeacherError('Could not load teacher directory for this school. Please try selecting it again.');
      }
    });

    teacherSearchInput.addEventListener('focus', () => {
      if (!selectedTeacherSchool || isLoadingTeachers) return;
      if (selectedTeacher && teacherSearchInput.value === `${selectedTeacher.name} (${selectedTeacher.empId})`) {
        filteredTeachers = schoolTeachers;
      } else {
        updateFilteredTeachers();
      }
      openListbox();
    });

    teacherSearchInput.addEventListener('click', () => {
      if (!selectedTeacherSchool || isLoadingTeachers || listOpen) return;
      if (selectedTeacher && teacherSearchInput.value === `${selectedTeacher.name} (${selectedTeacher.empId})`) {
        filteredTeachers = schoolTeachers;
      } else {
        updateFilteredTeachers();
      }
      openListbox();
    });

    teacherSearchInput.addEventListener('input', () => {
      selectedTeacher = null;
      teacherInputWrap.classList.remove('is-invalid');
      teacherErrorBox.hidden = true;
      updateFilteredTeachers();
      if (selectedTeacherSchool && !isLoadingTeachers) {
        openListbox();
      }
      syncTeacherSection();
    });

    teacherSearchInput.addEventListener('keydown', (e) => {
      const visibleCount = Math.min(filteredTeachers.length, 80);

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!listOpen) {
          updateFilteredTeachers();
          openListbox();
        } else if (visibleCount > 0) {
          activeOptionIdx = (activeOptionIdx + 1) % visibleCount;
          renderListbox();
        }
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (listOpen && visibleCount > 0) {
          activeOptionIdx = (activeOptionIdx - 1 + visibleCount) % visibleCount;
          renderListbox();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (listOpen) {
          e.preventDefault();
          closeListbox();
        }
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        if (listOpen && activeOptionIdx >= 0 && activeOptionIdx < visibleCount && !selectedTeacher) {
          selectTeacherRecord(filteredTeachers[activeOptionIdx]);
          return;
        }
        handleTeacherLookup();
      }
    });

    const onOutsidePointer = (e) => {
      if (listOpen && !teacherComboWrap.contains(e.target)) {
        closeListbox();
      }
    };
    document.addEventListener('pointerdown', onOutsidePointer);
    cleanups.push(() => document.removeEventListener('pointerdown', onOutsidePointer));

    teacherLookupBtn.addEventListener('click', handleTeacherLookup);
    syncTeacherSection();

    const teacherCard = h('section', {
      class: 'gc-section',
      'aria-labelledby': 'gc-teacher-heading',
    },
    buildSectionHeading(
      teacherCfg.titlePrefix || 'Teacher ',
      teacherCfg.titleAccent || 'Credentials',
      'gc-teacher-heading',
    ),
    h('div', { class: 'gc-card' },
      h('div', { class: 'gc-card-bar', 'aria-hidden': 'true' }),
      h('div', { class: 'gc-card-header' },
        h('span', { class: 'gc-card-eyebrow' }, teacherCfg.eyebrow || 'CHOOSE SCHOOL & TEACHER'),
        teacherResetBtn),
      h('hr', { class: 'gc-divider' }),

      h('div', { class: 'gc-field-block' },
        h('label', { class: 'gc-step-label', for: 'gc-teacher-school' },
          h('span', { class: 'gc-step-badge', 'aria-hidden': 'true' }, '1'),
          h('span', null,
            teacherCfg.schoolLabel || 'Select School',
            ' ',
            h('span', { class: 'gc-req-star', 'aria-hidden': 'true' }, '*'))),
        h('div', { class: 'gc-select-wrap' },
          teacherSelect,
          icon('chevron-down', { size: 17, cls: 'gc-select-chevron' }))),

      h('hr', { class: 'gc-dashed-divider' }),

      h('div', { class: 'gc-field-block' },
        h('label', { class: 'gc-step-label', for: 'gc-teacher-search' },
          h('span', { class: 'gc-step-badge', 'aria-hidden': 'true' }, '2'),
          h('span', null,
            teacherCfg.searchLabel || 'Select Teacher (Name or Employee ID)',
            ' ',
            h('span', { class: 'gc-req-star', 'aria-hidden': 'true' }, '*'))),
        h('div', { class: 'gc-teacher-row' },
          teacherComboWrap,
          teacherLookupBtn),
        teacherRangeHint,
        teacherErrorBox)));

    container.replaceChildren(
      h('h1', { class: 'visually-hidden' }, `${cfg.brand?.appName || 'Delhi X Adobe Express for Education'} — Get Credentials`),
      studentCard,
      sectionDivider,
      teacherCard,
    );
  }

  fetchJsonNoStore(indexUrl, indexCache)
    .then((dataset) => {
      if (!destroyed) renderDataset(dataset);
    })
    .catch((err) => {
      if (destroyed) return;
      console.error('[getCredentials] Failed to load dataset:', err);
      const retryBtn = h('button', {
        type: 'button',
        class: 'btn btn-primary btn-pill',
        onClick: () => window.location.reload(),
      }, icon('rotate-ccw', { size: 16 }), 'Reload Page');

      container.replaceChildren(
        h('div', { class: 'gc-error-card', role: 'alert' },
          icon('alert-circle', { size: 28, cls: 'gc-error-icon' }),
          h('h1', { class: 'gc-error-title' }, 'Unable to load credentials'),
          h('p', { class: 'gc-error-text' },
            'Please check your internet connection and reload this page to access school credentials.'),
          retryBtn),
      );
    });

  return {
    el: container,
    cleanup: () => {
      destroyed = true;
      cleanups.forEach((fn) => fn());
    },
  };
}
