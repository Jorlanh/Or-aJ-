import { jsPDF } from 'jspdf';
import { Proposal } from '../types/orcaja';
import { formatBRL, formatDateBR, formatProposalNumber, getPublicProposalUrl } from './formatters';

async function loadImageAsDataUrl(src: string): Promise<{ dataUrl: string; width: number; height: number } | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Falha ao carregar logo'));
      img.src = src;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    return {
      dataUrl: canvas.toDataURL('image/png'),
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
  } catch {
    return null;
  }
}

export async function exportProposalToPDF(proposal: Proposal): Promise<void> {
  if (!proposal || !Array.isArray(proposal.items) || proposal.items.length === 0) {
    throw new Error('Documento não gerado');
  }
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  // Logo (preserving exact aspect ratio)
  const logo = await loadImageAsDataUrl('/assets/aistudio/orcaja_logo_96d358e0.png');
  if (logo && logo.width > 0 && logo.height > 0) {
    const targetH = 12;
    const targetW = (logo.width / logo.height) * targetH;
    doc.addImage(logo.dataUrl, 'PNG', margin, y, targetW, targetH);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(11, 77, 104);
    doc.text('OrçaJá', margin, y + 8);
  }

  // Proposal header right
  const propLabel = formatProposalNumber(proposal.number, proposal.version);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(0, 53, 74);
  doc.text(`ORÇAMENTO ${propLabel}`, pageWidth - margin, y + 5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Status: ${proposal.status}`, pageWidth - margin, y + 10.5, { align: 'right' });

  y += 18;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Provider & Client two-column block
  const colWidth = contentWidth / 2 - 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('PRESTADOR', margin, y);
  doc.text('CLIENTE', margin + colWidth + 8, y);

  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(11, 28, 48);
  doc.text(proposal.providerName, margin, y);
  doc.text(proposal.clientName, margin + colWidth + 8, y);

  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(65, 72, 77);
  const providerMeta = [proposal.providerSpecialty, proposal.providerPhone, proposal.providerCity]
    .filter(Boolean)
    .join(' · ');
  const clientMeta = [proposal.clientContact, proposal.clientNeighborhood].filter(Boolean).join(' · ');
  const providerLines = doc.splitTextToSize(providerMeta || 'Prestador autônomo', colWidth);
  const clientLines = doc.splitTextToSize(clientMeta || 'Cliente residencial', colWidth);
  doc.text(providerLines, margin, y);
  doc.text(clientLines, margin + colWidth + 8, y);

  y += Math.max(providerLines.length, clientLines.length) * 4.5 + 4;

  // Title & Dates bar
  doc.setFillColor(244, 246, 249);
  doc.roundedRect(margin, y, contentWidth, 16, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(0, 53, 74);
  doc.text(proposal.title, margin + 4, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(65, 72, 77);
  doc.text(
    `Emissão: ${formatDateBR(proposal.issueDate)}   |   Validade: ${formatDateBR(proposal.validUntil)} (${proposal.validityDays} dias)`,
    margin + 4,
    y + 12.2
  );
  y += 22;

  // Items table header
  doc.setFillColor(11, 77, 104);
  doc.rect(margin, y, contentWidth, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text('DESCRIÇÃO', margin + 3, y + 5.5);
  doc.text('QTD', margin + 108, y + 5.5, { align: 'right' });
  doc.text('UNID.', margin + 123, y + 5.5);
  doc.text('UNITÁRIO', margin + 152, y + 5.5, { align: 'right' });
  doc.text('TOTAL', pageWidth - margin - 3, y + 5.5, { align: 'right' });
  y += 10;

  // Items rows
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  proposal.items.forEach((item, index) => {
    const descLines = doc.splitTextToSize(item.description, 94);
    const rowHeight = Math.max(8, descLines.length * 4.8 + 3);

    if (y + rowHeight > 265) {
      doc.addPage();
      y = 18;
    }

    if (index % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 1, contentWidth, rowHeight, 'F');
    }

    doc.setTextColor(11, 28, 48);
    doc.text(descLines, margin + 3, y + 4);
    doc.text(String(item.quantity), margin + 108, y + 4, { align: 'right' });
    doc.setTextColor(100, 116, 139);
    doc.text(item.unit, margin + 123, y + 4);
    doc.setTextColor(11, 28, 48);
    doc.text(formatBRL(item.unitPrice), margin + 152, y + 4, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(formatBRL(item.total), pageWidth - margin - 3, y + 4, { align: 'right' });
    doc.setFont('helvetica', 'normal');

    y += rowHeight;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y - 1, pageWidth - margin, y - 1);
  });

  y += 6;
  if (y > 235) {
    doc.addPage();
    y = 18;
  }

  // Summary Box
  const summaryW = 76;
  const summaryX = pageWidth - margin - summaryW;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(65, 72, 77);
  doc.text('Subtotal:', summaryX, y);
  doc.text(formatBRL(proposal.subtotal), pageWidth - margin, y, { align: 'right' });
  y += 6;

  if (proposal.discountAmount > 0) {
    const discLabel =
      proposal.discountType === 'percent'
        ? `Desconto (${proposal.discountValue}%):`
        : 'Desconto:';
    doc.setTextColor(16, 185, 129);
    doc.text(discLabel, summaryX, y);
    doc.text(`- ${formatBRL(proposal.discountAmount)}`, pageWidth - margin, y, { align: 'right' });
    y += 6;
  }

  doc.setDrawColor(11, 77, 104);
  doc.line(summaryX, y, pageWidth - margin, y);
  y += 6.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(0, 53, 74);
  doc.text('TOTAL:', summaryX, y);
  doc.text(formatBRL(proposal.total), pageWidth - margin, y, { align: 'right' });

  y += 12;

  // Payment & Notes
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(11, 28, 48);
  doc.text('Condições de pagamento:', margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(65, 72, 77);
  const payLines = doc.splitTextToSize(proposal.paymentCondition, contentWidth);
  y += 5;
  doc.text(payLines, margin, y);
  y += payLines.length * 4.5 + 4;

  if (proposal.notes) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(11, 28, 48);
    doc.text('Observações:', margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(65, 72, 77);
    const noteLines = doc.splitTextToSize(proposal.notes, contentWidth);
    doc.text(noteLines, margin, y);
    y += noteLines.length * 4.5 + 4;
  }

  // Public Link Footer
  const publicUrl = getPublicProposalUrl(proposal.id);
  y += 6;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Proposta digital gerada pelo OrçaJá · Link para visualização e aprovação: ${publicUrl}`, margin, y);

  const safeNum = String(proposal.number).padStart(4, '0');
  doc.save(`Orcamento_${safeNum}_OrcaJa.pdf`);
}
