import {
  DiscountType,
  FIELD_LIMITS,
  Proposal,
  ProposalHistoryEvent,
  ProposalItem,
  ReturnCategory,
  TERMINAL_STATUSES,
} from '../types/orcaja';
import { addDaysISO, formatBRL, isProposalPastValidUntil, toISODate } from './formatters';

export interface ItemValidationError {
  quantity?: string;
  unitPrice?: string;
  description?: string;
}

export interface ProposalValidationInput {
  clientId?: string;
  title?: string;
  items: Array<{
    id: string;
    description: string;
    unit: string;
    quantity: number | string;
    unitPrice: number | string;
    catalogId?: string;
    type?: 'servico' | 'material';
  }>;
  discountType: DiscountType;
  discountValue: number | string;
  paymentCondition: string;
  validityDays: number | string;
}

export interface ProposalValidationResult {
  isValid: boolean;
  hasMathErrors: boolean;
  errorCount: number;
  errors: string[];
  clientError?: string;
  itemsCountError?: string;
  itemErrors: Record<string, ItemValidationError>;
  discountError?: string;
  paymentError?: string;
  validityError?: string;
  subtotal: number;
  validItemsSubtotal: number;
  discountValue: number;
  discountAmount: number;
  total: number | null;
  computedItems: ProposalItem[];
}

export function parseLocaleNumber(raw: number | string): number {
  if (typeof raw === 'number') return raw;
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed.replace(',', '.'));
}

export function validateAndComputeProposal(
  input: ProposalValidationInput
): ProposalValidationResult {
  const errors: string[] = [];
  const itemErrors: Record<string, ItemValidationError> = {};
  let clientError: string | undefined;
  let itemsCountError: string | undefined;
  let discountError: string | undefined;
  let paymentError: string | undefined;
  let validityError: string | undefined;

  if (!input.clientId || !input.clientId.trim()) {
    clientError = 'Selecione ou cadastre um cliente para este orçamento.';
    errors.push(clientError);
  }

  if (!input.items || input.items.length === 0) {
    itemsCountError = 'Adicione pelo menos 1 serviço ou material ao orçamento.';
    errors.push(itemsCountError);
  }

  let validItemsSubtotal = 0;
  let allItemsMathValid = input.items.length > 0;
  const computedItems: ProposalItem[] = [];

  for (const item of input.items.slice(0, FIELD_LIMITS.maxItems)) {
    const qty = parseLocaleNumber(item.quantity);
    const price = parseLocaleNumber(item.unitPrice);
    const itemErr: ItemValidationError = {};

    if (!item.description || item.description.trim().length < FIELD_LIMITS.descriptionMin) {
      itemErr.description = 'Informe a descrição do item (mínimo 2 caracteres).';
      errors.push(itemErr.description);
    }

    if (!Number.isFinite(qty) || qty <= 0) {
      itemErr.quantity = 'Quantidade deve ser maior que zero (mínimo 0,01).';
      errors.push(`Item "${item.description || 'sem nome'}": quantidade inválida.`);
      allItemsMathValid = false;
    }

    if (!Number.isFinite(price) || price < 0) {
      itemErr.unitPrice = 'Valor unitário não pode ser negativo.';
      errors.push(`Item "${item.description || 'sem nome'}": valor unitário negativo.`);
      allItemsMathValid = false;
    }

    if (itemErr.quantity || itemErr.unitPrice || itemErr.description) {
      itemErrors[item.id] = itemErr;
    }

    if (Number.isFinite(qty) && qty > 0 && Number.isFinite(price) && price >= 0) {
      const lineTotal = Math.round(qty * price * 100) / 100;
      validItemsSubtotal += lineTotal;
      computedItems.push({
        id: item.id,
        catalogId: item.catalogId || '',
        type: item.type || 'servico',
        description: item.description.trim().slice(0, FIELD_LIMITS.descriptionMax),
        unit: (item.unit || 'un').trim().slice(0, FIELD_LIMITS.unitMax) || 'un',
        quantity: qty,
        unitPrice: Math.round(price * 100) / 100,
        total: lineTotal,
      });
    } else {
      computedItems.push({
        id: item.id,
        catalogId: item.catalogId || '',
        type: item.type || 'servico',
        description: item.description.trim().slice(0, FIELD_LIMITS.descriptionMax),
        unit: (item.unit || 'un').trim().slice(0, FIELD_LIMITS.unitMax) || 'un',
        quantity: Number.isFinite(qty) ? qty : 0,
        unitPrice: Number.isFinite(price) ? price : 0,
        total: 0,
      });
    }
  }

  validItemsSubtotal = Math.round(validItemsSubtotal * 100) / 100;

  const rawDiscount =
    String(input.discountValue ?? '').trim() === ''
      ? 0
      : parseLocaleNumber(input.discountValue);

  let discountAmount = 0;
  let discountValueClean = 0;

  if (!Number.isFinite(rawDiscount)) {
    discountError = 'Informe um valor numérico válido para o desconto.';
    errors.push(discountError);
  } else if (rawDiscount < 0) {
    discountError = 'O desconto não pode ser negativo.';
    errors.push(discountError);
  } else if (input.discountType === 'percent' && rawDiscount > 100) {
    discountError =
      'O desconto percentual deve estar entre 0% e 100%. Valores acima geram faturamento negativo.';
    errors.push(discountError);
  } else {
    discountValueClean = Math.round(rawDiscount * 100) / 100;
    discountAmount =
      input.discountType === 'percent'
        ? Math.round(((validItemsSubtotal * discountValueClean) / 100) * 100) / 100
        : discountValueClean;

    if (allItemsMathValid && discountAmount > validItemsSubtotal + 0.001) {
      discountError = `O desconto (${formatBRL(discountAmount)}) não pode ser superior ao subtotal (${formatBRL(validItemsSubtotal)}).`;
      errors.push(discountError);
    }
  }

  if (!input.paymentCondition || !input.paymentCondition.trim()) {
    paymentError = 'Informe a condição de pagamento.';
    errors.push(paymentError);
  }

  const parsedDays = parseLocaleNumber(input.validityDays);
  if (!Number.isFinite(parsedDays) || parsedDays < 1 || parsedDays > 365) {
    validityError = 'A validade deve estar entre 1 e 365 dias.';
    errors.push(validityError);
  }

  const hasMathErrors = !allItemsMathValid || Boolean(discountError) || input.items.length === 0;
  const total = hasMathErrors
    ? null
    : Math.max(0, Math.round((validItemsSubtotal - discountAmount) * 100) / 100);

  return {
    isValid: errors.length === 0 && total !== null,
    hasMathErrors,
    errorCount: errors.length,
    errors,
    clientError,
    itemsCountError,
    itemErrors,
    discountError,
    paymentError,
    validityError,
    subtotal: validItemsSubtotal,
    validItemsSubtotal,
    discountValue: discountValueClean,
    discountAmount,
    total,
    computedItems,
  };
}

