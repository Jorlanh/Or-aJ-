import React, { useMemo, useState } from 'react';
import { AppScreen, CatalogItem, Client, Proposal, ProposalStatus, UserProfile } from '../types/orcaja';
import {
  buildWhatsAppUrl,
  daysBetweenISO,
  formatBRL,
  formatDateBR,
  formatProposalNumber,
} from '../lib/formatters';
import { Icon } from '../components/ui/Icon';
import { StatusBadge } from '../components/ui/StatusBadge';

interface DashboardViewProps {
  profile: UserProfile;
  proposals: Proposal[];
  clients: Client[];
  catalog: CatalogItem[];
  loading: boolean;
  onNavigate: (screen: AppScreen) => void;
  onSeedSample: () => Promise<void>;
}

const STATUS_CARD_META: Array<{
  status: ProposalStatus;
  label: string;
  icon: string;
  accentText: string;
  iconBg: string;
}> = [
  {
    status: 'Aprovada',
    label: 'Aprovadas',
    icon: 'check_circle',
    accentText: 'text-[#065F46]',
    iconBg: 'bg-[#D1FAE5] text-[#065F46]',
  },
  {
    status: 'Aguardando resposta',
    label: 'Aguardando resposta',
    icon: 'schedule',
    accentText: 'text-[#B45309]',
    iconBg: 'bg-[#FEF3C7] text-[#B45309]',
  },
  {
    status: 'Enviada',
    label: 'Enviadas',
    icon: 'send',
    accentText: 'text-[#0B4D68]',
    iconBg: 'bg-[#E0F2FE] text-[#0B4D68]',
  },
  {
    status: 'Rascunho',
    label: 'Rascunhos',
    icon: 'edit_note',
    accentText: 'text-[#475569]',
    iconBg: 'bg-[#F1F5F9] text-[#475569]',
  },
  {
    status: 'Recusada',
    label: 'Recusadas',
    icon: 'cancel',
    accentText: 'text-[#991B1B]',
    iconBg: 'bg-[#FEE2E2] text-[#991B1B]',
  },
  {
    status: 'Expirada',
    label: 'Expiradas',
    icon: 'event_busy',
    accentText: 'text-[#64748B]',
    iconBg: 'bg-[#F1F5F9] text-[#64748B]',
  },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  proposals,
  clients,
  catalog,
  loading,
  onNavigate,
  onSeedSample,
}) => {
  const [seeding, setSeeding] = useState(false);

  const metrics = useMemo(() => {
    const byStatus: Record<ProposalStatus, { count: number; total: number }> = {
      Rascunho: { count: 0, total: 0 },
      Enviada: { count: 0, total: 0 },
      'Aguardando resposta': { count: 0, total: 0 },
      Aprovada: { count: 0, total: 0 },
      Recusada: { count: 0, total: 0 },
      Expirada: { count: 0, total: 0 },
    };

    for (const p of proposals) {
      if (byStatus[p.status]) {
        byStatus[p.status].count += 1;
        byStatus[p.status].total += p.total || 0;
      }
    }

    const approvedCount = byStatus.Aprovada.count;
    const nonDraftCount = proposals.filter((p) => p.status !== 'Rascunho').length;
    const closedCount =
      byStatus.Aprovada.count + byStatus.Recusada.count + byStatus.Expirada.count;
    const conversionBase = closedCount > 0 ? closedCount : nonDraftCount;
    const conversionRate =
      conversionBase > 0 ? Math.round((approvedCount / conversionBase) * 100) : null;

    const responded = proposals.filter((p) => p.respondedAt && (p.sentAt || p.issueDate));
    let avgResponseDays: number | null = null;
    if (responded.length > 0) {
      const totalDays = responded.reduce((acc, p) => {
        const start = p.sentAt || p.issueDate;
        return acc + daysBetweenISO(start, p.respondedAt);
      }, 0);
      avgResponseDays = Math.round((totalDays / responded.length) * 10) / 10;
    }

    const pendingFollowUps = proposals.filter(
      (p) =>
        p.pendingFollowUp &&
        (p.status === 'Enviada' || p.status === 'Aguardando resposta')
    );
    const recentProposals = proposals.slice(0, 5);

    return {
      byStatus,
      nonDraftCount,
      conversionRate,
      avgResponseDays,
      pendingFollowUps,
      recentProposals,
    };
  }, [proposals]);

  const isEmpty = proposals.length === 0 && clients.length === 0 && catalog.length === 0;

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedSample();
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-8 w-48 bg-slate-200 rounded-lg" />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-28 bg-white rounded-2xl border border-[#E2E8F0]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0b1c30] tracking-tight">
            Olá, {profile.displayName.split(' ')[0]}
          </h1>
          <p className="text-sm text-[#64748B]">
            Resumo real dos seus orçamentos e retornos em andamento
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate({ name: 'proposal-new' })}
          className="h-11 px-4 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] active:scale-[0.98] transition-all text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer whitespace-nowrap shrink-0"
        >
          <Icon name="add_circle" className="text-xl" />
          <span>Novo Orçamento</span>
        </button>
      </div>

      {/* Empty State */}
      {isEmpty ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-8 text-center shadow-[0_2px_6px_rgba(11,77,104,0.04)]">
          <div className="w-14 h-14 rounded-2xl bg-[#0B4D68]/10 text-[#0B4D68] flex items-center justify-center mx-auto mb-4">
            <Icon name="request_quote" className="text-3xl" />
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-[#0b1c30] mb-2">
            Comece seus orçamentos no OrçaJá
          </h2>
          <p className="text-sm text-[#41484d] max-w-md mx-auto mb-6 leading-relaxed">
            Você ainda não possui clientes, serviços ou orçamentos cadastrados. Crie seu primeiro orçamento agora ou carregue dados de exemplo para testar todas as telas.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'proposal-new' })}
              className="w-full sm:w-auto h-11 px-5 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Icon name="add" className="text-lg" />
              <span>Criar primeiro orçamento</span>
            </button>
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="w-full sm:w-auto h-11 px-5 rounded-xl border border-[#0B4D68] text-[#00354a] hover:bg-[#0B4D68]/5 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Icon name="database" className="text-lg" />
              <span>{seeding ? 'Carregando exemplos...' : 'Carregar dados de exemplo'}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Real KPI strip: Conversion, Average response time, Pending follow-ups */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-[0_2px_6px_rgba(11,77,104,0.04)] flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#64748B]">Taxa de aprovação</p>
                <p className="text-2xl font-extrabold text-[#0b1c30] tabular-nums mt-0.5">
                  {metrics.conversionRate !== null ? `${metrics.conversionRate}%` : '—'}
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {metrics.byStatus.Aprovada.count} aprovada(s) de {metrics.nonDraftCount} enviada(s)
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#D1FAE5] text-[#065F46] flex items-center justify-center shrink-0">
                <Icon name="trending_up" className="text-2xl" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-[0_2px_6px_rgba(11,77,104,0.04)] flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#64748B]">Tempo médio de resposta</p>
                <p className="text-2xl font-extrabold text-[#0b1c30] tabular-nums mt-0.5">
                  {metrics.avgResponseDays !== null
                    ? `${metrics.avgResponseDays} ${metrics.avgResponseDays === 1 ? 'dia' : 'dias'}`
                    : '—'}
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Média entre envio e resposta
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#E0F2FE] text-[#0B4D68] flex items-center justify-center shrink-0">
                <Icon name="timer" className="text-2xl" />
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate({ name: 'pending-followups' })}
              className="bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#F59E0B] p-4 shadow-[0_2px_6px_rgba(11,77,104,0.04)] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            >
              <div>
                <p className="text-xs font-semibold text-[#64748B]">Retornos pendentes</p>
                <p className="text-2xl font-extrabold text-[#B45309] tabular-nums mt-0.5">
                  {metrics.pendingFollowUps.length}
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Aguardando novo contato
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                <Icon name="notifications_active" className="text-2xl" />
              </div>
            </button>
          </div>

          {/* Quantity & Value by Status */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-[#0b1c30]">Quantidade e valor por status</h2>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'proposals', statusFilter: 'Todos' })}
                className="text-xs font-bold text-[#0B4D68] hover:underline cursor-pointer"
              >
                Ver todos
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {STATUS_CARD_META.map((item) => {
                const stat = metrics.byStatus[item.status];
                return (
                  <button
                    key={item.status}
                    type="button"
                    onClick={() => onNavigate({ name: 'proposals', statusFilter: item.status })}
                    className="bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#0B4D68]/40 p-4 text-left shadow-[0_2px_6px_rgba(11,77,104,0.04)] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-xs font-bold text-[#41484d] leading-snug">
                        {item.label}
                      </span>
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${item.iconBg}`}
                      >
                        <Icon name={item.icon} className="text-lg" />
                      </span>
                    </div>
                    <p className={`text-lg sm:text-xl font-extrabold tabular-nums ${item.accentText}`}>
                      {formatBRL(stat.total)}
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                      {stat.count} {stat.count === 1 ? 'orçamento' : 'orçamentos'}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Two-Column Grid on Desktop: Retornos Pendentes + Orçamentos Recentes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Retornos pendentes */}
            <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)]">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <Icon name="notifications_active" className="text-xl text-[#F59E0B]" />
                  <h2 className="text-base font-bold text-[#0b1c30]">Retornos pendentes</h2>
                  <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                    ({metrics.pendingFollowUps.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'pending-followups' })}
                  className="text-xs font-bold text-[#0B4D68] hover:underline cursor-pointer"
                >
                  Ver tela completa
                </button>
              </div>

              {metrics.pendingFollowUps.length === 0 ? (
                <div className="py-6 text-center text-sm text-[#64748B]">
                  Nenhum retorno pendente no momento.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {metrics.pendingFollowUps.map((p) => (
                    <div
                      key={p.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onNavigate({ name: 'proposal-tracking', proposalId: p.id })}
                        className="text-left min-w-0 flex-1 cursor-pointer group"
                      >
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="text-xs font-extrabold text-[#00354a] tabular-nums">
                            {formatProposalNumber(p.number, p.version)}
                          </span>
                          <span className="text-sm font-bold text-[#0b1c30] group-hover:text-[#0B4D68] truncate">
                            {p.clientName}
                          </span>
                        </div>
                        <p className="text-xs text-[#41484d] line-clamp-1">{p.title}</p>
                        <p className="text-xs font-bold text-[#0b1c30] tabular-nums mt-1">
                          {formatBRL(p.total)} · Válido até {formatDateBR(p.validUntil)}
                        </p>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={buildWhatsAppUrl(
                            p.clientContact,
                            `Olá ${p.clientName}, passando para confirmar se ficou alguma dúvida sobre o orçamento ${formatProposalNumber(p.number, p.version)}.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Enviar WhatsApp para ${p.clientName}`}
                          className="w-10 h-10 rounded-xl bg-[#D1FAE5] text-[#065F46] hover:bg-[#A7F3D0] flex items-center justify-center"
                        >
                          <Icon name="chat" className="text-lg" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onNavigate({ name: 'proposal-tracking', proposalId: p.id })}
                          aria-label="Abrir acompanhamento"
                          className="w-10 h-10 rounded-xl bg-[#F4F6F9] text-[#00354a] hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                        >
                          <Icon name="chevron_right" className="text-xl" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Orçamentos recentes */}
            <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)]">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <Icon name="history" className="text-xl text-[#0B4D68]" />
                  <h2 className="text-base font-bold text-[#0b1c30]">Orçamentos recentes</h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'proposals', statusFilter: 'Todos' })}
                  className="text-xs font-bold text-[#0B4D68] hover:underline cursor-pointer"
                >
                  Ver lista completa
                </button>
              </div>

              {metrics.recentProposals.length === 0 ? (
                <div className="py-6 text-center text-sm text-[#64748B]">
                  Nenhum orçamento criado ainda.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {metrics.recentProposals.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        onNavigate(
                          p.status === 'Rascunho'
                            ? { name: 'proposal-review', proposalId: p.id }
                            : { name: 'proposal-tracking', proposalId: p.id }
                        )
                      }
                      className="w-full py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 rounded-xl transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold text-[#00354a] tabular-nums">
                            {formatProposalNumber(p.number, p.version)}
                          </span>
                          <span className="text-sm font-bold text-[#0b1c30] truncate">
                            {p.clientName}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] truncate">{p.title}</p>
                        <StatusBadge status={p.status} pendingFollowUp={p.pendingFollowUp} compact />
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-sm font-extrabold text-[#0b1c30] tabular-nums">
                          {formatBRL(p.total)}
                        </p>
                        <p className="text-[11px] text-[#64748B] tabular-nums">
                          {formatDateBR(p.issueDate)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Generic practical tip */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0B4D68]/10 text-[#0B4D68] flex items-center justify-center shrink-0">
              <Icon name="lightbulb" className="text-xl" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0b1c30]">Boas práticas para seus orçamentos</p>
              <p className="text-xs text-[#41484d] mt-0.5 leading-relaxed">
                Detalhe serviços e materiais separadamente, defina um prazo de validade claro e use a etiqueta de retorno pendente para lembrar de acompanhar clientes que ainda estão avaliando a proposta.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
