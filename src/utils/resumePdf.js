const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

const splitSkills = (skills) => String(skills || '').split(/[\n,;]/).map((skill) => skill.trim()).filter(Boolean);

export function printResumePdf(user = {}, activities = [], options = {}) {
  const popup = window.open('', '_blank');
  if (!popup) {
    window.alert('Allow pop-ups to export your resume as a PDF.');
    return false;
  }

  const selected = options.sections || {};
  const enabled = (section) => selected[section] !== false;
  const list = (type) => activities.filter((item) => item.type === type);
  const accentHexMap = {
    indigo: '#4f46e5',
    emerald: '#059669',
    rose: '#e11d48',
    amber: '#d97706',
    slate: '#334155',
  };
  const accent = accentHexMap[options.accent] || '#a3e635';
  const fontMap = {
    sans: 'Inter,Arial,sans-serif',
    serif: 'Georgia,"Times New Roman",serif',
    mono: '"Courier New",monospace',
  };
  const fontFamily = fontMap[options.font] || fontMap.sans;
  const template = options.template || 'modern';
  const showPhoto = options.showPhoto !== false;
  const displayName = options.customName || user.name || 'Student';
  const displayHeadline = options.customHeadline || user.targetRole || user.course || '';
  const profile = options.customSummary ?? (user.vision || user.objective || user.careerObjective || '');
  const education = [user.course, user.college, user.semester, user.gpa ? `CGPA ${user.gpa}` : ''].filter(Boolean);
  const skills = splitSkills(options.customSkills ?? user.skills);
  const contact = [user.email, user.phone, user.website, user.github, user.linkedin].filter(Boolean);
  let cachedAvatar = '';
  try {
    const cachedUser = JSON.parse(localStorage.getItem('unipilot_local_user') || '{}');
    const sameAccount = !user.id || !cachedUser.id || user.id === cachedUser.id || (user.email && user.email === cachedUser.email);
    if (sameAccount) cachedAvatar = cachedUser.avatar || '';
  } catch {}
  const isPlaceholderAvatar = (value) => !value || value.includes('default-profile') || value.includes('photo-1534528741775-53994a69daeb');
  const photoSrc = [user.avatar, cachedAvatar].find((value) => !isPlaceholderAvatar(value)) || '';
  const initials = (String(user.name || 'Student').trim().split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2) || 'ST').toUpperCase();

  const activitySection = (title, items) => items.length ? `
    <section class="resume-section">
      <h2>${escapeHtml(title)}</h2>
      ${items.map((item) => {
        const heading = item.title || item.role || item.name || '';
        const organization = item.subtitle || item.organization || item.company || '';
        const date = item.date || item.period || '';
        const details = Array.isArray(item.bullets) ? item.bullets : (item.description ? [item.description] : []);
        const prefix = item.type === 'internship' ? 'intern' : item.type === 'project' ? 'proj' : '';
        return `<article class="resume-item">
          <div class="item-heading"><div><h3>${escapeHtml(heading)}</h3>${organization ? `<p class="organization">${escapeHtml(organization)}</p>` : ''}</div>${date ? `<time>${escapeHtml(date)}</time>` : ''}</div>
          ${details.length ? `<ul>${details.map((detail, detailIndex) => `<li>${escapeHtml((prefix && options.customBullets?.[`${prefix}-${list(item.type).indexOf(item)}-${detailIndex}`]) || detail)}</li>`).join('')}</ul>` : ''}
        </article>`;
      }).join('')}
    </section>` : '';

  const isMinimalOrClassic = template === 'minimal' || template === 'classic';
  const html = `<!doctype html>
  <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(displayName)} — Resume</title>
  <style>
    @page { size:A4; margin:12mm; }
    * { box-sizing:border-box; }
    :root { color-scheme:light; }
    body { margin:0; color:#211f1b; background:#fff; font:10pt/1.48 ${fontFamily}; }
    .sheet { width:100%; max-width:210mm; margin:0 auto; }
    .resume-header { position:relative; display:flex; align-items:center; gap:22px; min-height:${isMinimalOrClassic ? '90px' : '146px'}; padding:${isMinimalOrClassic ? '14px 4px 16px' : '24px 28px'}; overflow:hidden; color:${isMinimalOrClassic ? '#111827' : '#f4f1ea'}; background:${isMinimalOrClassic ? '#ffffff' : '#1c1917'}; border-radius:${isMinimalOrClassic ? '0' : '12px'}; border-bottom:${isMinimalOrClassic ? `2px solid ${accent}` : 'none'}; }
    .resume-header:before { position:absolute; inset:0 auto 0 0; width:${isMinimalOrClassic ? '0' : '7px'}; content:""; background:${accent}; }
    .portrait { width:84px; height:84px; flex:none; border:3px solid ${accent}; border-radius:50%; object-fit:cover; background:#f4f1ea; }
    .portrait-placeholder { display:flex; align-items:center; justify-content:center; width:84px; height:84px; flex:none; border:3px solid ${accent}; border-radius:50%; color:#1c1917; background:#eff6dc; font-size:22pt; font-weight:800; }
    .identity { min-width:0; }
    .identity h1 { margin:0; color:${isMinimalOrClassic ? '#111827' : '#fff'}; font:800 26pt/1.1 ${fontFamily}; letter-spacing:-.03em; }
    .identity .role { margin:5px 0 0; color:${isMinimalOrClassic ? accent : '#c9e98a'}; font-size:11pt; font-weight:600; }
    .contact { display:flex; flex-wrap:wrap; gap:4px 12px; margin-top:10px; color:${isMinimalOrClassic ? '#4b5563' : '#ddd8ce'}; font-size:8.5pt; overflow-wrap:anywhere; }
    .summary { margin:16px 2px 0; padding:0 0 12px; color:#504b43; font-size:10pt; border-bottom:1px solid #e7e3db; }
    .resume-columns { display:${template === 'classic' ? 'block' : 'grid'}; grid-template-columns:32% minmax(0,1fr); gap:24px; margin-top:20px; }
    .resume-sidebar { padding-right:${template === 'classic' ? '0' : '18px'}; border-right:${template === 'classic' ? 'none' : '1px solid #e7e3db'}; margin-bottom:${template === 'classic' ? '14px' : '0'}; }
    .resume-section { margin:0 0 19px; break-inside:auto; }
    .resume-section h2 { display:flex; align-items:center; gap:8px; margin:0 0 10px; padding-bottom:6px; color:#1c1917; font:800 10pt/1.2 ${fontFamily}; letter-spacing:.08em; text-transform:uppercase; border-bottom:1px solid ${accent}; }
    .resume-section h2:before { width:4px; height:14px; border-radius:4px; content:""; background:${accent}; display:${template === 'minimal' ? 'none' : 'inline-block'}; }
    .education-entry { margin:0 0 11px; }
    .education-entry strong { display:block; font-size:9.5pt; }
    .education-entry span { display:block; margin-top:2px; color:#625d54; font-size:8.5pt; }
    .skill-list { display:flex; flex-wrap:wrap; gap:6px; }
    .skill { display:inline-block; padding:4px 8px; color:#1f2937; background:#f3f4f6; border:1px solid ${accent}; border-radius:5px; font-size:8pt; }
    .resume-item { margin:0 0 15px; break-inside:avoid; }
    .item-heading { display:flex; align-items:flex-start; justify-content:space-between; gap:10px; }
    .item-heading h3 { margin:0; color:#211f1b; font-size:10.5pt; font-weight:700; }
    .item-heading time { flex:none; color:#655f55; font-size:8pt; text-align:right; }
    .organization { margin:2px 0 0; color:${accent}; font-size:8.5pt; font-weight:600; }
    .resume-item ul { margin:6px 0 0; padding-left:16px; color:#49453e; }
    .resume-item li { margin:0 0 3px; padding-left:2px; }
    .empty-contact { color:#7b756b; }
    @media print {
      html,body { width:100%; margin:0; background:#fff; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      .sheet { max-width:none; }
      .resume-header { border-radius:0; }
      .resume-section,.resume-item,.education-entry { break-inside:avoid; }
      a { color:inherit; text-decoration:none; }
    }
    @media screen { body { padding:14px; background:#f4f1ea; } }
  </style></head><body><main class="sheet">
    <header class="resume-header">
      ${showPhoto ? (photoSrc ? `<img class="portrait" src="${escapeHtml(photoSrc)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'" alt="${escapeHtml(displayName)} profile photo"><div class="portrait-placeholder" style="display:none">${escapeHtml(initials)}</div>` : `<div class="portrait-placeholder" aria-label="${escapeHtml(displayName)} initials">${escapeHtml(initials)}</div>`) : ''}
      <div class="identity"><h1>${escapeHtml(displayName)}</h1>
        ${displayHeadline ? `<p class="role">${escapeHtml(displayHeadline)}</p>` : ''}
        <div class="contact">${contact.length ? contact.map((item) => `<span>${escapeHtml(item)}</span>`).join('') : '<span class="empty-contact">Add contact details in Profile &amp; Settings</span>'}</div>
      </div>
    </header>
    ${profile ? `<p class="summary">${escapeHtml(profile)}</p>` : ''}
    <div class="resume-columns">
      <aside class="resume-sidebar">
        ${enabled('education') && (education.length || user.previousStudies) ? `<section class="resume-section"><h2>Education</h2>${education.length ? `<div class="education-entry"><strong>${escapeHtml(user.college || user.course || '')}</strong><span>${escapeHtml([user.course, user.semester, user.gpa ? `CGPA ${user.gpa}` : ''].filter(Boolean).join(' · '))}</span></div>` : ''}${user.previousStudies ? `<div class="education-entry"><strong>Previous studies</strong><span>${escapeHtml(user.previousStudies)}</span></div>` : ''}</section>` : ''}
        ${enabled('skills') && skills.length ? `<section class="resume-section"><h2>Skills</h2><div class="skill-list">${skills.map((skill) => `<span class="skill">${escapeHtml(skill)}</span>`).join('')}</div></section>` : ''}
      </aside>
      <div class="resume-main">
        ${enabled('internships') ? activitySection('Experience', list('internship')) : ''}
        ${enabled('projects') ? activitySection('Projects', list('project')) : ''}
        ${enabled('hackathons') ? activitySection('Awards & Hackathons', list('hackathon')) : ''}
        ${enabled('courses') ? activitySection('Courses & Certifications', list('course')) : ''}
        ${enabled('responsibilities') ? activitySection('Leadership & Responsibilities', list('responsibility')) : ''}
      </div>
    </div>
  </main></body></html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  const waitForImages = Promise.all([...popup.document.images].map((image) => image.decode().catch(() => undefined)));
  Promise.race([waitForImages, new Promise((resolve) => setTimeout(resolve, 2500))]).then(() => {
    if (!popup.closed) {
      popup.focus();
      popup.print();
    }
  });
  return true;
}
