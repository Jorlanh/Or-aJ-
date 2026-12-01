import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearLocalDraftBackup,
  formatFirestoreUserError,
  getLatestActiveProposals,
  getLatestVersionForNumber,
  getPendingFollowUpProposals,
  getProposalReturnsHistory,
  getProposalVersions,
  isProposalEffectivelyExpired,
  isProposalSuperseded,
  loadLocalDraftBackup,
  saveLocalDraftBackup,
  validateAndComputeProposal,
} from '../src/lib/proposalDomain';
import { validateProposalForPDF } from '../src/lib/pdfExport';
import { Proposal } from '../src/types/orcaja';

function makeProposal(overrides: Partial<Proposal> = {}): Proposal {
  return {
    id: overrides.id || 'orc_1',
    userId: 'user_1',
    number: overrides.number ?? 4,
    version: overrides.version ?? 1,
    parentProposalId: '',
    supersededByProposalId: '',
    supersededByVersion: 0,
    supersededAt: '',
    revisionReason: '',
    createdAtISO: '2026-11-20T14:10:00.000Z',
    status: 'Enviada',
    pendingFollowUp: false,
    clientId: 'cli_1',
    clientName: 'Juliana Castro',
    clientContact: '(71) 99142-3810',
    clientNeighborhood: 'Pituaçu, Salvador - BA',
    providerName: 'Rodrigo Silva Elétrica',
    providerPhone: '(71) 99200-4411',
    providerSpecialty: 'Instalações Elétricas',
    providerCity: 'Salvador - BA',
    title: 'Instalação de ventiladores de teto e iluminação LED',
    items: [
      {
        id: 'it_1',
        catalogId: 'cat_1',
        type: 'servico',
        description: 'Instalação de ventiladores de teto e iluminação LED',
        unit: 'serviço',
        quantity: 1,
        unitPrice: 1200,
        total: 1200,
      },
    ],
    subtotal: 1200,
    discountType: 'fixed',
    discountValue: 0,
    discountAmount: 0,
    total: 1200,
    paymentCondition: '50% na aprovação e 50% na conclusão',
    validityDays: 15,
    issueDate: '2026-11-20',
    validUntil: '2026-12-05',
    sentAt: '2026-11-20T14:30:00.000Z',
    respondedAt: '',
    clientResponse: '',
    clientNote: '',
    notes: '',
    history: [],
    ...overrides,
  };
}

// 5.1 — Validação de dados inválidos no orçamento
test('5.1: rejeita quantidade <= 0, valor unitário negativo, percentual > 100%, desconto > subtotal e lista vazia', () => {
  const emptyRes = validateAndComputeProposal({
    clientId: 'cli_1',
    items: [],
    discountType: 'fixed',
    discountValue: 0,
    paymentCondition: 'À vista',
    validityDays: 15,
  });
  assert.equal(emptyRes.isValid, false);
  assert.ok(emptyRes.itemsCountError);
  assert.equal(emptyRes.total, null);

  const invalidRes = validateAndComputeProposal({
    clientId: 'cli_1',
    items: [
      {
        id: 'i1',
        description: 'Instalação de ventiladores',
        unit: 'serviço',
        quantity: 0,
        unitPrice: 1200,
      },
      {
        id: 'i2',
        description: 'Cabo flexível 2,5mm²',
        unit: 'rolo',
        quantity: 2,
        unitPrice: -260,
      },
      {
        id: 'i3',
        description: 'Troca de disjuntor',
        unit: 'un',
        quantity: 1,
        unitPrice: 180,
      },
    ],
    discountType: 'percent',
    discountValue: 125,
    paymentCondition: '50% entrada + 50% entrega',
    validityDays: 15,
  });

  assert.equal(invalidRes.isValid, false);
  assert.equal(invalidRes.hasMathErrors, true);
  assert.equal(invalidRes.total, null);
  assert.ok(invalidRes.itemErrors.i1?.quantity);
  assert.ok(invalidRes.itemErrors.i2?.unitPrice);
  assert.ok(invalidRes.discountError);

  const exceedsSubtotalRes = validateAndComputeProposal({
    clientId: 'cli_1',
    items: [
      {
        id: 'i1',
        description: 'Troca de disjuntor',
        unit: 'un',
        quantity: 1,
        unitPrice: 180,
      },
    ],
    discountType: 'fixed',
    discountValue: 250,
    paymentCondition: 'À vista',
    validityDays: 15,
  });

  assert.equal(exceedsSubtotalRes.isValid, false);
  assert.equal(exceedsSubtotalRes.total, null);
  assert.ok(exceedsSubtotalRes.discountError?.includes('não pode ser superior'));

  const negDiscountRes = validateAndComputeProposal({
    clientId: 'cli_1',
    items: [
      {
        id: 'i1',
        description: 'Troca de disjuntor',
        unit: 'un',
        quantity: 1,
        unitPrice: 180,
      },
    ],
    discountType: 'fixed',
    discountValue: -10,
    paymentCondition: 'À vista',
    validityDays: 15,
  });
  assert.equal(negDiscountRes.isValid, false);
  assert.ok(negDiscountRes.discountError);
});