// -------------------- 5.2: FRIENDLY ERROR & DRAFT BACKUP --------------------

export function formatFirestoreUserError(error: unknown): string {
  const fallback =
    'Não foi possível salvar no servidor agora. Verifique sua conexão com a internet e tente novamente.';
  if (!error) return fallback;

  const rawMsg = error instanceof Error ? error.message : String(error);

  // Check if error is serialized FirestoreErrorInfo JSON
  if (rawMsg.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMsg) as { error?: string };
      const inner = (parsed.error || '').toLowerCase();
      if (inner.includes('permission') || inner.includes('missing or insufficient')) {
        return 'Permissão negada ou sessão expirada ao salvar os dados. Verifique seu login e tente novamente.';
      }
      if (inner.includes('offline') || inner.includes('network') || inner.includes('unavailable')) {
        return 'Instabilidade de conexão ou serviço temporariamente indisponível. Seus dados continuam salvos localmente.';
      }
      if (inner.includes('quota')) {
        return 'Limite temporário do banco atingido. Seus dados foram preservados localmente.';
      }
      return fallback;
    } catch {
      return fallback;
    }
  }

  const lower = rawMsg.toLowerCase();
  if (lower.includes('offline') || lower.includes('network') || lower.includes('failed to fetch')) {
    return 'Sem conexão estável com o servidor. Seus dados foram preservados neste dispositivo.';
  }
  if (lower.includes('permission')) {
    return 'Permissão negada ao gravar no Firestore. Recarregue ou entre novamente na sua conta.';
  }
  return rawMsg;
}

export interface DraftBackupData {
  draftId?: string;
  clientId: string;
  title: string;
  items: Array<{
    id: string;
    catalogId: string;
    type: 'servico' | 'material';
    description: string;
    unit: string;
    quantity: string;
    unitPrice: string;
  }>;
  discountType: DiscountType;
  discountInput: string;
  paymentCondition: string;
  validityDays: string;
  notes: string;
  revisionReason?: string;
  savedAtISO: string;
}

