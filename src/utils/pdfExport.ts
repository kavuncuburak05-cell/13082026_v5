import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export async function setupFont(doc: jsPDF) {
  const [{ RobotoRegular }, { RobotoBold }] = await Promise.all([
    import('./fonts/RobotoRegular'),
    import('./fonts/RobotoBold'),
  ]);
  doc.addFileToVFS('Roboto-Regular.ttf', RobotoRegular);
  doc.addFileToVFS('Roboto-Bold.ttf', RobotoBold);
  (doc as any).addFont('Roboto-Regular.ttf', 'Roboto', 'normal', 'Identity-H');
  (doc as any).addFont('Roboto-Bold.ttf', 'Roboto', 'bold', 'Identity-H');
  doc.setFont('Roboto', 'normal');
}


function drawRoundedRect(doc: jsPDF, x: number, y: number, w: number, h: number, r: number, fillColor: [number, number, number]) {
  doc.setFillColor(...fillColor);
  doc.roundedRect(x, y, w, h, r, r, 'F');
}

function drawProgressBar(doc: jsPDF, x: number, y: number, w: number, h: number, value: number, color: [number, number, number]) {
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(x, y, w, h, h / 2, h / 2, 'F');
  const fillW = Math.max((value / 100) * w, h);
  doc.setFillColor(...color);
  doc.roundedRect(x, y, fillW, h, h / 2, h / 2, 'F');
}

function getScoreColor(score: number): [number, number, number] {
  if (score >= 91) return [5, 150, 105];
  if (score >= 76) return [16, 185, 129];
  if (score >= 51) return [245, 158, 11];
  return [239, 68, 68];
}

function checkPage(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > 280) {
    doc.addPage();
    return 20;
  }
  return y;
}

interface SessionData {
  id: string;
  assignment_title: string;
  agent_name: string;
  user_name: string;
  completed_at: string;
  duration: string;
  message_count: number;
  quality_score: any;
  objections: { user_name: string; reason: string; status: string; note: string }[];
  showCriteriaDetail?: boolean;
}

