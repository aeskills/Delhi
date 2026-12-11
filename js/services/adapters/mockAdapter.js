import { getConfig } from '../../config-loader.js';
import { normalize } from '../../utils/dom.js';

/**
 * Mock Data Adapter (reads local JSON under data/mock/*.json).
 * Simulates realistic async latency so loading skeletons are verifiable.
 * IMPORTANT: Never exposes loginId/password inside getStudents().
 */

let schoolsCache = null;
let studentsCache = null;
let cachedUrls = { schools: '', students: '' };

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function simulateLatency() {
  const range = getConfig().credentials?.mockData?.latencyMs || [100, 220];
  const min = Number(range[0] || 0);
  const max = Number(range[1] || min);
  if (max <= 0) return;
  const delay = min + Math.floor(Math.random() * (Math.max(max - min, 0) + 1));
  await sleep(delay);
}

async function loadSchoolsData() {
  const url = getConfig().credentials?.mockData?.schoolsUrl || 'data/mock/schools.json';
  if (schoolsCache && cachedUrls.schools === url) return schoolsCache;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) {
    const err = new Error(`Failed to load schools (${res.status})`);
    err.userMessage = 'Could not load the schools list right now. Please try again.';
    throw err;
  }
  const json = await res.json();
  schoolsCache = Array.isArray(json) ? json : (json.schools || []);
  cachedUrls.schools = url;
  return schoolsCache;
}

async function loadStudentsData() {
  const url = getConfig().credentials?.mockData?.studentsUrl || 'data/mock/students.json';
  if (studentsCache && cachedUrls.students === url) return studentsCache;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) {
    const err = new Error(`Failed to load students (${res.status})`);
    err.userMessage = 'Could not load student records right now. Please try again.';
    throw err;
  }
  const json = await res.json();
  studentsCache = Array.isArray(json) ? json : (json.students || []);
  cachedUrls.students = url;
  return studentsCache;
}

export const mockAdapter = {
  async getSchools(query = '') {
    await simulateLatency();
    const schools = await loadSchoolsData();
    const q = normalize(query);
    if (!q) return schools;
    return schools.filter((s) => {
      const hay = normalize(`${s.name} ${s.town || ''} ${s.district || ''} ${s.code || ''}`);
      return hay.includes(q);
    });
  },

  async getClasses(schoolId) {
    await simulateLatency();
    const schools = await loadSchoolsData();
    const school = schools.find((s) => s.id === schoolId);
    if (!school || !Array.isArray(school.classes)) return [];
    return school.classes.map((cls) => ({
      id: cls.id,
      label: cls.label,
      grade: cls.grade,
      section: cls.section,
      studentCount: cls.studentCount,
    }));
  },

  async getStudents(schoolId, classId, query = '') {
    await simulateLatency();
    const students = await loadStudentsData();
    const q = normalize(query);

    const isNumericQuery = /^\d+$/.test(q);
    const matched = students.filter((st) => {
      if (st.schoolId !== schoolId || st.classId !== classId) return false;
      if (!q) return true;
      const nameNorm = normalize(st.name);
      const rollNorm = normalize(String(st.rollNo));
      const admNorm = normalize(st.admissionNo || '');
      if (isNumericQuery) {
        return Number(rollNorm) === Number(q) || admNorm === q;
      }
      return nameNorm.includes(q) || rollNorm === q || admNorm.includes(q);
    });

    // Return ONLY safe directory metadata (never login email or password)
    return matched.map((st) => ({
      id: st.id,
      name: st.name,
      rollNo: st.rollNo,
      admissionNo: st.admissionNo || '',
      classId: st.classId,
      className: st.className,
    }));
  },

  async getCredentials(studentId) {
    await simulateLatency();
    const [schools, students] = await Promise.all([loadSchoolsData(), loadStudentsData()]);
    const student = students.find((st) => st.id === studentId);
    if (!student) {
      const err = new Error('Student record not found');
      err.userMessage = 'No credentials found for this student. Please contact your teacher.';
      throw err;
    }
    const school = schools.find((s) => s.id === student.schoolId);
    return {
      id: student.id,
      name: student.name,
      schoolName: school ? school.name : student.schoolId,
      className: student.className,
      rollNo: student.rollNo,
      admissionNo: student.admissionNo || '',
      studentId: student.loginId,
      password: student.password,
    };
  },
};
