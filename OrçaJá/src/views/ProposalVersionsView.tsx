import React, { useMemo, useState } from 'react';
import { AppScreen, Client, FIELD_LIMITS, Proposal, UserProfile } from '../types/orcaja';
import { createNewVersionFromProposal } from '../services/firestoreService';
import {
  buildProposalWhatsAppMessage,
  buildWhatsAppUrl,
  formatBRL,
  formatDateBR,
  formatDateTimeBR,
  formatProposalNumber,
} from '../lib/formatters';
import {
  formatFirestoreUserError,
  getLatestVersionForNumber,
  getProposalReturnsHistory,
  getProposalVersions,
  isProposalSuperseded,
} from '../lib/proposalDomain';
import { Icon } from '../components/ui/Icon';
import { StatusBadge } from '../components/ui/StatusBadge';

interface ProposalVersionsViewProps {
  proposal: Proposal;
  proposals: Proposal[];
  clients: Client[];
  profile: UserProfile;
  onNavigate: (screen: AppScreen) => void;
}

export const ProposalVersionsView: React.FC<ProposalVersionsViewProps> = ({
  proposal,
  proposals,
  clients,
  profile,
  onNavigate,
}) => {
  const [creatingFromId, setCreatingFromId] = useState<string | null>(null);
  const [showRevisionModal, setShowRevisionModal] = useState(false);
  const [revisionSource, setRevisionSource] = useState<Proposal | null>(null);
  const [revisionReason, setRevisionReason] = useState('');
  const [actionError, setActionError] = useState('');

  const versions = useMemo(
    () => getProposalVersions(proposals, proposal.number),
    [proposals, proposal.number]
  );

  const currentVersion = useMemo(
    () => getLatestVersionForNumber(proposals, proposal.number) || proposal,
    [proposals, proposal.number]
  );

  const previousVersions = useMemo(
    () => versions.filter((v) => v.id !== currentVersion.id),
    [versions, currentVersion.id]
  );

  const returnsCount = useMemo(
    () => getProposalReturnsHistory(proposals, proposal.number).length,
    [proposals, proposal.number]
  );

  const basePaddedNumber = formatProposalNumber(proposal.number, 1);

  const openRevisionPrompt = (source: Proposal, defaultReason = '') => {
    setActionError('');
    setRevisionSource(source);
    setRevisionReason(defaultReason);
    setShowRevisionModal(true);
  };

  const handleConfirmCreateRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisionSource) return;
    setActionError('');
    setCreatingFromId(revisionSource.id);
    try {
      const nextDraft = await createNewVersionFromProposal(
        revisionSource,
        clients,
        profile,
        proposals,
        revisionReason
      );
      setShowRevisionModal(false);
      setRevisionReason('');
      onNavigate({ name: 'proposal-new', draftId: nextDraft.id });
    } catch (err) {
      setActionError(formatFirestoreUserError(err));
    } finally {
      setCreatingFromId(null);
    }
  };

  const currentIsDraft = currentVersion.status === 'Rascunho';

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
          <span className="text-[#0B4D68] font-bold">Histórico de Versões</span>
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
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#0b1c30] tracking-tight">
                Histórico de Versões
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B]">
                Acompanhe a evolução, revisões e alterações da proposta {basePaddedNumber}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate({ name: 'proposal-returns', proposalId: currentVersion.id })}
            className="h-10 px-3.5 rounded-xl bg-white border border-[#CBD5E1] hover:bg-slate-50 text-[#00354a] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Icon name="forum" className="text-base text-[#0B4D68]" />
            <span>Histórico de retornos ({returnsCount})</span>
          </button>
        </div>
      </div>

      {/* Client Overview Card */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-full bg-[#0B4D68]/10 text-[#0B4D68] flex items-center justify-center shrink-0">
            <Icon name="person" className="text-2xl" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-[#0b1c30] truncate">
                {currentVersion.clientName}
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0B4D68] text-[11px] font-extrabold tabular-nums">
                {basePaddedNumber}
              </span>
            </div>
            <p className="text-xs text-[#41484d] mt-0.5 tabular-nums">
              {currentVersion.clientContact}
              {currentVersion.clientNeighborhood ? ` · ${currentVersion.clientNeighborhood}` : ''}
            </p>
            <p className="text-xs text-[#64748B] mt-1 truncate">{currentVersion.title}</p>
          </div>
        </div>

        <div className="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-3 sm:pt-0 border-[#E2E8F0]">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0B4D68]">
            Vigente (v{currentVersion.version})
          </span>
          <p className="text-xl sm:text-2xl font-extrabold text-[#00354a] tabular-nums">
            {formatBRL(currentVersion.total)}
          </p>
        </div>
      </section>

      {actionError && (
        <div className="p-4 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] text-xs font-semibold text-[#991B1B]">
          {actionError}
        </div>
      )}

      {/* Current / Vigente Version Highlight */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#0b1c30]">
              Versão Atual Vigente
            </h2>
          </div>
          <span className="text-xs text-[#64748B] tabular-nums">
            {versions.length} {versions.length === 1 ? 'versão emitida' : 'versões registradas'}
          </span>
        </div>

        <div className="bg-white rounded-2xl border-2 border-[#0B4D68] p-5 shadow-[0_4px_12px_rgba(11,77,104,0.08)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-extrabold text-[#0b1c30]">
                  Versão {currentVersion.version} (v{currentVersion.version})
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#00354a] text-white text-[11px] font-extrabold uppercase tracking-wide">
                  Vigente
                </span>
              </div>
              <p className="text-xs text-[#64748B] flex items-center gap-1 tabular-nums">
                <Icon name="schedule" className="text-sm" />
                <span>
                  {currentVersion.sentAt
                    ? `Enviada em ${formatDateTimeBR(currentVersion.sentAt)}`
                    : currentVersion.createdAtISO
                    ? `Criada em ${formatDateTimeBR(currentVersion.createdAtISO)}`
                    : `Emitida em ${formatDateBR(currentVersion.issueDate)}`}
                </span>
              </p>
            </div>

            <StatusBadge
              status={currentVersion.status}
              pendingFollowUp={currentVersion.pendingFollowUp}
            />
          </div>

          {/* Financials Box */}
          <div className="p-4 rounded-xl bg-[#F4F6F9] border border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <p className="text-xs font-semibold text-[#64748B]">Total da Proposta</p>
              <p className="text-2xl font-extrabold text-[#00354a] tabular-nums">
                {formatBRL(currentVersion.total)}
              </p>
              {currentVersion.discountAmount > 0 && (
                <p className="text-xs text-[#64748B] tabular-nums">
                  Subtotal: {formatBRL(currentVersion.subtotal)} · Desconto: -
                  {formatBRL(currentVersion.discountAmount)}
                </p>
              )}
            </div>
            <div className="sm:text-right flex flex-col justify-center">
              <p className="text-xs font-semibold text-[#64748B]">Validade da Proposta</p>
              <p className="text-sm font-bold text-[#0b1c30] tabular-nums">
                {formatDateBR(currentVersion.validUntil)}
              </p>
              <p className="text-xs text-[#41484d] mt-0.5">{currentVersion.paymentCondition}</p>
            </div>
          </div>

          {currentVersion.revisionReason && (
            <div className="p-3.5 rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] space-y-1">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0B4D68] flex items-center gap-1.5">
                <Icon name="edit_note" className="text-base" />
                <span>Motivo da revisão</span>
              </p>
              <p className="text-xs text-[#0b1c30] leading-relaxed">
                {currentVersion.revisionReason}
              </p>
            </div>
          )}

          {/* Scope summary */}
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#64748B] mb-2">
              Escopo atualizado ({currentVersion.items.length}{' '}
              {currentVersion.items.length === 1 ? 'item' : 'itens'})
            </p>
            <ul className="space-y-1.5">
              {currentVersion.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 text-xs text-[#0b1c30]"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Icon name="check_circle" className="text-sm text-[#10B981] shrink-0" />
                    <span className="truncate font-medium">
                      {item.description} ({item.quantity} {item.unit})
                    </span>
                  </span>
                  <span className="font-bold tabular-nums shrink-0">{formatBRL(item.total)}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Primary Actions */}
          <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                onNavigate(
                  currentIsDraft
                    ? { name: 'proposal-new', draftId: currentVersion.id }
                    : { name: 'proposal-tracking', proposalId: currentVersion.id }
                )
              }
              className="flex-1 min-w-[150px] h-11 px-4 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Icon name={currentIsDraft ? 'edit' : 'visibility'} className="text-lg" />
              <span>{currentIsDraft ? 'Continuar Rascunho' : 'Ver Proposta'}</span>
            </button>

            {!currentIsDraft && currentVersion.status !== 'Expirada' && (
              <a
                href={buildWhatsAppUrl(
                  currentVersion.clientContact,
                  buildProposalWhatsAppMessage(currentVersion)
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-[150px] h-11 px-4 rounded-xl bg-[#D1FAE5] hover:bg-[#A7F3D0] text-[#065F46] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2"
              >
                <Icon name="chat" className="text-lg" />
                <span>WhatsApp</span>
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Previous Superseded / Archived Versions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0b1c30]">
            Versões Anteriores (Substituídas / Arquivadas)
          </h2>
          <span className="text-xs font-semibold text-[#64748B] tabular-nums">
            {previousVersions.length}{' '}
            {previousVersions.length === 1 ? 'revisão anterior' : 'revisões anteriores'}
          </span>
        </div>

        {previousVersions.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 text-center space-y-2">
            <Icon name="layers" className="text-3xl text-[#94A3B8]" />
            <p className="text-sm font-bold text-[#0b1c30]">
              Esta ainda é a primeira versão deste orçamento
            </p>
            <p className="text-xs text-[#64748B] max-w-md mx-auto">
              Sempre que o cliente solicitar ajustes ou você precisar atualizar valores, crie uma nova versão para preservar o histórico anterior sem perda de dados.
            </p>
          </div>
        ) : (
          <div className="relative pl-5 space-y-4 before:content-[''] before:absolute before:left-[9px] before:top-4 before:bottom-4 before:w-0.5 before:bg-[#CBD5E1]">
            {previousVersions.map((ver) => {
              const isSup = isProposalSuperseded(ver);
              return (
                <div key={ver.id} className="relative">
                  <span className="w-4 h-4 rounded-full bg-white border-2 border-[#94A3B8] absolute -left-[19px] top-5" />
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_2px_6px_rgba(11,77,104,0.03)] space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-extrabold text-[#0b1c30]">
                            Versão {ver.version} (v{ver.version})
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#475569] text-[11px] font-bold">
                            {isSup
                              ? ver.supersededByVersion
                                ? `Substituída pela v${ver.supersededByVersion}`
                                : 'Substituída'
                              : 'Arquivada'}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                          {ver.sentAt
                            ? `Enviada em ${formatDateTimeBR(ver.sentAt)}`
                            : ver.createdAtISO
                            ? `Criada em ${formatDateTimeBR(ver.createdAtISO)}`
                            : `Emitida em ${formatDateBR(ver.issueDate)}`}{' '}
                          · Status original: {ver.status}
                        </p>
                      </div>

                      <div className="sm:text-right shrink-0">
                        <p className="text-[11px] font-semibold text-[#64748B]">Valor à época</p>
                        <p className="text-lg font-extrabold text-[#475569] tabular-nums line-through decoration-slate-400">
                          {formatBRL(ver.total)}
                        </p>
                      </div>
                    </div>

                    {ver.revisionReason && (
                      <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#41484d] flex items-start gap-2">
                        <Icon name="info" className="text-base text-[#0B4D68] shrink-0 mt-0.5" />
                        <span>
                          <strong>Resumo da versão:</strong> {ver.revisionReason}
                        </span>
                      </div>
                    )}

                    <div className="text-xs text-[#64748B] tabular-nums">
                      {ver.items.length} {ver.items.length === 1 ? 'item' : 'itens'} · Condição:{' '}
                      {ver.paymentCondition}
                    </div>

                    <div className="pt-2 border-t border-[#E2E8F0] flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate({ name: 'proposal-tracking', proposalId: ver.id })
                        }
                        className="h-10 px-3.5 rounded-xl border border-[#CBD5E1] bg-white hover:bg-slate-50 text-[#0b1c30] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Icon name="visibility" className="text-base text-[#0B4D68]" />
                        <span>Consultar v{ver.version}</span>
                      </button>

                      <button
                        type="button"
                        disabled={creatingFromId !== null}
                        onClick={() =>
                          openRevisionPrompt(
                            ver,
                            `Restauração a partir da v${ver.version} (${formatBRL(ver.total)})`
                          )
                        }
                        className="h-10 px-3.5 rounded-xl bg-[#F4F6F9] hover:bg-slate-200 text-[#00354a] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Icon name="restore" className="text-base" />
                        <span>Restaurar como Base</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Audit Guarantee Banner */}
      <section className="bg-[#F0F9FF] rounded-2xl border border-[#BAE6FD] p-4 flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-white text-[#0B4D68] flex items-center justify-center shrink-0 border border-[#BAE6FD]">
          <Icon name="verified_user" className="text-xl" />
        </div>
        <div>
          <p className="text-sm font-bold text-[#0b1c30]">Rastreabilidade e Segurança OrçaJá</p>
          <p className="text-xs text-[#41484d] mt-0.5 leading-relaxed">
            Versões substituídas permanecem bloqueadas contra edição, envio e aceite para evitar divergências de valores entre você e o cliente.
          </p>
        </div>
      </section>

      {/* Bottom CTA */}
      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => onNavigate({ name: 'proposal-print', proposalId: currentVersion.id })}
          className="h-11 px-4 rounded-xl bg-white border border-[#CBD5E1] hover:bg-slate-50 text-[#0b1c30] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Icon name="picture_as_pdf" className="text-lg" />
          <span>Imprimir / PDF vigente</span>
        </button>

        <button
          type="button"
          disabled={creatingFromId !== null}
          onClick={() =>
            openRevisionPrompt(
              currentVersion,
              `Nova revisão com base na v${currentVersion.version}`
            )
          }
          className="flex-1 h-11 px-5 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Icon name="add_circle" className="text-lg" />
          <span>Criar nova revisão (v{Math.max(...versions.map((v) => v.version), 1) + 1})</span>
        </button>
      </div>

      {/* Modal: Motivo da Revisão */}
      {showRevisionModal && revisionSource && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E8F0] shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
              <h2 className="text-base font-bold text-[#0b1c30]">
                Criar Nova Versão de Orçamento
              </h2>
              <button
                type="button"
                onClick={() => setShowRevisionModal(false)}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:bg-slate-100 cursor-pointer"
              >
                <Icon name="close" />
              </button>
            </div>

            <form onSubmit={handleConfirmCreateRevision} className="p-5 space-y-4">
              <p className="text-xs text-[#41484d] leading-relaxed">
                A nova versão será criada em <strong>Rascunho</strong> com base na{' '}
                <strong>v{revisionSource.version}</strong> e substituirá a versão vigente atual no fluxo ativo.
              </p>

              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  Motivo da revisão (opcional)
                </label>
                <textarea
                  rows={3}
                  value={revisionReason}
                  onChange={(e) => setRevisionReason(e.target.value)}
                  maxLength={FIELD_LIMITS.revisionReasonMax}
                  placeholder="Ex.: Inclusão de ponto extra ou concessão de desconto para pagamento à vista."
                  className="w-full p-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                />
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowRevisionModal(false)}
                  className="h-11 px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#41484d] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creatingFromId !== null}
                  className="flex-1 h-11 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
                >
                  {creatingFromId !== null ? 'Criando versão...' : 'Gerar rascunho da revisão'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
