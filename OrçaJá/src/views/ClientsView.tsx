import React, { useMemo, useState } from 'react';
import { AppScreen, Client, FIELD_LIMITS, Proposal } from '../types/orcaja';
import { deleteClient, saveClient } from '../services/firestoreService';
import { buildWhatsAppUrl, formatSaveErrorMessage } from '../lib/formatters';
import { Icon } from '../components/ui/Icon';

interface ClientsViewProps {
  uid: string;
  clients: Client[];
  proposals: Proposal[];
  onNavigate: (screen: AppScreen) => void;
}

export const ClientsView: React.FC<ClientsViewProps> = ({
  uid,
  clients,
  proposals,
  onNavigate,
}) => {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Client | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Form states
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [canRetrySave, setCanRetrySave] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState('');

  const proposalCountByClient = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of proposals) {
      map[p.clientId] = (map[p.clientId] || 0) + 1;
    }
    return map;
  }, [proposals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.contact.toLowerCase().includes(q) ||
        c.neighborhood.toLowerCase().includes(q)
    );
  }, [clients, search]);

  const openNewModal = () => {
    setEditing(null);
    setName('');
    setContact('');
    setNeighborhood('');
    setAddress('');
    setEmail('');
    setNotes('');
    setError('');
    setCanRetrySave(false);
    setModalOpen(true);
  };

  const openEditModal = (client: Client) => {
    setEditing(client);
    setName(client.name);
    setContact(client.contact);
    setNeighborhood(client.neighborhood || '');
    setAddress(client.address || '');
    setEmail(client.email || '');
    setNotes(client.notes || '');
    setError('');
    setCanRetrySave(false);
    setModalOpen(true);
  };

  const saveClientRequest = async () => {
    setError('');
    setCanRetrySave(false);
    setSaving(true);
    try {
      await saveClient(uid, {
        id: editing?.id,
        name,
        contact,
        neighborhood,
        address,
        email,
        notes,
      });
      setModalOpen(false);
    } catch (err) {
      const msg = formatSaveErrorMessage(
        err,
        'Não foi possível salvar o cliente. Os dados foram preservados; tente novamente.'
      );
      setError(msg);
      setCanRetrySave(
        !(err instanceof Error && err.message.startsWith('O '))
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveClientRequest();
  };

  const handleDelete = async (clientId: string) => {
    setDeleteError('');
    try {
      await deleteClient(clientId);
      setConfirmDeleteId(null);
    } catch (err) {
      setDeleteError(
        formatSaveErrorMessage(err, 'Não foi possível excluir o cliente. Tente novamente.')
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0b1c30] tracking-tight">Clientes</h1>
          <p className="text-sm text-[#64748B]">
            Cadastre clientes e acesse o WhatsApp com um toque
          </p>
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="h-11 px-4 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Icon name="person_add" className="text-xl" />
          <span>Novo Cliente</span>
        </button>
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-3.5 shadow-[0_2px_6px_rgba(11,77,104,0.04)]">
        <div className="relative">
          <Icon
            name="search"
            className="text-xl text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente por nome, telefone ou bairro..."
            className="w-full h-11 pl-11 pr-4 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
          />
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
          <Icon name="group" className="text-4xl text-[#94A3B8] mb-2" />
          <p className="text-base font-bold text-[#0b1c30]">
            {clients.length === 0 ? 'Nenhum cliente cadastrado' : 'Nenhum cliente encontrado'}
          </p>
          <p className="text-sm text-[#64748B] mt-1 mb-4">
            {clients.length === 0
              ? 'Adicione seu primeiro cliente com nome e WhatsApp.'
              : 'Tente buscar por outro nome ou telefone.'}
          </p>
          {clients.length === 0 && (
            <button
              type="button"
              onClick={openNewModal}
              className="h-10 px-4 rounded-xl bg-[#00354a] text-white font-bold text-sm cursor-pointer"
            >
              Cadastrar cliente
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((client) => {
            const count = proposalCountByClient[client.id] || 0;
            return (
              <div
                key={client.id}
                className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-[0_2px_6px_rgba(11,77,104,0.04)] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-[#0b1c30] leading-snug">
                      {client.name}
                    </h3>
                    <span className="text-xs font-semibold text-[#64748B] tabular-nums shrink-0">
                      {count} {count === 1 ? 'orçamento' : 'orçamentos'}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-[#0B4D68]">{client.contact}</p>

                  {(client.neighborhood || client.address) && (
                    <p className="text-xs text-[#41484d]">
                      {[client.address, client.neighborhood].filter(Boolean).join(' · ')}
                    </p>
                  )}

                  {client.notes && (
                    <p className="text-xs text-[#64748B] italic line-clamp-2">{client.notes}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <a
                      href={buildWhatsAppUrl(client.contact)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-3 rounded-xl bg-[#D1FAE5] text-[#065F46] hover:bg-[#A7F3D0] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Icon name="chat" className="text-base" />
                      <span>WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => openEditModal(client)}
                      className="h-10 px-3 rounded-xl bg-[#F4F6F9] text-[#41484d] hover:bg-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Icon name="edit" className="text-base" />
                      <span>Editar</span>
                    </button>
                    {count === 0 && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(client.id)}
                        aria-label={`Excluir ${client.name}`}
                        className="w-10 h-10 rounded-xl text-[#ba1a1a] hover:bg-red-50 flex items-center justify-center cursor-pointer"
                      >
                        <Icon name="delete" className="text-lg" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({ name: 'proposal-new', preselectedClientId: client.id })
                    }
                    className="h-10 px-3.5 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Icon name="add" className="text-base" />
                    <span>Orçar</span>
                  </button>
                </div>

                {confirmDeleteId === client.id && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#991B1B]">
                        Excluir este cliente?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setConfirmDeleteId(null);
                          }}
                          className="text-xs font-semibold text-[#41484d] px-2 py-1 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(client.id)}
                          className="text-xs font-bold text-white bg-[#ba1a1a] px-3 py-1.5 rounded-lg cursor-pointer"
                        >
                          Excluir
                        </button>
                      </div>
                    </div>
                    {deleteError && (
                      <p className="text-xs font-semibold text-[#ba1a1a]">{deleteError}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E8F0] shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
              <h2 className="text-base font-bold text-[#0b1c30]">
                {editing ? 'Editar Cliente' : 'Novo Cliente'}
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
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  Nome completo *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={FIELD_LIMITS.nameMax}
                  placeholder="Ex.: Juliana Castro"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  WhatsApp / Telefone *
                </label>
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  maxLength={FIELD_LIMITS.contactMax}
                  placeholder="(71) 99142-3810"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                    Bairro / Cidade
                  </label>
                  <input
                    type="text"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    maxLength={FIELD_LIMITS.neighborhoodMax}
                    placeholder="Pituba, Salvador - BA"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                    E-mail (opcional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    maxLength={FIELD_LIMITS.emailMax}
                    placeholder="cliente@email.com"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  Endereço completo (opcional)
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  maxLength={FIELD_LIMITS.addressMax}
                  placeholder="Rua, número, apartamento..."
                  className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                  Observações (opcional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={FIELD_LIMITS.notesMax}
                  placeholder="Melhor horário para atendimento, referências..."
                  className="w-full p-3 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] space-y-2">
                  <p className="text-xs font-semibold">{error}</p>
                  {canRetrySave && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={saveClientRequest}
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
                  {saving ? 'Salvando...' : editing ? 'Salvar alterações' : 'Cadastrar cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
