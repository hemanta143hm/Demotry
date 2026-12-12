/* Step 9: bridge legacy project/internship pages to the Cloudflare Worker contract. */
(function () {
  const nativeFetch = window.fetch.bind(window);
  const route = (input, init) => {
    const raw = typeof input === 'string' ? input : input.url;
    const u = new URL(raw, window.location.href);
    let path = u.pathname;
    let method = String((init && init.method) || (typeof input !== 'string' && input.method) || 'GET').toUpperCase();
    const legacyProjectReview = path.match(/^\/api\/faculty\/me\/projects\/([^/]+)\/review$/);
    if (legacyProjectReview) { path = `/api/projects/${legacyProjectReview[1]}/review`; if (method === 'PUT') method = 'PATCH'; }
    if (path === '/api/faculty/me/projects') path = '/api/projects/mentor/my';
    if (path === '/api/faculty/me/internships') path = '/api/internships/mentor/my';
    if (path.startsWith('/api/projects/') || path === '/api/projects' || path.startsWith('/api/internships/') || path === '/api/internships') {
      u.pathname = path;
      const apiBase = String(window.KIST_API_BASE_URL || '').trim().replace(/\/$/, '');
      const target = apiBase ? new URL(`${path}${u.search}`, `${apiBase}/`).toString() : u.toString();
      return { url: target, method, changed: true };
    }
    return { url: raw, method, changed: false };
  };
  const camel = key => key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
  function normalize(value) {
    if (Array.isArray(value)) return value.map(normalize);
    if (!value || typeof value !== 'object') return value;
    const out = {};
    for (const [k, v] of Object.entries(value)) out[camel(k)] = normalize(v);
    if (out.id && !out._id) out._id = out.id;
    if (typeof out.technologyStack === 'string') { try { out.technologyStack = JSON.parse(out.technologyStack); } catch (_) { out.technologyStack = []; } }
    if (out.studentName || out.studentCode || out.studentEmail) out.studentId = { name: out.studentName || '', studentId: out.studentCode || '', email: out.studentEmail || '', rollNumber: out.rollNumber || '' };
    if (out.semesterId && typeof out.semesterId === 'string') out.semesterId = { id: out.semesterId, semesterNumber: out.semesterNumber || '' };
    if (out.programId && typeof out.programId === 'string') out.programId = { id: out.programId, name: out.programName || '', shortName: out.programShortName || '' };
    if (out.branchId && typeof out.branchId === 'string') out.branchId = { id: out.branchId, name: out.branchName || '', code: out.branchCode || '' };
    if (out.academicYearId && typeof out.academicYearId === 'string') out.academicYearId = { id: out.academicYearId, name: out.academicYearName || '' };
    if (out.reviewedBy && typeof out.reviewedBy === 'string') out.reviewedBy = { id: out.reviewedBy, name: out.reviewedByName || '' };
    if (out.reviewStatus === undefined && out.review_status !== undefined) out.reviewStatus = out.review_status;
    if (out.verificationStatus === undefined && out.verification_status !== undefined) out.verificationStatus = out.verification_status;
    if (out.mentorName && (!out.mentorFacultyId || typeof out.mentorFacultyId === 'string')) out.mentorFacultyId = { id: out.mentorFacultyId || '', name: out.mentorName };
    if (out.facultyMentorName && (!out.mentorFacultyId || typeof out.mentorFacultyId === 'string')) out.mentorFacultyId = { id: out.mentorFacultyId || '', name: out.facultyMentorName };
    if (out.semesterId && typeof out.semesterId === 'string') out.semesterId = { id: out.semesterId, semesterNumber: '' };
    if (out.reviewRemarks === undefined) out.reviewRemarks = '';
    if (out.mentorFeedback === undefined && out.mentor_feedback !== undefined) out.mentorFeedback = out.mentor_feedback;
    return out;
  }
  window.fetch = async function (input, init) {
    const r = route(input, init);
    let nextInit = init;
    if (r.changed && init && typeof init.body === 'string' && /\/api\/projects(?:$|\/)/.test(r.url)) {
      try { const body = JSON.parse(init.body); if (typeof body.technologyStack === 'string') body.technologyStack = body.technologyStack.split(',').map(x => x.trim()).filter(Boolean); nextInit = { ...init, body: JSON.stringify(body) }; } catch (_) {}
    }
    const response = await nativeFetch(r.url, r.changed ? { ...(nextInit || {}), method: r.method } : init);
    if (!r.changed) return response;
    const copy = response.clone();
    const data = await copy.json().catch(() => null);
    if (data === null) return response;
    const normalized = normalize(data);
    const headers = new Headers(response.headers); headers.delete('content-length');
    return new Response(JSON.stringify(normalized), { status: response.status, statusText: response.statusText, headers });
  };
})();