test('5.1: calcula corretamente o orçamento válido da Juliana Castro (R$ 1.800,00)', () => {
  const validRes = validateAndComputeProposal({
    clientId: 'cli_juliana',
    items: [
      {
        id: 'i1',
        description: 'Instalação de ventiladores de teto e iluminação LED',
        unit: 'serviço',
        quantity: 1,
        unitPrice: 1200,
      },
      {
        id: 'i2',
        description: 'Cabo flexível de cobre 2,5mm² rolo 100m',
        unit: 'rolo',
        quantity: 2,
        unitPrice: 260,
      },
      {
        id: 'i3',
        description: 'Troca de disjuntor bipolar em quadro elétrico',
        unit: 'un',
        quantity: 1,
        unitPrice: 180,
      },
    ],
    discountType: 'fixed',
    discountValue: 100,
    paymentCondition: '50% na aprovação e 50% na conclusão',
    validityDays: 15,
  });

  assert.equal(validRes.isValid, true);
  assert.equal(validRes.subtotal, 1900);
  assert.equal(validRes.discountAmount, 100);
  assert.equal(validRes.total, 1800);
});

// 5.2 — Falha ao salvar orçamento: erro amigável + rascunho local preservado
test('5.2: formata erros do Firestore sem expor JSON bruto e preserva rascunho em localStorage', () => {
  const permissionErr = new Error(
    JSON.stringify({
      error: 'Missing or insufficient permissions.',
      operationType: 'update',
      path: 'proposals/orc_1',
    })
  );
  const formattedPerm = formatFirestoreUserError(permissionErr);
  assert.ok(!formattedPerm.startsWith('{'));
  assert.ok(formattedPerm.toLowerCase().includes('permissão'));

  const offlineErr = new Error(
    JSON.stringify({ error: 'Client is offline / unavailable' })
  );
  const formattedOffline = formatFirestoreUserError(offlineErr);
  assert.ok(formattedOffline.includes('locais') || formattedOffline.includes('localmente'));

  // Mock window.localStorage in Node
  const store = new Map<string, string>();
  (globalThis as unknown as { window: { localStorage: Storage } }).window = {
    localStorage: {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (k: string) => store.get(k) ?? null,
      key: (idx: number) => Array.from(store.keys())[idx] ?? null,
      removeItem: (k: string) => {
        store.delete(k);
      },
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };

  const saved = saveLocalDraftBackup('uid_1', 'draft_99', {
    draftId: 'draft_99',
    clientId: 'cli_1',
    title: 'Quadro elétrico',
    items: [
      {
        id: '1',
        catalogId: '',
        type: 'servico',
        description: 'Troca de disjuntor',
        unit: 'un',
        quantity: '1',
        unitPrice: '180',
      },
    ],
    discountType: 'fixed',
    discountInput: '0',
    paymentCondition: 'À vista',
    validityDays: '15',
    notes: '',
    savedAtISO: '2026-11-24T10:00:00.000Z',
  });
  assert.equal(saved, true);

  const loaded = loadLocalDraftBackup('uid_1', 'draft_99');
  assert.equal(loaded?.title, 'Quadro elétrico');
  assert.equal(loaded?.items.length, 1);

  clearLocalDraftBackup('uid_1', 'draft_99');
  assert.equal(loadLocalDraftBackup('uid_1', 'draft_99'), null);
});

// 5.3 — Validação de falha ao gerar PDF
test('5.3: validateProposalForPDF rejeita proposta inconsistente antes de gerar PDF', () => {
  assert.throws(
    () => validateProposalForPDF(makeProposal({ items: [] })),
    /sem itens/i
  );
  assert.throws(
    () => validateProposalForPDF(makeProposal({ clientName: '   ' })),
    /cliente/i
  );
  assert.throws(
    () => validateProposalForPDF(makeProposal({ total: -50 })),
    /inconsistente/i
  );
  assert.doesNotThrow(() => validateProposalForPDF(makeProposal()));
});

// 5.4 & 5.5 — Histórico de versões e proposta substituída
test('5.4 & 5.5: agrupa versões por número, identifica versão vigente e exclui substituídas dos totais ativos', () => {
  const v1 = makeProposal({
    id: 'orc_004_v1',
    number: 4,
    version: 1,
    total: 1720,
    supersededByProposalId: 'orc_004_v2',
    supersededByVersion: 2,
    pendingFollowUp: true,
  });
  const v2 = makeProposal({
    id: 'orc_004_v2',
    number: 4,
    version: 2,
    total: 1800,
    status: 'Aguardando resposta',
    pendingFollowUp: true,
  });
  const other = makeProposal({
    id: 'orc_003_v1',
    number: 3,
    version: 1,
    status: 'Aprovada',
    total: 768,
  });

  const all = [v1, v2, other];

  assert.equal(isProposalSuperseded(v1), true);
  assert.equal(isProposalSuperseded(v2), false);

  const versions = getProposalVersions(all, 4);
  assert.deepEqual(
    versions.map((v) => v.version),
    [2, 1]
  );

  const latest = getLatestVersionForNumber(all, 4);
  assert.equal(latest?.id, 'orc_004_v2');

  const activeOnly = getLatestActiveProposals(all);
  assert.deepEqual(
    activeOnly.map((p) => p.id),
    ['orc_004_v2', 'orc_003_v1']
  );
});

// 5.6 — Proposta expirada e regra de não reativação
test('5.6: identifica proposta expirada por status ou validade vencida', () => {
  const expiredStatus = makeProposal({ status: 'Expirada', validUntil: '2026-12-01' });
  const overdueSent = makeProposal({ status: 'Enviada', validUntil: '2026-11-20' });
  const validWaiting = makeProposal({ status: 'Aguardando resposta', validUntil: '2026-11-30' });
  const approvedOld = makeProposal({ status: 'Aprovada', validUntil: '2026-11-01' });

  assert.equal(isProposalEffectivelyExpired(expiredStatus, '2026-11-24'), true);
  assert.equal(isProposalEffectivelyExpired(overdueSent, '2026-11-24'), true);
  assert.equal(isProposalEffectivelyExpired(validWaiting, '2026-11-24'), false);
  assert.equal(isProposalEffectivelyExpired(approvedOld, '2026-11-24'), false);
});

// 5.7 — Lista de retornos pendentes com priorização por urgência
test('5.7: lista retornos pendentes apenas de propostas ativas não substituídas e ordena por urgência', () => {
  const supersededWaiting = makeProposal({
    id: 'sup_1',
    number: 1,
    version: 1,
    status: 'Aguardando resposta',
    pendingFollowUp: true,
    supersededByProposalId: 'sup_2',
    validUntil: '2026-11-24',
  });
  const urgentToday = makeProposal({
    id: 'urg_1',
    number: 5,
    status: 'Enviada',
    pendingFollowUp: false,
    validUntil: '2026-11-25',
  });
  const nextWeek = makeProposal({
    id: 'wk_1',
    number: 4,
    status: 'Aguardando resposta',
    pendingFollowUp: true,
    validUntil: '2026-12-05',
  });
  const approved = makeProposal({
    id: 'app_1',
    number: 3,
    status: 'Aprovada',
    pendingFollowUp: true,
    validUntil: '2026-11-25',
  });

  const pending = getPendingFollowUpProposals(
    [supersededWaiting, nextWeek, urgentToday, approved],
    '2026-11-24'
  );

  assert.deepEqual(
    pending.map((p) => p.proposal.id),
    ['urg_1', 'wk_1']
  );
  assert.equal(pending[0].urgency, 'urgente_hoje');
  assert.equal(pending[1].urgency, 'no_prazo');
});

// 5.8 — Histórico de retornos consolidado entre versões
test('5.8: agrega retornos de todas as versões em ordem cronológica decrescente e classifica categorias', () => {
  const v1 = makeProposal({
    id: 'orc_4_v1',
    number: 4,
    version: 1,
    total: 1720,
    supersededByProposalId: 'orc_4_v2',
    supersededByVersion: 2,
    history: [
      {
        id: 'e1',
        type: 'sent',
        label: 'Envio v1',
        note: 'Enviada para análise inicial',
        at: '2026-11-20T14:30:00.000Z',
        version: 1,
        channel: 'WhatsApp',
        returnCategory: 'envio',
      },
      {
        id: 'e2',
        type: 'follow_up',
        label: 'Pedido de ajuste',
        note: 'Cliente pediu inclusão de disjuntor e desconto à vista',
        at: '2026-11-21T10:15:00.000Z',
        version: 1,
        channel: 'Ligação telefônica',
        returnCategory: 'ajuste',
      },
    ],
  });

  const v2 = makeProposal({
    id: 'orc_4_v2',
    number: 4,
    version: 2,
    total: 1800,
    status: 'Expirada',
    history: [
      {
        id: 'e3',
        type: 'post_expiration_response',
        label: 'Manifestação pós-vencimento',
        note: 'Podemos fechar hoje por PIX?',
        at: '2026-11-24T14:18:00.000Z',
        version: 2,
        channel: 'WhatsApp',
        returnCategory: 'pos_vencimento',
      },
    ],
  });

  const timeline = getProposalReturnsHistory([v1, v2], 4);
  assert.equal(timeline.length, 3);
  assert.equal(timeline[0].id, 'orc_4_v2_e3');
  assert.equal(timeline[0].category, 'pos_vencimento');
  assert.equal(timeline[0].isCurrentVersion, true);
  assert.equal(timeline[1].category, 'ajuste');
  assert.equal(timeline[1].channel, 'Ligação telefônica');
  assert.equal(timeline[1].version, 1);
  assert.equal(timeline[2].category, 'envio');
});
