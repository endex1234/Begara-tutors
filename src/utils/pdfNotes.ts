import type { Language, OnlineCourse } from '../types';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function printHtmlViaHiddenIframe(html: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1500);
  };

  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // Fallback silent ignore if browser blocks iframe print
    } finally {
      cleanup();
    }
  };
  iframe.srcdoc = html;
}

function buildCourseNotesHtml(course: OnlineCourse, lang: Language): string {
  const isAm = lang === 'am';
  const title = isAm ? course.titleAm : course.titleEn;
  const desc = isAm ? course.descriptionAm : course.descriptionEn;
  const points = isAm ? course.pdfSummaryPointsAm : course.pdfSummaryPointsEn;
  const lessonsHtml = course.lessons
    .map(
      (lesson, idx) => `
      <div class="lesson">
        <h3>${idx + 1}. ${escapeHtml(isAm ? lesson.titleAm : lesson.titleEn)} <span>(${lesson.durationMin} min)</span></h3>
        <p>${escapeHtml(isAm ? lesson.summaryAm : lesson.summaryEn)}</p>
        <ul>
          ${lesson.slides
            .map(
              (s) =>
                `<li><strong>${escapeHtml(isAm ? s.headingAm : s.headingEn)}:</strong> ${escapeHtml(isAm ? s.bodyAm : s.bodyEn)}${
                  s.formula ? `<div class="formula">${escapeHtml(s.formula)}</div>` : ''
                }</li>`
            )
            .join('')}
        </ul>
      </div>`
    )
    .join('');

  const practiceHtml = course.practice
    .map(
      (p, idx) => `
      <div class="practice">
        <p><strong>${isAm ? 'ልምምድ' : 'Problem'} ${idx + 1}:</strong> ${escapeHtml(isAm ? p.problemAm : p.problemEn)}</p>
        <p class="sol"><strong>${isAm ? 'መፍትሔ' : 'Solution'}:</strong> ${escapeHtml(isAm ? p.solutionAm : p.solutionEn)}</p>
      </div>`
    )
    .join('');

  return `<!doctype html>
<html lang="${isAm ? 'am' : 'en'}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} — Birhan Tutors PDF Notes</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: "Segoe UI", "Noto Sans Ethiopic", Arial, sans-serif; margin: 0; padding: 32px; color: #0F172A; line-height: 1.55; }
    .banner { background: linear-gradient(135deg, #0F172A, #1E3A8A); color: #fff; padding: 24px 28px; border-radius: 14px; border-bottom: 5px solid #F59E0B; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
    .banner h1 { margin: 0 0 6px; font-size: 22px; }
    .banner p { margin: 0; font-size: 13px; color: #DBEAFE; }
    .badge { background: #F59E0B; color: #0F172A; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; display: inline-block; margin-bottom: 8px; }
    h2 { font-size: 16px; color: #1E3A8A; border-bottom: 2px solid #F59E0B; padding-bottom: 4px; margin: 22px 0 10px; }
    .formulas { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
    .formula-chip { background: #EFF6FF; border: 1px solid #BFDBFE; color: #1E3A8A; padding: 6px 12px; border-radius: 8px; font-family: Consolas, monospace; font-size: 13px; font-weight: 600; }
    .formula { background: #FFFBEB; border-left: 3px solid #F59E0B; padding: 5px 10px; margin-top: 4px; font-family: Consolas, monospace; font-size: 12px; color: #0F172A; }
    .lesson { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 12px 16px; margin-bottom: 12px; page-break-inside: avoid; }
    .lesson h3 { margin: 0 0 6px; font-size: 14px; color: #0F172A; }
    .lesson h3 span { color: #64748B; font-weight: 500; font-size: 12px; }
    .lesson ul { margin: 6px 0 0; padding-left: 18px; font-size: 13px; }
    .practice { background: #FFFFFF; border: 1px solid #CBD5E1; border-left: 4px solid #1E3A8A; border-radius: 8px; padding: 10px 14px; margin-bottom: 10px; page-break-inside: avoid; font-size: 13px; }
    .sol { color: #1E3A8A; margin: 4px 0 0; }
    footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid #CBD5E1; font-size: 11px; color: #475569; text-align: center; }
    @media print { body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="banner">
    <div>
      <span class="badge">${escapeHtml(course.gradeLevel)} · ${escapeHtml(isAm ? course.subjectAm : course.subject)}</span>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(desc)}</p>
    </div>
    <div style="text-align:right;font-size:12px;white-space:nowrap;">
      <strong style="color:#FBBF24;font-size:14px;">Birhan Tutors</strong><br/>
      ብርሃን ቱተርስ<br/>
      0948039021
    </div>
  </div>

  <h2>${isAm ? 'ቁልፍ ነጥቦች' : 'Key Summary Points'}</h2>
  <ul>${points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}</ul>

  ${
    course.keyFormulas.length > 0
      ? `<h2>${isAm ? 'ቁልፍ ቀመሮች እና ሕጎች' : 'Key Formulas & Rules'}</h2>
         <div class="formulas">${course.keyFormulas.map((f) => `<span class="formula-chip">${escapeHtml(f)}</span>`).join('')}</div>`
      : ''
  }

  <h2>${isAm ? 'የትምህርት ማስታወሻዎች' : 'Lesson Notes'}</h2>
  ${lessonsHtml}

  <h2>${isAm ? 'የልምምድ ጥያቄዎች እና መፍትሔዎች' : 'Practice Exercises & Worked Solutions'}</h2>
  ${practiceHtml}

  <footer>
    Birhan Tutors (ብርሃን ቱተርስ) · Education for a Better Future · Jemo, Addis Ababa · Tel / Telegram: 0948039021
  </footer>
</body>
</html>`;
}

