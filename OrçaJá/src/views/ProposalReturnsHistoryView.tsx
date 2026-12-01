import React, { useMemo, useState } from 'react';
import { AppScreen, FIELD_LIMITS, Proposal, ReturnCategory } from '../types/orcaja';
import { registerPendingFollowUp, registerPostExpirationReturn } from '../services/firestoreService';
import {
  buildWhatsAppUrl,
  formatBRL,
  formatDateTimeBR,
  formatProposalNumber,
} from '../lib/formatters';
import {
  AggregatedReturnEntry,
  formatFirestoreUserError,
  getLatestVersionForNumber,
  getProposalReturnsHistory,
  isProposalSuperseded,
} from '../lib/proposalDomain';
import { Icon } from '../components/ui/Icon';
import { StatusBadge } from '../components/ui/StatusBadge';

interface ProposalReturnsHistoryViewProps {
  proposal: Proposal;
  proposals: Proposal[];
  onNavigate: (screen: AppScreen) => void;
}

type CategoryFilter = 'todos' | 'aprovacao' | 'recusa' | 'ajuste' | 'pos_vencimento' | 'contato_envio';

const ENTRY_STYLE: Record<
  ReturnCategory,
  { badgeBg: string; badgeText: string; icon: string; dotColor: string }
> = {
  aprovacao: {
    badgeBg: 'bg-[#D1FAE5]',
    badgeText: 'text-[#065F46]',
    icon: 'check_circle',
    dotColor: 'border-[#10B981] bg-[#D1FAE5]',
  },
  recusa: {
    badgeBg: 'bg-[#FEE2E2]',
    badgeText: 'text-[#991B1B]',
    icon: 'cancel',
    dotColor: 'border-[#EF4444] bg-[#FEE2E2]',
  },
  ajuste: {
    badgeBg: 'bg-[#FEF3C7]',
    badgeText: 'text-[#92400E]',
    icon: 'edit_note',
    dotColor: 'border-[#F59E0B] bg-[#FEF3C7]',
  },
  pos_vencimento: {
    badgeBg: 'bg-[#FEE2E2]',
    badgeText: 'text-[#991B1B]',
    icon: 'event_busy',
    dotColor: 'border-[#ba1a1a] bg-[#FEE2E2]',
  },
  contato: {
    badgeBg: 'bg-[#E0F2FE]',
    badgeText: 'text-[#0B4D68]',
    icon: 'forum',
    dotColor: 'border-[#0B4D68] bg-[#E0F2FE]',
  },
  envio: {
    badgeBg: 'bg-[#F1F5F9]',
    badgeText: 'text-[#475569]',
    icon: 'send',
    dotColor: 'border-[#94A3B8] bg-[#F1F5F9]',
  },
};

