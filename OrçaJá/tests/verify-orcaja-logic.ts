import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  computeProposalFinancials,
  confirmSendProposal,
  decideProposal,
  saveDraftProposal,
} from '../src/services/firestoreService';
import { formatSaveErrorMessage } from '../src/lib/formatters';
import { exportProposalToPDF } from '../src/lib/pdfExport';
import { Client, Proposal, UserProfile } from '../src/types/orcaja';
import { ProposalEditorView } from '../src/views/ProposalEditorView';
import { ProposalReviewView } from '../src/views/ProposalReviewView';
import { ProposalTrackingView } from '../src/views/ProposalTrackingView';
import { ProposalPrintView } from '../src/views/ProposalPrintView';
import { PendingFollowUpsView } from '../src/views/PendingFollowUpsView';
import { ProposalHistoryView } from '../src/views/ProposalHistoryView';
import { Layout } from '../src/components/Layout';
import { DashboardView } from '../src/views/DashboardView';
import { ProposalsListView } from '../src/views/ProposalsListView';

const mockProfile: UserProfile = {
  uid: 'usr_test',
  displayName: 'Carlos Eletricista',
  email: 'carlos@orcaja.test',
  businessName: 'Carlos Instalações',
  phone: '(71) 99999-0000',
  specialty: 'Eletricista',
  city: 'Salvador - BA',
  nextProposalNumber: 1,
};

const mockClient: Client = {
  id: 'cli_test',
  userId: 'usr_test',
  name: 'Juliana Castro',
  contact: '(71) 99142-3810',
  email: '',
  neighborhood: 'Pituaçu, Salvador - BA',
  address: '',
  notes: '',
};

const validItems = [
  {
    id: 'it_1',
    catalogId: 'cat_1',
    type: 'servico' as const,
    description: 'Instalação de ventiladores de teto',
    unit: 'serviço',
    quantity: 1,
    unitPrice: 1200,
    total: 1200,
  },
  {
    id: 'it_2',
    catalogId: 'cat_2',
    type: 'material' as const,
    description: 'Cabo flexível 2,5mm²',
    unit: 'rolo',
    quantity: 2,
    unitPrice: 260,
    total: 520,
  },
];

function makeProposal(overrides: Partial<Proposal> = {}): Proposal {
  return {
    id: 'orc_test_1',
    userId: 'usr_test',
    number: 1,
    version: 1,
    parentProposalId: '',
    status: 'Rascunho',
    pendingFollowUp: false,
    clientId: mockClient.id,
    clientName: mockClient.name,
    clientContact: mockClient.contact,
    clientNeighborhood: mockClient.neighborhood,
    providerName: mockProfile.businessName,
    providerPhone: mockProfile.phone,
    providerSpecialty: mockProfile.specialty,
    providerCity: mockProfile.city,
    title: 'Instalação elétrica',
    items: validItems,
    subtotal: 1720,
    discountType: 'fixed',
    discountValue: 100,
    discountAmount: 100,
    total: 1620,
    paymentCondition: '50% na aprovação e 50% na conclusão',
    validityDays: 15,
    issueDate: '2026-11-24',
    validUntil: '2026-12-09',
    sentAt: '2026-11-24',
    respondedAt: '',
    clientResponse: '',
    clientNote: '',
    notes: '',
    history: [
      {
        id: 'evt_1',
        type: 'created',
        label: 'Orçamento criado como rascunho',
        note: '',
        at: '2026-11-24T10:00:00.000Z',
      },
    ],
    ...overrides,
  };
}

