import React, { useMemo, useState } from 'react';
import { AppScreen, Proposal } from '../types/orcaja';
import {
  buildProposalWhatsAppMessage,
  buildWhatsAppUrl,
  formatBRL,
  formatDateBR,
  formatProposalNumber,
} from '../lib/formatters';
import { Icon } from '../components/ui/Icon';
import { StatusBadge } from '../components/ui/StatusBadge';

interface PendingFollowUpsViewProps {
  proposals: Proposal[];
  onNavigate: (screen: AppScreen) => void;
}

export const PendingFollowUpsView: React.FC<PendingFollowUpsViewProps> = ({
  proposals,
  onNavigate,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'Todos' | 'Enviada' | 'Aguardando resposta'
  >('Todos');

  const pendingProposals = useMemo(() => {
    return proposals.filter(
      (p) =>
        p.pendingFollowUp &&
        (p.status === 'Enviada' || p.status === 'Aguardando resposta')
    );
  }, [proposals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pendingProposals.filter((p) => {
      if (statusFilter !== 'Todos' && p.status !== statusFilter) return false;
      if (!q) return true;
      const numLabel = formatProposalNumber(p.number, p.version).toLowerCase();
      return (
        p.clientName.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        numLabel.includes(q) ||
        String(p.number).includes(q)
      );
    });
  }, [pendingProposals, search, statusFilter]);

  const counts = useMemo(
    () => ({
      all: pendingProposals.length,
      sent: pendingProposals.filter((p) => p.status === 'Enviada').length,
      waiting: pendingProposals.filter((p) => p.status === 'Aguardando resposta').length,
    }),
    [pendingProposals]
  );

  const getLatestFollowUpNote = (p: Proposal): string => {
    const relevant = [...(p.history || [])]
      .reverse()
      .find(
        (evt) =>
          (evt.type === 'follow_up' || evt.type === 'client_adjustment') &&
          Boolean(evt.note)
      );
    return relevant?.note || '';
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'dashboard' })}
            className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0b1c30] hover:bg-slate-50 cursor-pointer shrink-0"
            aria-label="Voltar ao início"
          >
            <Icon name="arrow_back" className="text-xl" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0b1c30] tracking-tight">
              Retornos pendentes
            </h1>
            <p className="text-sm text-[#64748B]">
              Propostas Enviadas ou Aguardando resposta marcadas para novo contato
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate({ name: 'proposals' })}
          className="h-11 px-4 rounded-xl border border-[#CBD5E1] bg-white hover:bg-slate-50 text-[#0b1c30] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Icon name="description" className="text-lg text-[#0B4D68]" />
          <span>Todos os orçamentos</span>
        </button>
      </div>

      {/* Filters & Search */}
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
            placeholder="Buscar por cliente, número (#0004) ou serviço..."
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
            Todos ({counts.all})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('Enviada')}
            className={`h-9 px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              statusFilter === 'Enviada'
                ? 'bg-[#00354a] text-white'
                : 'bg-[#F4F6F9] text-[#41484d] hover:bg-slate-200'
            }`}
          >
            Enviada ({counts.sent})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('Aguardando resposta')}
            className={`h-9 px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              statusFilter === 'Aguardando resposta'
                ? 'bg-[#00354a] text-white'
                : 'bg-[#F4F6F9] text-[#41484d] hover:bg-slate-200'
            }`}
          >
            Aguardando resposta ({counts.waiting})
          </button>
        </div>
      </div>

      {/* Empty State or Real List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
          <Icon name="notifications_off" className="text-4xl text-[#94A3B8] mb-2" />
          <p className="text-base font-bold text-[#0b1c30]">
            {pendingProposals.length === 0
              ? 'Nenhum retorno pendente no momento'
              : 'Nenhuma proposta encontrada com esse filtro'}
          </p>
          <p className="text-sm text-[#64748B] mt-1">
            {pendingProposals.length === 0
              ? 'Propostas Enviadas ou Aguardando resposta com retorno pendente aparecerão aqui.'
              : 'Limpe a busca ou troque o filtro de status.'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile / Tablet Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:hidden gap-3.5">
            {filtered.map((p) => {
              const numPadded = String(Math.max(1, Math.floor(p.number))).padStart(4, '0');
              const lastNote = getLatestFollowUpNote(p);
              return (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-[0_2px_6px_rgba(11,77,104,0.04)] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#0B4D68] tabular-nums">
                          #{numPadded} · v{p.version || 1}
                        </p>
                        <h3 className="text-base font-bold text-[#0b1c30] truncate mt-0.5">
                          {p.clientName}
                        </h3>
                      </div>
                      <p className="text-base font-extrabold text-[#00354a] tabular-nums shrink-0">
                        {formatBRL(p.total)}
                      </p>
                    </div>

                    <p className="text-xs text-[#41484d] line-clamp-1">{p.title}</p>

                    <StatusBadge status={p.status} pendingFollowUp={p.pendingFollowUp} compact />

                    <div className="grid grid-cols-2 gap-2 pt-1 text-xs text-[#64748B] tabular-nums">
                      <div>
                        <span className="block text-[11px] font-semibold">Envio</span>
                        <span className="font-bold text-[#0b1c30]">
                          {p.sentAt ? formatDateBR(p.sentAt) : formatDateBR(p.issueDate)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] font-semibold">Validade</span>
                        <span className="font-bold text-[#0b1c30]">
                          {formatDateBR(p.validUntil)}
                        </span>
                      </div>
                    </div>

                    {lastNote && (
                      <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-3 py-2 line-clamp-2">
                        {lastNote}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <a
                        href={buildWhatsAppUrl(p.clientContact, buildProposalWhatsAppMessage(p))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-9 px-3 rounded-xl bg-[#D1FAE5] text-[#065F46] hover:bg-[#A7F3D0] text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Icon name="chat" className="text-base" />
                        <span>WhatsApp</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => onNavigate({ name: 'proposal-history', proposalId: p.id })}
                        className="h-9 px-3 rounded-xl bg-[#F4F6F9] text-[#0b1c30] hover:bg-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Icon name="history" className="text-base" />
                        <span>Histórico</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'proposal-tracking', proposalId: p.id })}
                      className="h-9 px-3.5 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Acompanhar</span>
                      <Icon name="chevron_right" className="text-base" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden lg:block bg-white rounded-2xl border border-[#E2E8F0] shadow-[0_2px_6px_rgba(11,77,104,0.04)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                    <th className="py-3.5 px-4">Número e versão</th>
                    <th className="py-3.5 px-4">Cliente</th>
                    <th className="py-3.5 px-4">Data de envio</th>
                    <th className="py-3.5 px-4">Validade</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Valor</th>
                    <th className="py-3.5 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {filtered.map((p) => {
                    const numPadded = String(Math.max(1, Math.floor(p.number))).padStart(4, '0');
                    const lastNote = getLatestFollowUpNote(p);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <span className="text-xs font-extrabold text-[#00354a] tabular-nums">
                            #{numPadded} · v{p.version || 1}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-top max-w-[240px]">
                          <p className="font-bold text-[#0b1c30] truncate">{p.clientName}</p>
                          <p className="text-xs text-[#64748B] truncate">{p.title}</p>
                          {lastNote && (
                            <p className="text-[11px] text-[#92400E] mt-1 line-clamp-1">
                              {lastNote}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap tabular-nums text-[#41484d]">
                          {p.sentAt ? formatDateBR(p.sentAt) : formatDateBR(p.issueDate)}
                        </td>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap tabular-nums font-semibold text-[#0b1c30]">
                          {formatDateBR(p.validUntil)}
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <StatusBadge
                            status={p.status}
                            pendingFollowUp={p.pendingFollowUp}
                            compact
                          />
                        </td>
                        <td className="py-3.5 px-4 align-top text-right whitespace-nowrap font-extrabold text-[#00354a] tabular-nums">
                          {formatBRL(p.total)}
                        </td>
                        <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <a
                              href={buildWhatsAppUrl(
                                p.clientContact,
                                buildProposalWhatsAppMessage(p)
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Enviar WhatsApp"
                              className="h-9 px-2.5 rounded-xl bg-[#D1FAE5] text-[#065F46] hover:bg-[#A7F3D0] text-xs font-bold inline-flex items-center gap-1"
                            >
                              <Icon name="chat" className="text-base" />
                              <span>WhatsApp</span>
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate({ name: 'proposal-history', proposalId: p.id })
                              }
                              className="h-9 px-2.5 rounded-xl bg-[#F4F6F9] text-[#0b1c30] hover:bg-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Icon name="history" className="text-base" />
                              <span>Histórico</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate({ name: 'proposal-tracking', proposalId: p.id })
                              }
                              className="h-9 px-3 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <span>Acompanhar</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