export const ProposalReturnsHistoryView: React.FC<ProposalReturnsHistoryViewProps> = ({
  proposal,
  proposals,
  onNavigate,
}) => {
  const [filter, setFilter] = useState<CategoryFilter>('todos');
  const [showAddModal, setShowAddModal] = useState(false);
  const [channel, setChannel] = useState('WhatsApp');
  const [returnKind, setReturnKind] = useState<'contato' | 'ajuste'>('contato');
  const [note, setNote] = useState('');
  const [keepPending, setKeepPending] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  const currentVersion = useMemo(
    () => getLatestVersionForNumber(proposals, proposal.number) || proposal,
    [proposals, proposal.number]
  );

  const entries = useMemo(
    () => getProposalReturnsHistory(proposals, proposal.number),
    [proposals, proposal.number]
  );

  const basePaddedNumber = formatProposalNumber(proposal.number, 1);

  const counts = useMemo(
    () => ({
      todos: entries.length,
      aprovacao: entries.filter((e) => e.category === 'aprovacao').length,
      recusa: entries.filter((e) => e.category === 'recusa').length,
      ajuste: entries.filter((e) => e.category === 'ajuste').length,
      pos_vencimento: entries.filter((e) => e.category === 'pos_vencimento').length,
      contato_envio: entries.filter((e) => e.category === 'contato' || e.category === 'envio').length,
    }),
    [entries]
  );

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (filter === 'todos') return true;
      if (filter === 'contato_envio') {
        return entry.category === 'contato' || entry.category === 'envio';
      }
      return entry.category === filter;
    });
  }, [entries, filter]);

  const isTerminalDecision =
    currentVersion.status === 'Aprovada' || currentVersion.status === 'Recusada';
  const canRegisterReturnOnCurrent =
    !isProposalSuperseded(currentVersion) && currentVersion.status !== 'Rascunho';

  const handleSaveReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (note.trim().length < 3) {
      setModalError('Descreva o retorno ou contato do cliente (mínimo 3 caracteres).');
      return;
    }
    setModalError('');
    setSaving(true);
    try {
      if (currentVersion.status === 'Expirada') {
        await registerPostExpirationReturn(currentVersion, note, channel);
      } else {
        await registerPendingFollowUp(currentVersion, note, keepPending, channel, returnKind);
      }
      setNote('');
      setShowAddModal(false);
    } catch (err) {
      setModalError(formatFirestoreUserError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Header & Breadcrumb */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#64748B] flex-wrap">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'proposals' })}
            className="hover:text-[#0B4D68] cursor-pointer"
          >
            Orçamentos
          </button>
          <Icon name="chevron_right" className="text-sm" />
          <button
            type="button"
            onClick={() => onNavigate({ name: 'proposal-tracking', proposalId: currentVersion.id })}
            className="hover:text-[#0B4D68] cursor-pointer tabular-nums"
          >
            {basePaddedNumber}
          </button>
          <Icon name="chevron_right" className="text-sm" />
          <span className="text-[#0B4D68] font-bold">Histórico de Retornos</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                onNavigate({ name: 'proposal-tracking', proposalId: currentVersion.id })
              }
              className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0b1c30] hover:bg-slate-50 cursor-pointer shrink-0"
              aria-label="Voltar"
            >
              <Icon name="arrow_back" className="text-xl" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-[#0b1c30] tracking-tight">
                  Histórico de Retornos
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-[#D1FAE5] text-[#065F46] text-xs font-extrabold tabular-nums">
                  {entries.length} {entries.length === 1 ? 'registro' : 'registros'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#64748B]">
                Linha do tempo cronológica de contatos, ajustes e decisões de {currentVersion.clientName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate({ name: 'proposal-versions', proposalId: currentVersion.id })}
            className="h-10 px-3.5 rounded-xl bg-white border border-[#CBD5E1] hover:bg-slate-50 text-[#00354a] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Icon name="layers" className="text-base text-[#0B4D68]" />
            <span>Ver versões ({basePaddedNumber})</span>
          </button>
        </div>
      </div>

      {/* Client & Vigente Summary */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-full bg-[#0B4D68] text-white font-bold text-sm flex items-center justify-center shrink-0">
              {currentVersion.clientName
                .split(' ')
                .slice(0, 2)
                .map((p) => p[0])
                .join('')
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-[#0b1c30]">
                  {currentVersion.clientName}
                </h2>
                <StatusBadge
                  status={currentVersion.status}
                  pendingFollowUp={currentVersion.pendingFollowUp}
                  compact
                />
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">
                {currentVersion.clientNeighborhood || currentVersion.providerCity}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-5 border-t sm:border-t-0 pt-3 sm:pt-0 border-[#E2E8F0]">
            <div>
              <p className="text-[11px] font-semibold text-[#64748B]">
                Valor vigente (v{currentVersion.version})
              </p>
              <p className="text-xl font-extrabold text-[#00354a] tabular-nums">
                {formatBRL(currentVersion.total)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold text-[#64748B]">WhatsApp</p>
              <p className="text-xs font-bold text-[#065F46] tabular-nums">
                {currentVersion.clientContact}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E2E8F0]">
          <a
            href={buildWhatsAppUrl(currentVersion.clientContact)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-w-[160px] h-10 px-4 rounded-xl bg-[#D1FAE5] hover:bg-[#A7F3D0] text-[#065F46] text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Icon name="chat" className="text-base" />
            <span>Falar no WhatsApp</span>
          </a>

          {canRegisterReturnOnCurrent && (
            <button
              type="button"
              onClick={() => {
                setModalError('');
                setNote('');
                setShowAddModal(true);
              }}
              className="flex-1 min-w-[160px] h-10 px-4 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Icon name="add_comment" className="text-base" />
              <span>
                {currentVersion.status === 'Expirada'
                  ? 'Registrar retorno pós-vencimento'
                  : 'Registrar Retorno'}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter('todos')}
          className={`h-9 px-3.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
            filter === 'todos'
              ? 'bg-[#00354a] text-white'
              : 'bg-white border border-[#E2E8F0] text-[#41484d] hover:bg-slate-100'
          }`}
        >
          Todos ({counts.todos})
        </button>

        <button
          type="button"
          onClick={() => setFilter('aprovacao')}
          className={`h-9 px-3.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
            filter === 'aprovacao'
              ? 'bg-[#065F46] text-white'
              : 'bg-white border border-[#E2E8F0] text-[#41484d] hover:bg-slate-100'
          }`}
        >
          Aprovações ({counts.aprovacao})
        </button>

        <button
          type="button"
          onClick={() => setFilter('recusa')}
          className={`h-9 px-3.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
            filter === 'recusa'
              ? 'bg-[#991B1B] text-white'
              : 'bg-white border border-[#E2E8F0] text-[#41484d] hover:bg-slate-100'
          }`}
        >
          Recusas ({counts.recusa})
        </button>

        <button
          type="button"
          onClick={() => setFilter('ajuste')}
          className={`h-9 px-3.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
            filter === 'ajuste'
              ? 'bg-[#B45309] text-white'
              : 'bg-white border border-[#E2E8F0] text-[#41484d] hover:bg-slate-100'
          }`}
        >
          Ajustes ({counts.ajuste})
        </button>

        <button
          type="button"
          onClick={() => setFilter('pos_vencimento')}
          className={`h-9 px-3.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
            filter === 'pos_vencimento'
              ? 'bg-[#ba1a1a] text-white'
              : 'bg-white border border-[#E2E8F0] text-[#41484d] hover:bg-slate-100'
          }`}
        >
          Pós-vencimento ({counts.pos_vencimento})
        </button>

        <button
          type="button"
          onClick={() => setFilter('contato_envio')}
          className={`h-9 px-3.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
            filter === 'contato_envio'
              ? 'bg-[#0B4D68] text-white'
              : 'bg-white border border-[#E2E8F0] text-[#41484d] hover:bg-slate-100'
          }`}
        >
          Contatos e Envios ({counts.contato_envio})
        </button>
      </div>

      {/* Chronological Timeline across all versions */}
      {filteredEntries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center space-y-2">
          <Icon name="history" className="text-4xl text-[#94A3B8]" />
          <p className="text-base font-bold text-[#0b1c30]">Nenhum evento nesta categoria</p>
          <p className="text-sm text-[#64748B]">
            Selecione "Todos" ou registre um novo contato com o cliente.
          </p>
        </div>
      ) : (
        <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-[11px] before:top-4 before:bottom-4 before:w-0.5 before:bg-[#CBD5E1]">
          {filteredEntries.map((entry: AggregatedReturnEntry) => {
            const style = ENTRY_STYLE[entry.category] || ENTRY_STYLE.contato;
            return (
              <div key={entry.id} className="relative">
                <span
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center absolute -left-[22px] top-4 ${style.dotColor}`}
                />
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_2px_6px_rgba(11,77,104,0.03)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${style.badgeBg} ${style.badgeText}`}
                    >
                      <Icon name={style.icon} className="text-sm" />
                      <span>{entry.categoryLabel}</span>
                    </span>

                    <span className="text-xs text-[#64748B] tabular-nums">
                      {formatDateTimeBR(entry.at)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({ name: 'proposal-tracking', proposalId: entry.proposalId })
                      }
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums cursor-pointer ${
                        entry.isCurrentVersion
                          ? 'bg-[#00354a] text-white'
                          : 'bg-[#F1F5F9] text-[#475569] hover:bg-slate-200'
                      }`}
                    >
                      Versão v{entry.version} {entry.isCurrentVersion ? '(Vigente)' : ''} ·{' '}
                      {formatBRL(entry.versionTotal)}
                    </button>

                    <span className="text-xs font-semibold text-[#065F46] inline-flex items-center gap-1">
                      <Icon name="hub" className="text-sm" />
                      <span>{entry.channel}</span>
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-bold text-[#0b1c30]">{entry.label}</p>
                    {entry.note && (
                      <div className="mt-2 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs sm:text-sm text-[#0b1c30] leading-relaxed">
                        “{entry.note}”
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Traceability Footer */}
      <section className="bg-[#F0F9FF] rounded-2xl border border-[#BAE6FD] p-4 flex items-start gap-3">
        <Icon name="verified_user" className="text-xl text-[#0B4D68] shrink-0 mt-0.5" />
        <p className="text-xs text-[#41484d] leading-relaxed">
          <strong className="text-[#0b1c30]">Registro consolidado por orçamento:</strong> todas as interações, solicitações de ajuste e retornos pós-vencimento ficam vinculados à respectiva versão da proposta {basePaddedNumber}.
        </p>
      </section>

      {/* Modal: Registrar Retorno */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E8F0] shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
              <div>
                <h2 className="text-base font-bold text-[#0b1c30]">
                  {currentVersion.status === 'Expirada'
                    ? 'Registrar Retorno Pós-Vencimento'
                    : 'Registrar Retorno do Cliente'}
                </h2>
                <p className="text-xs text-[#64748B]">
                  Vinculado à versão v{currentVersion.version} ({formatBRL(currentVersion.total)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:bg-slate-100 cursor-pointer"
              >
                <Icon name="close" />
              </button>
            </div>

            <form onSubmit={handleSaveReturn} noValidate className="p-5 space-y-4">
              {currentVersion.status === 'Expirada' && (
                <div className="p-3 rounded-xl bg-[#FEE2E2]/60 border border-[#FECACA] text-xs text-[#991B1B]">
                  A proposta está expirada. O registro será gravado como{' '}
                  <strong>Retorno pós-vencimento</strong> sem reativar a proposta vencida.
                </div>
              )}

              {isTerminalDecision && (
                <div className="p-3 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] text-xs text-[#0B4D68]">
                  Esta proposta já está finalizada (<strong>{currentVersion.status}</strong>); o registro será adicionado apenas ao histórico de contatos.
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  Canal do contato
                </label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-[#CBD5E1] text-sm bg-white focus:outline-none focus:border-[#0B4D68]"
                >
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Ligação telefônica">Ligação telefônica</option>
                  <option value="Visita presencial">Visita presencial</option>
                  <option value="Outro">Outro</option>
                </select>
              </div>

              {currentVersion.status !== 'Expirada' && !isTerminalDecision && (
                <div>
                  <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                    Tipo de retorno
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setReturnKind('contato')}
                      className={`h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                        returnKind === 'contato'
                          ? 'bg-[#E0F2FE] border-[#0B4D68] text-[#00354a]'
                          : 'border-[#CBD5E1] text-[#64748B]'
                      }`}
                    >
                      Acompanhamento
                    </button>
                    <button
                      type="button"
                      onClick={() => setReturnKind('ajuste')}
                      className={`h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                        returnKind === 'ajuste'
                          ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#92400E]'
                          : 'border-[#CBD5E1] text-[#64748B]'
                      }`}
                    >
                      Solicitação de ajuste
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  Descrição do retorno *
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={FIELD_LIMITS.notesMax}
                  placeholder="Ex.: Cliente pediu para confirmar se pode parcelar em 2x no cartão."
                  className="w-full p-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                />
              </div>

              {modalError && (
                <p className="text-xs font-semibold text-[#ba1a1a]">{modalError}</p>
              )}

              {currentVersion.status !== 'Expirada' && !isTerminalDecision && (
                <label className="flex items-center gap-2.5 text-sm text-[#0b1c30] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={keepPending}
                    onChange={(e) => setKeepPending(e.target.checked)}
                    className="w-4 h-4 accent-[#0B4D68]"
                  />
                  <span>Manter etiqueta "Retorno pendente" ativa</span>
                </label>
              )}

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="h-11 px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#41484d] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 h-11 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Salvando...' : 'Registrar no histórico'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
