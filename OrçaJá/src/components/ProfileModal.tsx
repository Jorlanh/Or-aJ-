import React, { useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { updateUserProfile } from '../services/firestoreService';
import { UserProfile } from '../types/orcaja';
import { formatSaveErrorMessage, getUserInitials } from '../lib/formatters';
import { Icon } from './ui/Icon';

interface ProfileModalProps {
  profile: UserProfile;
  onClose: () => void;
  onSeedSample?: () => Promise<void>;
  onInsertRefusedSample?: () => Promise<void>;
  onInsertExpiredSample?: () => Promise<void>;
  hasAnyData: boolean;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profile,
  onClose,
  onSeedSample,
  onInsertRefusedSample,
  onInsertExpiredSample,
  hasAnyData,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [businessName, setBusinessName] = useState(profile.businessName || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [specialty, setSpecialty] = useState(profile.specialty || '');
  const [city, setCity] = useState(profile.city || '');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [insertingRefused, setInsertingRefused] = useState(false);
  const [insertingExpired, setInsertingExpired] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [canRetrySave, setCanRetrySave] = useState(false);

  const saveProfileRequest = async () => {
    if (!displayName.trim()) {
      setFeedback('Informe seu nome.');
      setCanRetrySave(false);
      return;
    }
    setSaving(true);
    setFeedback('');
    setCanRetrySave(false);
    try {
      await updateUserProfile(profile.uid, {
        displayName,
        businessName: businessName || displayName,
        phone,
        specialty,
        city,
      });
      onClose();
    } catch (err) {
      setFeedback(
        formatSaveErrorMessage(
          err,
          'Não foi possível salvar os dados do perfil. Seus dados foram preservados; tente novamente.'
        )
      );
      setCanRetrySave(true);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveProfileRequest();
  };

  const handleSeed = async () => {
    if (!onSeedSample) return;
    setFeedback('');
    setCanRetrySave(false);
    setSeeding(true);
    try {
      await onSeedSample();
      onClose();
    } catch (err) {
      setFeedback(
        formatSaveErrorMessage(err, 'Não foi possível carregar os dados de exemplo.')
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleInsertRefused = async () => {
    if (!onInsertRefusedSample) return;
    setFeedback('');
    setCanRetrySave(false);
    setInsertingRefused(true);
    try {
      await onInsertRefusedSample();
      onClose();
    } catch (err) {
      setFeedback(
        formatSaveErrorMessage(err, 'Não foi possível inserir o exemplo.')
      );
    } finally {
      setInsertingRefused(false);
    }
  };

  const handleInsertExpired = async () => {
    if (!onInsertExpiredSample) return;
    setFeedback('');
    setCanRetrySave(false);
    setInsertingExpired(true);
    try {
      await onInsertExpiredSample();
      onClose();
    } catch (err) {
      setFeedback(
        formatSaveErrorMessage(err, 'Não foi possível inserir o exemplo.')
      );
    } finally {
      setInsertingExpired(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E8F0] shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#0B4D68] text-white font-bold text-sm flex items-center justify-center shrink-0">
              {getUserInitials(profile.displayName, profile.email)}
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0b1c30]">Dados do Prestador</h2>
              <p className="text-xs text-[#64748B] truncate max-w-[220px]">{profile.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:bg-slate-100 cursor-pointer"
            aria-label="Fechar"
          >
            <Icon name="close" />
          </button>
        </div>

        <form onSubmit={handleSave} noValidate className="p-5 space-y-4">
          <p className="text-xs text-[#64748B]">
            Essas informações aparecem no cabeçalho das suas propostas enviadas e impressas em PDF.
          </p>

          <div>
            <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
              Seu nome *
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
              Nome profissional / empresa na proposta
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Ex.: Silva Instalações Elétricas"
              className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                WhatsApp / Telefone
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(71) 99999-0000"
                className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
                Cidade / Região
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Salvador - BA"
                className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0b1c30] mb-1.5">
              Especialidade principal
            </label>
            <input
              type="text"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="Eletricista residencial, pintor, montador..."
              className="w-full h-11 px-3.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:border-[#0B4D68]"
            />
          </div>

          {feedback && (
            <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] space-y-2">
              <p className="text-xs font-semibold">{feedback}</p>
              {canRetrySave && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={saveProfileRequest}
                  className="h-9 px-3 rounded-lg bg-[#ba1a1a] hover:bg-[#991B1B] text-white font-bold text-xs cursor-pointer disabled:opacity-60"
                >
                  Tentar novamente
                </button>
              )}
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-11 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Salvando...' : 'Salvar dados'}
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="h-11 px-4 rounded-xl border border-[#CBD5E1] text-[#ba1a1a] font-semibold text-sm hover:bg-red-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Icon name="logout" className="text-lg" />
              <span>Sair da conta</span>
            </button>
          </div>

          {(onSeedSample || onInsertRefusedSample || onInsertExpiredSample) && (
            <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
              {onSeedSample && (
                <button
                  type="button"
                  onClick={handleSeed}
                  disabled={seeding || insertingRefused || insertingExpired}
                  className="w-full h-11 rounded-xl bg-[#0B4D68]/10 text-[#00354a] font-bold text-sm hover:bg-[#0B4D68]/15 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Icon name="database" className="text-lg" />
                  <span>
                    {seeding
                      ? 'Carregando exemplos...'
                      : hasAnyData
                      ? 'Carregar dados de exemplo novamente'
                      : 'Carregar dados de exemplo'}
                  </span>
                </button>
              )}

              {onInsertRefusedSample && (
                <button
                  type="button"
                  onClick={handleInsertRefused}
                  disabled={seeding || insertingRefused || insertingExpired}
                  className="w-full h-11 rounded-xl border border-[#FECACA] bg-[#FEE2E2]/50 text-[#991B1B] font-bold text-sm hover:bg-[#FEE2E2] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Icon name="cancel" className="text-lg" />
                  <span>
                    {insertingRefused
                      ? 'Inserindo proposta recusada...'
                      : 'Inserir proposta recusada de exemplo'}
                  </span>
                </button>
              )}

              {onInsertExpiredSample && (
                <button
                  type="button"
                  onClick={handleInsertExpired}
                  disabled={seeding || insertingRefused || insertingExpired}
                  className="w-full h-11 rounded-xl border border-[#CBD5E1] bg-[#F1F5F9] text-[#475569] font-bold text-sm hover:bg-slate-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Icon name="event_busy" className="text-lg" />
                  <span>
                    {insertingExpired
                      ? 'Aplicando expiração automática...'
                      : 'Inserir proposta com expiração automática'}
                  </span>
                </button>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
