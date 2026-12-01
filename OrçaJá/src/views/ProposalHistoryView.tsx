import React, { useMemo, useState } from 'react';
import { AppScreen, Proposal, ProposalHistoryEvent } from '../types/orcaja';
import { formatDateTimeBR, formatProposalNumber } from '../lib/formatters';
import { Icon } from '../components/ui/Icon';
import { StatusBadge } from '../components/ui/StatusBadge';

interface ProposalHistoryViewProps {
  proposal: Proposal;
  allProposals: Proposal[];
  onNavigate: (screen: AppScreen) => void;
}

type EventCategory = 'Todos' | 'Envio' | 'Retorno' | 'Ajuste' | 'Aprovação' | 'Recusa';

interface TimelineEntry {
  id: string;
  proposalId: string;
  version: number;
  at: string;
  rawType: ProposalHistoryEvent['type'];
  category: Exclude<EventCategory, 'Todos'> | 'Outro';
  typeLabel: string;
  label: string;
  note: string;
  icon: string;
  badgeClass: string;
  orderIndex: number;
}

function mapEventMeta(type: ProposalHistoryEvent['type']): {
  category: TimelineEntry['category'];
  typeLabel: string;
  icon: string;
  badgeClass: string;
} {
  switch (type) {
    case 'sent':
      return {
        category: 'Envio',
        typeLabel: 'Envio',
        icon: 'send',
        badgeClass: 'bg-[#E0F2FE] text-[#0B4D68] border-[#BAE6FD]',
      };
    case 'approved':
    case 'client_approved':
      return {
        category: 'Aprovação',
        typeLabel: 'Aprovação',
        icon: 'check_circle',
        badgeClass: 'bg-[#D1FAE5] text-[#065F46] border-[#A7F3D0]',
      };
    case 'refused':
      return {
        category: 'Recusa',
        typeLabel: 'Recusa',
        icon: 'cancel',
        badgeClass: 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]',
      };
    case 'client_adjustment':
      return {
        category: 'Ajuste',
        typeLabel: 'Ajuste',
        icon: 'edit_note',
        badgeClass: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
      };
    case 'version_created':
      return {
        category: 'Ajuste',
        typeLabel: 'Ajuste (nova versão)',
        icon: 'content_copy',
        badgeClass: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
      };
    case 'follow_up':
    case 'waiting':
      return {
        category: 'Retorno',
        typeLabel: type === 'follow_up' ? 'Retorno' : 'Retorno (aguardando)',
        icon: 'notifications_active',
        badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]',
      };
    case 'expired':
      return {
        category: 'Outro',
        typeLabel: 'Expiração',
        icon: 'event_busy',
        badgeClass: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
      };
    case 'updated':
      return {
        category: 'Ajuste',
        typeLabel: 'Atualização',
        icon: 'edit',
        badgeClass: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
      };
    case 'created':
    default:
      return {
        category: 'Outro',
        typeLabel: 'Criação',
        icon: 'history',
        badgeClass: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
      };
  }
}

