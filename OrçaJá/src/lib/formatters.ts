import { Proposal } from '../types/orcaja';

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatProposalNumber(num: number, version = 1): string {
  const padded = String(Math.max(1, Math.floor(num))).padStart(4, '0');
  return version > 1 ? `#${padded} v${version}` : `#${padded}`;
}

export function toISODate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return toISODate(dt);
}

export function formatDateBR(isoOrTimestamp: string): string {
  if (!isoOrTimestamp) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrTimestamp)) {
    const [y, m, d] = isoOrTimestamp.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(isoOrTimestamp);
  if (Number.isNaN(dt.getTime())) return isoOrTimestamp;
  return dt.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatDateTimeBR(iso: string): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function daysBetweenISO(startISO: string, endISO: string): number {
  const s = new Date(startISO);
  const e = new Date(endISO);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 0;
  return Math.max(0, Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)));
}

export function isProposalPastValidUntil(validUntilISO: string, todayISO = toISODate()): boolean {
  if (!validUntilISO) return false;
  return validUntilISO < todayISO;
}

export function getUserInitials(name?: string | null, email?: string | null): string {
  const source = (name || '').trim() || (email || '').split('@')[0] || 'OJ';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function sanitizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message?: string): string {
  const clean = sanitizePhoneDigits(phone);
  const base = clean ? `https://wa.me/${clean}` : 'https://wa.me/';
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function getPublicProposalUrl(proposalId: string): string {
  if (typeof window === 'undefined') return `/p/${proposalId}`;
  return `${window.location.origin}/p/${proposalId}`;
}

export function buildProposalWhatsAppMessage(proposal: Proposal): string {
  const numLabel = formatProposalNumber(proposal.number, proposal.version);
  const lines = [
    `Olá, ${proposal.clientName}! Tudo bem?`,
    `Segue o orçamento *${numLabel}* (${proposal.title}):`,
    '',
    ...proposal.items.map(
      (item) =>
        `• ${item.description} (${item.quantity} ${item.unit}): ${formatBRL(item.total)}`
    ),
    '',
  ];

  if (proposal.discountAmount > 0) {
    lines.push(`Subtotal: ${formatBRL(proposal.subtotal)}`);
    lines.push(`Desconto: -${formatBRL(proposal.discountAmount)}`);
  }

  lines.push(`*Total: ${formatBRL(proposal.total)}*`);
  lines.push(`Condição de pagamento: ${proposal.paymentCondition}`);
  lines.push(`Validade da proposta: ${formatDateBR(proposal.validUntil)}`);
  lines.push('');
  lines.push(`Acesse e responda diretamente pelo link: ${getPublicProposalUrl(proposal.id)}`);
  lines.push('');
  lines.push(`Atenciosamente, ${proposal.providerName}`);

  return lines.join('\n');
}

export function generateId(prefix = ''): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return prefix ? `${prefix}_${time}${rand}` : `${time}${rand}`;
}

export function formatSaveErrorMessage(
  err: unknown,
  fallback = 'Não foi possível salvar os dados. Verifique sua conexão e tente novamente.'
): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (!raw) return fallback;

  let innerMsg = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.error === 'string') {
      innerMsg = parsed.error;
    }
  } catch {
    // plain message
  }

  const lower = innerMsg.toLowerCase();
  if (
    lower.includes('offline') ||
    lower.includes('unavailable') ||
    lower.includes('network') ||
    lower.includes('failed to get document') ||
    lower.includes('deadline-exceeded')
  ) {
    return 'Sem conexão com o servidor no momento. Seus dados foram preservados; tente novamente.';
  }
  if (lower.includes('permission') || lower.includes('insufficient permissions')) {
    return 'Não foi possível salvar por falta de permissão ou sessão expirada. Seus dados foram preservados.';
  }
  if (lower.includes('quota')) {
    return 'Limite temporário de uso atingido. Seus dados foram preservados; tente novamente mais tarde.';
  }

  // Return plain Portuguese validation messages directly
  if (raw === innerMsg && !lower.includes('firebase') && !lower.includes('firestore')) {
    return raw;
  }

  return fallback;
}
