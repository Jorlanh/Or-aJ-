import React, { useState } from 'react';
import { AppScreen, Client, FIELD_LIMITS, Proposal, TERMINAL_STATUSES, UserProfile } from '../types/orcaja';
import {
  createNewVersionFromProposal,
  decideProposal,
  markProposalWaiting,
  registerPendingFollowUp,
} from '../services/firestoreService';
import {
  buildProposalWhatsAppMessage,
  buildWhatsAppUrl,
  formatBRL,
  formatDateBR,
  formatDateTimeBR,
  formatProposalNumber,
  formatSaveErrorMessage,
  getPublicProposalUrl,
} from '../lib/formatters';
import { Icon } from '../components/ui/Icon';
import { StatusBadge } from '../components/ui/StatusBadge';

interface ProposalTrackingViewProps {
  proposal: Proposal;
  allProposals?: Proposal[];
  clients: Client[];
  profile: UserProfile;
  openDecisionInitially?: boolean;
  onNavigate: (screen: AppScreen) => void;
  onOpenPublicPreview: (proposalId: string) => void;
}

export const ProposalTrackingView: React.FC<ProposalTrackingViewProps> = ({
  proposal,
  allProposals = [],
  clients,
  profile,
  openDecisionInitially = false,
  onNavigate,
  onOpenPublicPreview,
}) => {
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [followUpNote, setFollowUpNote] = useState('');
  const [followUpError, setFollowUpError] = useState('');
  const [followUpSaveError, setFollowUpSaveError] = useState('');
  const [markPendingTag, setMarkPendingTag] = useState(true);
  const [savingFollowUp, setSavingFollowUp] = useState(false);

  const [showDecisionModal, setShowDecisionModal] = useState(openDecisionInitially);
  const [decisionOutcome, setDecisionOutcome] = useState<'Aprovada' | 'Recusada'>('Aprovada');
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [savingDecision, setSavingDecision] = useState(false);

  const [markingWaiting, setMarkingWaiting] = useState(false);
  const [creatingVersion, setCreatingVersion] = useState(false);
  const [actionError, setActionError] = useState('');
  const [lastFailedAction, setLastFailedAction] = useState<'waiting' | 'version' | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const isTerminal = TERMINAL_STATUSES.includes(proposal.status);
  const isDraft = proposal.status === 'Rascunho';
  const numLabel = formatProposalNumber(proposal.number, proposal.version);
  const publicUrl = getPublicProposalUrl(proposal.id);
  const parentProposal = proposal.parentProposalId
    ? allProposals.find((p) => p.id === proposal.parentProposalId) || null
    : null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // clipboard fallback ignored
    }
  };

  const handleMarkWaiting = async () => {
    setActionError('');
    setLastFailedAction('waiting');
    setMarkingWaiting(true);
    try {
      await markProposalWaiting(proposal);
      setLastFailedAction(null);
    } catch (err) {
      setActionError(
        formatSaveErrorMessage(
          err,
          'Não foi possível atualizar o status. Os dados foram preservados; tente novamente.'
        )
      );
    } finally {
      setMarkingWaiting(false);
    }
  };

  const submitFollowUp = async () => {
    if (!followUpNote.trim()) {
      setFollowUpError('Informe uma anotação de contato.');
      return;
    }
    setFollowUpError('');
    setFollowUpSaveError('');
    setSavingFollowUp(true);
    try {
      await registerPendingFollowUp(proposal, followUpNote, markPendingTag);
      setFollowUpNote('');
      setShowFollowUpModal(false);
    } catch (err) {
      setFollowUpSaveError(
        formatSaveErrorMessage(
          err,
          'Não foi possível registrar o retorno. Sua anotação foi preservada; tente novamente.'
        )
      );
    } finally {
      setSavingFollowUp(false);
    }
  };

  const handleSaveFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitFollowUp();
  };

  const submitDecision = async () => {
    setDecisionError('');
    setSavingDecision(true);
    try {
      await decideProposal(proposal, decisionOutcome, decisionNote);
      setDecisionNote('');
      setShowDecisionModal(false);
    } catch (err) {
      setDecisionError(
        formatSaveErrorMessage(
          err,
          'Não foi possível registrar a decisão. Os dados foram preservados; tente novamente.'
        )
      );
    } finally {
      setSavingDecision(false);
    }
  };

  const handleSaveDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitDecision();
  };

  const handleCreateNewVersion = async () => {
    setActionError('');
    setLastFailedAction('version');
    setCreatingVersion(true);
    try {
      const nextDraft = await createNewVersionFromProposal(proposal, clients, profile);
      setLastFailedAction(null);
      onNavigate({ name: 'proposal-new', draftId: nextDraft.id });
    } catch (err) {
      setActionError(
        formatSaveErrorMessage(
          err,
          'Não foi possível criar a nova versão. Tente novamente.'
        )
      );
    } finally {
      setCreatingVersion(false);
    }
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'proposals' })}
            className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0b1c30] hover:bg-slate-50 cursor-pointer"
            aria-label="Voltar"
          >
            <Icon name="arrow_back" className="text-xl" />
          </button>
          <div>
            <p className="text-xs font-extrabold text-[#0B4D68] tabular-nums">{numLabel}</p>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0b1c30] tracking-tight">
              Acompanhamento do Orçamento
            </h1>
          </div>
        </div>

        <StatusBadge status={proposal.status} pendingFollowUp={proposal.pendingFollowUp} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Main Column */}
        <div className="lg:col-span-7 space-y-5">
          {/* Summary Card */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-lg font-extrabold text-[#0b1c30]">{proposal.clientName}</h2>
                <p className="text-sm text-[#41484d] mt-0.5">{proposal.title}</p>
                <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                  Versão {proposal.version || 1} · Emitido em {formatDateBR(proposal.issueDate)} · Válido até{' '}
                  {formatDateBR(proposal.validUntil)}
                </p>
                {parentProposal && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({ name: 'proposal-tracking', proposalId: parentProposal.id })
                    }
                    className="mt-1 text-xs font-bold text-[#0B4D68] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Icon name="history" className="text-sm" />
                    <span>Originada da v{parentProposal.version} ({parentProposal.status})</span>
                  </button>
                )}
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs font-semibold text-[#64748B]">Valor total</p>
                <p className="text-2xl font-extrabold text-[#00354a] tabular-nums">
                  {formatBRL(proposal.total)}
                </p>
              </div>
            </div>

            {proposal.clientNote && (
              <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
                <p className="font-bold mb-0.5">Observação registrada na resposta:</p>
                <p>{proposal.clientNote}</p>
              </div>
            )}

            {/* Quick Actions Row */}
            <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap gap-2">
              {!isDraft && (
                <a
                  href={buildWhatsAppUrl(proposal.clientContact, buildProposalWhatsAppMessage(proposal))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-10 px-3.5 rounded-xl bg-[#D1FAE5] text-[#065F46] hover:bg-[#A7F3D0] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Icon name="chat" className="text-base" />
                  <span>Enviar no WhatsApp</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => onNavigate({ name: 'proposal-print', proposalId: proposal.id })}
                className="h-10 px-3.5 rounded-xl bg-[#F4F6F9] text-[#0b1c30] hover:bg-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Icon name="picture_as_pdf" className="text-base" />
                <span>Imprimir / PDF</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate({ name: 'proposal-history', proposalId: proposal.id })}
                className="h-10 px-3.5 rounded-xl bg-[#F4F6F9] text-[#0b1c30] hover:bg-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Icon name="history" className="text-base" />
                <span>Histórico de retornos</span>
              </button>

              {!isDraft && (
                <>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="h-10 px-3.5 rounded-xl bg-[#F4F6F9] text-[#0b1c30] hover:bg-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Icon name={copiedLink ? 'check' : 'content_copy'} className="text-base" />
                    <span>{copiedLink ? 'Link copiado!' : 'Copiar link público'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPublicPreview(proposal.id)}
                    className="h-10 px-3.5 rounded-xl border border-[#CBD5E1] text-[#00354a] hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Icon name="visibility" className="text-base" />
                    <span>Visão do Cliente</span>
                  </button>
                </>
              )}
            </div>
          </section>

          {/* Items snapshot (read-only) */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)] space-y-3">
            <h3 className="text-sm font-bold text-[#0b1c30]">Itens da proposta</h3>
            <div className="divide-y divide-[#E2E8F0]">
              {proposal.items.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0b1c30] truncate">{item.description}</p>
                    <p className="text-xs text-[#64748B] tabular-nums">
                      {item.quantity} {item.unit} × {formatBRL(item.unitPrice)}
                    </p>
                  </div>
                  <p className="font-bold text-[#0b1c30] tabular-nums shrink-0">
                    {formatBRL(item.total)}
                  </p>
                </div>
              ))}
            </div>
            {proposal.discountAmount > 0 && (
              <div className="pt-2 border-t border-[#E2E8F0] flex justify-between text-xs font-semibold text-[#065F46]">
                <span>Desconto aplicado</span>
                <span className="tabular-nums">- {formatBRL(proposal.discountAmount)}</span>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Workflow Actions + History */}
        <div className="lg:col-span-5 space-y-5">
          {/* Action Box */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)] space-y-3">
            <h3 className="text-sm font-bold text-[#0b1c30]">Próximas ações</h3>

            {isDraft && (
              <div className="space-y-2.5">
                <p className="text-xs text-[#64748B]">
                  Este orçamento ainda é um rascunho e não foi enviado ao cliente.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'proposal-review', proposalId: proposal.id })}
                  className="w-full h-11 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm cursor-pointer"
                >
                  Revisar e confirmar envio
                </button>
              </div>
            )}

            {actionError && (
              <div className="p-3.5 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] space-y-2">
                <p className="text-xs font-semibold">{actionError}</p>
                {lastFailedAction && (
                  <button
                    type="button"
                    disabled={markingWaiting || creatingVersion}
                    onClick={() =>
                      lastFailedAction === 'waiting'
                        ? handleMarkWaiting()
                        : handleCreateNewVersion()
                    }
                    className="h-9 px-3.5 rounded-xl bg-[#ba1a1a] hover:bg-[#991B1B] text-white font-bold text-xs cursor-pointer disabled:opacity-60"
                  >
                    Tentar novamente
                  </button>
                )}
              </div>
            )}

            {!isDraft && !isTerminal && (
              <div className="space-y-2.5">
                {proposal.status === 'Enviada' && (
                  <button
                    type="button"
                    disabled={markingWaiting}
                    onClick={handleMarkWaiting}
                    className="w-full h-11 rounded-xl bg-[#FEF3C7] border border-[#FCD34D] text-[#B45309] hover:bg-[#FDE68A] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Icon name="schedule" className="text-lg" />
                    <span>
                      {markingWaiting ? 'Atualizando...' : 'Marcar como Aguardando resposta'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setFollowUpError('');
                    setFollowUpSaveError('');
                    setMarkPendingTag(true);
                    setShowFollowUpModal(true);
                  }}
                  className="w-full h-11 rounded-xl border-[1.5px] border-[#0B4D68] text-[#00354a] hover:bg-[#0B4D68]/5 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Icon name="notifications_active" className="text-lg text-[#F59E0B]" />
                  <span>Registrar retorno pendente</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDecisionOutcome('Aprovada');
                    setShowDecisionModal(true);
                  }}
                  className="w-full h-11 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Icon name="fact_check" className="text-lg" />
                  <span>Marcar como Aprovada ou Recusada</span>
                </button>
              </div>
            )}

            {isTerminal && (
              <div className="space-y-3">
                <p className="text-xs text-[#41484d] leading-relaxed">
                  Esta proposta está encerrada como <strong>{proposal.status}</strong>. Para enviar novos valores ou condições, crie uma nova versão.
                </p>
                <button
                  type="button"
                  disabled={creatingVersion}
                  onClick={handleCreateNewVersion}
                  className="w-full h-11 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Icon name="content_copy" className="text-lg" />
                  <span>{creatingVersion ? 'Criando versão...' : 'Criar nova versão'}</span>
                </button>
              </div>
            )}
          </section>

          {/* History Timeline */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0b1c30]">Histórico do orçamento</h3>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'proposal-history', proposalId: proposal.id })}
                className="text-xs font-bold text-[#0B4D68] hover:underline cursor-pointer"
              >
                Ver histórico completo
              </button>
            </div>

            <div className="space-y-3.5">
              {[...proposal.history].reverse().map((evt) => (
                <div key={evt.id} className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-[#F4F6F9] border border-[#E2E8F0] flex items-center justify-center shrink-0 mt-0.5">
                    <Icon
                      name={
                        evt.type.includes('approved')
                          ? 'check_circle'
                          : evt.type === 'refused'
                          ? 'cancel'
                          : evt.type === 'expired'
                          ? 'event_busy'
                          : evt.type === 'follow_up' || evt.type === 'client_adjustment'
                          ? 'notifications_active'
                          : evt.type === 'sent'
                          ? 'send'
                          : 'history'
                      }
                      className="text-[15px] text-[#0B4D68]"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#0b1c30]">{evt.label}</p>
                    {evt.note && (
                      <p className="text-xs text-[#41484d] mt-0.5 leading-relaxed">{evt.note}</p>
                    )}
                    <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                      {formatDateTimeBR(evt.at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Modal: Registrar Retorno Pendente */}
      {showFollowUpModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E8F0] shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
              <h2 className="text-base font-bold text-[#0b1c30]">Registrar Retorno Pendente</h2>
              <button
                type="button"
                onClick={() => setShowFollowUpModal(false)}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:bg-slate-100 cursor-pointer"
              >
                <Icon name="close" />
              </button>
            </div>

            <form onSubmit={handleSaveFollowUp} noValidate className="p-5 space-y-4">
              <p className="text-xs text-[#64748B]">
                Registre uma anotação de acompanhamento sem alterar os valores da proposta.
              </p>

              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  Anotação do contato *
                </label>
                <textarea
                  rows={3}
                  value={followUpNote}
                  onChange={(e) => setFollowUpNote(e.target.value)}
                  maxLength={FIELD_LIMITS.notesMax}
                  placeholder="Ex.: Cliente pediu para confirmar na sexta-feira pela manhã."
                  className="w-full p-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                />
              </div>

              {followUpError && (
                <p className="text-xs font-semibold text-[#ba1a1a]">{followUpError}</p>
              )}

              {followUpSaveError && (
                <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] space-y-2">
                  <p className="text-xs font-semibold">{followUpSaveError}</p>
                  <button
                    type="button"
                    disabled={savingFollowUp}
                    onClick={submitFollowUp}
                    className="h-9 px-3 rounded-lg bg-[#ba1a1a] hover:bg-[#991B1B] text-white font-bold text-xs cursor-pointer disabled:opacity-60"
                  >
                    Tentar novamente
                  </button>
                </div>
              )}

              <label className="flex items-center gap-2.5 text-sm text-[#0b1c30] cursor-pointer">
                <input
                  type="checkbox"
                  checked={markPendingTag}
                  onChange={(e) => setMarkPendingTag(e.target.checked)}
                  className="w-4 h-4 accent-[#0B4D68]"
                />
                <span>Manter etiqueta "Retorno pendente" ativa</span>
              </label>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowFollowUpModal(false)}
                  className="h-11 px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#41484d] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingFollowUp}
                  className="flex-1 h-11 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
                >
                  {savingFollowUp ? 'Registrando...' : 'Salvar anotação'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal / Tela 8: Marcar como Aprovada ou Recusada */}
      {showDecisionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E8F0] shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
              <h2 className="text-base font-bold text-[#0b1c30]">
                Marcar como Aprovada ou Recusada
              </h2>
              <button
                type="button"
                onClick={() => setShowDecisionModal(false)}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:bg-slate-100 cursor-pointer"
              >
                <Icon name="close" />
              </button>
            </div>

            <form onSubmit={handleSaveDecision} className="p-5 space-y-4">
              <div className="p-3.5 rounded-xl bg-[#F4F6F9] flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-[#0B4D68] tabular-nums">{numLabel}</p>
                  <p className="text-sm font-bold text-[#0b1c30]">{proposal.clientName}</p>
                </div>
                <p className="text-base font-extrabold text-[#00354a] tabular-nums">
                  {formatBRL(proposal.total)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDecisionOutcome('Aprovada')}
                  className={`h-14 rounded-xl border-2 font-bold text-sm flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                    decisionOutcome === 'Aprovada'
                      ? 'bg-[#D1FAE5] border-[#10B981] text-[#065F46]'
                      : 'border-[#E2E8F0] text-[#64748B]'
                  }`}
                >
                  <Icon name="check_circle" className="text-xl" />
                  <span>Aprovada</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDecisionOutcome('Recusada')}
                  className={`h-14 rounded-xl border-2 font-bold text-sm flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                    decisionOutcome === 'Recusada'
                      ? 'bg-[#FEE2E2] border-[#EF4444] text-[#991B1B]'
                      : 'border-[#E2E8F0] text-[#64748B]'
                  }`}
                >
                  <Icon name="cancel" className="text-xl" />
                  <span>Recusada</span>
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  Observação / Motivo (opcional)
                </label>
                <textarea
                  rows={2}
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  maxLength={FIELD_LIMITS.notesMax}
                  placeholder={
                    decisionOutcome === 'Aprovada'
                      ? 'Ex.: Início agendado para segunda-feira às 8h.'
                      : 'Ex.: Cliente fechou outra data ou optou por outro escopo.'
                  }
                  className="w-full p-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                />
              </div>

              {decisionError && (
                <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] space-y-2">
                  <p className="text-xs font-semibold">{decisionError}</p>
                  <button
                    type="button"
                    disabled={savingDecision}
                    onClick={submitDecision}
                    className="h-9 px-3 rounded-lg bg-[#ba1a1a] hover:bg-[#991B1B] text-white font-bold text-xs cursor-pointer disabled:opacity-60"
                  >
                    Tentar novamente
                  </button>
                </div>
              )}

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowDecisionModal(false)}
                  className="h-11 px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#41484d] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingDecision}
                  className={`flex-1 h-11 rounded-xl text-white font-bold text-sm cursor-pointer disabled:opacity-60 ${
                    decisionOutcome === 'Aprovada'
                      ? 'bg-[#10B981] hover:bg-[#059669]'
                      : 'bg-[#EF4444] hover:bg-[#DC2626]'
                  }`}
                >
                  {savingDecision ? 'Salvando...' : `Confirmar ${decisionOutcome}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
