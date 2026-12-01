import React, { useMemo, useState } from 'react';
import { CatalogItem, CatalogItemType, FIELD_LIMITS } from '../types/orcaja';
import { deleteCatalogItem, saveCatalogItem } from '../services/firestoreService';
import { formatBRL, formatSaveErrorMessage } from '../lib/formatters';
import { Icon } from '../components/ui/Icon';

interface CatalogViewProps {
  uid: string;
  items: CatalogItem[];
}

const UNIT_PRESETS = ['un', 'serviço', 'hora', 'm', 'm²', 'ponto', 'rolo', 'lata', 'cx'];

export const CatalogView: React.FC<CatalogViewProps> = ({ uid, items }) => {
  const [tab, setTab] = useState<'todos' | CatalogItemType>('todos');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogItem | null>(null);

  const [type, setType] = useState<CatalogItemType>('servico');
  const [description, setDescription] = useState('');
  const [unit, setUnit] = useState('un');
  const [unitPrice, setUnitPrice] = useState('');
  const [category, setCategory] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [canRetrySave, setCanRetrySave] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (tab !== 'todos' && item.type !== tab) return false;
      if (!q) return true;
      return (
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.unit.toLowerCase().includes(q)
      );
    });
  }, [items, tab, search]);

  const counts = useMemo(
    () => ({
      todos: items.length,
      servico: items.filter((i) => i.type === 'servico').length,
      material: items.filter((i) => i.type === 'material').length,
    }),
    [items]
  );

  const openNewModal = (defaultType: CatalogItemType = 'servico') => {
    setEditing(null);
    setType(tab === 'material' ? 'material' : defaultType);
    setDescription('');
    setUnit(tab === 'material' ? 'un' : 'serviço');
    setUnitPrice('');
    setCategory('');
    setError('');
    setCanRetrySave(false);
    setModalOpen(true);
  };

  const openEditModal = (item: CatalogItem) => {
    setEditing(item);
    setType(item.type);
    setDescription(item.description);
    setUnit(item.unit);
    setUnitPrice(String(item.unitPrice));
    setCategory(item.category || '');
    setError('');
    setCanRetrySave(false);
    setModalOpen(true);
  };

  const parsedPriceInput = Number(unitPrice.replace(',', '.'));
  const priceNegativeError =
    unitPrice.trim() !== '' && (!Number.isFinite(parsedPriceInput) || parsedPriceInput < 0)
      ? 'O valor não pode ser negativo.'
      : '';

  const saveCatalogRequest = async () => {
    setError('');
    setCanRetrySave(false);
    if (description.trim().length < FIELD_LIMITS.descriptionMin) {
      setError('Informe a descrição do serviço ou material.');
      return;
    }
    if (!unit.trim()) {
      setError('Informe a unidade de medida.');
      return;
    }
    if (!unitPrice.trim()) {
      setError('Informe o valor de referência em R$.');
      return;
    }
    const parsedPrice = Number(unitPrice.replace(',', '.'));
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError('Informe um valor de referência válido (não negativo).');
      return;
    }

    setSaving(true);
    try {
      await saveCatalogItem(uid, {
        id: editing?.id,
        type,
        description,
        unit,
        unitPrice: parsedPrice,
        category,
      });
      setModalOpen(false);
    } catch (err) {
      setError(
        formatSaveErrorMessage(
          err,
          'Não foi possível salvar o item. Os dados foram preservados; tente novamente.'
        )
      );
      setCanRetrySave(true);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveCatalogRequest();
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCatalogItem(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setError(
        formatSaveErrorMessage(err, 'Não foi possível excluir o item. Tente novamente.')
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0b1c30] tracking-tight">
            Serviços e Materiais
          </h1>
          <p className="text-sm text-[#64748B]">
            Padronize descrições, unidades e valores de referência para agilizar seus orçamentos
          </p>
        </div>

        <button
          type="button"
          onClick={() => openNewModal()}
          className="h-11 px-4 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Icon name="add_circle" className="text-xl" />
          <span>Novo Item</span>
        </button>
      </div>

      {/* Tabs + Search */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3 shadow-[0_2px_6px_rgba(11,77,104,0.04)]">
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F4F6F9] rounded-xl">
          <button
            type="button"
            onClick={() => setTab('todos')}
            className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'todos' ? 'bg-white text-[#00354a] shadow-xs' : 'text-[#64748B]'
            }`}
          >
            Todos ({counts.todos})
          </button>
          <button
            type="button"
            onClick={() => setTab('servico')}
            className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'servico' ? 'bg-white text-[#00354a] shadow-xs' : 'text-[#64748B]'
            }`}
          >
            Serviços ({counts.servico})
          </button>
          <button
            type="button"
            onClick={() => setTab('material')}
            className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'material' ? 'bg-white text-[#00354a] shadow-xs' : 'text-[#64748B]'
            }`}
          >
            Materiais ({counts.material})
          </button>
        </div>

        <div className="relative">
          <Icon
            name="search"
            className="text-xl text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar serviço ou material..."
            className="w-full h-11 pl-11 pr-4 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
          />
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
          <Icon name="construction" className="text-4xl text-[#94A3B8] mb-2" />
          <p className="text-base font-bold text-[#0b1c30]">
            {items.length === 0 ? 'Catálogo vazio' : 'Nenhum item encontrado'}
          </p>
          <p className="text-sm text-[#64748B] mt-1 mb-4">
            Cadastre os serviços e materiais que você mais usa nos atendimentos.
          </p>
          {items.length === 0 && (
            <button
              type="button"
              onClick={() => openNewModal()}
              className="h-10 px-4 rounded-xl bg-[#00354a] text-white font-bold text-sm cursor-pointer"
            >
              Cadastrar primeiro item
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-[0_2px_6px_rgba(11,77,104,0.04)] flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-bold ${
                        item.type === 'servico' ? 'text-[#0B4D68]' : 'text-[#B45309]'
                      }`}
                    >
                      {item.type === 'servico' ? 'Serviço' : 'Material'}
                    </span>
                    {item.category && (
                      <>
                        <span className="text-[#CBD5E1]">·</span>
                        <span className="text-[#64748B]">{item.category}</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[#0b1c30] leading-snug">
                    {item.description}
                  </h3>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-base font-extrabold text-[#00354a] tabular-nums">
                    {formatBRL(item.unitPrice)}
                  </p>
                  <p className="text-xs text-[#64748B]">por {item.unit}</p>
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#E2E8F0] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(item)}
                  className="h-9 px-3 rounded-xl bg-[#F4F6F9] text-[#41484d] hover:bg-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Icon name="edit" className="text-base" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(item.id)}
                  className="h-9 px-3 rounded-xl text-[#ba1a1a] hover:bg-red-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Icon name="delete" className="text-base" />
                  <span>Excluir</span>
                </button>
              </div>

              {confirmDeleteId === item.id && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#991B1B]">Excluir este item?</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="text-xs font-semibold text-[#41484d] px-2 py-1 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="text-xs font-bold text-white bg-[#ba1a1a] px-3 py-1.5 rounded-lg cursor-pointer"
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E8F0] shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
              <h2 className="text-base font-bold text-[#0b1c30]">
                {editing ? 'Editar Item' : 'Novo Serviço ou Material'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:bg-slate-100 cursor-pointer"
              >
                <Icon name="close" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">Tipo *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setType('servico')}
                    className={`h-11 rounded-xl border text-sm font-bold cursor-pointer ${
                      type === 'servico'
                        ? 'bg-[#0B4D68]/10 border-[#0B4D68] text-[#00354a]'
                        : 'border-[#CBD5E1] text-[#64748B]'
                    }`}
                  >
                    Serviço
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('material')}
                    className={`h-11 rounded-xl border text-sm font-bold cursor-pointer ${
                      type === 'material'
                        ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]'
                        : 'border-[#CBD5E1] text-[#64748B]'
                    }`}
                  >
                    Material
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  Descrição *
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={FIELD_LIMITS.descriptionMax}
                  placeholder={
                    type === 'servico'
                      ? 'Ex.: Instalação de ventilador de teto'
                      : 'Ex.: Cabo flexível 2,5mm (rolo 100m)'
                  }
                  className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                    Unidade *
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    maxLength={FIELD_LIMITS.unitMax}
                    placeholder="un, m², hora..."
                    list="unit-presets"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                  />
                  <datalist id="unit-presets">
                    {UNIT_PRESETS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                    Valor de referência (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    placeholder="0,00"
                    className={`w-full h-11 px-3.5 rounded-xl border text-sm tabular-nums focus:outline-none ${
                      priceNegativeError
                        ? 'border-[#ba1a1a] text-[#ba1a1a]'
                        : 'border-[#CBD5E1] focus:border-[#0B4D68]'
                    }`}
                  />
                  {priceNegativeError && (
                    <p className="text-xs font-semibold text-[#ba1a1a] mt-1">
                      {priceNegativeError}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  Categoria (opcional)
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  maxLength={FIELD_LIMITS.categoryMax}
                  placeholder="Ex.: Elétrica, Pintura, Montagem..."
                  className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] space-y-2">
                  <p className="text-xs font-semibold">{error}</p>
                  {canRetrySave && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={saveCatalogRequest}
                      className="h-9 px-3 rounded-lg bg-[#ba1a1a] hover:bg-[#991B1B] text-white font-bold text-xs cursor-pointer disabled:opacity-60"
                    >
                      Tentar novamente
                    </button>
                  )}
                </div>
              )}

              <div className="pt-2 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-11 px-4 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#41484d] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 h-11 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Salvando...' : editing ? 'Salvar alterações' : 'Adicionar ao catálogo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
