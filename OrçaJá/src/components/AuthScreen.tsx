import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { Logo } from './ui/Logo';
import { Icon } from './ui/Icon';

export const AuthScreen: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível entrar com o Google.';
      if (msg.includes('popup-closed-by-user')) {
        setError('Login cancelado. Clique novamente para entrar com sua conta Google.');
      } else {
        setError('Erro ao autenticar com o Google. Verifique se os pop-ups estão liberados.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-[0_2px_6px_rgba(11,77,104,0.06)] p-7 sm:p-9">
        <div className="flex justify-center mb-7">
          <Logo size="lg" />
        </div>

        <div className="text-center mb-7">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0b1c30] tracking-tight mb-2">
            Orçamentos profissionais direto do campo
          </h1>
          <p className="text-sm text-[#41484d] leading-relaxed">
            Crie propostas claras para eletricistas, pintores e montadores, envie pelo WhatsApp e acompanhe aprovações em tempo real.
          </p>
        </div>

        <div className="space-y-3 mb-7">
          <div className="flex items-start gap-3 p-3 rounded-xl bg-[#F4F6F9]">
            <div className="w-9 h-9 rounded-lg bg-[#0B4D68]/10 text-[#0B4D68] flex items-center justify-center shrink-0">
              <Icon name="receipt_long" className="text-xl" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0b1c30]">Propostas prontas em minutos</p>
              <p className="text-xs text-[#64748B]">Catálogo de serviços e materiais com cálculo automático e PDF.</p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 rounded-xl bg-[#F4F6F9]">
            <div className="w-9 h-9 rounded-lg bg-[#10B981]/15 text-[#065F46] flex items-center justify-center shrink-0">
              <Icon name="task_alt" className="text-xl" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0b1c30]">Aprovação pelo link do cliente</p>
              <p className="text-xs text-[#64748B]">Seu cliente visualiza, aprova ou pede ajustes direto pelo celular.</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-[#991B1B] text-xs font-medium">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full h-12 rounded-xl bg-[#00354a] hover:bg-[#0B4D68] active:scale-[0.98] transition-all text-white font-bold text-sm flex items-center justify-center gap-3 shadow-sm cursor-pointer disabled:opacity-60"
        >
          <svg className="w-5 h-5 bg-white rounded-full p-0.5 shrink-0" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>{loading ? 'Conectando...' : 'Entrar com Google'}</span>
        </button>

        <p className="text-[11px] text-[#64748B] text-center mt-5">
          Seus clientes, serviços e orçamentos ficam salvos com segurança na sua conta.
        </p>
      </div>
    </div>
  );
};