export const ProposalHistoryView: React.FC<ProposalHistoryViewProps> = ({
  proposal,
  allProposals,
  onNavigate,
}) => {
  const [filter, setFilter] = useState<EventCategory>('Todos');

  const { lineageVersions, entries } = useMemo(() => {
    const byId = new Map<string, Proposal>();
    for (const p of allProposals) {
      byId.set(p.id, p);
    }
    byId.set(proposal.id, proposal);

    // Walk up parentProposalId chain to find lineage root
    let root: Proposal = proposal;
    const visitedUp = new Set<string>([proposal.id]);
    while (root.parentProposalId && byId.has(root.parentProposalId)) {
      const parent = byId.get(root.parentProposalId)!;
      if (visitedUp.has(parent.id)) break;
      visitedUp.add(parent.id);
      root = parent;
    }

    // Collect all descendants reachable via parentProposalId
    const lineageMap = new Map<string, Proposal>();
    const queue: Proposal[] = [root];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (lineageMap.has(curr.id)) continue;
      lineageMap.set(curr.id, curr);
      for (const candidate of byId.values()) {
        if (candidate.parentProposalId === curr.id && !lineageMap.has(candidate.id)) {
          queue.push(candidate);
        }
      }
    }

    // Also include current proposal if it had a dangling parentProposalId
    lineageMap.set(proposal.id, proposal);

    const versions = Array.from(lineageMap.values()).sort(
      (a, b) => (a.version || 1) - (b.version || 1)
    );

    const timeline: TimelineEntry[] = [];
    let idx = 0;
    for (const ver of versions) {
      const vNum = ver.version || 1;
      for (const evt of ver.history || []) {
        const meta = mapEventMeta(evt.type);
        timeline.push({
          id: `${ver.id}_${evt.id}`,
          proposalId: ver.id,
          version: vNum,
          at: evt.at,
          rawType: evt.type,
          category: meta.category,
          typeLabel: meta.typeLabel,
          label: evt.label,
          note: evt.note || '',
          icon: meta.icon,
          badgeClass: meta.badgeClass,
          orderIndex: idx++,
        });
      }
    }

    // Chronological order (oldest first -> newest last)
    timeline.sort((a, b) => {
      const ta = new Date(a.at).getTime();
      const tb = new Date(b.at).getTime();
      if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) {
        return ta - tb;
      }
      if (a.version !== b.version) return a.version - b.version;
      return a.orderIndex - b.orderIndex;
    });

    return { lineageVersions: versions, entries: timeline };
  }, [proposal, allProposals]);

  const filteredEntries = useMemo(() => {
    if (filter === 'Todos') return entries;
    return entries.filter((e) => e.category === filter);
  }, [entries, filter]);

  const numLabel = formatProposalNumber(proposal.number, proposal.version);

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'proposal-tracking', proposalId: proposal.id })}
            className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0b1c30] hover:bg-slate-50 cursor-pointer shrink-0"
            aria-label="Voltar ao acompanhamento"
          >
            <Icon name="arrow_back" className="text-xl" />
          </button>
          <div>
            <p className="text-xs font-extrabold text-[#0B4D68] tabular-nums">
              {numLabel} · {proposal.clientName}
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0b1c30] tracking-tight">
              Histórico de retornos
            </h1>
          </div>
        </div>

        <StatusBadge status={proposal.status} pendingFollowUp={proposal.pendingFollowUp} />
      </div>

      {/* Proposal context + Version lineage */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#64748B]">Serviço</p>
            <p className="text-sm sm:text-base font-bold text-[#0b1c30]">{proposal.title}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'proposal-tracking', proposalId: proposal.id })}
              className="h-9 px-3 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#0b1c30] hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Icon name="visibility" className="text-base text-[#0B4D68]" />
              <span>Voltar ao acompanhamento</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'pending-followups' })}
              className="h-9 px-3 rounded-xl bg-[#F4F6F9] text-xs font-bold text-[#0b1c30] hover:bg-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Icon name="notifications_active" className="text-base text-[#F59E0B]" />
              <span>Retornos pendentes</span>
            </button>
          </div>
        </div>

        {lineageVersions.length > 1 && (
          <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#64748B]">Versões relacionadas:</span>
            {lineageVersions.map((ver) => (
              <button
                key={ver.id}
                type="button"
                onClick={() => onNavigate({ name: 'proposal-tracking', proposalId: ver.id })}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer tabular-nums ${
                  ver.id === proposal.id
                    ? 'bg-[#00354a] border-[#00354a] text-white'
                    : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#41484d] hover:bg-slate-100'
                }`}
              >
                v{ver.version} ({ver.status})
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-3.5 shadow-[0_2px_6px_rgba(11,77,104,0.04)] flex flex-wrap items-center gap-2">
        {(['Todos', 'Envio', 'Retorno', 'Ajuste', 'Aprovação', 'Recusa'] as EventCategory[]).map(
          (cat) => {
            const count =
              cat === 'Todos'
                ? entries.length
                : entries.filter((e) => e.category === cat).length;
            const active = filter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`h-9 px-3.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#00354a] text-white'
                    : 'bg-[#F4F6F9] text-[#41484d] hover:bg-slate-200'
                }`}
              >
                {cat} ({count})
              </button>
            );
          }
        )}
      </div>

      {/* Chronological Events List */}
      {filteredEntries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
          <Icon name="history" className="text-4xl text-[#94A3B8] mb-2" />
          <p className="text-base font-bold text-[#0b1c30]">Nenhum evento nesta categoria</p>
          <p className="text-sm text-[#64748B] mt-1">
            Selecione "Todos" para visualizar a linha do tempo completa em ordem cronológica.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-[0_2px_6px_rgba(11,77,104,0.04)] overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[700px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                  <th className="py-3.5 px-4">Data</th>
                  <th className="py-3.5 px-4">Versão</th>
                  <th className="py-3.5 px-4">Tipo</th>
                  <th className="py-3.5 px-4">Evento / Observação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {filteredEntries.map((evt) => (
                  <tr key={evt.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 align-top whitespace-nowrap text-xs font-semibold text-[#41484d] tabular-nums">
                      {formatDateTimeBR(evt.at)}
                    </td>
                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#F1F5F9] text-[#00354a] text-xs font-extrabold tabular-nums">
                        v{evt.version}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-bold ${evt.badgeClass}`}
                      >
                        <Icon name={evt.icon} className="text-[14px]" />
                        <span>{evt.typeLabel}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <p className="font-bold text-[#0b1c30] text-sm">{evt.label}</p>
                      <p className="text-xs text-[#41484d] mt-0.5 leading-relaxed">
                        {evt.note ? evt.note : 'Sem observação adicional.'}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Chronological Cards */}
          <div className="md:hidden divide-y divide-[#E2E8F0]">
            {filteredEntries.map((evt) => (
              <div key={evt.id} className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-bold ${evt.badgeClass}`}
                  >
                    <Icon name={evt.icon} className="text-[14px]" />
                    <span>{evt.typeLabel}</span>
                  </span>

                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <span className="px-2 py-0.5 rounded-lg bg-[#F1F5F9] text-[#00354a] font-extrabold">
                      v{evt.version}
                    </span>
                    <span className="text-[#64748B] font-semibold">
                      {formatDateTimeBR(evt.at)}
                    </span>
                  </div>
                </div>

                <p className="text-sm font-bold text-[#0b1c30]">{evt.label}</p>
                <p className="text-xs text-[#41484d] leading-relaxed">
                  {evt.note ? evt.note : 'Sem observação adicional.'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
