import React, { useState } from 'react';
import { AppScreen, Proposal } from '../types/orcaja';
import {
  formatBRL,
  formatDateBR,
  formatProposalNumber,
  getPublicProposalUrl,
} from '../lib/formatters';
import { exportProposalToPDF } from '../lib/pdfExport';
import { Icon } from '../components/ui/Icon';
import { Logo } from '../components/ui/Logo';

interface ProposalPrintViewProps {
  proposal: Proposal;
  onNavigate: (screen: AppScreen) => void;
}

export const ProposalPrintView: React.FC<ProposalPrintViewProps> = ({
  proposal,
  onNavigate,
}) => {
  const [exporting, setExporting] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const numLabel = formatProposalNumber(proposal.number, proposal.version);

  const handleExportPDF = async () => {
    setPdfError('');
    setExporting(true);
    try {
      await exportProposalToPDF(proposal);
    } catch {
      setPdfError('Documento não gerado');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Toolbar hidden on print */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-[0_2px_6px_rgba(11,77,104,0.04)]">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              onNavigate(
                proposal.status === 'Rascunho'
                  ? { name: 'proposal-review', proposalId: proposal.id }
                  : { name: 'proposal-tracking', proposalId: proposal.id }
              )
            }
            className="w-10 h-10 rounded-xl bg-[#F4F6F9] flex items-center justify-center text-[#0b1c30] hover:bg-slate-200 cursor-pointer"
            aria-label="Voltar"
          >
            <Icon name="arrow_back" className="text-xl" />
          </button>
          <div>
            <h1 className="text-base font-bold text-[#0b1c30]">Documento da Proposta</h1>
            <p className="text-xs text-[#64748B]">Pronto para imprimir ou baixar em PDF</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="h-11 px-4 rounded-xl border border-[#CBD5E1] text-[#0b1c30] hover:bg-slate-50 font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Icon name="print" className="text-lg" />
            <span>Imprimir</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPDF}
            className="h-11 px-4 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Icon name="download" className="text-lg" />
            <span>{exporting ? 'Gerando PDF...' : 'Exportar PDF'}</span>
          </button>
        </div>
      </div>

      {pdfError && (
        <div className="no-print p-4 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Icon name="error" className="text-xl shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold">{pdfError}</p>
              <p className="text-xs mt-0.5">
                Não foi possível gerar o arquivo PDF. Os dados da proposta continuam preservados abaixo.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPDF}
            className="h-10 px-4 rounded-xl bg-[#ba1a1a] hover:bg-[#991B1B] text-white font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {exporting ? 'Gerando...' : 'Tentar novamente'}
          </button>
        </div>
      )}

      {/* Printable A4 Sheet */}
      <article className="print-only-sheet bg-white rounded-2xl border border-[#E2E8F0] shadow-[0_2px_6px_rgba(11,77,104,0.04)] p-6 sm:p-10 space-y-6">
        {/* Document Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
          <Logo size="md" />
          <div className="sm:text-right">
            <p className="text-xs font-bold text-[#64748B] uppercase tracking-wider">
              Orçamento Comercial
            </p>
            <p className="text-2xl font-extrabold text-[#00354a] tabular-nums">{numLabel}</p>
            <p className="text-xs font-semibold text-[#41484d]">Status: {proposal.status}</p>
          </div>
        </header>

        {/* Provider & Client */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-1">
              Prestador de Serviços
            </p>
            <p className="text-base font-bold text-[#0b1c30]">{proposal.providerName}</p>
            {proposal.providerSpecialty && (
              <p className="text-xs text-[#41484d] mt-0.5">{proposal.providerSpecialty}</p>
            )}
            <p className="text-xs text-[#41484d] mt-1">
              {[proposal.providerPhone, proposal.providerCity].filter(Boolean).join(' · ')}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider mb-1">
              Cliente
            </p>
            <p className="text-base font-bold text-[#0b1c30]">{proposal.clientName}</p>
            <p className="text-xs text-[#41484d] mt-0.5">{proposal.clientContact}</p>
            {proposal.clientNeighborhood && (
              <p className="text-xs text-[#41484d] mt-0.5">{proposal.clientNeighborhood}</p>
            )}
          </div>
        </div>

        {/* Service Title & Dates */}
        <div className="p-4 rounded-xl bg-[#0B4D68]/5 border border-[#0B4D68]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#0B4D68]">Descrição do Escopo</p>
            <p className="text-base font-bold text-[#0b1c30]">{proposal.title}</p>
          </div>
          <div className="sm:text-right text-xs text-[#41484d] tabular-nums">
            <p>Emissão: {formatDateBR(proposal.issueDate)}</p>
            <p className="font-bold text-[#0b1c30]">
              Validade: {formatDateBR(proposal.validUntil)} ({proposal.validityDays} dias)
            </p>
          </div>
        </div>

        {/* Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[500px] text-left border-collapse">
            <thead>
              <tr className="bg-[#0B4D68] text-white text-xs font-bold">
                <th className="py-2.5 px-3 rounded-tl-lg">Descrição</th>
                <th className="py-2.5 px-3 text-right">Qtd</th>
                <th className="py-2.5 px-3">Unid.</th>
                <th className="py-2.5 px-3 text-right">Valor Unit.</th>
                <th className="py-2.5 px-3 text-right rounded-tr-lg">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {proposal.items.map((item, idx) => (
                <tr key={item.id} className={idx % 2 === 1 ? 'bg-[#F8FAFC]' : ''}>
                  <td className="py-3 px-3">
                    <p className="font-semibold text-[#0b1c30]">{item.description}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {item.type === 'servico' ? 'Serviço' : 'Material'}
                    </p>
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">{item.quantity}</td>
                  <td className="py-3 px-3 text-[#64748B]">{item.unit}</td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {formatBRL(item.unitPrice)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums font-bold text-[#0b1c30]">
                    {formatBRL(item.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Financial Summary */}
        <div className="flex justify-end">
          <div className="w-full sm:w-72 space-y-2 pt-2">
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
            <div className="pt-2.5 border-t-2 border-[#0B4D68] flex justify-between items-baseline">
              <span className="text-base font-extrabold text-[#00354a]">TOTAL</span>
              <span className="text-2xl font-extrabold text-[#00354a] tabular-nums">
                {formatBRL(proposal.total)}
              </span>
            </div>
          </div>
        </div>

        {/* Conditions & Notes */}
        <div className="pt-4 border-t border-[#E2E8F0] space-y-3 text-sm">
          <div>
            <p className="text-xs font-bold text-[#64748B] uppercase tracking-wider">
              Condições de Pagamento
            </p>
            <p className="font-semibold text-[#0b1c30] mt-0.5">{proposal.paymentCondition}</p>
          </div>
          {proposal.notes && (
            <div>
              <p className="text-xs font-bold text-[#64748B] uppercase tracking-wider">
                Observações
              </p>
              <p className="text-[#41484d] mt-0.5 leading-relaxed">{proposal.notes}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="pt-4 border-t border-[#E2E8F0] text-xs text-[#64748B] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>Orçamento emitido via OrçaJá</span>
          <span className="break-all">Link digital: {getPublicProposalUrl(proposal.id)}</span>
        </footer>
      </article>
    </div>
  );
};