async function run() {
  let passed = 0;

  // 5.1 Validações na lógica de serviço
  assert.throws(
    () => computeProposalFinancials([], 'fixed', 0),
    /pelo menos 1/i,
    'Deve rejeitar orçamento sem itens'
  );
  passed++;

  assert.throws(
    () => computeProposalFinancials([{ ...validItems[0], quantity: 0 }], 'fixed', 0),
    /maior que zero/i,
    'Deve rejeitar quantidade = 0'
  );
  passed++;

  assert.throws(
    () => computeProposalFinancials([{ ...validItems[0], quantity: -2 }], 'fixed', 0),
    /maior que zero/i,
    'Deve rejeitar quantidade negativa'
  );
  passed++;

  assert.throws(
    () => computeProposalFinancials([{ ...validItems[0], unitPrice: -50 }], 'fixed', 0),
    /não pode ser negativo/i,
    'Deve rejeitar preço unitário negativo'
  );
  passed++;

  assert.throws(
    () => computeProposalFinancials(validItems, 'fixed', -10),
    /não pode ser negativo/i,
    'Deve rejeitar desconto negativo'
  );
  passed++;

  assert.throws(
    () => computeProposalFinancials(validItems, 'percent', -5),
    /não pode ser negativo/i,
    'Deve rejeitar desconto percentual negativo'
  );
  passed++;

  assert.throws(
    () => computeProposalFinancials(validItems, 'percent', 101),
    /maior que 100%/i,
    'Deve rejeitar percentual > 100%'
  );
  passed++;

  assert.throws(
    () => computeProposalFinancials(validItems, 'fixed', 2000),
    /maior que o subtotal/i,
    'Deve rejeitar desconto acima do subtotal'
  );
  passed++;

  const fin = computeProposalFinancials(validItems, 'fixed', 120);
  assert.equal(fin.subtotal, 1720);
  assert.equal(fin.discountAmount, 120);
  assert.equal(fin.total, 1600);
  passed++;

  const finPct = computeProposalFinancials(validItems, 'percent', 10);
  assert.equal(finPct.discountAmount, 172);
  assert.equal(finPct.total, 1548);
  passed++;

  // Bloqueios de fluxo no serviço
  await assert.rejects(
    () =>
      saveDraftProposal({
        client: mockClient,
        profile: mockProfile,
        title: 'Teste',
        items: [],
        discountType: 'fixed',
        discountValue: 0,
        paymentCondition: 'À vista',
        validityDays: 15,
      }),
    /pelo menos 1/i
  );
  passed++;

  await assert.rejects(
    () => confirmSendProposal(makeProposal({ status: 'Enviada' })),
    /Somente rascunhos/i
  );
  passed++;

  await assert.rejects(
    () => confirmSendProposal(makeProposal({ status: 'Rascunho', items: [] })),
    /pelo menos 1/i
  );
  passed++;

  await assert.rejects(
    () => decideProposal(makeProposal({ status: 'Aprovada' }), 'Recusada', ''),
    /Apenas propostas Enviadas ou Aguardando resposta/i
  );
  passed++;

  // 5.2 Formatação de erro de salvamento em português
  const offlineJsonErr = new Error(
    JSON.stringify({
      error: 'Failed to get document because the client is offline.',
      operationType: 'update',
      path: 'proposals/orc_1',
    })
  );
  const formattedOffline = formatSaveErrorMessage(offlineJsonErr);
  assert.match(formattedOffline, /Sem conexão com o servidor.*dados foram preservados/i);
  assert.ok(!formattedOffline.includes('{'), 'Não deve expor JSON técnico ao usuário');
  passed++;

  // 5.3 Falha ao gerar PDF
  await assert.rejects(
    () => exportProposalToPDF(makeProposal({ items: [] })),
    /Documento não gerado/
  );
  passed++;

  // 5.7 & UI Render: PendingFollowUpsView
  const pool: Proposal[] = [
    makeProposal({ id: 'p1', number: 1, clientName: 'Cliente Rascunho', status: 'Rascunho', pendingFollowUp: true }),
    makeProposal({ id: 'p2', number: 2, clientName: 'Juliana Castro', status: 'Enviada', pendingFollowUp: true, sentAt: '2026-11-24', validUntil: '2026-12-09' }),
    makeProposal({ id: 'p3', number: 3, version: 2, clientName: 'Roberto Almeida', status: 'Aguardando resposta', pendingFollowUp: true, sentAt: '2026-11-23', validUntil: '2026-12-08' }),
    makeProposal({ id: 'p4', number: 4, clientName: 'Cliente Aprovada', status: 'Aprovada', pendingFollowUp: true }),
    makeProposal({ id: 'p5', number: 5, clientName: 'Cliente Sem Retorno', status: 'Enviada', pendingFollowUp: false }),
  ];

  const pendingHtml = renderToStaticMarkup(
    React.createElement(PendingFollowUpsView, {
      proposals: pool,
      onNavigate: () => {},
    })
  );
  assert.ok(pendingHtml.includes('Juliana Castro'), 'Deve listar proposta Enviada com pendingFollowUp');
  assert.ok(pendingHtml.includes('Roberto Almeida'), 'Deve listar proposta Aguardando resposta com pendingFollowUp');
  assert.ok(pendingHtml.includes('#0003 · v2'), 'Deve exibir número e versão');
  assert.ok(!pendingHtml.includes('Cliente Rascunho'), 'Não deve incluir Rascunho');
  assert.ok(!pendingHtml.includes('Cliente Aprovada'), 'Não deve incluir Aprovada');
  assert.ok(!pendingHtml.includes('Cliente Sem Retorno'), 'Não deve incluir proposta sem pendingFollowUp');
  passed++;

  // 5.8 & UI Render: ProposalHistoryView com v1 -> v2 via parentProposalId em ordem cronológica
  const v1 = makeProposal({
    id: 'orc_v1',
    number: 10,
    version: 1,
    status: 'Recusada',
    history: [
      { id: 'e1', type: 'created', label: 'Criado rascunho', note: '', at: '2026-11-20T09:00:00Z' },
      { id: 'e2', type: 'sent', label: 'Enviado ao cliente', note: 'WhatsApp enviado', at: '2026-11-20T10:00:00Z' },
      { id: 'e3', type: 'refused', label: 'Recusada pelo cliente', note: 'Valor acima do previsto', at: '2026-11-21T15:00:00Z' },
    ],
  });
  const v2 = makeProposal({
    id: 'orc_v2',
    number: 10,
    version: 2,
    parentProposalId: 'orc_v1',
    status: 'Aprovada',
    history: [
      { id: 'e4', type: 'version_created', label: 'Nova versão criada', note: 'Desconto ajustado', at: '2026-11-22T08:00:00Z' },
      { id: 'e5', type: 'follow_up', label: 'Retorno pendente', note: 'Confirmou para amanhã', at: '2026-11-22T12:00:00Z' },
      { id: 'e6', type: 'approved', label: 'Aprovada', note: 'Fechado!', at: '2026-11-23T11:00:00Z' },
    ],
  });

  const historyHtml = renderToStaticMarkup(
    React.createElement(ProposalHistoryView, {
      proposal: v2,
      allProposals: [v1, v2],
      onNavigate: () => {},
    })
  );
  const idxE1 = historyHtml.indexOf('Criado rascunho');
  const idxE2 = historyHtml.indexOf('Enviado ao cliente');
  const idxE3 = historyHtml.indexOf('Recusada pelo cliente');
  const idxE4 = historyHtml.indexOf('Nova versão criada');
  const idxE5 = historyHtml.indexOf('Retorno pendente');
  const idxE6 = historyHtml.indexOf('Fechado!');
  assert.ok(
    idxE1 >= 0 && idxE1 < idxE2 && idxE2 < idxE3 && idxE3 < idxE4 && idxE4 < idxE5 && idxE5 < idxE6,
    'Eventos devem estar em ordem cronológica entre v1 e v2'
  );
  assert.ok(historyHtml.includes('v1') && historyHtml.includes('v2'), 'Deve mostrar versões v1 e v2');
  assert.ok(historyHtml.includes('Envio') && historyHtml.includes('Recusa') && historyHtml.includes('Aprovação') && historyHtml.includes('Retorno'), 'Deve exibir tipos traduzidos');
  passed++;

  // UI Render: Editor, Revisão, Acompanhamento, Impressão, Dashboard, Lista, Layout
  const editorInvalidHtml = renderToStaticMarkup(
    React.createElement(ProposalEditorView, {
      profile: mockProfile,
      clients: [mockClient],
      catalog: [],
      editingProposal: makeProposal({
        items: [{ ...validItems[0], quantity: 0, unitPrice: -10 }],
        discountType: 'percent',
        discountValue: 150,
      }),
      onNavigate: () => {},
    })
  );
  assert.ok(editorInvalidHtml.includes('Quantidade deve ser maior que zero.'));
  assert.ok(editorInvalidHtml.includes('Preço unitário não pode ser negativo.'));
  assert.ok(editorInvalidHtml.includes('O percentual de desconto não pode ser maior que 100%.'));
  assert.ok(editorInvalidHtml.includes('Salvar rascunho') && editorInvalidHtml.includes('Gerar proposta'));
  passed++;

  const reviewHtml = renderToStaticMarkup(
    React.createElement(ProposalReviewView, {
      proposal: makeProposal({ status: 'Rascunho' }),
      onNavigate: () => {},
    })
  );
  assert.ok(reviewHtml.includes('Confirmar envio'));
  passed++;

  const reviewBlockedHtml = renderToStaticMarkup(
    React.createElement(ProposalReviewView, {
      proposal: makeProposal({ status: 'Rascunho', items: [] }),
      onNavigate: () => {},
    })
  );
  assert.ok(reviewBlockedHtml.includes('Adicione pelo menos 1 serviço ou material'));
  passed++;

  const trackingHtml = renderToStaticMarkup(
    React.createElement(ProposalTrackingView, {
      proposal: makeProposal({ status: 'Enviada' }),
      allProposals: pool,
      clients: [mockClient],
      profile: mockProfile,
      onNavigate: () => {},
      onOpenPublicPreview: () => {},
    })
  );
  assert.ok(trackingHtml.includes('Marcar como Aprovada ou Recusada'));
  assert.ok(trackingHtml.includes('Histórico de retornos'));
  passed++;

  const printHtml = renderToStaticMarkup(
    React.createElement(ProposalPrintView, {
      proposal: makeProposal({ status: 'Enviada' }),
      onNavigate: () => {},
    })
  );
  assert.ok(printHtml.includes('Exportar PDF'));
  passed++;

  const dashboardHtml = renderToStaticMarkup(
    React.createElement(Layout, {
      profile: mockProfile,
      screen: { name: 'dashboard' },
      onNavigate: () => {},
      hasAnyData: true,
      pendingFollowUpsCount: 2,
      children: React.createElement(DashboardView, {
        profile: mockProfile,
        proposals: pool,
        clients: [mockClient],
        catalog: [],
        loading: false,
        onNavigate: () => {},
        onSeedSample: async () => {},
      }),
    })
  );
  assert.ok(dashboardHtml.includes('Retornos pendentes'));
  assert.ok(dashboardHtml.includes('Ver tela completa'));
  passed++;

  const listHtml = renderToStaticMarkup(
    React.createElement(ProposalsListView, {
      proposals: pool,
      onNavigate: () => {},
    })
  );
  assert.ok(listHtml.includes('Retornos pendentes'));
  passed++;

  console.log(`ALL_PASSED:${passed}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
