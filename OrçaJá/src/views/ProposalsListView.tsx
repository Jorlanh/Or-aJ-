import React, { useEffect, useMemo, useState } from 'react';
import {
  ALL_PROPOSAL_STATUSES,
  AppScreen,
  Proposal,
  ProposalStatus,
} from '../types/orcaja';
import {
  buildProposalWhatsAppMessage,
  buildWhatsAppUrl,
  formatBRL,
  formatDateBR,
  formatProposalNumber,
} from '../lib/formatters';
import { Icon } from '../components/ui/Icon';
import { StatusBadge } from '../components/ui/StatusBadge';

interface ProposalsListViewProps {
  proposals: Proposal[];
  initialStatusFilter?: ProposalStatus | 'Todos';
  initialOnlyPendingFollowUp?: boolean;
  onNavigate: (screen: AppScreen) => void;
  onInsertRefusedSample?: () => Promise<void>;
  onInsertExpiredSample?: () => Promise<void>;
}

export const ProposalsListView: React.FC<ProposalsListViewProps> = ({
  proposals,
  initialStatusFilter = 'Todos',
  initialOnlyPendingFollowUp = false,
  onNavigate,
  onInsertRefusedSample,
  onInsertExpiredSample,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProposalStatus | 'Todos'>(
    initialStatusFilter
  );
  const [onlyPending, setOnlyPending] = useState(initialOnlyPendingFollowUp);
  const [insertingRefused, setInsertingRefused] = useState(false);
  const [insertingExpired, setInsertingExpired] = useState(false);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  useEffect(() => {
    setOnlyPending(initialOnlyPendingFollowUp);
  }, [initialOnlyPendingFollowUp]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return proposals.filter((p) => {
      if (statusFilter !== 'Todos' && p.status !== statusFilter) return false;
      if (onlyPending && !p.pendingFollowUp) return false;
      if (!q) return true;

      const numStr = formatProposalNumber(p.number, p.version).toLowerCase();
      const rawNum = String(p.number);
      const clientMatch = p.clientName.toLowerCase().includes(q);
      const titleMatch = p.title.toLowerCase().includes(q);
      const itemsMatch = p.items.some((it) => it.description.toLowerCase().includes(q));
      return (
        numStr.includes(q) ||
        rawNum.includes(q) ||
        clientMatch ||
        titleMatch ||
        itemsMatch
      );
    });
  }, [proposals, search, statusFilter, onlyPending]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0b1c30] tracking-tight">Orçamentos</h1>
          <p className="text-sm text-[#64748B]">
            Busque por número, cliente ou serviço e filtre por status
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'pending-followups' })}
            className="h-11 px-3.5 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Icon name="notifications_active" className="text-lg" />
            <span>Retornos pendentes</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ name: 'proposal-new' })}
            className="h-11 px-4 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Icon name="add_circle" className="text-xl" />
            <span>Novo Orçamento</span>
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3 shadow-[0_2px_6px_rgba(11,77,104,0.04)]">
        <div className="relative">
          <Icon
            name="search"
            className="text-xl text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nº (#0004), cliente ou serviço..."
            className="w-full h-11 pl-11 pr-4 rounded-xl border border-[#CBD5E1] text-sm text-[#0b1c30] focus:outline-none focus:border-[#0B4D68]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter('Todos')}
            className={`h-9 px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              statusFilter === 'Todos'
                ? 'bg-[#00354a] text-white'
                : 'bg-[#F4F6F9] text-[#41484d] hover:bg-slate-200'
            }`}
          >
            Todos ({proposals.length})
          </button>

          {ALL_PROPOSAL_STATUSES.map((st) => {
            const count = proposals.filter((p) => p.status === st).length;
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`h-9 px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#00354a] text-white'
                    : 'bg-[#F4F6F9] text-[#41484d] hover:bg-slate-200'
                }`}
              >
                {st} ({count})
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setOnlyPending((prev) => !prev)}
            className={`h-9 px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
              onlyPending
                ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]'
                : 'bg-white border-[#CBD5E1] text-[#41484d] hover:bg-slate-50'
            }`}
          >
            <Icon name="notifications_active" className="text-sm" />
            <span>
              Retorno pendente ({proposals.filter((p) => p.pendingFollowUp).length})
            </span>
          </button>
        </div>
      </div>

      {/* Proposal List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
          <Icon name="search_off" className="text-4xl text-[#94A3B8] mb-2" />
          <p className="text-base font-bold text-[#0b1c30]">Nenhum orçamento encontrado</p>
          <p className="text-sm text-[#64748B] mt-1">
            Ajuste os filtros ou crie um novo orçamento para começar.
          </p>
          {statusFilter === 'Recusada' &&
            proposals.filter((p) => p.status === 'Recusada').length === 0 &&
            onInsertRefusedSample && (
              <button
                type="button"
                disabled={insertingRefused}
                onClick={async () => {
                  setInsertingRefused(true);
                  try {
                    await onInsertRefusedSample();
                  } finally {
                    setInsertingRefused(false);
                  }
                }}
                className="mt-4 h-10 px-4 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Icon name="add_circle" className="text-base" />
                <span>
                  {insertingRefused ? 'Inserindo...' : 'Inserir proposta recusada de exemplo'}
                </span>
              </button>
            )}
          {statusFilter === 'Expirada' &&
            proposals.filter((p) => p.status === 'Expirada').length === 0 &&
            onInsertExpiredSample && (
              <button
                type="button"
                disabled={insertingExpired}
                onClick={async () => {
                  setInsertingExpired(true);
                  try {
                    await onInsertExpiredSample();
                  } finally {
                    setInsertingExpired(false);
                  }
                }}
                className="mt-4 h-10 px-4 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Icon name="event_busy" className="text-base" />
                <span>
                  {insertingExpired
                    ? 'Aplicando expiração...'
                    : 'Inserir proposta com expiração automática'}
                </span>
              </button>
            )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)] flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-[#0B4D68] tabular-nums">
                        {formatProposalNumber(p.number, p.version)}
                      </span>
                      <span className="text-xs text-[#64748B] tabular-nums">
                        · {formatDateBR(p.issueDate)}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#0b1c30] truncate mt-0.5">
                      {p.clientName}
                    </h3>
                  </div>

                  <p className="text-lg font-extrabold text-[#00354a] tabular-nums shrink-0">
                    {formatBRL(p.total)}
                  </p>
                </div>

                <p className="text-sm text-[#41484d] line-clamp-2">{p.title}</p>

                <StatusBadge status={p.status} pendingFollowUp={p.pendingFollowUp} />

                <p className="text-xs text-[#64748B] tabular-nums">
                  {p.items.length} {p.items.length === 1 ? 'item' : 'itens'} · Validade até{' '}
                  {formatDateBR(p.validUntil)}
                </p>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {p.status !== 'Rascunho' && (
                    <a
                      href={buildWhatsAppUrl(p.clientContact, buildProposalWhatsAppMessage(p))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-3 rounded-xl bg-[#D1FAE5] text-[#065F46] hover:bg-[#A7F3D0] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Icon name="chat" className="text-base" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'proposal-print', proposalId: p.id })}
                    className="h-10 px-3 rounded-xl bg-[#F4F6F9] text-[#41484d] hover:bg-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Icon name="picture_as_pdf" className="text-base" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'proposal-history', proposalId: p.id })}
                    title="Histórico de retornos"
                    aria-label="Histórico de retornos"
                    className="w-10 h-10 rounded-xl bg-[#F4F6F9] text-[#41484d] hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                  >
                    <Icon name="history" className="text-base" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {p.status === 'Rascunho' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onNavigate({ name: 'proposal-new', draftId: p.id })}
                        className="h-10 px-3 rounded-xl border border-[#CBD5E1] text-[#0b1c30] hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Icon name="edit" className="text-base" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate({ name: 'proposal-review', proposalId: p.id })}
                        className="h-10 px-3.5 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Revisar</span>
                        <Icon name="arrow_forward" className="text-base" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'proposal-tracking', proposalId: p.id })}
                      className="h-10 px-3.5 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Acompanhar</span>
                      <Icon name="chevron_right" className="text-base" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