export function printCourseNotesPdf(course: OnlineCourse, lang: Language): void {
  const html = buildCourseNotesHtml(course, lang);
  printHtmlViaHiddenIframe(html);
}

export function downloadCourseNotesFile(course: OnlineCourse, lang: Language): void {
  const html = buildCourseNotesHtml(course, lang);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Birhan-Tutors-${course.gradeLevel.replace(/\s+/g, '')}-${course.subject.replace(/[^a-zA-Z0-9]+/g, '-')}-Notes.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function printCompletionCertificate(params: {
  studentName: string;
  course: OnlineCourse;
  bestQuizScore: number;
  lang: Language;
}): void {
  const { studentName, course, bestQuizScore, lang } = params;
  const isAm = lang === 'am';
  const today = new Date().toLocaleDateString(isAm ? 'am-ET' : 'en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Birhan Tutors Certificate — ${escapeHtml(studentName)}</title>
  <style>
    @page { size: landscape; margin: 0; }
    body { margin: 0; padding: 36px; font-family: "Georgia", "Noto Sans Ethiopic", serif; background: #F8FAFC; }
    .cert { border: 12px solid #0F172A; outline: 4px solid #F59E0B; outline-offset: -20px; background: #FFFFFF; padding: 52px 64px; text-align: center; min-height: 540px; display: flex; flex-direction: column; justify-content: space-between; }
    .brand { color: #1E3A8A; font-family: "Segoe UI", Arial, sans-serif; font-weight: 800; font-size: 20px; letter-spacing: 0.06em; text-transform: uppercase; }
    .title { color: #0F172A; font-size: 38px; margin: 12px 0 6px; letter-spacing: 0.03em; }
    .sub { color: #B45309; font-family: "Segoe UI", Arial, sans-serif; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.14em; }
    .student { font-size: 34px; color: #1E3A8A; border-bottom: 3px solid #F59E0B; display: inline-block; padding: 0 28px 6px; margin: 16px 0; }
    .desc { font-family: "Segoe UI", Arial, sans-serif; font-size: 16px; color: #334155; max-width: 640px; margin: 0 auto; line-height: 1.6; }
    .meta { display: flex; justify-content: space-around; margin-top: 32px; font-family: "Segoe UI", Arial, sans-serif; font-size: 13px; color: #0F172A; }
    .sig { border-top: 1px solid #94A3B8; padding-top: 8px; min-width: 180px; }
  </style>
</head>
<body>
  <div class="cert">
    <div>
      <div class="brand">Birhan Tutors · ብርሃን ቱተርስ</div>
      <div class="sub">${isAm ? 'የትምህርት ማጠናቀቂያ ምስክር ወረቀት' : 'Certificate of Course Completion'}</div>
      <div class="title">${isAm ? 'እንኳን ደስ አለዎት!' : 'Certificate of Achievement'}</div>
    </div>
    <div>
      <p class="desc">${isAm ? 'ይህ የምስክር ወረቀት የተሰጠው ለ' : 'This certifies that'}</p>
      <div class="student">${escapeHtml(studentName)}</div>
      <p class="desc">
        ${isAm ? 'የሚከተለውን የኦንላይን ኮርስ በተሳካ ሁኔታ ስላጠናቀቁ ነው፡' : 'has successfully completed the Birhan Tutors Online Learning course:'}<br/>
        <strong>${escapeHtml(isAm ? course.titleAm : course.titleEn)} (${escapeHtml(course.gradeLevel)})</strong>
        ${bestQuizScore > 0 ? `<br/>${isAm ? 'ከፍተኛ የፈተና ውጤት' : 'Best Quiz Score'}: <strong>${Math.round(bestQuizScore)}%</strong>` : ''}
      </p>
    </div>
    <div class="meta">
      <div class="sig"><strong>Endalamaw Yemataw</strong><br/>Coordinator, Birhan Tutors</div>
      <div class="sig"><strong>${escapeHtml(today)}</strong><br/>${isAm ? 'ቀን' : 'Date Issued'}</div>
      <div class="sig"><strong>Jemo, Addis Ababa</strong><br/>Tel: 0948039021</div>
    </div>
  </div>
</body>
</html>`;
  printHtmlViaHiddenIframe(html);
}
