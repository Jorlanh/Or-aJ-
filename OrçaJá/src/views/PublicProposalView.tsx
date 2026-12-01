import React, { useEffect, useState } from 'react';
import { Proposal } from '../types/orcaja';
import {
  submitPublicClientResponse,
  subscribePublicProposal,
} from '../services/firestoreService';
import {
  buildWhatsAppUrl,
  formatBRL,
  formatDateBR,
  formatDateTimeBR,
  formatProposalNumber,
  formatSaveErrorMessage,
  isProposalPastValidUntil,
} from '../lib/formatters';
import { Logo } from '../components/ui/Logo';
import { Icon } from '../components/ui/Icon';
import { StatusBadge } from '../components/ui/StatusBadge';

interface PublicProposalViewProps {
  proposalId: string;
  onExitPreview?: () => void;
}

export const PublicProposalView: React.FC<PublicProposalViewProps> = ({
  proposalId,
  onExitPreview,
}) => {
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [showAdjustForm, setShowAdjustForm] = useState(false);
  const [adjustNote, setAdjustNote] = useState('');
  const [submitting, setSubmitting] = useState<'approve' | 'adjust' | 'refuse' | null>(null);
  const [lastFailedAction, setLastFailedAction] = useState<'approve' | 'adjust' | 'refuse' | null>(
    null
  );
  const [actionError, setActionError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    setLoading(true);
    setLoadError('');
    const unsub = subscribePublicProposal(
      proposalId,
      (doc) => {
        setProposal(doc);
        setLoading(false);
      },
      () => {
        setLoadError(
          'Esta proposta não está disponível para visualização pública ou ainda é um rascunho.'
        );
        setLoading(false);
      }
    );
    return () => unsub();
  }, [proposalId]);

  const handleApprove = async () => {
    if (!proposal) return;
    setActionError('');
    setLastFailedAction('approve');
    setSubmitting('approve');
    try {
      await submitPublicClientResponse(proposal, 'approve', '');
      setLastFailedAction(null);
      setSuccessMsg('Proposta aprovada com sucesso! O prestador já foi notificado.');
    } catch (err) {
      setActionError(
        formatSaveErrorMessage(
          err,
          'Não foi possível registrar sua aprovação. Tente novamente.'
        )
      );
    } finally {
      setSubmitting(null);
    }
  };

  const [showRefuseForm, setShowRefuseForm] = useState(false);
  const [refuseNote, setRefuseNote] = useState('');

  const submitAdjustment = async () => {
    if (!proposal) return;
    if (adjustNote.trim().length < 3) {
      setLastFailedAction(null);
      setActionError('Descreva o ajuste desejado (pelo menos 3 caracteres).');
      return;
    }
    setActionError('');
    setLastFailedAction('adjust');
    setSubmitting('adjust');
    try {
      await submitPublicClientResponse(proposal, 'request_adjustment', adjustNote);
      setLastFailedAction(null);
      setShowAdjustForm(false);
      setAdjustNote('');
      setSuccessMsg('Solicitação de ajuste enviada! O prestador retornará em breve.');
    } catch (err) {
      setActionError(
        formatSaveErrorMessage(
          err,
          'Não foi possível enviar a solicitação. Seu texto foi preservado; tente novamente.'
        )
      );
    } finally {
      setSubmitting(null);
    }
  };

  const handleRequestAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitAdjustment();
  };

  const submitRefuse = async () => {
    if (!proposal) return;
    setActionError('');
    setLastFailedAction('refuse');
    setSubmitting('refuse');
    try {
      await submitPublicClientResponse(proposal, 'refuse', refuseNote);
      setLastFailedAction(null);
      setShowRefuseForm(false);
      setRefuseNote('');
      setSuccessMsg('Resposta registrada. Agradecemos o retorno.');
    } catch (err) {
      setActionError(
        formatSaveErrorMessage(
          err,
          'Não foi possível registrar a recusa. Os dados foram preservados; tente novamente.'
        )
      );
    } finally {
      setSubmitting(null);
    }
  };

  const handleRefuse = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitRefuse();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center max-w-sm w-full">
          <div className="w-10 h-10 border-4 border-[#0B4D68]/20 border-t-[#0B4D68] rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#41484d]">Carregando proposta...</p>
        </div>
      </div>
    );
  }

  if (loadError || !proposal) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-7 text-center max-w-md w-full space-y-4">
          <div className="flex justify-center">
            <Logo size="md" />
          </div>
          <Icon name="lock" className="text-4xl text-[#64748B]" />
          <h1 className="text-lg font-bold text-[#0b1c30]">Proposta indisponível</h1>
          <p className="text-sm text-[#41484d]">
            {loadError || 'Não encontramos uma proposta publicada com este link.'}
          </p>
          {onExitPreview && (
            <button
              type="button"
              onClick={onExitPreview}
              className="h-11 px-5 rounded-xl bg-[#00354a] text-white font-bold text-sm cursor-pointer"
            >
              Voltar ao OrçaJá
            </button>
          )}
        </div>
      </div>
    );
  }

  const expiredByDate = isProposalPastValidUntil(proposal.validUntil);
  const canRespond =
    (proposal.status === 'Enviada' || proposal.status === 'Aguardando resposta') &&
    !expiredByDate;
  const numLabel = formatProposalNumber(proposal.number, proposal.version);

  return (
    <div className="min-h-screen bg-[#F4F6F9] pb-12">
      {/* Header */}
      <header className="bg-white border-b border-[#E2E8F0] sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Logo size="sm" />
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold text-[#00354a] tabular-nums">
              Orçamento {numLabel}
            </span>
            {onExitPreview && (
              <button
                type="button"
                onClick={onExitPreview}
                className="h-9 px-3 rounded-xl bg-[#F4F6F9] text-xs font-bold text-[#0b1c30] hover:bg-slate-200 cursor-pointer"
              >
                Voltar ao app
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 space-y-5">
        {/* Status & Intro */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 shadow-[0_2px_6px_rgba(11,77,104,0.04)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#64748B]">Proposta preparada para</p>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#0b1c30]">
                {proposal.clientName}
              </h1>
            </div>
            <StatusBadge
              status={expiredByDate && canRespond === false && proposal.status !== 'Aprovada' && proposal.status !== 'Recusada' ? 'Expirada' : proposal.status}
              pendingFollowUp={proposal.pendingFollowUp}
            />
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#41484d]">
            <div>
              <p className="font-bold text-[#0b1c30] text-sm">{proposal.providerName}</p>
              <p>
                {[proposal.providerSpecialty, proposal.providerCity].filter(Boolean).join(' · ')}
              </p>
            </div>
            {proposal.providerPhone && (
              <a
                href={buildWhatsAppUrl(proposal.providerPhone)}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3 rounded-xl bg-[#D1FAE5] text-[#065F46] font-bold inline-flex items-center gap-1.5 w-fit"
              >
                <Icon name="chat" className="text-base" />
                <span>Falar com o prestador</span>
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B] tabular-nums">
            <span>Emissão: {formatDateBR(proposal.issueDate)}</span>
            <span>·</span>
            <span>
              Validade: <strong className="text-[#0b1c30]">{formatDateBR(proposal.validUntil)}</strong>
            </span>
          </div>
        </div>

        {/* Success Feedback */}
        {successMsg && (
          <div className="p-4 rounded-2xl bg-[#D1FAE5] border border-[#A7F3D0] text-[#065F46] text-sm font-bold flex items-center gap-2.5">
            <Icon name="check_circle" className="text-xl shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Proposal Items & Totals */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 shadow-[0_2px_6px_rgba(11,77,104,0.04)] space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#64748B]">Serviço</p>
            <h2 className="text-base sm:text-lg font-bold text-[#0b1c30] mt-0.5">
              {proposal.title}
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                  <th className="py-2 pr-3">Descrição</th>
                  <th className="py-2 px-2 text-right">Qtd</th>
                  <th className="py-2 px-2 text-right">Unitário</th>
                  <th className="py-2 pl-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {proposal.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-[#0b1c30]">{item.description}</p>
                      <p className="text-xs text-[#64748B]">
                        {item.type === 'servico' ? 'Serviço' : 'Material'} · {item.unit}
                      </p>
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums text-[#41484d]">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="py-3 px-2 text-right tabular-nums text-[#41484d]">
                      {formatBRL(item.unitPrice)}
                    </td>
                    <td className="py-3 pl-2 text-right tabular-nums font-bold text-[#0b1c30]">
                      {formatBRL(item.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] space-y-2 max-w-xs ml-auto">
            <div className="flex justify-between text-sm text-[#41484d]">
              <span>Subtotal</span>
              <span className="font-semibold tabular-nums">{formatBRL(proposal.subtotal)}</span>
            </div>
            {proposal.discountAmount > 0 && (
              <div className="flex justify-between text-sm text-[#065F46]">
                <span>Desconto</span>
                <span className="font-semibold tabular-nums">
                  - {formatBRL(proposal.discountAmount)}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-[#E2E8F0] flex justify-between items-baseline">
              <span className="text-base font-bold text-[#0b1c30]">Total</span>
              <span className="text-2xl font-extrabold text-[#00354a] tabular-nums">
                {formatBRL(proposal.total)}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs font-semibold text-[#64748B]">Condição de pagamento</p>
              <p className="font-semibold text-[#0b1c30] mt-0.5">{proposal.paymentCondition}</p>
            </div>
            {proposal.notes && (
              <div>
                <p className="text-xs font-semibold text-[#64748B]">Observações</p>
                <p className="text-[#41484d] mt-0.5">{proposal.notes}</p>
              </div>
            )}
          </div>
        </div>

        {/* Client Action Box */}
        {canRespond ? (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 shadow-[0_2px_6px_rgba(11,77,104,0.04)] space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#0b1c30]">Sua resposta sobre esta proposta</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Aprove, solicite um ajuste ou recuse diretamente por aqui.
              </p>
            </div>

            {actionError && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-xs font-semibold">{actionError}</p>
                {lastFailedAction && (
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() =>
                      lastFailedAction === 'approve'
                        ? handleApprove()
                        : lastFailedAction === 'adjust'
                        ? submitAdjustment()
                        : submitRefuse()
                    }
                    className="h-9 px-3 rounded-lg bg-[#ba1a1a] hover:bg-[#991B1B] text-white font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    Tentar novamente
                  </button>
                )}
              </div>
            )}

            {!showAdjustForm && !showRefuseForm ? (
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={handleApprove}
                  className="flex-1 h-12 px-4 rounded-xl bg-[#10B981] hover:bg-[#059669] active:scale-[0.98] transition-all text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Icon name="check_circle" className="text-xl" />
                  <span>{submitting === 'approve' ? 'Aprovando...' : 'Aprovar proposta'}</span>
                </button>

                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => {
                    setActionError('');
                    setShowAdjustForm(true);
                  }}
                  className="flex-1 h-12 px-4 rounded-xl border-[1.5px] border-[#F59E0B] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Icon name="edit_note" className="text-xl" />
                  <span>Solicitar ajuste</span>
                </button>

                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => {
                    setActionError('');
                    setShowRefuseForm(true);
                  }}
                  className="h-12 px-4 rounded-xl border border-[#FECACA] bg-[#FEE2E2]/60 text-[#991B1B] hover:bg-[#FEE2E2] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Icon name="cancel" className="text-xl" />
                  <span>Recusar</span>
                </button>
              </div>
            ) : showAdjustForm ? (
              <form onSubmit={handleRequestAdjustment} noValidate className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                    O que você gostaria de ajustar na proposta? *
                  </label>
                  <textarea
                    rows={3}
                    value={adjustNote}
                    onChange={(e) => setAdjustNote(e.target.value)}
                    placeholder="Ex.: Gostaria de incluir mais um ponto de tomada ou alterar a forma de pagamento..."
                    className="w-full p-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                  />
                </div>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActionError('');
                      setShowAdjustForm(false);
                    }}
                    className="h-11 px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#41484d] cursor-pointer"
                  >
                    Voltar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting !== null}
                    className="flex-1 h-11 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
                  >
                    {submitting === 'adjust' ? 'Enviando...' : 'Enviar solicitação de ajuste'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRefuse} noValidate className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                    Motivo da recusa (opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={refuseNote}
                    onChange={(e) => setRefuseNote(e.target.value)}
                    placeholder="Ex.: Vou adiar o serviço para o próximo mês."
                    className="w-full p-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                  />
                </div>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActionError('');
                      setShowRefuseForm(false);
                    }}
                    className="h-11 px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#41484d] cursor-pointer"
                  >
                    Voltar
                  </button>
                  <button
                    type="submit"
                    disabled={submitting !== null}
                    className="flex-1 h-11 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
                  >
                    {submitting === 'refuse' ? 'Confirmando...' : 'Confirmar recusa'}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 text-center space-y-2">
            <p className="text-sm font-bold text-[#0b1c30]">
              {proposal.status === 'Aprovada'
                ? 'Esta proposta já foi aprovada.'
                : proposal.status === 'Recusada'
                ? 'Esta proposta foi recusada.'
                : 'O prazo de validade desta proposta foi encerrado.'}
            </p>
            {proposal.respondedAt && (
              <p className="text-xs text-[#64748B] tabular-nums">
                Registrado em {formatDateTimeBR(proposal.respondedAt)}
              </p>
            )}
            {proposal.clientNote && (
              <p className="text-xs text-[#41484d] italic">"{proposal.clientNote}"</p>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
