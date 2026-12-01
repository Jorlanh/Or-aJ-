import React from 'react';
import { ProposalStatus } from '../../types/orcaja';
import { Icon } from './Icon';

interface StatusBadgeProps {
  status: ProposalStatus;
  pendingFollowUp?: boolean;
  isSuperseded?: boolean;
  supersededByVersion?: number;
  compact?: boolean;
}

const STATUS_STYLE: Record<
  ProposalStatus,
  { bg: string; text: string; dot: string; icon: string }
> = {
  Rascunho: {
    bg: 'bg-[#F1F5F9] border-[#E2E8F0]',
    text: 'text-[#475569]',
    dot: 'bg-[#64748B]',
    icon: 'edit_note',
  },
  Enviada: {
    bg: 'bg-[#E0F2FE] border-[#BAE6FD]',
    text: 'text-[#0B4D68]',
    dot: 'bg-[#0B4D68]',
    icon: 'send',
  },
  'Aguardando resposta': {
    bg: 'bg-[#FEF3C7] border-[#FDE68A]',
    text: 'text-[#B45309]',
    dot: 'bg-[#F59E0B]',
    icon: 'schedule',
  },
  Aprovada: {
    bg: 'bg-[#D1FAE5] border-[#A7F3D0]',
    text: 'text-[#065F46]',
    dot: 'bg-[#10B981]',
    icon: 'check_circle',
  },
  Recusada: {
    bg: 'bg-[#FEE2E2] border-[#FECACA]',
    text: 'text-[#991B1B]',
    dot: 'bg-[#EF4444]',
    icon: 'cancel',
  },
  Expirada: {
    bg: 'bg-[#F1F5F9] border-[#CBD5E1]',
    text: 'text-[#64748B]',
    dot: 'bg-[#64748B]',
    icon: 'event_busy',
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  pendingFollowUp = false,
  isSuperseded = false,
  supersededByVersion,
  compact = false,
}) => {
  const style = STATUS_STYLE[status] || STATUS_STYLE.Rascunho;

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      {isSuperseded && (
        <span
          className={`inline-flex items-center gap-1 rounded-full border border-[#F59E0B]/40 bg-[#FFF7ED] text-[#9A3412] font-bold whitespace-nowrap ${
            compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
          }`}
        >
          <Icon name="history" className={compact ? 'text-[14px]' : 'text-[15px]'} />
          <span>
            {supersededByVersion ? `Substituída pela v${supersededByVersion}` : 'Substituída'}
          </span>
        </span>
      )}

      <span
        className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${style.bg} ${style.text} ${
          compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
        }`}
      >
        <Icon name={style.icon} className={compact ? 'text-[14px]' : 'text-[15px]'} />
        <span>{status}</span>
      </span>

      {pendingFollowUp && !isSuperseded && (
        <span
          className={`inline-flex items-center gap-1 rounded-full border border-[#FCD34D] bg-[#FFFBEB] text-[#B45309] font-semibold whitespace-nowrap ${
            compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
          }`}
        >
          <Icon name="notifications_active" className="text-[14px]" />
          <span>Retorno pendente</span>
        </span>
      )}
    </div>
  );
};