export async function exportSessionPDF(data: SessionData, tr: boolean) {
  const doc = new jsPDF();
  await setupFont(doc);
  let y = 15;

  const qs = data.quality_score;
  const qScore = qs?.qualityScore ?? 0;

  // Header bar
  drawRoundedRect(doc, 0, 0, 210, 40, 0, [15, 23, 42]);
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text(tr ? 'SaiPlay Kalite Raporu' : 'SaiPlay Quality Report', 14, 18);
  doc.setFont('Roboto', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(new Date().toLocaleString(tr ? 'tr-TR' : 'en-US'), 14, 26);
  doc.text(`ID: ${data.id.slice(0, 8)}`, 14, 32);

  // Score badge in header
  if (qs && qScore > 0) {
    const scoreColor = getScoreColor(qScore);
    drawRoundedRect(doc, 155, 8, 42, 26, 4, scoreColor);
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(255, 255, 255);
    doc.text(`${qScore}`, 176, 22, { align: 'center' });
    doc.setFontSize(8);
    doc.text('/100', 176, 29, { align: 'center' });
  }

  y = 50;

  // Session info cards
  drawRoundedRect(doc, 14, y, 88, 36, 3, [248, 250, 252]);
  drawRoundedRect(doc, 108, y, 88, 36, 3, [248, 250, 252]);

  doc.setFont('Roboto', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(tr ? 'GÖREV' : 'TASK', 18, y + 8);
  doc.text(tr ? 'ASİSTAN' : 'AGENT', 18, y + 20);
  doc.text(tr ? 'KULLANICI' : 'USER', 112, y + 8);
  doc.text(tr ? 'TARİH' : 'DATE', 112, y + 20);

  doc.setFont('Roboto', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  const taskText = doc.splitTextToSize(data.assignment_title || '-', 78);
  doc.text(taskText[0] || '-', 18, y + 13);
  doc.text(data.agent_name, 18, y + 25);
  doc.text(data.user_name, 112, y + 13);
  doc.setFont('Roboto', 'normal');
  doc.text(data.completed_at, 112, y + 25);

  // Duration & messages
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(tr ? 'SÜRE' : 'DURATION', 18, y + 31);
  doc.text(tr ? 'MESAJ' : 'MESSAGES', 112, y + 31);
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(data.duration, 50, y + 31);
  doc.text(String(data.message_count), 142, y + 31);

  y += 44;

  if (qs) {
    // Summary section
    if (qs.summary) {
      y = checkPage(doc, y, 20);
      doc.setFont('Roboto', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(tr ? 'AI Özeti' : 'AI Summary', 14, y);
      y += 5;
      doc.setFont('Roboto', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105);
      const summaryLines = doc.splitTextToSize(qs.summary, 182);
      doc.text(summaryLines, 14, y);
      y += summaryLines.length * 4.2 + 6;
    }

    // Response Quality visual bars
    if (data.showCriteriaDetail !== false && qs.responseQuality) {
      y = checkPage(doc, y, 40);
      doc.setFont('Roboto', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(tr ? 'İletişim Kalitesi' : 'Communication Quality', 14, y);
      y += 8;

      const rq = qs.responseQuality;
      const metrics = [
        { label: tr ? 'Açıklık' : 'Clarity', value: rq.clarity, color: [14, 165, 233] as [number, number, number] },
        { label: tr ? 'Profesyonellik' : 'Professionalism', value: rq.professionalism, color: [139, 92, 246] as [number, number, number] },
        { label: tr ? 'Yardımcılık' : 'Helpfulness', value: rq.helpfulness, color: [16, 185, 129] as [number, number, number] },
        { label: tr ? 'Verimlilik' : 'Efficiency', value: rq.efficiency, color: [245, 158, 11] as [number, number, number] },
      ];

      metrics.forEach(m => {
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(m.label, 14, y + 3);
        drawProgressBar(doc, 55, y, 110, 4, m.value || 0, m.color);
        doc.setFont('Roboto', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text(`${m.value || 0}%`, 170, y + 3);
        y += 8;
      });
      y += 4;
    }

    // Criteria evaluation
    if (qs.criteriaEvaluation?.criteria && qs.criteriaEvaluation.criteria.length > 0) {
      y = checkPage(doc, y, 20);
      doc.setFont('Roboto', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(tr ? 'Kriter Bazlı Değerlendirme' : 'Criteria-Based Evaluation', 14, y);
      y += 2;

      if (qs.criteriaEvaluation.totalScore !== undefined) {
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(`${tr ? 'Toplam' : 'Total'}: ${qs.criteriaEvaluation.totalScore}/${qs.criteriaEvaluation.totalMaxScore}`, 14, y + 4);
        y += 4;
      }
      y += 4;

      const criteriaBody = qs.criteriaEvaluation.criteria.map((c: any, idx: number) => [
        `${idx + 1}`,
        c.name,
        `${c.score}/${c.maxScore || 100}`,
        `${c.maxScore ? Math.round((c.score / c.maxScore) * 100) : c.score}%`,
        c.feedback || '-',
      ]);

      autoTable(doc, {
        startY: y,
        head: [['#', tr ? 'Kriter' : 'Criterion', tr ? 'Puan' : 'Score', '%', tr ? 'Geri Bildirim' : 'Feedback']],
        body: criteriaBody,
        styles: { fontSize: 8, cellPadding: 3, font: 'Roboto' },
        headStyles: { fillColor: [15, 23, 42], font: 'Roboto', fontStyle: 'bold' },
        columnStyles: {
          0: { cellWidth: 8 },
          1: { cellWidth: 38 },
          2: { cellWidth: 18 },
          3: { cellWidth: 12 },
          4: { cellWidth: 'auto' },
        },
        theme: 'grid',
        margin: { left: 14, right: 14 },
      });
      y = (doc as any).lastAutoTable.finalY + 8;

      // Detailed per-criterion evaluation
      qs.criteriaEvaluation.criteria.forEach((c: any, idx: number) => {
        y = checkPage(doc, y, 25);

        const critScore = c.maxScore ? Math.round((c.score / c.maxScore) * 100) : c.score;
        const critColor = getScoreColor(critScore);

        // Criterion header with colored left bar
        doc.setFillColor(...critColor);
        doc.rect(14, y - 1, 2, 6, 'F');
        doc.setFont('Roboto', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        doc.text(`${idx + 1}. ${c.name}`, 19, y + 3);
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...critColor);
        doc.text(`${c.score}/${c.maxScore || 100}`, 180, y + 3);
        y += 8;

        if (c.feedback) {
          y = checkPage(doc, y, 10);
          doc.setFont('Roboto', 'normal');
          doc.setFontSize(8);
          doc.setTextColor(30, 41, 59);
          const fbLines = doc.splitTextToSize(c.feedback, 170);
          doc.text(fbLines, 20, y);
          y += fbLines.length * 3.8 + 2;
        }

        if (c.observations && c.observations.length > 0) {
          y = checkPage(doc, y, 8);
          doc.setFont('Roboto', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(71, 85, 105);
          doc.text(tr ? 'Gözlemler:' : 'Observations:', 20, y);
          y += 4;
          doc.setFontSize(8);
          doc.setFont('Roboto', 'normal');
          doc.setTextColor(71, 85, 105);
          c.observations.forEach((obs: string, j: number) => {
            y = checkPage(doc, y, 10);
            const obsLines = doc.splitTextToSize(`\u2022 ${obs}`, 166);
            doc.text(obsLines, 22, y);
            y += obsLines.length * 3.8 + 1;
            const ev = c.transcriptEvidence?.[j];
            if (ev) {
              y = checkPage(doc, y, 8);
              doc.setFontSize(7);
              doc.setTextColor(146, 64, 14);
              const evLines = doc.splitTextToSize(`"${ev}"`, 156);
              doc.text(evLines, 26, y);
              y += evLines.length * 3 + 2;
              doc.setFontSize(8);
              doc.setTextColor(71, 85, 105);
            }
          });
        }

        if (c.evaluation) {
          y = checkPage(doc, y, 12);
          doc.setFont('Roboto', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(51, 65, 85);
          doc.text(tr ? 'Değerlendirme:' : 'Evaluation:', 20, y);
          y += 4;
          doc.setFont('Roboto', 'normal');
          doc.setFontSize(8);
          doc.setTextColor(51, 65, 85);
          const evalLines = doc.splitTextToSize(c.evaluation, 170);
          doc.text(evalLines, 22, y);
          y += evalLines.length * 3.8 + 3;
        }

        const recs = c.recommendations as string[] | undefined;
        if (recs && recs.length > 0) {
          y = checkPage(doc, y, 12);
          doc.setFont('Roboto', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(13, 148, 136);
          doc.text(tr ? 'Öneriler:' : 'Recommendations:', 20, y);
          y += 4;
          doc.setFont('Roboto', 'normal');
          doc.setTextColor(71, 85, 105);
          recs.forEach((rec: string) => {
            y = checkPage(doc, y, 8);
            const recLines = doc.splitTextToSize(`\u25B8 ${rec}`, 160);
            doc.text(recLines, 24, y);
            y += recLines.length * 3.5 + 1.5;
          });
        }
        y += 5;
      });

      // Strengths
      if (qs.criteriaEvaluation.strengths && qs.criteriaEvaluation.strengths.length > 0) {
        y = checkPage(doc, y, 15);
        drawRoundedRect(doc, 14, y - 2, 182, 6, 2, [236, 253, 245]);
        doc.setFont('Roboto', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(16, 185, 129);
        doc.text(tr ? 'Güçlü Yönler' : 'Strengths', 18, y + 2);
        y += 8;
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        qs.criteriaEvaluation.strengths.forEach((s: string) => {
          y = checkPage(doc, y, 8);
          const lines = doc.splitTextToSize(`\u2713 ${s}`, 172);
          doc.text(lines, 18, y);
          y += lines.length * 3.8 + 1.5;
        });
        y += 4;
      }

      // Gaps
      if (qs.criteriaEvaluation.gaps && qs.criteriaEvaluation.gaps.length > 0) {
        y = checkPage(doc, y, 15);
        drawRoundedRect(doc, 14, y - 2, 182, 6, 2, [254, 242, 242]);
        doc.setFont('Roboto', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(239, 68, 68);
        doc.text(tr ? 'Gelişim Alanları' : 'Areas for Improvement', 18, y + 2);
        y += 8;
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        qs.criteriaEvaluation.gaps.forEach((g: string) => {
          y = checkPage(doc, y, 8);
          const lines = doc.splitTextToSize(`\u2717 ${g}`, 172);
          doc.text(lines, 18, y);
          y += lines.length * 3.8 + 1.5;
        });
        y += 4;
      }
    }
  }

  // Objections
  if (data.objections.length > 0) {
    y = checkPage(doc, y, 20);
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(tr ? 'İtirazlar' : 'Objections', 14, y);
    y += 6;

    const objBody = data.objections.map(o => [o.user_name, o.reason, o.status, o.note]);
    autoTable(doc, {
      startY: y,
      head: [[tr ? 'Kullanıcı' : 'User', tr ? 'Neden' : 'Reason', tr ? 'Durum' : 'Status', tr ? 'Yanıt' : 'Response']],
      body: objBody,
      styles: { fontSize: 8, font: 'Roboto' },
      headStyles: { fillColor: [245, 158, 11], font: 'Roboto', fontStyle: 'bold' },
      theme: 'grid',
      margin: { left: 14, right: 14 },
    });
  }

  // Footer on each page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('Roboto', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(`SaiPlay - ${tr ? 'Sayfa' : 'Page'} ${i}/${pageCount}`, 105, 290, { align: 'center' });
  }

  doc.save(`saiplay-kalite-raporu-${data.id.slice(0, 8)}.pdf`);
}

interface ListExportRow {
  task: string;
  agent: string;
  user: string;
  date: string;
  duration: number;
  messages: number;
  score: number | null;
  criteriaEvaluation?: {
    overallCompliance?: number;
    totalScore?: number;
    totalMaxScore?: number;
    criteria?: {
      name: string;
      score: number;
      maxScore?: number;
      feedback?: string;
      observations?: string[];
      evaluation?: string;
      transcriptEvidence?: (string | null)[];
      recommendations?: string[];
    }[];
    strengths?: string[];
    gaps?: string[];
  } | null;
}

export async function exportListPDF(rows: ListExportRow[], tr: boolean) {
  const doc = new jsPDF({ orientation: 'landscape' });
  await setupFont(doc);

  // Header
  drawRoundedRect(doc, 0, 0, 297, 28, 0, [15, 23, 42]);
  doc.setFont('Roboto', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text(tr ? 'SaiPlay Oturum Sonuçları' : 'SaiPlay Session Results', 14, 14);
  doc.setFont('Roboto', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(`${new Date().toLocaleString(tr ? 'tr-TR' : 'en-US')} - ${rows.length} ${tr ? 'kayıt' : 'records'}`, 14, 22);

  // Stats summary
  const avgScore = rows.filter(r => r.score !== null).reduce((s, r) => s + (r.score || 0), 0) / (rows.filter(r => r.score !== null).length || 1);
  const totalDuration = rows.reduce((s, r) => s + r.duration, 0);
  const avgMessages = Math.round(rows.reduce((s, r) => s + r.messages, 0) / rows.length);

  const y = 35;
  const statCards = [
    { label: tr ? 'Toplam Oturum' : 'Total Sessions', value: String(rows.length) },
    { label: tr ? 'Ort. Skor' : 'Avg Score', value: `${Math.round(avgScore)}/100` },
    { label: tr ? 'Toplam Süre' : 'Total Duration', value: `${Math.floor(totalDuration / 60)}dk` },
    { label: tr ? 'Ort. Mesaj' : 'Avg Messages', value: String(avgMessages) },
  ];

  const cardW = 60;
  statCards.forEach((card, i) => {
    const cx = 14 + i * (cardW + 8);
    drawRoundedRect(doc, cx, y, cardW, 16, 3, [248, 250, 252]);
    doc.setFont('Roboto', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, cx + 4, y + 5);
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(card.value, cx + 4, y + 12);
  });

  // Table
  const tableBody = rows.map(r => [
    r.task,
    r.agent,
    r.user,
    r.date,
    `${Math.floor(r.duration / 60)}:${String(r.duration % 60).padStart(2, '0')}`,
    String(r.messages),
    r.score !== null ? String(r.score) : '-',
  ]);

  autoTable(doc, {
    startY: y + 22,
    head: [[
      tr ? 'Görev' : 'Task',
      tr ? 'Asistan' : 'Agent',
      tr ? 'Kullanıcı' : 'User',
      tr ? 'Tarih' : 'Date',
      tr ? 'Süre' : 'Duration',
      tr ? 'Mesaj' : 'Messages',
      tr ? 'Skor' : 'Score',
    ]],
    body: tableBody,
    styles: { fontSize: 7, cellPadding: 2.5, font: 'Roboto' },
    headStyles: { fillColor: [15, 23, 42], font: 'Roboto', fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 55 },
      1: { cellWidth: 45 },
      2: { cellWidth: 35 },
      3: { cellWidth: 42 },
      4: { cellWidth: 18 },
      5: { cellWidth: 15 },
      6: { cellWidth: 15 },
    },
    theme: 'grid',
    margin: { left: 14, right: 14 },
    didParseCell: (data: any) => {
      if (data.section === 'body' && data.column.index === 6) {
        const val = parseInt(data.cell.raw as string);
        if (!isNaN(val)) {
          if (val >= 91) data.cell.styles.textColor = [5, 150, 105];
          else if (val >= 76) data.cell.styles.textColor = [16, 185, 129];
          else if (val >= 51) data.cell.styles.textColor = [245, 158, 11];
          else data.cell.styles.textColor = [239, 68, 68];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  const sessionsWithCriteria = rows.filter(r => r.criteriaEvaluation?.criteria?.length);
  if (sessionsWithCriteria.length > 0) {
    doc.addPage('a4', 'portrait');
    let cy = 15;

    drawRoundedRect(doc, 0, 0, 210, 24, 0, [15, 23, 42]);
    doc.setFont('Roboto', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text(tr ? 'Kriter Bazlı Detay Raporu' : 'Criteria-Based Detail Report', 14, 16);
    cy = 32;

    for (const row of sessionsWithCriteria) {
      const criteria = row.criteriaEvaluation!.criteria!;
      cy = checkPage(doc, cy, 30);

      drawRoundedRect(doc, 14, cy - 2, 182, 12, 2, [241, 245, 249]);
      doc.setFont('Roboto', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(`${row.user} - ${row.task}`, 18, cy + 4);
      doc.setFont('Roboto', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(`${row.date}  |  ${tr ? 'Skor' : 'Score'}: ${row.score ?? '-'}`, 18, cy + 9);
      cy += 16;

      const criteriaBody = criteria.map((c, idx) => [
        `${idx + 1}`,
        c.name,
        `${c.score}/${c.maxScore || 100}`,
        `${c.maxScore ? Math.round((c.score / c.maxScore) * 100) : c.score}%`,
        c.feedback || '-',
      ]);

      autoTable(doc, {
        startY: cy,
        head: [['#', tr ? 'Kriter' : 'Criterion', tr ? 'Puan' : 'Score', '%', tr ? 'Geri Bildirim' : 'Feedback']],
        body: criteriaBody,
        styles: { fontSize: 7, cellPadding: 2, font: 'Roboto' },
        headStyles: { fillColor: [51, 65, 85], font: 'Roboto', fontStyle: 'bold' },
        columnStyles: {
          0: { cellWidth: 8 },
          1: { cellWidth: 34 },
          2: { cellWidth: 16 },
          3: { cellWidth: 12 },
          4: { cellWidth: 'auto' },
        },
        theme: 'grid',
        margin: { left: 14, right: 14 },
        didParseCell: (data: any) => {
          if (data.section === 'body' && data.column.index === 3) {
            const val = parseInt(data.cell.raw as string);
            if (!isNaN(val)) {
              if (val >= 91) data.cell.styles.textColor = [5, 150, 105];
              else if (val >= 76) data.cell.styles.textColor = [16, 185, 129];
              else if (val >= 51) data.cell.styles.textColor = [245, 158, 11];
              else data.cell.styles.textColor = [239, 68, 68];
              data.cell.styles.fontStyle = 'bold';
            }
          }
        },
      });
      cy = (doc as any).lastAutoTable.finalY + 4;

      criteria.forEach((c, idx) => {
        cy = checkPage(doc, cy, 16);

        const critPct = c.maxScore ? Math.round((c.score / c.maxScore) * 100) : c.score;
        const critColor = getScoreColor(critPct);

        doc.setFillColor(...critColor);
        doc.rect(16, cy, 1.5, 5, 'F');
        doc.setFont('Roboto', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text(`${idx + 1}. ${c.name}`, 20, cy + 3);
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(...critColor);
        doc.text(`${c.score}/${c.maxScore || 100}`, 180, cy + 3);
        cy += 7;

        if (c.feedback) {
          cy = checkPage(doc, cy, 8);
          doc.setFont('Roboto', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(30, 41, 59);
          const fbLines = doc.splitTextToSize(c.feedback, 162);
          doc.text(fbLines, 22, cy);
          cy += fbLines.length * 3.2 + 1.5;
        }

        if (c.observations && c.observations.length > 0) {
          doc.setFont('Roboto', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(71, 85, 105);
          c.observations.forEach((obs, j) => {
            cy = checkPage(doc, cy, 8);
            const obsLines = doc.splitTextToSize(`\u2022 ${obs}`, 160);
            doc.text(obsLines, 22, cy);
            cy += obsLines.length * 3.2 + 1;
            const ev = c.transcriptEvidence?.[j];
            if (ev) {
              cy = checkPage(doc, cy, 6);
              doc.setFontSize(6.5);
              doc.setTextColor(146, 64, 14);
              const evLines = doc.splitTextToSize(`"${ev}"`, 152);
              doc.text(evLines, 26, cy);
              cy += evLines.length * 2.8 + 1.5;
              doc.setFontSize(7);
              doc.setTextColor(71, 85, 105);
            }
          });
        }

        if (c.evaluation) {
          cy = checkPage(doc, cy, 8);
          doc.setFont('Roboto', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(51, 65, 85);
          const evalLines = doc.splitTextToSize(c.evaluation, 164);
          doc.text(evalLines, 22, cy);
          cy += evalLines.length * 3.2 + 2;
        }

        if (c.recommendations && c.recommendations.length > 0) {
          cy = checkPage(doc, cy, 8);
          doc.setFont('Roboto', 'bold');
          doc.setFontSize(7);
          doc.setTextColor(13, 148, 136);
          doc.text(tr ? 'Öneriler:' : 'Recommendations:', 22, cy);
          cy += 3.5;
          doc.setFont('Roboto', 'normal');
          doc.setTextColor(71, 85, 105);
          c.recommendations.forEach((rec) => {
            cy = checkPage(doc, cy, 6);
            const recLines = doc.splitTextToSize(`\u25B8 ${rec}`, 156);
            doc.text(recLines, 26, cy);
            cy += recLines.length * 3 + 1.5;
          });
        }
        cy += 3;
      });

      if (row.criteriaEvaluation!.strengths?.length) {
        cy = checkPage(doc, cy, 12);
        doc.setFont('Roboto', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(16, 185, 129);
        doc.text(tr ? 'Güçlü Yönler' : 'Strengths', 16, cy);
        cy += 4;
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(71, 85, 105);
        row.criteriaEvaluation!.strengths!.forEach(s => {
          cy = checkPage(doc, cy, 6);
          const lines = doc.splitTextToSize(`\u2713 ${s}`, 168);
          doc.text(lines, 18, cy);
          cy += lines.length * 3.2 + 1;
        });
        cy += 3;
      }

      if (row.criteriaEvaluation!.gaps?.length) {
        cy = checkPage(doc, cy, 12);
        doc.setFont('Roboto', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(239, 68, 68);
        doc.text(tr ? 'Gelişim Alanları' : 'Areas for Improvement', 16, cy);
        cy += 4;
        doc.setFont('Roboto', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(71, 85, 105);
        row.criteriaEvaluation!.gaps!.forEach(g => {
          cy = checkPage(doc, cy, 6);
          const lines = doc.splitTextToSize(`\u2717 ${g}`, 168);
          doc.text(lines, 18, cy);
          cy += lines.length * 3.2 + 1;
        });
        cy += 3;
      }

      cy += 8;
    }
  }

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('Roboto', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(`SaiPlay - ${tr ? 'Sayfa' : 'Page'} ${i}/${pageCount}`, 148, 200, { align: 'center' });
  }

  doc.save(`saiplay-sonuclar-${Date.now()}.pdf`);
}
