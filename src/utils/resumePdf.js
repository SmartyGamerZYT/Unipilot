const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

export function printResumePdf(user = {}, activities = []) {
  const popup = window.open('', '_blank');
  if (!popup) {
    window.alert('Allow pop-ups to create your printable PDF.');
    return false;
  }
  const list = (type) => activities.filter((item) => item.type === type);
  const sections = (label, items) => items.length ? `<section><h2>${escapeHtml(label)}</h2>${items.map((item) => `<article><h3>${escapeHtml(item.title || item.role || '')}<small>${escapeHtml(item.subtitle || item.date || '')}</small></h3><p>${escapeHtml(item.description || item.bullets?.join(' ') || '')}</p></article>`).join('')}</section>` : '';
  const skills = String(user.skills || '').split(/[,\n]/).map((skill) => skill.trim()).filter(Boolean);
  const education = [user.course, user.college, user.semester, user.gpa].filter(Boolean).join(' · ');
  const contact = [user.email, user.website, user.github, user.linkedin].filter(Boolean).map(escapeHtml).join(' · ');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(user.name || 'Resume')}</title><style>
    @page{size:A4;margin:16mm}*{box-sizing:border-box}body{font:10.5pt/1.45 Arial,sans-serif;color:#1c1917;margin:0}header{display:flex;align-items:center;gap:16px;border-bottom:2px solid #1c1917;padding-bottom:16px;margin-bottom:18px}header img{width:76px;height:76px;object-fit:cover;border-radius:50%}h1{font-size:23pt;margin:0 0 4px}header p{font-size:9pt;color:#444;margin:0}section{margin:16px 0;break-inside:avoid}h2{font-size:11pt;text-transform:uppercase;border-bottom:1px solid #777;padding-bottom:4px;margin:0 0 8px}h3{font-size:10pt;margin:8px 0 2px}h3 small{float:right;font-weight:normal;color:#555}article p{margin:2px 0 6px;color:#333}ul{margin:5px 0;padding-left:18px}.skills span{display:inline-block;border:1px solid #aaa;border-radius:12px;padding:2px 8px;margin:2px 4px 2px 0}</style></head><body>
    <header>${user.avatar ? `<img src="${escapeHtml(user.avatar)}" alt="Profile photo">` : ''}<div><h1>${escapeHtml(user.name || 'Student')}</h1><p>${contact}</p></div></header>
    ${user.vision ? `<section><h2>Profile</h2><p>${escapeHtml(user.vision)}</p></section>` : ''}
    ${education ? `<section><h2>Education</h2><p>${escapeHtml(education)}</p>${user.previousStudies ? `<p>${escapeHtml(user.previousStudies)}</p>` : ''}</section>` : ''}
    ${sections('Experience', list('internship'))}${sections('Projects', list('project'))}${sections('Achievements', [...list('hackathon'), ...list('responsibility')])}${sections('Courses & Certifications', list('course'))}
    ${skills.length ? `<section><h2>Skills</h2><div class="skills">${skills.map((skill) => `<span>${escapeHtml(skill)}</span>`).join('')}</div></section>` : ''}
    </body></html>`;
  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  setTimeout(() => { popup.focus(); popup.print(); }, 400);
  return true;
}
