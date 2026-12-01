export type ProposalStatus =
  | 'Rascunho'
  | 'Enviada'
  | 'Aguardando resposta'
  | 'Aprovada'
  | 'Recusada'
  | 'Expirada';

export type CatalogItemType = 'servico' | 'material';

export type DiscountType = 'fixed' | 'percent';

export type ClientResponseType = '' | 'aprovada' | 'ajuste_solicitado' | 'recusada';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  businessName: string;
  phone: string;
  specialty: string;
  city: string;
  nextProposalNumber: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Client {
  id: string;
  userId: string;
  name: string;
  contact: string;
  email: string;
  neighborhood: string;
  address: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CatalogItem {
  id: string;
  userId: string;
  type: CatalogItemType;
  description: string;
  unit: string;
  unitPrice: number;
  category: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProposalItem {
  id: string;
  catalogId: string;
  type: CatalogItemType;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface ProposalHistoryEvent {
  id: string;
  type:
    | 'created'
    | 'updated'
    | 'sent'
    | 'waiting'
    | 'follow_up'
    | 'approved'
    | 'refused'
    | 'expired'
    | 'client_approved'
    | 'client_adjustment'
    | 'version_created';
  label: string;
  note: string;
  at: string;
}

export interface Proposal {
  id: string;
  userId: string;
  number: number;
  version: number;
  parentProposalId: string;
  status: ProposalStatus;
  pendingFollowUp: boolean;
  clientId: string;
  clientName: string;
  clientContact: string;
  clientNeighborhood: string;
  providerName: string;
  providerPhone: string;
  providerSpecialty: string;
  providerCity: string;
  title: string;
  items: ProposalItem[];
  subtotal: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  total: number;
  paymentCondition: string;
  validityDays: number;
  issueDate: string;
  validUntil: string;
  sentAt: string;
  respondedAt: string;
  clientResponse: ClientResponseType;
  clientNote: string;
  notes: string;
  history: ProposalHistoryEvent[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const ALL_PROPOSAL_STATUSES: ProposalStatus[] = [
  'Rascunho',
  'Enviada',
  'Aguardando resposta',
  'Aprovada',
  'Recusada',
  'Expirada',
];

export const TERMINAL_STATUSES: ProposalStatus[] = ['Aprovada', 'Recusada', 'Expirada'];

export const FIELD_LIMITS = {
  idMax: 128,
  nameMin: 2,
  nameMax: 120,
  contactMin: 5,
  contactMax: 60,
  emailMax: 160,
  neighborhoodMax: 120,
  addressMax: 200,
  notesMax: 500,
  descriptionMin: 2,
  descriptionMax: 140,
  unitMin: 1,
  unitMax: 30,
  categoryMax: 60,
  titleMax: 140,
  paymentConditionMax: 200,
  phoneMax: 40,
  specialtyMax: 80,
  cityMax: 80,
  maxItems: 50,
  maxHistory: 50,
} as const;

export type AppScreen =
  | { name: 'dashboard' }
  | { name: 'proposals'; statusFilter?: ProposalStatus | 'Todos'; onlyPendingFollowUp?: boolean }
  | { name: 'pending-followups' }
  | { name: 'clients' }
  | { name: 'catalog' }
  | { name: 'proposal-new'; draftId?: string; preselectedClientId?: string }
  | { name: 'proposal-review'; proposalId: string }
  | { name: 'proposal-tracking'; proposalId: string; openDecisionModal?: boolean }
  | { name: 'proposal-history'; proposalId: string }
  | { name: 'proposal-print'; proposalId: string };
