import React, { useEffect, useMemo, useState } from 'react';
import {
  AppScreen,
  CatalogItem,
  CatalogItemType,
  Client,
  DiscountType,
  FIELD_LIMITS,
  Proposal,
  ProposalItem,
  UserProfile,
} from '../types/orcaja';
import {
  computeProposalFinancials,
  saveClient,
  saveDraftProposal,
} from '../services/firestoreService';
import {
  addDaysISO,
  formatBRL,
  formatDateBR,
  formatProposalNumber,
  formatSaveErrorMessage,
  generateId,
  toISODate,
} from '../lib/formatters';
import { Icon } from '../components/ui/Icon';

interface ProposalEditorViewProps {
  profile: UserProfile;
  clients: Client[];
  catalog: CatalogItem[];
  editingProposal?: Proposal | null;
  preselectedClientId?: string;
  onNavigate: (screen: AppScreen) => void;
}

const PAYMENT_PRESETS = [
  '50% na aprovação e 50% na conclusão',
  'À vista via Pix após conclusão',
  '30% entrada + 70% na entrega',
  'Parcelado em 2x sem juros',
];

export const ProposalEditorView: React.FC<ProposalEditorViewProps> = ({
  profile,
  clients,
  catalog,
  editingProposal,
  preselectedClientId,
  onNavigate,
}) => {
  const [clientId, setClientId] = useState(
    editingProposal?.clientId || preselectedClientId || ''
  );
  const [title, setTitle] = useState(editingProposal?.title || '');
  const [items, setItems] = useState<ProposalItem[]>(editingProposal?.items || []);
  const [discountType, setDiscountType] = useState<DiscountType>(
    editingProposal?.discountType || 'fixed'
  );
  const [discountInput, setDiscountInput] = useState<string>(
    editingProposal?.discountValue ? String(editingProposal.discountValue) : '0'
  );
  const [paymentCondition, setPaymentCondition] = useState(
    editingProposal?.paymentCondition || PAYMENT_PRESETS[0]
  );
  const [validityDays, setValidityDays] = useState<string>(
    String(editingProposal?.validityDays || 15)
  );
  const [notes, setNotes] = useState(editingProposal?.notes || '');

  // Modals
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogFilter, setCatalogFilter] = useState<'todos' | CatalogItemType>('todos');

  const [showAdHocModal, setShowAdHocModal] = useState(false);
  const [adHocType, setAdHocType] = useState<CatalogItemType>('servico');
  const [adHocDesc, setAdHocDesc] = useState('');
  const [adHocUnit, setAdHocUnit] = useState('un');
  const [adHocQty, setAdHocQty] = useState('1');
  const [adHocPrice, setAdHocPrice] = useState('');
  const [adHocError, setAdHocError] = useState('');

  const [showQuickClientModal, setShowQuickClientModal] = useState(false);
  const [qcName, setQcName] = useState('');
  const [qcContact, setQcContact] = useState('');
  const [qcNeighborhood, setQcNeighborhood] = useState('');
  const [qcError, setQcError] = useState('');
  const [qcSaving, setQcSaving] = useState(false);

  const [rawItemInputs, setRawItemInputs] = useState<
    Record<string, { quantity?: string; unitPrice?: string }>
  >({});

  const [savingMode, setSavingMode] = useState<'draft' | 'review' | null>(null);
  const [lastAttemptedMode, setLastAttemptedMode] = useState<'draft' | 'review' | null>(null);
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [formError, setFormError] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (!clientId && preselectedClientId) {
      setClientId(preselectedClientId);
    }
  }, [preselectedClientId, clientId]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clientId) || null,
    [clients, clientId]
  );

  const itemValidation = useMemo(() => {
    const errors: Record<string, { quantity?: string; unitPrice?: string }> = {};
    for (const item of items) {
      const raw = rawItemInputs[item.id];
      const qtyStr = raw?.quantity ?? String(item.quantity);
      const priceStr = raw?.unitPrice ?? String(item.unitPrice);

      const qtyNum = qtyStr.trim() === '' ? NaN : Number(qtyStr.replace(',', '.'));
      const priceNum = priceStr.trim() === '' ? NaN : Number(priceStr.replace(',', '.'));

      const err: { quantity?: string; unitPrice?: string } = {};
      if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
        err.quantity = 'Quantidade deve ser maior que zero.';
      }
      if (!Number.isFinite(priceNum) || priceNum < 0) {
        err.unitPrice = 'Preço unitário não pode ser negativo.';
      }
      if (err.quantity || err.unitPrice) {
        errors[item.id] = err;
      }
    }
    return errors;
  }, [items, rawItemInputs]);

  const hasItemErrors = Object.keys(itemValidation).length > 0;

  const parsedRawDiscount =
    discountInput.trim() === '' ? 0 : Number(discountInput.replace(',', '.'));
  const discountNotANumber = !Number.isFinite(parsedRawDiscount);
  const discountNegative = !discountNotANumber && parsedRawDiscount < 0;
  const discountPercentOver100 =
    !discountNotANumber && discountType === 'percent' && parsedRawDiscount > 100;
  const parsedDiscountVal = discountNotANumber ? 0 : Math.max(0, parsedRawDiscount);

  const subtotal = useMemo(
    () => Math.round(items.reduce((acc, it) => acc + it.total, 0) * 100) / 100,
    [items]
  );
  const discountAmount = useMemo(() => {
    if (discountType === 'percent') {
      return Math.round(((subtotal * parsedDiscountVal) / 100) * 100) / 100;
    }
    return Math.round(parsedDiscountVal * 100) / 100;
  }, [discountType, parsedDiscountVal, subtotal]);

  const discountOverSubtotal =
    !discountNotANumber && !discountNegative && discountAmount > subtotal + 0.001;
  const discountInvalid =
    discountNotANumber ||
    discountNegative ||
    discountPercentOver100 ||
    discountOverSubtotal;

  const total = Math.max(
    0,
    Math.round((subtotal - Math.min(discountAmount, subtotal)) * 100) / 100
  );

  const rawValidityNum = Number(validityDays);
  const validityInvalid =
    !validityDays.trim() || !Number.isFinite(rawValidityNum) || rawValidityNum < 1;
  const validDaysNum = Math.min(365, Math.max(1, Math.round(rawValidityNum || 15)));
  const computedValidUntil = addDaysISO(toISODate(), validDaysNum);

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return catalog.filter((it) => {
      if (catalogFilter !== 'todos' && it.type !== catalogFilter) return false;
      if (!q) return true;
      return it.description.toLowerCase().includes(q) || it.category.toLowerCase().includes(q);
    });
  }, [catalog, catalogSearch, catalogFilter]);

  const addCatalogItemToProposal = (cat: CatalogItem) => {
    setItems((prev) => [
      ...prev,
      {
        id: generateId('it'),
        catalogId: cat.id,
        type: cat.type,
        description: cat.description,
        unit: cat.unit,
        quantity: 1,
        unitPrice: cat.unitPrice,
        total: cat.unitPrice,
      },
    ]);
    if (!title.trim()) {
      setTitle(cat.description);
    }
    setShowCatalogModal(false);
  };

  const handleAddAdHocItem = (e: React.FormEvent) => {
    e.preventDefault();
    setAdHocError('');
    if (adHocDesc.trim().length < 2) {
      setAdHocError('Informe a descrição do item.');
      return;
    }
    if (!adHocQty.trim()) {
      setAdHocError('Informe a quantidade.');
      return;
    }
    const qty = Number(adHocQty.replace(',', '.'));
    if (!Number.isFinite(qty) || qty <= 0) {
      setAdHocError('Quantidade deve ser maior que zero.');
      return;
    }
    if (!adHocPrice.trim()) {
      setAdHocError('Informe o valor unitário em R$.');
      return;
    }
    const price = Number(adHocPrice.replace(',', '.'));
    if (!Number.isFinite(price) || price < 0) {
      setAdHocError('Informe um valor unitário válido.');
      return;
    }
    const lineTotal = Math.round(qty * price * 100) / 100;
    const desc = adHocDesc.trim().slice(0, FIELD_LIMITS.descriptionMax);
    setItems((prev) => [
      ...prev,
      {
        id: generateId('it'),
        catalogId: '',
        type: adHocType,
        description: desc,
        unit: adHocUnit.trim() || 'un',
        quantity: qty,
        unitPrice: price,
        total: lineTotal,
      },
    ]);
    if (!title.trim()) {
      setTitle(desc);
    }
    setAdHocDesc('');
    setAdHocQty('1');
    setAdHocPrice('');
    setShowAdHocModal(false);
  };

  const updateItemField = (id: string, field: 'quantity' | 'unitPrice', raw: string) => {
    setRawItemInputs((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: raw,
      },
    }));
    const num = raw.trim() === '' ? 0 : Number(raw.replace(',', '.'));
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const qty = field === 'quantity' ? (Number.isFinite(num) ? num : 0) : it.quantity;
        const price = field === 'unitPrice' ? (Number.isFinite(num) ? num : 0) : it.unitPrice;
        const safeQty = Math.max(0, qty);
        const safePrice = Math.max(0, price);
        return {
          ...it,
          quantity: qty,
          unitPrice: price,
          total: Math.round(safeQty * safePrice * 100) / 100,
        };
      })
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    setRawItemInputs((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleQuickCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setQcError('');
    setQcSaving(true);
    try {
      const created = await saveClient(profile.uid, {
        name: qcName,
        contact: qcContact,
        neighborhood: qcNeighborhood,
      });
      setClientId(created.id);
      setQcName('');
      setQcContact('');
      setQcNeighborhood('');
      setShowQuickClientModal(false);
    } catch (err) {
      setQcError(formatSaveErrorMessage(err, 'Erro ao cadastrar cliente.'));
    } finally {
      setQcSaving(false);
    }
  };

  const handleSave = async (mode: 'draft' | 'review') => {
    setAttemptedSubmit(true);
    setFormError('');
    setSaveError('');
    setLastAttemptedMode(mode);

    if (!selectedClient) {
      setFormError('Selecione ou cadastre um cliente para este orçamento.');
      return;
    }
    if (items.length === 0) {
      setFormError('Orçamento sem itens: adicione pelo menos um serviço ou material.');
      return;
    }
    if (hasItemErrors) {
      setFormError('Corrija a quantidade ou o preço unitário destacado nos itens.');
      return;
    }
    if (discountNegative) {
      setFormError('O desconto não pode ser negativo.');
      return;
    }
    if (discountPercentOver100) {
      setFormError('O percentual de desconto não pode ser maior que 100%.');
      return;
    }
    if (discountOverSubtotal || discountNotANumber) {
      setFormError('O desconto não pode ser maior que o subtotal.');
      return;
    }
    if (!paymentCondition.trim()) {
      setFormError('Informe a condição de pagamento.');
      return;
    }
    if (validityInvalid) {
      setFormError('Informe uma validade válida em dias.');
      return;
    }

    try {
      computeProposalFinancials(items, discountType, parsedDiscountVal);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Valores inválidos.');
      return;
    }

    setSavingMode(mode);
    try {
      const saved = await saveDraftProposal({
        draftId: editingProposal?.id,
        client: selectedClient,
        profile,
        title: title.trim() || items[0].description,
        items,
        discountType,
        discountValue: parsedDiscountVal,
        paymentCondition: paymentCondition.trim(),
        validityDays: validDaysNum,
        notes,
      });

      if (mode === 'review') {
        onNavigate({ name: 'proposal-review', proposalId: saved.id });
      } else {
        onNavigate({ name: 'proposals', statusFilter: 'Rascunho' });
      }
    } catch (err) {
      setSaveError(
        formatSaveErrorMessage(
          err,
          'Não foi possível salvar o orçamento. Seus dados foram preservados; tente novamente.'
        )
      );
    } finally {
      setSavingMode(null);
    }
  };

  const displayNum = editingProposal
    ? formatProposalNumber(editingProposal.number, editingProposal.version)
    : formatProposalNumber(profile.nextProposalNumber || 1);

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'proposals' })}
            className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0b1c30] hover:bg-slate-50 cursor-pointer"
            aria-label="Voltar"
          >
            <Icon name="arrow_back" className="text-xl" />
          </button>
          <div>
            <p className="text-xs font-extrabold text-[#0B4D68] tabular-nums">{displayNum}</p>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0b1c30] tracking-tight">
              {editingProposal ? 'Editar Rascunho' : 'Novo Orçamento'}
            </h1>
          </div>
        </div>
      </div>

      {formError && (
        <div className="p-3.5 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] text-sm font-semibold flex items-center gap-2">
          <Icon name="error" className="text-lg shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {saveError && (
        <div className="p-4 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2 text-sm font-semibold">
            <Icon name="cloud_off" className="text-lg shrink-0 mt-0.5" />
            <span>{saveError}</span>
          </div>
          {lastAttemptedMode && (
            <button
              type="button"
              disabled={savingMode !== null}
              onClick={() => handleSave(lastAttemptedMode)}
              className="h-10 px-4 rounded-xl bg-[#ba1a1a] hover:bg-[#991B1B] text-white font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              Tentar novamente
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left column (Client + Items) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Client Selection */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0b1c30]">1. Cliente</h2>
              <button
                type="button"
                onClick={() => setShowQuickClientModal(true)}
                className="text-xs font-bold text-[#0B4D68] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Icon name="person_add" className="text-base" />
                <span>Cadastrar novo cliente</span>
              </button>
            </div>

            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className={`w-full h-11 px-3.5 rounded-xl border bg-white text-sm text-[#0b1c30] focus:outline-none ${
                attemptedSubmit && !selectedClient
                  ? 'border-[#ba1a1a]'
                  : 'border-[#CBD5E1] focus:border-[#0B4D68]'
              }`}
            >
              <option value="">Selecione um cliente...</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.contact}
                </option>
              ))}
            </select>

            {attemptedSubmit && !selectedClient && (
              <p className="text-xs font-semibold text-[#ba1a1a]">
                Selecione ou cadastre um cliente obrigatório.
              </p>
            )}

            {selectedClient && (
              <div className="p-3 rounded-xl bg-[#F4F6F9] text-xs text-[#41484d] flex flex-wrap items-center gap-2">
                <span className="font-bold text-[#0b1c30]">{selectedClient.name}</span>
                <span>·</span>
                <span>{selectedClient.contact}</span>
                {selectedClient.neighborhood && (
                  <>
                    <span>·</span>
                    <span>{selectedClient.neighborhood}</span>
                  </>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                Título / Resumo do serviço
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={FIELD_LIMITS.titleMax}
                placeholder="Ex.: Instalação de ventiladores e revisão elétrica"
                className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
              />
            </div>
          </section>

          {/* Items */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h2 className="text-base font-bold text-[#0b1c30]">2. Serviços e Materiais</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCatalogModal(true)}
                  className="h-10 px-3 rounded-xl bg-[#0B4D68]/10 text-[#00354a] hover:bg-[#0B4D68]/15 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Icon name="inventory_2" className="text-base" />
                  <span>Do catálogo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdHocError('');
                    setShowAdHocModal(true);
                  }}
                  className="h-10 px-3 rounded-xl border border-[#0B4D68] text-[#00354a] hover:bg-[#0B4D68]/5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Icon name="add" className="text-base" />
                  <span>Item avulso</span>
                </button>
              </div>
            </div>

            {items.length === 0 ? (
              <div
                className={`py-8 px-4 rounded-xl border border-dashed text-center ${
                  attemptedSubmit ? 'border-[#ba1a1a] bg-[#FEE2E2]/30' : 'border-[#CBD5E1]'
                }`}
              >
                <Icon
                  name="playlist_add"
                  className={`text-3xl mb-1.5 ${
                    attemptedSubmit ? 'text-[#ba1a1a]' : 'text-[#94A3B8]'
                  }`}
                />
                <p className="text-sm font-semibold text-[#41484d]">
                  Nenhum item adicionado ainda
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Escolha itens do seu catálogo ou adicione um item avulso.
                </p>
                {attemptedSubmit && (
                  <p className="text-xs font-bold text-[#ba1a1a] mt-2">
                    Orçamento sem itens: adicione pelo menos um serviço ou material para salvar ou confirmar.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {items.map((item) => {
                  const err = itemValidation[item.id];
                  const qtyDisplay = rawItemInputs[item.id]?.quantity ?? String(item.quantity);
                  const priceDisplay = rawItemInputs[item.id]?.unitPrice ?? String(item.unitPrice);
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span
                            className={`text-[11px] font-bold ${
                              item.type === 'servico' ? 'text-[#0B4D68]' : 'text-[#B45309]'
                            }`}
                          >
                            {item.type === 'servico' ? 'Serviço' : 'Material'} · {item.unit}
                          </span>
                          <p className="text-sm font-bold text-[#0b1c30] leading-snug">
                            {item.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label="Remover item"
                          className="w-9 h-9 rounded-lg text-[#ba1a1a] hover:bg-red-50 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Icon name="delete" className="text-lg" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5 items-start">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                            Qtd ({item.unit})
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={qtyDisplay}
                            onChange={(e) => updateItemField(item.id, 'quantity', e.target.value)}
                            className={`w-full h-10 px-2.5 rounded-lg border bg-white text-sm tabular-nums focus:outline-none ${
                              err?.quantity
                                ? 'border-[#ba1a1a] text-[#ba1a1a]'
                                : 'border-[#CBD5E1] focus:border-[#0B4D68]'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                            Valor unit. (R$)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={priceDisplay}
                            onChange={(e) => updateItemField(item.id, 'unitPrice', e.target.value)}
                            className={`w-full h-10 px-2.5 rounded-lg border bg-white text-sm tabular-nums focus:outline-none ${
                              err?.unitPrice
                                ? 'border-[#ba1a1a] text-[#ba1a1a]'
                                : 'border-[#CBD5E1] focus:border-[#0B4D68]'
                            }`}
                          />
                        </div>

                        <div className="text-right pt-4">
                          <p className="text-[11px] font-semibold text-[#64748B]">Subtotal</p>
                          <p className="text-sm font-extrabold text-[#00354a] tabular-nums">
                            {formatBRL(item.total)}
                          </p>
                        </div>
                      </div>

                      {(err?.quantity || err?.unitPrice) && (
                        <div className="space-y-0.5">
                          {err.quantity && (
                            <p className="text-xs font-semibold text-[#ba1a1a]">{err.quantity}</p>
                          )}
                          {err.unitPrice && (
                            <p className="text-xs font-semibold text-[#ba1a1a]">{err.unitPrice}</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right column (Discount, Conditions, Totals) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Discount & Totals */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)] space-y-4">
            <h2 className="text-base font-bold text-[#0b1c30]">3. Desconto e Totais</h2>

            <div>
              <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                Desconto (opcional)
              </label>
              <div className="flex gap-2">
                <div className="grid grid-cols-2 p-1 bg-[#F4F6F9] rounded-xl shrink-0">
                  <button
                    type="button"
                    onClick={() => setDiscountType('fixed')}
                    className={`px-3 h-9 rounded-lg text-xs font-bold cursor-pointer ${
                      discountType === 'fixed'
                        ? 'bg-white text-[#00354a] shadow-xs'
                        : 'text-[#64748B]'
                    }`}
                  >
                    R$
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType('percent')}
                    className={`px-3 h-9 rounded-lg text-xs font-bold cursor-pointer ${
                      discountType === 'percent'
                        ? 'bg-white text-[#00354a] shadow-xs'
                        : 'text-[#64748B]'
                    }`}
                  >
                    %
                  </button>
                </div>

                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  className={`flex-1 h-11 px-3.5 rounded-xl border text-sm tabular-nums focus:outline-none ${
                    discountInvalid
                      ? 'border-[#ba1a1a] text-[#ba1a1a]'
                      : 'border-[#CBD5E1] focus:border-[#0B4D68]'
                  }`}
                />
              </div>
              {discountInvalid && (
                <p className="text-xs font-semibold text-[#ba1a1a] mt-1.5">
                  {discountNotANumber
                    ? 'Informe um valor de desconto válido.'
                    : discountNegative
                    ? 'O desconto não pode ser negativo.'
                    : discountPercentOver100
                    ? 'O percentual de desconto não pode ser maior que 100%.'
                    : `O desconto (${formatBRL(discountAmount)}) não pode ser maior que o subtotal (${formatBRL(subtotal)}).`}
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
              <div className="flex items-center justify-between text-sm text-[#41484d]">
                <span>Subtotal dos itens</span>
                <span className="font-semibold tabular-nums">{formatBRL(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex items-center justify-between text-sm text-[#065F46]">
                  <span>
                    Desconto{' '}
                    {discountType === 'percent' ? `(${parsedDiscountVal}%)` : ''}
                  </span>
                  <span className="font-semibold tabular-nums">
                    - {formatBRL(Math.min(discountAmount, subtotal))}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between">
                <span className="text-base font-bold text-[#0b1c30]">Total do orçamento</span>
                <span className="text-2xl font-extrabold text-[#00354a] tabular-nums">
                  {formatBRL(total)}
                </span>
              </div>
            </div>
          </section>

          {/* Payment & Validity */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)] space-y-4">
            <h2 className="text-base font-bold text-[#0b1c30]">4. Condições e Validade</h2>

            <div>
              <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                Condição de pagamento *
              </label>
              <input
                type="text"
                value={paymentCondition}
                onChange={(e) => setPaymentCondition(e.target.value)}
                maxLength={FIELD_LIMITS.paymentConditionMax}
                className={`w-full h-11 px-3.5 rounded-xl border text-sm focus:outline-none ${
                  attemptedSubmit && !paymentCondition.trim()
                    ? 'border-[#ba1a1a]'
                    : 'border-[#CBD5E1] focus:border-[#0B4D68]'
                }`}
              />
              {attemptedSubmit && !paymentCondition.trim() && (
                <p className="text-xs font-semibold text-[#ba1a1a] mt-1">
                  Informe a condição de pagamento.
                </p>
              )}
              <div className="flex flex-wrap gap-1.5 mt-2">
                {PAYMENT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPaymentCondition(preset)}
                    className="px-2.5 py-1 rounded-lg bg-[#F4F6F9] hover:bg-slate-200 text-[11px] font-semibold text-[#41484d] cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                Validade da proposta (dias) *
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {[7, 15, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setValidityDays(String(d))}
                    className={`h-10 px-3.5 rounded-xl border text-xs font-bold cursor-pointer ${
                      Number(validityDays) === d
                        ? 'bg-[#00354a] border-[#00354a] text-white'
                        : 'border-[#CBD5E1] text-[#41484d]'
                    }`}
                  >
                    {d} dias
                  </button>
                ))}
                <input
                  type="number"
                  min="1"
                  max="365"
                  value={validityDays}
                  onChange={(e) => setValidityDays(e.target.value)}
                  className={`w-20 h-10 px-3 rounded-xl border text-sm tabular-nums focus:outline-none ${
                    attemptedSubmit && validityInvalid
                      ? 'border-[#ba1a1a] text-[#ba1a1a]'
                      : 'border-[#CBD5E1] focus:border-[#0B4D68]'
                  }`}
                />
              </div>
              {attemptedSubmit && validityInvalid ? (
                <p className="text-xs font-semibold text-[#ba1a1a] mt-1.5">
                  Informe uma validade de pelo menos 1 dia.
                </p>
              ) : (
                <p className="text-xs text-[#64748B] mt-1.5">
                  Válido até <strong className="text-[#0b1c30]">{formatDateBR(computedValidUntil)}</strong>
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                Observações para o cliente (opcional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={FIELD_LIMITS.notesMax}
                placeholder="Garantia do serviço, prazo de execução, materiais inclusos..."
                className="w-full p-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
              />
            </div>
          </section>
        </div>
      </div>

      {/* Sticky Bottom Action Bar — ONLY on Novo Orçamento */}
      <div className="fixed bottom-0 left-0 right-0 lg:left-64 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] px-4 sm:px-8 py-3 pb-safe shadow-[0_-4px_20px_rgba(11,77,104,0.08)]">
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <button
            type="button"
            disabled={savingMode !== null}
            onClick={() => handleSave('draft')}
            className="h-12 px-4 sm:px-5 rounded-xl border-[1.5px] border-[#0B4D68] text-[#00354a] hover:bg-[#0B4D68]/5 font-bold text-sm whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {savingMode === 'draft' ? 'Salvando...' : 'Salvar rascunho'}
          </button>

          <button
            type="button"
            disabled={savingMode !== null}
            onClick={() => handleSave('review')}
            className="flex-1 h-12 px-5 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] active:scale-[0.98] transition-all text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
          >
            <Icon name="task_alt" className="text-xl" />
            <span>{savingMode === 'review' ? 'Gerando...' : 'Gerar proposta'}</span>
          </button>
        </div>
      </div>

      {/* Catalog Picker Modal */}
      {showCatalogModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E8F0] shadow-xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
              <h2 className="text-base font-bold text-[#0b1c30]">Selecionar do Catálogo</h2>
              <button
                type="button"
                onClick={() => setShowCatalogModal(false)}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:bg-slate-100 cursor-pointer"
              >
                <Icon name="close" />
              </button>
            </div>

            <div className="p-4 border-b border-[#E2E8F0] space-y-2.5">
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Buscar serviço ou material..."
                className="w-full h-10 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
              />
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F4F6F9] rounded-xl">
                {(['todos', 'servico', 'material'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setCatalogFilter(t)}
                    className={`h-8 rounded-lg text-xs font-bold cursor-pointer ${
                      catalogFilter === t ? 'bg-white text-[#00354a] shadow-xs' : 'text-[#64748B]'
                    }`}
                  >
                    {t === 'todos' ? 'Todos' : t === 'servico' ? 'Serviços' : 'Materiais'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {filteredCatalog.length === 0 ? (
                <p className="text-sm text-[#64748B] text-center py-6">
                  Nenhum item no catálogo. Use "Item avulso" ou cadastre itens em Serviços.
                </p>
              ) : (
                filteredCatalog.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => addCatalogItemToProposal(cat)}
                    className="w-full p-3.5 rounded-xl border border-[#E2E8F0] hover:border-[#0B4D68] hover:bg-[#F8FAFC] flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span
                        className={`text-[11px] font-bold ${
                          cat.type === 'servico' ? 'text-[#0B4D68]' : 'text-[#B45309]'
                        }`}
                      >
                        {cat.type === 'servico' ? 'Serviço' : 'Material'} · {cat.unit}
                      </span>
                      <p className="text-sm font-bold text-[#0b1c30] truncate">
                        {cat.description}
                      </p>
                    </div>
                    <span className="text-sm font-extrabold text-[#00354a] tabular-nums shrink-0">
                      {formatBRL(cat.unitPrice)}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Ad-hoc Item Modal */}
      {showAdHocModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E8F0] shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
              <h2 className="text-base font-bold text-[#0b1c30]">Adicionar Item Avulso</h2>
              <button
                type="button"
                onClick={() => setShowAdHocModal(false)}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:bg-slate-100 cursor-pointer"
              >
                <Icon name="close" />
              </button>
            </div>

            <form onSubmit={handleAddAdHocItem} noValidate className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdHocType('servico')}
                  className={`h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                    adHocType === 'servico'
                      ? 'bg-[#0B4D68]/10 border-[#0B4D68] text-[#00354a]'
                      : 'border-[#CBD5E1] text-[#64748B]'
                  }`}
                >
                  Serviço
                </button>
                <button
                  type="button"
                  onClick={() => setAdHocType('material')}
                  className={`h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                    adHocType === 'material'
                      ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]'
                      : 'border-[#CBD5E1] text-[#64748B]'
                  }`}
                >
                  Material
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  Descrição *
                </label>
                <input
                  type="text"
                  value={adHocDesc}
                  onChange={(e) => setAdHocDesc(e.target.value)}
                  maxLength={FIELD_LIMITS.descriptionMax}
                  placeholder="Ex.: Passagem de fiação adicional"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                    Unidade
                  </label>
                  <input
                    type="text"
                    value={adHocUnit}
                    onChange={(e) => setAdHocUnit(e.target.value)}
                    maxLength={FIELD_LIMITS.unitMax}
                    className="w-full h-11 px-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                    Qtd *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={adHocQty}
                    onChange={(e) => setAdHocQty(e.target.value)}
                    className={`w-full h-11 px-3 rounded-xl border text-sm tabular-nums focus:outline-none ${
                      adHocQty.trim() !== '' &&
                      (!Number.isFinite(Number(adHocQty.replace(',', '.'))) ||
                        Number(adHocQty.replace(',', '.')) <= 0)
                        ? 'border-[#ba1a1a] text-[#ba1a1a]'
                        : 'border-[#CBD5E1] focus:border-[#0B4D68]'
                    }`}
                  />
                  {adHocQty.trim() !== '' &&
                    (!Number.isFinite(Number(adHocQty.replace(',', '.'))) ||
                      Number(adHocQty.replace(',', '.')) <= 0) && (
                      <p className="text-[11px] font-semibold text-[#ba1a1a] mt-1">
                        Qtd &gt; 0
                      </p>
                    )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                    Valor (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={adHocPrice}
                    onChange={(e) => setAdHocPrice(e.target.value)}
                    placeholder="0,00"
                    className={`w-full h-11 px-3 rounded-xl border text-sm tabular-nums focus:outline-none ${
                      adHocPrice.trim() !== '' &&
                      (!Number.isFinite(Number(adHocPrice.replace(',', '.'))) ||
                        Number(adHocPrice.replace(',', '.')) < 0)
                        ? 'border-[#ba1a1a] text-[#ba1a1a]'
                        : 'border-[#CBD5E1] focus:border-[#0B4D68]'
                    }`}
                  />
                  {adHocPrice.trim() !== '' &&
                    (!Number.isFinite(Number(adHocPrice.replace(',', '.'))) ||
                      Number(adHocPrice.replace(',', '.')) < 0) && (
                      <p className="text-[11px] font-semibold text-[#ba1a1a] mt-1">
                        Valor &ge; 0
                      </p>
                    )}
                </div>
              </div>

              {adHocError && <p className="text-xs font-semibold text-[#ba1a1a]">{adHocError}</p>}

              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm cursor-pointer"
              >
                Adicionar ao orçamento
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Quick Create Client Modal */}
      {showQuickClientModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E8F0] shadow-xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
              <h2 className="text-base font-bold text-[#0b1c30]">Novo Cliente Rápido</h2>
              <button
                type="button"
                onClick={() => setShowQuickClientModal(false)}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:bg-slate-100 cursor-pointer"
              >
                <Icon name="close" />
              </button>
            </div>

            <form onSubmit={handleQuickCreateClient} noValidate className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  Nome *
                </label>
                <input
                  type="text"
                  value={qcName}
                  onChange={(e) => setQcName(e.target.value)}
                  placeholder="Nome do cliente"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  WhatsApp / Telefone *
                </label>
                <input
                  type="text"
                  value={qcContact}
                  onChange={(e) => setQcContact(e.target.value)}
                  placeholder="(71) 99999-0000"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  Bairro / Cidade (opcional)
                </label>
                <input
                  type="text"
                  value={qcNeighborhood}
                  onChange={(e) => setQcNeighborhood(e.target.value)}
                  placeholder="Pituba, Salvador - BA"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                />
              </div>

              {qcError && <p className="text-xs font-semibold text-[#ba1a1a]">{qcError}</p>}

              <button
                type="submit"
                disabled={qcSaving}
                className="w-full h-11 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {qcSaving ? 'Salvando...' : 'Salvar e selecionar'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
