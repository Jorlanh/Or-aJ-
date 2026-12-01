import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  addDaysISO,
  formatProposalNumber,
  generateId,
  isProposalPastValidUntil,
  toISODate,
} from '../lib/formatters';
import {
  CatalogItem,
  CatalogItemType,
  Client,
  DiscountType,
  FIELD_LIMITS,
  Proposal,
  ProposalHistoryEvent,
  ProposalItem,
  ProposalStatus,
  UserProfile,
} from '../types/orcaja';

const clampStr = (val: string | undefined | null, max: number): string =>
  (val || '').trim().slice(0, max);

// -------------------- USER PROFILE --------------------

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profile: UserProfile = {
      uid: user.uid,
      displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Prestador', FIELD_LIMITS.nameMax),
      email: clampStr(user.email || '', FIELD_LIMITS.emailMax),
      businessName: clampStr(user.displayName || 'Serviços Residenciais', FIELD_LIMITS.nameMax),
      phone: '',
      specialty: 'Serviços Residenciais',
      city: 'Salvador - BA',
      nextProposalNumber: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (err) {
        onError?.(err as Error);
      }
    }
  );
}

export async function updateUserProfile(
  uid: string,
  updates: Pick<UserProfile, 'displayName' | 'businessName' | 'phone' | 'specialty' | 'city'>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clampStr(updates.displayName, FIELD_LIMITS.nameMax) || 'Prestador',
      businessName: clampStr(updates.businessName, FIELD_LIMITS.nameMax),
      phone: clampStr(updates.phone, FIELD_LIMITS.phoneMax),
      specialty: clampStr(updates.specialty, FIELD_LIMITS.specialtyMax),
      city: clampStr(updates.city, FIELD_LIMITS.cityMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

async function allocateNextProposalNumber(uid: string): Promise<number> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const current = snap.exists() ? Number((snap.data() as UserProfile).nextProposalNumber || 1) : 1;
      tx.update(ref, {
        nextProposalNumber: current + 1,
        updatedAt: serverTimestamp(),
      });
      return current;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -------------------- CLIENTS --------------------

export function subscribeClients(
  uid: string,
  onData: (clients: Client[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'clients';
  const q = query(collection(db, 'clients'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Client[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Client, 'id'>),
      }));
      items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (err) {
        onError?.(err as Error);
      }
    }
  );
}

export async function saveClient(
  uid: string,
  input: {
    id?: string;
    name: string;
    contact: string;
    email?: string;
    neighborhood?: string;
    address?: string;
    notes?: string;
  }
): Promise<Client> {
  const name = clampStr(input.name, FIELD_LIMITS.nameMax);
  const contact = clampStr(input.contact, FIELD_LIMITS.contactMax);
  if (name.length < FIELD_LIMITS.nameMin) {
    throw new Error('O nome do cliente deve ter pelo menos 2 caracteres.');
  }
  if (contact.length < FIELD_LIMITS.contactMin) {
    throw new Error('O contato / WhatsApp é obrigatório.');
  }

  const clientId = input.id || generateId('cli');
  const path = `clients/${clientId}`;
  const ref = doc(db, 'clients', clientId);

  const payload = {
    userId: uid,
    name,
    contact,
    email: clampStr(input.email, FIELD_LIMITS.emailMax),
    neighborhood: clampStr(input.neighborhood, FIELD_LIMITS.neighborhoodMax),
    address: clampStr(input.address, FIELD_LIMITS.addressMax),
    notes: clampStr(input.notes, FIELD_LIMITS.notesMax),
    updatedAt: serverTimestamp(),
  };

  try {
    if (input.id) {
      await updateDoc(ref, {
        name: payload.name,
        contact: payload.contact,
        email: payload.email,
        neighborhood: payload.neighborhood,
        address: payload.address,
        notes: payload.notes,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return {
      id: clientId,
      userId: uid,
      name: payload.name,
      contact: payload.contact,
      email: payload.email,
      neighborhood: payload.neighborhood,
      address: payload.address,
      notes: payload.notes,
    };
  } catch (error) {
    handleFirestoreError(error, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteClient(clientId: string): Promise<void> {
  const path = `clients/${clientId}`;
  try {
    await deleteDoc(doc(db, 'clients', clientId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -------------------- CATALOG (SERVIÇOS E MATERIAIS) --------------------

export function subscribeCatalog(
  uid: string,
  onData: (items: CatalogItem[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'catalogItems';
  const q = query(collection(db, 'catalogItems'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CatalogItem[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CatalogItem, 'id'>),
      }));
      items.sort((a, b) => a.description.localeCompare(b.description, 'pt-BR'));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (err) {
        onError?.(err as Error);
      }
    }
  );
}

export async function saveCatalogItem(
  uid: string,
  input: {
    id?: string;
    type: CatalogItemType;
    description: string;
    unit: string;
    unitPrice: number;
    category?: string;
  }
): Promise<CatalogItem> {
  const description = clampStr(input.description, FIELD_LIMITS.descriptionMax);
  const unit = clampStr(input.unit, FIELD_LIMITS.unitMax);
  const unitPrice = Number(input.unitPrice);

  if (description.length < FIELD_LIMITS.descriptionMin) {
    throw new Error('A descrição deve ter pelo menos 2 caracteres.');
  }
  if (unit.length < FIELD_LIMITS.unitMin) {
    throw new Error('A unidade é obrigatória.');
  }
  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    throw new Error('Informe um valor de referência válido.');
  }

  const itemId = input.id || generateId('cat');
  const path = `catalogItems/${itemId}`;
  const ref = doc(db, 'catalogItems', itemId);

  try {
    if (input.id) {
      await updateDoc(ref, {
        type: input.type,
        description,
        unit,
        unitPrice: Math.round(unitPrice * 100) / 100,
        category: clampStr(input.category, FIELD_LIMITS.categoryMax),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        type: input.type,
        description,
        unit,
        unitPrice: Math.round(unitPrice * 100) / 100,
        category: clampStr(input.category, FIELD_LIMITS.categoryMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id: itemId,
      userId: uid,
      type: input.type,
      description,
      unit,
      unitPrice: Math.round(unitPrice * 100) / 100,
      category: clampStr(input.category, FIELD_LIMITS.categoryMax),
    };
  } catch (error) {
    handleFirestoreError(error, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCatalogItem(itemId: string): Promise<void> {
  const path = `catalogItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'catalogItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -------------------- PROPOSALS --------------------

export function subscribeProposals(
  uid: string,
  onData: (proposals: Proposal[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'proposals';
  const q = query(collection(db, 'proposals'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Proposal[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Proposal, 'id'>),
      }));
      list.sort((a, b) => {
        if (b.number !== a.number) return b.number - a.number;
        return b.version - a.version;
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (err) {
        onError?.(err as Error);
      }
    }
  );
}

export function computeProposalFinancials(
  items: ProposalItem[],
  discountType: DiscountType,
  discountValue: number
) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Adicione pelo menos 1 serviço ou material ao orçamento.');
  }

  const cleanItems = items.slice(0, FIELD_LIMITS.maxItems).map((it) => {
    const qty = Number(it.quantity);
    const price = Number(it.unitPrice);

    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error(
        `A quantidade de "${it.description || 'um item'}" deve ser maior que zero.`
      );
    }
    if (!Number.isFinite(price) || price < 0) {
      throw new Error(
        `O preço unitário de "${it.description || 'um item'}" não pode ser negativo.`
      );
    }

    const roundedPrice = Math.round(price * 100) / 100;
    const total = Math.round(qty * roundedPrice * 100) / 100;
    return {
      ...it,
      description: clampStr(it.description, FIELD_LIMITS.descriptionMax),
      unit: clampStr(it.unit || 'un', FIELD_LIMITS.unitMax) || 'un',
      quantity: qty,
      unitPrice: roundedPrice,
      total,
    };
  });

  const subtotal = Math.round(cleanItems.reduce((acc, it) => acc + it.total, 0) * 100) / 100;
  const rawDiscVal = Number(discountValue);
  if (!Number.isFinite(rawDiscVal) || rawDiscVal < 0) {
    throw new Error('O desconto não pode ser negativo.');
  }
  if (discountType === 'percent' && rawDiscVal > 100) {
    throw new Error('O desconto percentual não pode ser maior que 100%.');
  }

  const discountAmount =
    discountType === 'percent'
      ? Math.round(((subtotal * rawDiscVal) / 100) * 100) / 100
      : Math.round(rawDiscVal * 100) / 100;

  if (discountAmount > subtotal + 0.001) {
    throw new Error('O desconto não pode ser maior que o subtotal do orçamento.');
  }

  const total = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
  return {
    items: cleanItems,
    subtotal,
    discountType,
    discountValue: rawDiscVal,
    discountAmount: Math.min(discountAmount, subtotal),
    total,
  };
}

export interface SaveProposalInput {
  draftId?: string;
  client: Client;
  profile: UserProfile;
  title: string;
  items: ProposalItem[];
  discountType: DiscountType;
  discountValue: number;
  paymentCondition: string;
  validityDays: number;
  notes?: string;
  version?: number;
  parentProposalId?: string;
  forcedNumber?: number;
}

export async function saveDraftProposal(input: SaveProposalInput): Promise<Proposal> {
  if (!input.client?.id) {
    throw new Error('Selecione um cliente antes de salvar.');
  }
  if (!input.items.length) {
    throw new Error('Adicione pelo menos 1 serviço ou material.');
  }

  const fin = computeProposalFinancials(input.items, input.discountType, input.discountValue);
  const validityDays = Math.min(365, Math.max(1, Math.round(Number(input.validityDays) || 15)));
  const issueDate = toISODate();
  const validUntil = addDaysISO(issueDate, validityDays);
  const nowISO = new Date().toISOString();

  const title =
    clampStr(input.title, FIELD_LIMITS.titleMax) ||
    clampStr(fin.items[0]?.description || 'Orçamento de Serviços', FIELD_LIMITS.titleMax);

  const paymentCondition =
    clampStr(input.paymentCondition, FIELD_LIMITS.paymentConditionMax) || 'À combinar';

  const providerName = clampStr(
    input.profile.businessName || input.profile.displayName || 'Prestador OrçaJá',
    FIELD_LIMITS.nameMax
  );

  if (input.draftId) {
    const path = `proposals/${input.draftId}`;
    const ref = doc(db, 'proposals', input.draftId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Rascunho não encontrado.');
    }
    const existing = snap.data() as Proposal;
    if (existing.status !== 'Rascunho') {
      throw new Error('Proposta já finalizada não pode ser editada. Crie uma nova versão.');
    }

    const nextHistory: ProposalHistoryEvent[] = [
      ...existing.history.slice(0, FIELD_LIMITS.maxHistory - 1),
      {
        id: generateId('evt'),
        type: 'updated',
        label: 'Rascunho atualizado',
        note: '',
        at: nowISO,
      },
    ];

    const updates = {
      status: 'Rascunho' as ProposalStatus,
      pendingFollowUp: false,
      clientId: input.client.id,
      clientName: clampStr(input.client.name, FIELD_LIMITS.nameMax),
      clientContact: clampStr(input.client.contact, FIELD_LIMITS.contactMax),
      clientNeighborhood: clampStr(input.client.neighborhood, FIELD_LIMITS.neighborhoodMax),
      providerName,
      providerPhone: clampStr(input.profile.phone, FIELD_LIMITS.phoneMax),
      providerSpecialty: clampStr(input.profile.specialty, FIELD_LIMITS.specialtyMax),
      providerCity: clampStr(input.profile.city, FIELD_LIMITS.cityMax),
      title,
      items: fin.items,
      subtotal: fin.subtotal,
      discountType: fin.discountType,
      discountValue: fin.discountValue,
      discountAmount: fin.discountAmount,
      total: fin.total,
      paymentCondition,
      validityDays,
      issueDate,
      validUntil,
      notes: clampStr(input.notes, FIELD_LIMITS.notesMax),
      history: nextHistory,
      updatedAt: serverTimestamp(),
    };

    try {
      await updateDoc(ref, updates);
      return {
        ...existing,
        ...updates,
        id: input.draftId,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    const proposalNumber = input.forcedNumber ?? (await allocateNextProposalNumber(input.profile.uid));
    const proposalId = generateId('orc');
    const path = `proposals/${proposalId}`;
    const version = input.version || 1;
    const parentProposalId = clampStr(input.parentProposalId, FIELD_LIMITS.idMax);

    const history: ProposalHistoryEvent[] = [
      {
        id: generateId('evt'),
        type: parentProposalId ? 'version_created' : 'created',
        label: parentProposalId
          ? `Nova versão (v${version}) criada`
          : `Orçamento ${formatProposalNumber(proposalNumber)} criado como rascunho`,
        note: '',
        at: nowISO,
      },
    ];

    const docData: Omit<Proposal, 'id'> = {
      userId: input.profile.uid,
      number: proposalNumber,
      version,
      parentProposalId,
      status: 'Rascunho',
      pendingFollowUp: false,
      clientId: input.client.id,
      clientName: clampStr(input.client.name, FIELD_LIMITS.nameMax),
      clientContact: clampStr(input.client.contact, FIELD_LIMITS.contactMax),
      clientNeighborhood: clampStr(input.client.neighborhood, FIELD_LIMITS.neighborhoodMax),
      providerName,
      providerPhone: clampStr(input.profile.phone, FIELD_LIMITS.phoneMax),
      providerSpecialty: clampStr(input.profile.specialty, FIELD_LIMITS.specialtyMax),
      providerCity: clampStr(input.profile.city, FIELD_LIMITS.cityMax),
      title,
      items: fin.items,
      subtotal: fin.subtotal,
      discountType: fin.discountType,
      discountValue: fin.discountValue,
      discountAmount: fin.discountAmount,
      total: fin.total,
      paymentCondition,
      validityDays,
      issueDate,
      validUntil,
      sentAt: '',
      respondedAt: '',
      clientResponse: '',
      clientNote: '',
      notes: clampStr(input.notes, FIELD_LIMITS.notesMax),
      history,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'proposals', proposalId), docData);
      return { id: proposalId, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function confirmSendProposal(proposal: Proposal): Promise<void> {
  if (proposal.status !== 'Rascunho') {
    throw new Error('Somente rascunhos podem ter o envio confirmado.');
  }
  computeProposalFinancials(
    proposal.items,
    proposal.discountType,
    proposal.discountValue
  );
  const path = `proposals/${proposal.id}`;
  const nowISO = new Date().toISOString();
  const nextHistory: ProposalHistoryEvent[] = [
    ...proposal.history.slice(0, FIELD_LIMITS.maxHistory - 1),
    {
      id: generateId('evt'),
      type: 'sent',
      label: 'Proposta confirmada e enviada ao cliente',
      note: 'Enviada via WhatsApp com link da proposta',
      at: nowISO,
    },
  ];
  try {
    await updateDoc(doc(db, 'proposals', proposal.id), {
      status: 'Enviada' as ProposalStatus,
      sentAt: nowISO,
      history: nextHistory,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markProposalWaiting(proposal: Proposal): Promise<void> {
  const path = `proposals/${proposal.id}`;
  const nowISO = new Date().toISOString();
  const nextHistory: ProposalHistoryEvent[] = [
    ...proposal.history.slice(0, FIELD_LIMITS.maxHistory - 1),
    {
      id: generateId('evt'),
      type: 'waiting',
      label: 'Movida para Aguardando resposta',
      note: '',
      at: nowISO,
    },
  ];
  try {
    await updateDoc(doc(db, 'proposals', proposal.id), {
      status: 'Aguardando resposta' as ProposalStatus,
      history: nextHistory,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function registerPendingFollowUp(
  proposal: Proposal,
  note: string,
  pendingFollowUp = true
): Promise<void> {
  const path = `proposals/${proposal.id}`;
  const nowISO = new Date().toISOString();
  const cleanNote = clampStr(note, FIELD_LIMITS.notesMax);
  const nextStatus: ProposalStatus =
    proposal.status === 'Enviada' ? 'Aguardando resposta' : proposal.status;

  const nextHistory: ProposalHistoryEvent[] = [
    ...proposal.history.slice(0, FIELD_LIMITS.maxHistory - 1),
    {
      id: generateId('evt'),
      type: 'follow_up',
      label: pendingFollowUp ? 'Retorno pendente registrado' : 'Anotação de acompanhamento',
      note: cleanNote,
      at: nowISO,
    },
  ];

  try {
    await updateDoc(doc(db, 'proposals', proposal.id), {
      status: nextStatus,
      pendingFollowUp,
      history: nextHistory,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function decideProposal(
  proposal: Proposal,
  outcome: 'Aprovada' | 'Recusada',
  note: string
): Promise<void> {
  if (proposal.status !== 'Enviada' && proposal.status !== 'Aguardando resposta') {
    throw new Error(
      'Apenas propostas Enviadas ou Aguardando resposta podem ser marcadas como Aprovada ou Recusada.'
    );
  }
  const path = `proposals/${proposal.id}`;
  const nowISO = new Date().toISOString();
  const cleanNote = clampStr(note, FIELD_LIMITS.notesMax);
  const nextHistory: ProposalHistoryEvent[] = [
    ...proposal.history.slice(0, FIELD_LIMITS.maxHistory - 1),
    {
      id: generateId('evt'),
      type: outcome === 'Aprovada' ? 'approved' : 'refused',
      label: outcome === 'Aprovada' ? 'Marcada como Aprovada' : 'Marcada como Recusada',
      note: cleanNote,
      at: nowISO,
    },
  ];

  try {
    await updateDoc(doc(db, 'proposals', proposal.id), {
      status: outcome,
      pendingFollowUp: false,
      respondedAt: nowISO,
      clientResponse: outcome === 'Aprovada' ? 'aprovada' : 'recusada',
      clientNote: cleanNote,
      history: nextHistory,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDraftProposal(proposalId: string): Promise<void> {
  const path = `proposals/${proposalId}`;
  try {
    await deleteDoc(doc(db, 'proposals', proposalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createNewVersionFromProposal(
  source: Proposal,
  clients: Client[],
  profile: UserProfile
): Promise<Proposal> {
  const matchedClient =
    clients.find((c) => c.id === source.clientId) ||
    ({
      id: source.clientId,
      userId: source.userId,
      name: source.clientName,
      contact: source.clientContact,
      email: '',
      neighborhood: source.clientNeighborhood,
      address: '',
      notes: '',
    } as Client);

  return saveDraftProposal({
    client: matchedClient,
    profile,
    title: source.title,
    items: source.items,
    discountType: source.discountType,
    discountValue: source.discountValue,
    paymentCondition: source.paymentCondition,
    validityDays: source.validityDays,
    notes: source.notes,
    version: source.version + 1,
    parentProposalId: source.id,
    forcedNumber: source.number,
  });
}

export async function autoExpireProposals(proposals: Proposal[]): Promise<number> {
  const todayISO = toISODate();
  const toExpire = proposals.filter(
    (p) =>
      (p.status === 'Enviada' || p.status === 'Aguardando resposta') &&
      isProposalPastValidUntil(p.validUntil, todayISO)
  );
  if (!toExpire.length) return 0;

  const nowISO = new Date().toISOString();
  const batch = writeBatch(db);
  for (const p of toExpire) {
    const nextHistory: ProposalHistoryEvent[] = [
      ...p.history.slice(0, FIELD_LIMITS.maxHistory - 1),
      {
        id: generateId('evt'),
        type: 'expired',
        label: 'Proposta expirada automaticamente',
        note: `Validade encerrada em ${p.validUntil.split('-').reverse().join('/')}`,
        at: nowISO,
      },
    ];
    batch.update(doc(db, 'proposals', p.id), {
      status: 'Expirada',
      pendingFollowUp: false,
      history: nextHistory,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return toExpire.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'proposals');
  }
}

// -------------------- PUBLIC CLIENT VIEW (/p/ID) --------------------

export function subscribePublicProposal(
  proposalId: string,
  onData: (proposal: Proposal | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = `proposals/${proposalId}`;
  return onSnapshot(
    doc(db, 'proposals', proposalId),
    (snap) => {
      onData(snap.exists() ? ({ id: snap.id, ...(snap.data() as Omit<Proposal, 'id'>) }) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (err) {
        onError?.(err as Error);
      }
    }
  );
}

export async function submitPublicClientResponse(
  proposal: Proposal,
  action: 'approve' | 'request_adjustment' | 'refuse',
  note: string
): Promise<void> {
  const path = `proposals/${proposal.id}`;
  const nowISO = new Date().toISOString();
  const cleanNote = clampStr(note, FIELD_LIMITS.notesMax);

  if (action === 'request_adjustment' && cleanNote.length < 3) {
    throw new Error('Descreva o ajuste desejado para que o prestador possa atualizar o orçamento.');
  }

  const nextStatus: ProposalStatus =
    action === 'approve'
      ? 'Aprovada'
      : action === 'refuse'
      ? 'Recusada'
      : 'Aguardando resposta';

  const clientResponse =
    action === 'approve'
      ? 'aprovada'
      : action === 'refuse'
      ? 'recusada'
      : 'ajuste_solicitado';

  const historyType =
    action === 'approve'
      ? 'client_approved'
      : action === 'refuse'
      ? 'refused'
      : 'client_adjustment';

  const historyLabel =
    action === 'approve'
      ? 'Proposta aprovada pelo cliente'
      : action === 'refuse'
      ? 'Proposta recusada pelo cliente'
      : 'Cliente solicitou ajuste na proposta';

  const nextHistory: ProposalHistoryEvent[] = [
    ...proposal.history.slice(0, FIELD_LIMITS.maxHistory - 1),
    {
      id: generateId('evt'),
      type: historyType,
      label: historyLabel,
      note: cleanNote,
      at: nowISO,
    },
  ];

  try {
    await updateDoc(doc(db, 'proposals', proposal.id), {
      status: nextStatus,
      pendingFollowUp: action === 'request_adjustment',
      clientResponse,
      clientNote: cleanNote,
      respondedAt: nowISO,
      history: nextHistory,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -------------------- SAMPLE DATA SEEDER (SALVADOR / BA - DDD 71) --------------------

export async function seedSampleData(
  uid: string,
  profile: UserProfile,
  existingIdsToClear?: { clientIds: string[]; catalogIds: string[]; proposalIds: string[] }
): Promise<void> {
  if (existingIdsToClear) {
    const totalToDelete =
      existingIdsToClear.proposalIds.length +
      existingIdsToClear.clientIds.length +
      existingIdsToClear.catalogIds.length;
    if (totalToDelete > 0) {
      const clearBatch = writeBatch(db);
      for (const id of existingIdsToClear.proposalIds) {
        clearBatch.delete(doc(db, 'proposals', id));
      }
      for (const id of existingIdsToClear.clientIds) {
        clearBatch.delete(doc(db, 'clients', id));
      }
      for (const id of existingIdsToClear.catalogIds) {
        clearBatch.delete(doc(db, 'catalogItems', id));
      }
      try {
        await clearBatch.commit();
      } catch {
        // Ignore if any document cannot be deleted by rule
      }
    }
  }

  const providerName = clampStr(
    profile.businessName || profile.displayName || 'Prestador OrçaJá',
    FIELD_LIMITS.nameMax
  );
  const providerPhone = clampStr(profile.phone || '(71) 99200-4411', FIELD_LIMITS.phoneMax);
  const providerSpecialty = clampStr(
    profile.specialty || 'Instalações Elétricas e Residenciais',
    FIELD_LIMITS.specialtyMax
  );
  const providerCity = clampStr(profile.city || 'Salvador - BA', FIELD_LIMITS.cityMax);

  // Step 1: Create 4 Salvador/BA clients and 8 catalog items first
  const cJulianaId = generateId('cli');
  const cCarlosId = generateId('cli');
  const cRobertoId = generateId('cli');
  const cBeatrizId = generateId('cli');

  const sampleClients: Array<{ id: string; data: Omit<Client, 'id'> }> = [
    {
      id: cJulianaId,
      data: {
        userId: uid,
        name: 'Juliana Castro',
        contact: '(71) 99142-3810',
        email: '',
        neighborhood: 'Pituaçu, Salvador - BA',
        address: 'Rua Manoel Antônio Galvão, 310, Apt 402',
        notes: 'Prefere atendimento no turno da manhã.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      id: cCarlosId,
      data: {
        userId: uid,
        name: 'Carlos Eduardo Mendes',
        contact: '(71) 98823-4190',
        email: '',
        neighborhood: 'Rio Vermelho, Salvador - BA',
        address: 'Rua Fonte do Boi, 185',
        notes: 'Portaria 24h, avisar na chegada.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      id: cRobertoId,
      data: {
        userId: uid,
        name: 'Roberto Almeida',
        contact: '(71) 98755-1034',
        email: '',
        neighborhood: 'Pituaçu, Salvador - BA',
        address: 'Av. Pinto de Aguiar, 640, Casa 12',
        notes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      id: cBeatrizId,
      data: {
        userId: uid,
        name: 'Beatriz Nogueira',
        contact: '(71) 99614-7722',
        email: '',
        neighborhood: 'Imbuí, Salvador - BA',
        address: 'Rua das Araras, 220, Bloco B',
        notes: 'Confirmar horário pelo WhatsApp antes de ir.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
  ];

  const catItems: Array<{ id: string; data: Omit<CatalogItem, 'id'> }> = [
    {
      id: generateId('cat'),
      data: {
        userId: uid,
        type: 'servico',
        description: 'Instalação de ventiladores de teto e iluminação LED',
        unit: 'serviço',
        unitPrice: 1200,
        category: 'Elétrica',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      id: generateId('cat'),
      data: {
        userId: uid,
        type: 'material',
        description: 'Cabo flexível de cobre 2,5mm² rolo 100m',
        unit: 'rolo',
        unitPrice: 260,
        category: 'Material elétrico',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      id: generateId('cat'),
      data: {
        userId: uid,
        type: 'servico',
        description: 'Troca de disjuntor bipolar em quadro elétrico',
        unit: 'un',
        unitPrice: 180,
        category: 'Elétrica',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      id: generateId('cat'),
      data: {
        userId: uid,
        type: 'servico',
        description: 'Instalação de ponto elétrico 220V',
        unit: 'ponto',
        unitPrice: 150,
        category: 'Elétrica',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      id: generateId('cat'),
      data: {
        userId: uid,
        type: 'servico',
        description: 'Revisão de quadro de distribuição residencial',
        unit: 'serviço',
        unitPrice: 650,
        category: 'Elétrica',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      id: generateId('cat'),
      data: {
        userId: uid,
        type: 'servico',
        description: 'Pintura acrílica residencial (2 demãos)',
        unit: 'm²',
        unitPrice: 38,
        category: 'Pintura',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      id: generateId('cat'),
      data: {
        userId: uid,
        type: 'material',
        description: 'Disjuntor DIN bipolar 25A',
        unit: 'un',
        unitPrice: 85,
        category: 'Material elétrico',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      id: generateId('cat'),
      data: {
        userId: uid,
        type: 'material',
        description: 'Tomada dupla 20A com espelho',
        unit: 'un',
        unitPrice: 42,
        category: 'Material elétrico',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
  ];

  const batch1 = writeBatch(db);
  for (const c of sampleClients) {
    batch1.set(doc(db, 'clients', c.id), c.data);
  }
  for (const cat of catItems) {
    batch1.set(doc(db, 'catalogItems', cat.id), cat.data);
  }

  try {
    await batch1.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'clients');
  }

  // Step 2: 6 sequential proposals (#0001 to #0006), one in each status, Nov/Dec 2026 (today = 24/11/2026)
  const sampleProposals: Array<{ id: string; data: Omit<Proposal, 'id'> }> = [
    {
      // #0001 — Expirada
      id: generateId('orc'),
      data: {
        userId: uid,
        number: 1,
        version: 1,
        parentProposalId: '',
        status: 'Expirada',
        pendingFollowUp: false,
        clientId: cBeatrizId,
        clientName: 'Beatriz Nogueira',
        clientContact: '(71) 99614-7722',
        clientNeighborhood: 'Imbuí, Salvador - BA',
        providerName,
        providerPhone,
        providerSpecialty,
        providerCity,
        title: 'Revisão de quadro de distribuição residencial',
        items: [
          {
            id: generateId('it'),
            catalogId: catItems[4].id,
            type: 'servico',
            description: 'Revisão de quadro de distribuição residencial',
            unit: 'serviço',
            quantity: 1,
            unitPrice: 650,
            total: 650,
          },
          {
            id: generateId('it'),
            catalogId: catItems[6].id,
            type: 'material',
            description: 'Disjuntor DIN bipolar 25A',
            unit: 'un',
            quantity: 2,
            unitPrice: 85,
            total: 170,
          },
        ],
        subtotal: 820,
        discountType: 'fixed',
        discountValue: 0,
        discountAmount: 0,
        total: 820,
        paymentCondition: 'À vista via Pix após conclusão',
        validityDays: 15,
        issueDate: '2026-11-02',
        validUntil: '2026-11-17',
        sentAt: '2026-11-02T14:20:00.000Z',
        respondedAt: '',
        clientResponse: '',
        clientNote: '',
        notes: 'Inclui reaperto de barramentos e identificação dos circuitos.',
        history: [
          {
            id: generateId('evt'),
            type: 'created',
            label: 'Orçamento #0001 criado',
            note: '',
            at: '2026-11-02T14:05:00.000Z',
          },
          {
            id: generateId('evt'),
            type: 'sent',
            label: 'Proposta enviada via WhatsApp',
            note: '',
            at: '2026-11-02T14:20:00.000Z',
          },
          {
            id: generateId('evt'),
            type: 'expired',
            label: 'Proposta expirada automaticamente',
            note: 'Validade encerrada em 17/11/2026',
            at: '2026-11-18T08:00:00.000Z',
          },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      // #0002 — Recusada
      id: generateId('orc'),
      data: {
        userId: uid,
        number: 2,
        version: 1,
        parentProposalId: '',
        status: 'Recusada',
        pendingFollowUp: false,
        clientId: cRobertoId,
        clientName: 'Roberto Almeida',
        clientContact: '(71) 98755-1034',
        clientNeighborhood: 'Pituaçu, Salvador - BA',
        providerName,
        providerPhone,
        providerSpecialty,
        providerCity,
        title: 'Pintura acrílica de sala e varanda',
        items: [
          {
            id: generateId('it'),
            catalogId: catItems[5].id,
            type: 'servico',
            description: 'Pintura acrílica residencial (2 demãos)',
            unit: 'm²',
            quantity: 35,
            unitPrice: 38,
            total: 1330,
          },
        ],
        subtotal: 1330,
        discountType: 'fixed',
        discountValue: 0,
        discountAmount: 0,
        total: 1330,
        paymentCondition: '50% na aprovação e 50% na conclusão',
        validityDays: 15,
        issueDate: '2026-11-10',
        validUntil: '2026-11-25',
        sentAt: '2026-11-10T11:00:00.000Z',
        respondedAt: '2026-11-14T16:30:00.000Z',
        clientResponse: 'recusada',
        clientNote: 'Cliente informou que vai adiar a pintura para janeiro.',
        notes: 'Proteção de piso e móveis inclusa.',
        history: [
          {
            id: generateId('evt'),
            type: 'created',
            label: 'Orçamento #0002 criado',
            note: '',
            at: '2026-11-10T10:45:00.000Z',
          },
          {
            id: generateId('evt'),
            type: 'sent',
            label: 'Proposta enviada via WhatsApp',
            note: '',
            at: '2026-11-10T11:00:00.000Z',
          },
          {
            id: generateId('evt'),
            type: 'refused',
            label: 'Marcada como Recusada',
            note: 'Cliente informou que vai adiar a pintura para janeiro.',
            at: '2026-11-14T16:30:00.000Z',
          },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      // #0003 — Aprovada
      id: generateId('orc'),
      data: {
        userId: uid,
        number: 3,
        version: 1,
        parentProposalId: '',
        status: 'Aprovada',
        pendingFollowUp: false,
        clientId: cCarlosId,
        clientName: 'Carlos Eduardo Mendes',
        clientContact: '(71) 98823-4190',
        clientNeighborhood: 'Rio Vermelho, Salvador - BA',
        providerName,
        providerPhone,
        providerSpecialty,
        providerCity,
        title: 'Instalação de 4 pontos elétricos 220V e tomadas',
        items: [
          {
            id: generateId('it'),
            catalogId: catItems[3].id,
            type: 'servico',
            description: 'Instalação de ponto elétrico 220V',
            unit: 'ponto',
            quantity: 4,
            unitPrice: 150,
            total: 600,
          },
          {
            id: generateId('it'),
            catalogId: catItems[7].id,
            type: 'material',
            description: 'Tomada dupla 20A com espelho',
            unit: 'un',
            quantity: 4,
            unitPrice: 42,
            total: 168,
          },
        ],
        subtotal: 768,
        discountType: 'fixed',
        discountValue: 0,
        discountAmount: 0,
        total: 768,
        paymentCondition: 'À vista via Pix após conclusão',
        validityDays: 15,
        issueDate: '2026-11-16',
        validUntil: '2026-12-01',
        sentAt: '2026-11-16T09:30:00.000Z',
        respondedAt: '2026-11-18T14:15:00.000Z',
        clientResponse: 'aprovada',
        clientNote: 'Aprovado! Pode iniciar na segunda-feira às 8h.',
        notes: 'Serviço previsto para 1 período.',
        history: [
          {
            id: generateId('evt'),
            type: 'created',
            label: 'Orçamento #0003 criado',
            note: '',
            at: '2026-11-16T09:15:00.000Z',
          },
          {
            id: generateId('evt'),
            type: 'sent',
            label: 'Proposta enviada via WhatsApp',
            note: '',
            at: '2026-11-16T09:30:00.000Z',
          },
          {
            id: generateId('evt'),
            type: 'client_approved',
            label: 'Proposta aprovada pelo cliente',
            note: 'Aprovado! Pode iniciar na segunda-feira às 8h.',
            at: '2026-11-18T14:15:00.000Z',
          },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      // #0004 — Aguardando resposta (Juliana Castro, Pituaçu, exatos R$ 1.800,00 + retorno pendente)
      id: generateId('orc'),
      data: {
        userId: uid,
        number: 4,
        version: 1,
        parentProposalId: '',
        status: 'Aguardando resposta',
        pendingFollowUp: true,
        clientId: cJulianaId,
        clientName: 'Juliana Castro',
        clientContact: '(71) 99142-3810',
        clientNeighborhood: 'Pituaçu, Salvador - BA',
        providerName,
        providerPhone,
        providerSpecialty,
        providerCity,
        title: 'Instalação de ventiladores de teto e iluminação LED',
        items: [
          {
            id: generateId('it'),
            catalogId: catItems[0].id,
            type: 'servico',
            description: 'Instalação de ventiladores de teto e iluminação LED',
            unit: 'serviço',
            quantity: 1,
            unitPrice: 1200,
            total: 1200,
          },
          {
            id: generateId('it'),
            catalogId: catItems[1].id,
            type: 'material',
            description: 'Cabo flexível de cobre 2,5mm² rolo 100m',
            unit: 'rolo',
            quantity: 2,
            unitPrice: 260,
            total: 520,
          },
          {
            id: generateId('it'),
            catalogId: catItems[2].id,
            type: 'servico',
            description: 'Troca de disjuntor bipolar em quadro elétrico',
            unit: 'un',
            quantity: 1,
            unitPrice: 180,
            total: 180,
          },
        ],
        subtotal: 1900,
        discountType: 'fixed',
        discountValue: 100,
        discountAmount: 100,
        total: 1800,
        paymentCondition: '50% na aprovação e 50% na conclusão',
        validityDays: 15,
        issueDate: '2026-11-22',
        validUntil: '2026-12-07',
        sentAt: '2026-11-22T15:10:00.000Z',
        respondedAt: '',
        clientResponse: '',
        clientNote: '',
        notes: 'Inclui testes de balanceamento e fixação reforçada na laje.',
        history: [
          {
            id: generateId('evt'),
            type: 'created',
            label: 'Orçamento #0004 criado',
            note: '',
            at: '2026-11-22T14:55:00.000Z',
          },
          {
            id: generateId('evt'),
            type: 'sent',
            label: 'Proposta enviada para Juliana Castro',
            note: 'Enviada via WhatsApp com link da proposta',
            at: '2026-11-22T15:10:00.000Z',
          },
          {
            id: generateId('evt'),
            type: 'follow_up',
            label: 'Retorno pendente registrado',
            note: 'Cliente pediu para confirmar o melhor dia da instalação.',
            at: '2026-11-23T10:30:00.000Z',
          },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      // #0005 — Enviada (com retorno pendente #2)
      id: generateId('orc'),
      data: {
        userId: uid,
        number: 5,
        version: 1,
        parentProposalId: '',
        status: 'Enviada',
        pendingFollowUp: true,
        clientId: cRobertoId,
        clientName: 'Roberto Almeida',
        clientContact: '(71) 98755-1034',
        clientNeighborhood: 'Pituaçu, Salvador - BA',
        providerName,
        providerPhone,
        providerSpecialty,
        providerCity,
        title: 'Pontos elétricos 220V e disjuntor para área gourmet',
        items: [
          {
            id: generateId('it'),
            catalogId: catItems[3].id,
            type: 'servico',
            description: 'Instalação de ponto elétrico 220V',
            unit: 'ponto',
            quantity: 2,
            unitPrice: 150,
            total: 300,
          },
          {
            id: generateId('it'),
            catalogId: catItems[2].id,
            type: 'servico',
            description: 'Troca de disjuntor bipolar em quadro elétrico',
            unit: 'un',
            quantity: 1,
            unitPrice: 180,
            total: 180,
          },
        ],
        subtotal: 480,
        discountType: 'fixed',
        discountValue: 0,
        discountAmount: 0,
        total: 480,
        paymentCondition: '50% na aprovação e 50% na conclusão',
        validityDays: 15,
        issueDate: '2026-11-23',
        validUntil: '2026-12-08',
        sentAt: '2026-11-23T16:40:00.000Z',
        respondedAt: '',
        clientResponse: '',
        clientNote: '',
        notes: 'Garantia de 90 dias sobre a mão de obra.',
        history: [
          {
            id: generateId('evt'),
            type: 'created',
            label: 'Orçamento #0005 criado',
            note: '',
            at: '2026-11-23T16:25:00.000Z',
          },
          {
            id: generateId('evt'),
            type: 'sent',
            label: 'Proposta enviada via WhatsApp',
            note: '',
            at: '2026-11-23T16:40:00.000Z',
          },
          {
            id: generateId('evt'),
            type: 'follow_up',
            label: 'Retorno pendente registrado',
            note: 'Confirmar se o cliente já recebeu os aparelhos 220V.',
            at: '2026-11-24T09:00:00.000Z',
          },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      // #0006 — Rascunho
      id: generateId('orc'),
      data: {
        userId: uid,
        number: 6,
        version: 1,
        parentProposalId: '',
        status: 'Rascunho',
        pendingFollowUp: false,
        clientId: cBeatrizId,
        clientName: 'Beatriz Nogueira',
        clientContact: '(71) 99614-7722',
        clientNeighborhood: 'Imbuí, Salvador - BA',
        providerName,
        providerPhone,
        providerSpecialty,
        providerCity,
        title: 'Revisão do quadro elétrico e troca de disjuntores',
        items: [
          {
            id: generateId('it'),
            catalogId: catItems[4].id,
            type: 'servico',
            description: 'Revisão de quadro de distribuição residencial',
            unit: 'serviço',
            quantity: 1,
            unitPrice: 650,
            total: 650,
          },
        ],
        subtotal: 650,
        discountType: 'fixed',
        discountValue: 0,
        discountAmount: 0,
        total: 650,
        paymentCondition: '50% na aprovação e 50% na conclusão',
        validityDays: 15,
        issueDate: '2026-11-24',
        validUntil: '2026-12-09',
        sentAt: '',
        respondedAt: '',
        clientResponse: '',
        clientNote: '',
        notes: '',
        history: [
          {
            id: generateId('evt'),
            type: 'created',
            label: 'Rascunho #0006 criado',
            note: '',
            at: '2026-11-24T10:00:00.000Z',
          },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
  ];

  const batch2 = writeBatch(db);
  for (const p of sampleProposals) {
    batch2.set(doc(db, 'proposals', p.id), p.data);
  }
  const nextNum = Math.max(Number(profile.nextProposalNumber || 1), 7);
  batch2.update(doc(db, 'users', uid), {
    phone: providerPhone,
    specialty: providerSpecialty,
    city: providerCity,
    nextProposalNumber: nextNum,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'proposals');
  }
}

export async function insertSampleRefusedProposal(
  uid: string,
  profile: UserProfile,
  existingClients: Client[]
): Promise<Proposal> {
  let targetClient =
    existingClients.find((c) => c.name.toLowerCase().includes('roberto')) || existingClients[0];

  if (!targetClient) {
    targetClient = await saveClient(uid, {
      name: 'Roberto Almeida',
      contact: '(71) 98755-1034',
      neighborhood: 'Pituaçu, Salvador - BA',
      address: 'Av. Pinto de Aguiar, 640, Casa 12',
      notes: '',
    });
  }

  const proposalNumber = await allocateNextProposalNumber(uid);
  const proposalId = generateId('orc');
  const numLabel = formatProposalNumber(proposalNumber);

  const providerName = clampStr(
    profile.businessName || profile.displayName || 'Prestador OrçaJá',
    FIELD_LIMITS.nameMax
  );
  const providerPhone = clampStr(profile.phone || '(71) 99200-4411', FIELD_LIMITS.phoneMax);
  const providerSpecialty = clampStr(
    profile.specialty || 'Instalações Elétricas e Residenciais',
    FIELD_LIMITS.specialtyMax
  );
  const providerCity = clampStr(profile.city || 'Salvador - BA', FIELD_LIMITS.cityMax);

  const docData: Omit<Proposal, 'id'> = {
    userId: uid,
    number: proposalNumber,
    version: 1,
    parentProposalId: '',
    status: 'Recusada',
    pendingFollowUp: false,
    clientId: targetClient.id,
    clientName: clampStr(targetClient.name, FIELD_LIMITS.nameMax),
    clientContact: clampStr(targetClient.contact, FIELD_LIMITS.contactMax),
    clientNeighborhood: clampStr(targetClient.neighborhood, FIELD_LIMITS.neighborhoodMax),
    providerName,
    providerPhone,
    providerSpecialty,
    providerCity,
    title: 'Pintura acrílica de sala e varanda',
    items: [
      {
        id: generateId('it'),
        catalogId: '',
        type: 'servico',
        description: 'Pintura acrílica residencial (2 demãos)',
        unit: 'm²',
        quantity: 35,
        unitPrice: 38,
        total: 1330,
      },
    ],
    subtotal: 1330,
    discountType: 'fixed',
    discountValue: 0,
    discountAmount: 0,
    total: 1330,
    paymentCondition: '50% na aprovação e 50% na conclusão',
    validityDays: 15,
    issueDate: '2026-11-10',
    validUntil: '2026-11-25',
    sentAt: '2026-11-10T11:00:00.000Z',
    respondedAt: '2026-11-14T16:30:00.000Z',
    clientResponse: 'recusada',
    clientNote: 'Cliente informou que vai adiar a pintura para janeiro.',
    notes: 'Proteção de piso e móveis inclusa.',
    history: [
      {
        id: generateId('evt'),
        type: 'created',
        label: `Orçamento ${numLabel} criado`,
        note: '',
        at: '2026-11-10T10:45:00.000Z',
      },
      {
        id: generateId('evt'),
        type: 'sent',
        label: 'Proposta enviada via WhatsApp',
        note: '',
        at: '2026-11-10T11:00:00.000Z',
      },
      {
        id: generateId('evt'),
        type: 'refused',
        label: 'Marcada como Recusada',
        note: 'Cliente informou que vai adiar a pintura para janeiro.',
        at: '2026-11-14T16:30:00.000Z',
      },
    ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'proposals', proposalId), docData);
    return { id: proposalId, ...docData };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `proposals/${proposalId}`);
  }
}

export async function insertSampleExpiredProposal(
  uid: string,
  profile: UserProfile,
  existingClients: Client[]
): Promise<Proposal> {
  let targetClient =
    existingClients.find((c) => c.name.toLowerCase().includes('beatriz')) || existingClients[0];

  if (!targetClient) {
    targetClient = await saveClient(uid, {
      name: 'Beatriz Nogueira',
      contact: '(71) 99614-7722',
      neighborhood: 'Imbuí, Salvador - BA',
      address: 'Rua das Araras, 220, Bloco B',
      notes: 'Confirmar horário pelo WhatsApp antes de ir.',
    });
  }

  const proposalNumber = await allocateNextProposalNumber(uid);
  const proposalId = generateId('orc');
  const numLabel = formatProposalNumber(proposalNumber);

  const providerName = clampStr(
    profile.businessName || profile.displayName || 'Prestador OrçaJá',
    FIELD_LIMITS.nameMax
  );
  const providerPhone = clampStr(profile.phone || '(71) 99200-4411', FIELD_LIMITS.phoneMax);
  const providerSpecialty = clampStr(
    profile.specialty || 'Instalações Elétricas e Residenciais',
    FIELD_LIMITS.specialtyMax
  );
  const providerCity = clampStr(profile.city || 'Salvador - BA', FIELD_LIMITS.cityMax);

  // Created as Enviada with past validUntil so autoExpireProposals transitions it to Expirada
  const docData: Omit<Proposal, 'id'> = {
    userId: uid,
    number: proposalNumber,
    version: 1,
    parentProposalId: '',
    status: 'Enviada',
    pendingFollowUp: false,
    clientId: targetClient.id,
    clientName: clampStr(targetClient.name, FIELD_LIMITS.nameMax),
    clientContact: clampStr(targetClient.contact, FIELD_LIMITS.contactMax),
    clientNeighborhood: clampStr(targetClient.neighborhood, FIELD_LIMITS.neighborhoodMax),
    providerName,
    providerPhone,
    providerSpecialty,
    providerCity,
    title: 'Revisão de quadro de distribuição residencial',
    items: [
      {
        id: generateId('it'),
        catalogId: '',
        type: 'servico',
        description: 'Revisão de quadro de distribuição residencial',
        unit: 'serviço',
        quantity: 1,
        unitPrice: 650,
        total: 650,
      },
      {
        id: generateId('it'),
        catalogId: '',
        type: 'material',
        description: 'Disjuntor DIN bipolar 25A',
        unit: 'un',
        quantity: 2,
        unitPrice: 85,
        total: 170,
      },
    ],
    subtotal: 820,
    discountType: 'fixed',
    discountValue: 0,
    discountAmount: 0,
    total: 820,
    paymentCondition: 'À vista via Pix após conclusão',
    validityDays: 15,
    issueDate: '2026-11-02',
    validUntil: '2026-11-17',
    sentAt: '2026-11-02T14:20:00.000Z',
    respondedAt: '',
    clientResponse: '',
    clientNote: '',
    notes: 'Inclui reaperto de barramentos e identificação dos circuitos.',
    history: [
      {
        id: generateId('evt'),
        type: 'created',
        label: `Orçamento ${numLabel} criado`,
        note: '',
        at: '2026-11-02T14:05:00.000Z',
      },
      {
        id: generateId('evt'),
        type: 'sent',
        label: 'Proposta enviada via WhatsApp',
        note: '',
        at: '2026-11-02T14:20:00.000Z',
      },
    ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'proposals', proposalId), docData);
    return { id: proposalId, ...docData };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `proposals/${proposalId}`);
  }
}