const DRAFT_BACKUP_PREFIX = 'orcaja_draft_backup_';

export function getDraftBackupKey(uid: string, draftId?: string): string {
  return `${DRAFT_BACKUP_PREFIX}${uid}_${draftId || 'new'}`;
}

export function saveLocalDraftBackup(
  uid: string,
  draftId: string | undefined,
  data: DraftBackupData
): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(getDraftBackupKey(uid, draftId), JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function loadLocalDraftBackup(
  uid: string,
  draftId?: string
): DraftBackupData | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(getDraftBackupKey(uid, draftId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DraftBackupData;
    if (!parsed || !Array.isArray(parsed.items)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearLocalDraftBackup(uid: string, draftId?: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(getDraftBackupKey(uid, draftId));
  } catch {
    // ignore storage failures
  }
}

// -------------------- 5.4 / 5.5: VERSIONS & SUPERSEDED --------------------

export function isProposalSuperseded(proposal: Pick<Proposal, 'supersededByProposalId'>): boolean {
  return Boolean(proposal.supersededByProposalId && proposal.supersededByProposalId.trim().length > 0);
}

export function getProposalVersions(proposals: Proposal[], proposalNumber: number): Proposal[] {
  return proposals
    .filter((p) => p.number === proposalNumber)
    .sort((a, b) => b.version - a.version);
}

export function getLatestVersionForNumber(
  proposals: Proposal[],
  proposalNumber: number
): Proposal | null {
  const versions = getProposalVersions(proposals, proposalNumber);
  if (versions.length === 0) return null;
  return versions.find((v) => !isProposalSuperseded(v)) || versions[0];
}

export function getLatestActiveProposals(proposals: Proposal[]): Proposal[] {
  return proposals.filter((p) => !isProposalSuperseded(p));
}

export function isProposalEffectivelyExpired(
  proposal: Pick<Proposal, 'status' | 'validUntil'>,
  todayISO = toISODate()
): boolean {
  if (proposal.status === 'Expirada') return true;
  if (proposal.status === 'Enviada' || proposal.status === 'Aguardando resposta') {
    return isProposalPastValidUntil(proposal.validUntil, todayISO);
  }
  return false;
}

// -------------------- 5.7: PENDING FOLLOW-UPS --------------------

export type FollowUpUrgency = 'vencida' | 'urgente_hoje' | 'esta_semana' | 'no_prazo';

export interface PendingFollowUpItem {
  proposal: Proposal;
  urgency: FollowUpUrgency;
  urgencyLabel: string;
  daysUntilDue: number;
  lastNote: string;
}

export function getDaysRemainingISO(targetISO: string, baseISO = toISODate()): number {
  if (!targetISO || !/^\d{4}-\d{2}-\d{2}$/.test(targetISO)) return 999;
  const [ty, tm, td] = targetISO.split('-').map(Number);
  const [by, bm, bd] = baseISO.split('-').map(Number);
  const t = new Date(ty, (tm || 1) - 1, td || 1).getTime();
  const b = new Date(by, (bm || 1) - 1, bd || 1).getTime();
  return Math.round((t - b) / (1000 * 60 * 60 * 24));
}

export function getPendingFollowUpProposals(
  proposals: Proposal[],
  todayISO = toISODate()
): PendingFollowUpItem[] {
  const active = getLatestActiveProposals(proposals).filter(
    (p) =>
      !TERMINAL_STATUSES.includes(p.status) &&
      (p.status === 'Enviada' || p.status === 'Aguardando resposta' || p.pendingFollowUp)
  );

  const mapped: PendingFollowUpItem[] = active.map((proposal) => {
    const daysUntilDue = getDaysRemainingISO(proposal.validUntil, todayISO);
    let urgency: FollowUpUrgency = 'no_prazo';
    let urgencyLabel = `Vence em ${daysUntilDue} dias`;

    if (daysUntilDue < 0) {
      urgency = 'vencida';
      urgencyLabel = `Vencida há ${Math.abs(daysUntilDue)} ${Math.abs(daysUntilDue) === 1 ? 'dia' : 'dias'}`;
    } else if (daysUntilDue === 0) {
      urgency = 'urgente_hoje';
      urgencyLabel = 'Vence hoje';
    } else if (daysUntilDue <= 2) {
      urgency = 'urgente_hoje';
      urgencyLabel = `Vence em ${daysUntilDue} ${daysUntilDue === 1 ? 'dia' : 'dias'}`;
    } else if (daysUntilDue <= 7) {
      urgency = 'esta_semana';
      urgencyLabel = `Vence em ${daysUntilDue} dias`;
    }

    const latestFollowUpEvent = [...(proposal.history || [])]
      .reverse()
      .find((evt) => evt.note && evt.note.trim().length > 0);
    const lastNote = proposal.clientNote || latestFollowUpEvent?.note || '';

    return {
      proposal,
      urgency,
      urgencyLabel,
      daysUntilDue,
      lastNote,
    };
  });

  mapped.sort((a, b) => {
    // Urgent / soonest due date first; tie-break by pendingFollowUp flag
    if (a.daysUntilDue !== b.daysUntilDue) return a.daysUntilDue - b.daysUntilDue;
    if (a.proposal.pendingFollowUp !== b.proposal.pendingFollowUp) {
      return a.proposal.pendingFollowUp ? -1 : 1;
    }
    return b.proposal.number - a.proposal.number;
  });

  return mapped;
}

// -------------------- 5.8: AGGREGATED RETURNS HISTORY --------------------

export interface AggregatedReturnEntry {
  id: string;
  proposalId: string;
  proposalNumber: number;
  version: number;
  versionTotal: number;
  isCurrentVersion: boolean;
  type: ProposalHistoryEvent['type'];
  category: ReturnCategory;
  categoryLabel: string;
  label: string;
  note: string;
  channel: string;
  at: string;
}

export function classifyEventCategory(evt: ProposalHistoryEvent): {
  category: ReturnCategory;
  categoryLabel: string;
  defaultChannel: string;
} {
  if (evt.returnCategory) {
    const labelMap: Record<ReturnCategory, string> = {
      aprovacao: 'Aprovação',
      recusa: 'Recusa',
      ajuste: 'Ajuste solicitado',
      pos_vencimento: 'Retorno pós-vencimento',
      contato: 'Acompanhamento / Retorno',
      envio: 'Envio / Sistema',
    };
    return {
      category: evt.returnCategory,
      categoryLabel: labelMap[evt.returnCategory],
      defaultChannel: evt.channel || 'WhatsApp',
    };
  }

  switch (evt.type) {
    case 'approved':
    case 'client_approved':
      return {
        category: 'aprovacao',
        categoryLabel: 'Aprovação',
        defaultChannel: evt.type === 'client_approved' ? 'Link Público' : 'WhatsApp',
      };
    case 'refused':
      return {
        category: 'recusa',
        categoryLabel: 'Recusa',
        defaultChannel: 'WhatsApp',
      };
    case 'client_adjustment':
      return {
        category: 'ajuste',
        categoryLabel: 'Ajuste solicitado',
        defaultChannel: 'Link Público',
      };
    case 'post_expiration_response':
      return {
        category: 'pos_vencimento',
        categoryLabel: 'Retorno pós-vencimento',
        defaultChannel: evt.channel || 'WhatsApp',
      };
    case 'follow_up':
    case 'waiting':
      return {
        category: 'contato',
        categoryLabel: 'Acompanhamento',
        defaultChannel: evt.channel || 'WhatsApp',
      };
    default:
      return {
        category: 'envio',
        categoryLabel: evt.type === 'sent' ? 'Envio de proposta' : 'Registro do sistema',
        defaultChannel: evt.type === 'sent' ? 'WhatsApp' : 'Sistema OrçaJá',
      };
  }
}

export function getProposalReturnsHistory(
  proposals: Proposal[],
  proposalNumber: number
): AggregatedReturnEntry[] {
  const versions = getProposalVersions(proposals, proposalNumber);
  const current = getLatestVersionForNumber(proposals, proposalNumber);
  const entries: AggregatedReturnEntry[] = [];

  for (const ver of versions) {
    for (const evt of ver.history || []) {
      const { category, categoryLabel, defaultChannel } = classifyEventCategory(evt);
      entries.push({
        id: `${ver.id}_${evt.id}`,
        proposalId: ver.id,
        proposalNumber: ver.number,
        version: evt.version || ver.version,
        versionTotal: ver.total,
        isCurrentVersion: current?.id === ver.id,
        type: evt.type,
        category,
        categoryLabel,
        label: evt.label,
        note: evt.note,
        channel: evt.channel || defaultChannel,
        at: evt.at,
      });
    }
  }

  entries.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  return entries;
}

export function computeValidUntilDate(validityDays: number, baseISO = toISODate()): string {
  const safeDays = Math.min(365, Math.max(1, Math.round(Number(validityDays) || 15)));
  return addDaysISO(baseISO, safeDays);
}
