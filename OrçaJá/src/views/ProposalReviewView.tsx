import React, { useState } from 'react';
import { AppScreen, Proposal } from '../types/orcaja';
import {
  confirmSendProposal,
  computeProposalFinancials,
  deleteDraftProposal,
} from '../services/firestoreService';
import {
  buildProposalWhatsAppMessage,
  buildWhatsAppUrl,
  formatBRL,
  formatDateBR,
  formatProposalNumber,
  formatSaveErrorMessage,
  getPublicProposalUrl,
} from '../lib/formatters';
import { Icon } from '../components/ui/Icon';
import { StatusBadge } from '../components/ui/StatusBadge';

interface ProposalReviewViewProps {
  proposal: Proposal;
  onNavigate: (screen: AppScreen) => void;
}

export const ProposalReviewView: React.FC<ProposalReviewViewProps> = ({
  proposal,
  onNavigate,
}) => {
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState('');
  const [lastFailedAction, setLastFailedAction] = useState<'send' | 'delete' | null>(null);

  const isDraft = proposal.status === 'Rascunho';
  const numLabel = formatProposalNumber(proposal.number, proposal.version);
  const publicUrl = getPublicProposalUrl(proposal.id);

  let proposalValidationError = '';
  try {
    computeProposalFinancials(
      proposal.items,
      proposal.discountType,
      proposal.discountValue
    );
  } catch (err) {
    proposalValidationError =
      err instanceof Error ? err.message : 'Orçamento com valores inválidos.';
  }

  const handleConfirmSend = async () => {
    setActionError('');
    if (proposalValidationError) {
      setLastFailedAction(null);
      setActionError(proposalValidationError);
      return;
    }
    setSending(true);
    setLastFailedAction('send');
    try {
      await confirmSendProposal(proposal);
      const waUrl = buildWhatsAppUrl(
        proposal.clientContact,
        buildProposalWhatsAppMessage({ ...proposal, status: 'Enviada' })
      );
      window.open(waUrl, '_blank', 'noopener,noreferrer');
      onNavigate({ name: 'proposal-tracking', proposalId: proposal.id });
    } catch (err) {
      setActionError(
        formatSaveErrorMessage(
          err,
          'Não foi possível confirmar o envio da proposta. Os dados foram preservados; tente novamente.'
        )
      );
    } finally {
      setSending(false);
    }
  };

  const handleDeleteDraft = async () => {
    setActionError('');
    setDeleting(true);
    setLastFailedAction('delete');
    try {
      await deleteDraftProposal(proposal.id);
      onNavigate({ name: 'proposals' });
    } catch (err) {
      setActionError(
        formatSaveErrorMessage(
          err,
          'Não foi possível excluir o rascunho. Tente novamente.'
        )
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              onNavigate(
                isDraft
                  ? { name: 'proposal-new', draftId: proposal.id }
                  : { name: 'proposals' }
              )
            }
            className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0b1c30] hover:bg-slate-50 cursor-pointer"
            aria-label="Voltar"
          >
            <Icon name="arrow_back" className="text-xl" />
          </button>
          <div>
            <p className="text-xs font-extrabold text-[#0B4D68] tabular-nums">{numLabel}</p>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0b1c30] tracking-tight">
              Revisão da Proposta
            </h1>
          </div>
        </div>

        <StatusBadge status={proposal.status} pendingFollowUp={proposal.pendingFollowUp} />
      </div>

      {/* Proposal Summary Card */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 shadow-[0_2px_6px_rgba(11,77,104,0.04)] space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-[#E2E8F0]">
          <div>
            <p className="text-xs font-semibold text-[#64748B]">Cliente</p>
            <p className="text-base font-bold text-[#0b1c30] mt-0.5">{proposal.clientName}</p>
            <p className="text-xs text-[#41484d] mt-0.5">
              {[proposal.clientContact, proposal.clientNeighborhood].filter(Boolean).join(' · ')}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-semibold text-[#64748B]">Datas</p>
            <p className="text-sm font-bold text-[#0b1c30] tabular-nums mt-0.5">
              Emissão: {formatDateBR(proposal.issueDate)}
            </p>
            <p className="text-xs text-[#41484d] tabular-nums mt-0.5">
              Válida até {formatDateBR(proposal.validUntil)} ({proposal.validityDays} dias)
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#64748B]">Serviço / Objeto</p>
          <p className="text-base font-bold text-[#0b1c30] mt-0.5">{proposal.title}</p>
        </div>

        {/* Items Table with horizontal scroll */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                <th className="py-2.5 pr-3">Item</th>
                <th className="py-2.5 px-2 text-right">Qtd</th>
                <th className="py-2.5 px-2 text-right">Unitário</th>
                <th className="py-2.5 pl-2 text-right">Total</th>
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

        {/* Totals */}
        <div className="pt-4 border-t border-[#E2E8F0] space-y-2 max-w-xs ml-auto">
          <div className="flex justify-between text-sm text-[#41484d]">
            <span>Subtotal</span>
            <span className="font-semibold tabular-nums">{formatBRL(proposal.subtotal)}</span>
          </div>
          {proposal.discountAmount > 0 && (
            <div className="flex justify-between text-sm text-[#065F46]">
              <span>
                Desconto{' '}
                {proposal.discountType === 'percent' ? `(${proposal.discountValue}%)` : ''}
              </span>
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

        {/* Conditions & Notes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#E2E8F0] text-sm">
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

        <div className="p-3.5 rounded-xl bg-[#F4F6F9] text-xs text-[#41484d] flex items-start gap-2.5">
          <Icon name="link" className="text-lg text-[#0B4D68] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-bold text-[#0b1c30]">Link da Visão do Cliente</p>
            <p className="break-all text-[#64748B] mt-0.5">{publicUrl}</p>
          </div>
        </div>
      </div>

      {(actionError || (isDraft && proposalValidationError)) && (
        <div className="p-4 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2 text-sm font-semibold">
            <Icon name="error" className="text-lg shrink-0 mt-0.5" />
            <span>{actionError || proposalValidationError}</span>
          </div>
          {lastFailedAction && actionError && (
            <button
              type="button"
              disabled={sending || deleting}
              onClick={() =>
                lastFailedAction === 'send' ? handleConfirmSend() : handleDeleteDraft()
              }
              className="h-10 px-4 rounded-xl bg-[#ba1a1a] hover:bg-[#991B1B] text-white font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              Tentar novamente
            </button>
          )}
        </div>
      )}

      {/* Actions specific to Revisão da Proposta */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {isDraft && (
            <button
              type="button"
              onClick={() => onNavigate({ name: 'proposal-new', draftId: proposal.id })}
              className="h-11 px-4 rounded-xl border border-[#CBD5E1] text-sm font-bold text-[#0b1c30] hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Icon name="edit" className="text-lg" />
              <span>Editar rascunho</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate({ name: 'proposal-print', proposalId: proposal.id })}
            className="h-11 px-4 rounded-xl border border-[#CBD5E1] text-sm font-bold text-[#0b1c30] hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Icon name="print" className="text-lg" />
            <span>Imprimir / PDF</span>
          </button>

          {isDraft && !confirmDelete && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="h-11 px-3 rounded-xl text-sm font-semibold text-[#ba1a1a] hover:bg-red-50 inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Icon name="delete" className="text-lg" />
              <span>Excluir</span>
            </button>
          )}
        </div>

        {isDraft ? (
          <button
            type="button"
            disabled={sending || Boolean(proposalValidationError)}
            onClick={handleConfirmSend}
            className="h-12 px-6 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] active:scale-[0.98] transition-all text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
          >
            <Icon name="send" className="text-xl" />
            <span>{sending ? 'Confirmando...' : 'Confirmar envio'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate({ name: 'proposal-tracking', proposalId: proposal.id })}
            className="h-12 px-6 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Ir para acompanhamento</span>
            <Icon name="arrow_forward" className="text-xl" />
          </button>
        )}
      </div>

      {confirmDelete && isDraft && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm font-semibold text-[#991B1B]">
            Tem certeza que deseja excluir este rascunho?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="h-10 px-4 rounded-xl bg-white border border-[#CBD5E1] text-xs font-bold text-[#41484d] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDeleteDraft}
              className="h-10 px-4 rounded-xl bg-[#ba1a1a] text-xs font-bold text-white cursor-pointer disabled:opacity-60"
            >
              {deleting ? 'Excluindo...' : 'Sim, excluir rascunho'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
