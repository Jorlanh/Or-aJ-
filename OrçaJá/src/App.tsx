import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, testConnection } from './lib/firebase';
import {
  autoExpireProposals,
  ensureUserProfile,
  insertSampleExpiredProposal,
  insertSampleRefusedProposal,
  seedSampleData,
  subscribeCatalog,
  subscribeClients,
  subscribeProposals,
  subscribeUserProfile,
} from './services/firestoreService';
import { AppScreen, CatalogItem, Client, Proposal, UserProfile } from './types/orcaja';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { Layout } from './components/Layout';
import { DashboardView } from './views/DashboardView';
import { ProposalsListView } from './views/ProposalsListView';
import { ClientsView } from './views/ClientsView';
import { CatalogView } from './views/CatalogView';
import { ProposalEditorView } from './views/ProposalEditorView';
import { ProposalReviewView } from './views/ProposalReviewView';
import { ProposalTrackingView } from './views/ProposalTrackingView';
import { ProposalHistoryView } from './views/ProposalHistoryView';
import { PendingFollowUpsView } from './views/PendingFollowUpsView';
import { ProposalPrintView } from './views/ProposalPrintView';
import { PublicProposalView } from './views/PublicProposalView';

function extractPublicProposalId(): string | null {
  if (typeof window === 'undefined') return null;
  const pathMatch = window.location.pathname.match(/^\/p\/([a-zA-Z0-9_-]+)\/?$/);
  if (pathMatch) return pathMatch[1];
  const hashMatch = window.location.hash.match(/^#\/p\/([a-zA-Z0-9_-]+)\/?$/);
  if (hashMatch) return hashMatch[1];
  return null;
}

function OrcaJaApp() {
  const [publicProposalId, setPublicProposalId] = useState<string | null>(() =>
    extractPublicProposalId()
  );
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [clients, setClients] = useState<Client[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [screen, setScreen] = useState<AppScreen>({ name: 'dashboard' });
  const [autoExpireNotice, setAutoExpireNotice] = useState('');
  const expiredCheckedIds = useRef<Set<string>>(new Set());

  // Surface async Firestore subscription errors through ErrorBoundary
  if (asyncError) {
    throw asyncError;
  }

  useEffect(() => {
    testConnection();
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPublicProposalId(extractPublicProposalId());
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onPopState);
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setProfile(null);
        setClients([]);
        setCatalog([]);
        setProposals([]);
        setDataLoading(false);
        return;
      }

      setDataLoading(true);
      try {
        const ensured = await ensureUserProfile(currentUser);
        setProfile(ensured);
      } catch (err) {
        setAsyncError(err as Error);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;

    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 3) {
        setDataLoading(false);
      }
    };

    const unsubProfile = subscribeUserProfile(
      user.uid,
      (p) => {
        if (p) setProfile(p);
      },
      (err) => setAsyncError(err)
    );

    const unsubClients = subscribeClients(
      user.uid,
      (list) => {
        setClients(list);
        markLoaded();
      },
      (err) => setAsyncError(err)
    );

    const unsubCatalog = subscribeCatalog(
      user.uid,
      (list) => {
        setCatalog(list);
        markLoaded();
      },
      (err) => setAsyncError(err)
    );

    const unsubProposals = subscribeProposals(
      user.uid,
      (list) => {
        setProposals(list);
        markLoaded();

        // Auto-expire overdue Sent / Waiting proposals on open
        const candidates = list.filter(
          (p) =>
            (p.status === 'Enviada' || p.status === 'Aguardando resposta') &&
            !expiredCheckedIds.current.has(p.id)
        );
        if (candidates.length > 0) {
          candidates.forEach((c) => expiredCheckedIds.current.add(c.id));
          autoExpireProposals(candidates)
            .then((count) => {
              if (count > 0) {
                setAutoExpireNotice(
                  count === 1
                    ? '1 proposta com validade vencida foi marcada como Expirada automaticamente.'
                    : `${count} propostas com validade vencida foram marcadas como Expirada automaticamente.`
                );
              }
            })
            .catch((err) => setAsyncError(err as Error));
        }
      },
      (err) => setAsyncError(err)
    );

    return () => {
      unsubProfile();
      unsubClients();
      unsubCatalog();
      unsubProposals();
    };
  }, [authReady, user]);

  const navigate = useCallback((next: AppScreen) => {
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const openPublicPreview = useCallback((proposalId: string) => {
    window.history.pushState({}, '', `/p/${proposalId}`);
    setPublicProposalId(proposalId);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const exitPublicPreview = useCallback(() => {
    const id = publicProposalId;
    window.history.pushState({}, '', '/');
    setPublicProposalId(null);
    if (id && user) {
      setScreen({ name: 'proposal-tracking', proposalId: id });
    }
  }, [publicProposalId, user]);

  const handleSeedSample = useCallback(async () => {
    if (!user || !profile) return;
    await seedSampleData(user.uid, profile, {
      clientIds: clients.map((c) => c.id),
      catalogIds: catalog.map((c) => c.id),
      proposalIds: proposals.filter((p) => p.status === 'Rascunho').map((p) => p.id),
    });
  }, [user, profile, clients, catalog, proposals]);

  const handleInsertRefusedSample = useCallback(async () => {
    if (!user || !profile) return;
    await insertSampleRefusedProposal(user.uid, profile, clients);
  }, [user, profile, clients]);

  const handleInsertExpiredSample = useCallback(async () => {
    if (!user || !profile) return;
    await insertSampleExpiredProposal(user.uid, profile, clients);
  }, [user, profile, clients]);

  const activeProposal = useMemo(() => {
    if (
      screen.name === 'proposal-review' ||
      screen.name === 'proposal-tracking' ||
      screen.name === 'proposal-history' ||
      screen.name === 'proposal-print'
    ) {
      return proposals.find((p) => p.id === screen.proposalId) || null;
    }
    if (screen.name === 'proposal-new' && screen.draftId) {
      return proposals.find((p) => p.id === screen.draftId) || null;
    }
    return null;
  }, [screen, proposals]);

  const pendingFollowUpsCount = useMemo(
    () =>
      proposals.filter(
        (p) =>
          p.pendingFollowUp &&
          (p.status === 'Enviada' || p.status === 'Aguardando resposta')
      ).length,
    [proposals]
  );

  // Phase 2: Public Client View (/p/ID) works without login!
  if (publicProposalId) {
    return (
      <PublicProposalView
        proposalId={publicProposalId}
        onExitPreview={user ? exitPublicPreview : undefined}
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4">
        <div className="w-10 h-10 border-4 border-[#0B4D68]/20 border-t-[#0B4D68] rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 text-center">
          <div className="w-9 h-9 border-4 border-[#0B4D68]/20 border-t-[#0B4D68] rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#41484d]">Preparando sua conta...</p>
        </div>
      </div>
    );
  }

  const hasAnyData = proposals.length > 0 || clients.length > 0 || catalog.length > 0;

  return (
    <Layout
      profile={profile}
      screen={screen}
      onNavigate={navigate}
      onSeedSample={handleSeedSample}
      onInsertRefusedSample={handleInsertRefusedSample}
      onInsertExpiredSample={handleInsertExpiredSample}
      autoExpireNotice={autoExpireNotice}
      onDismissAutoExpireNotice={() => setAutoExpireNotice('')}
      hasAnyData={hasAnyData}
      pendingFollowUpsCount={pendingFollowUpsCount}
    >
      {screen.name === 'dashboard' && (
        <DashboardView
          profile={profile}
          proposals={proposals}
          clients={clients}
          catalog={catalog}
          loading={dataLoading}
          onNavigate={navigate}
          onSeedSample={handleSeedSample}
        />
      )}

      {screen.name === 'proposals' && (
        <ProposalsListView
          proposals={proposals}
          initialStatusFilter={screen.statusFilter}
          initialOnlyPendingFollowUp={screen.onlyPendingFollowUp}
          onNavigate={navigate}
          onInsertRefusedSample={handleInsertRefusedSample}
          onInsertExpiredSample={handleInsertExpiredSample}
        />
      )}

      {screen.name === 'pending-followups' && (
        <PendingFollowUpsView proposals={proposals} onNavigate={navigate} />
      )}

      {screen.name === 'clients' && (
        <ClientsView
          uid={user.uid}
          clients={clients}
          proposals={proposals}
          onNavigate={navigate}
        />
      )}

      {screen.name === 'catalog' && <CatalogView uid={user.uid} items={catalog} />}

      {screen.name === 'proposal-new' && (
        <ProposalEditorView
          profile={profile}
          clients={clients}
          catalog={catalog}
          editingProposal={activeProposal}
          preselectedClientId={screen.preselectedClientId}
          onNavigate={navigate}
        />
      )}

      {screen.name === 'proposal-review' && activeProposal && (
        <ProposalReviewView proposal={activeProposal} onNavigate={navigate} />
      )}

      {screen.name === 'proposal-tracking' && activeProposal && (
        <ProposalTrackingView
          proposal={activeProposal}
          allProposals={proposals}
          clients={clients}
          profile={profile}
          openDecisionInitially={screen.openDecisionModal}
          onNavigate={navigate}
          onOpenPublicPreview={openPublicPreview}
        />
      )}

      {screen.name === 'proposal-history' && activeProposal && (
        <ProposalHistoryView
          proposal={activeProposal}
          allProposals={proposals}
          onNavigate={navigate}
        />
      )}

      {screen.name === 'proposal-print' && activeProposal && (
        <ProposalPrintView proposal={activeProposal} onNavigate={navigate} />
      )}

      {(screen.name === 'proposal-review' ||
        screen.name === 'proposal-tracking' ||
        screen.name === 'proposal-history' ||
        screen.name === 'proposal-print') &&
        !activeProposal && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
            <p className="text-base font-bold text-[#0b1c30] mb-2">Orçamento não encontrado</p>
            <button
              type="button"
              onClick={() => navigate({ name: 'proposals' })}
              className="h-10 px-4 rounded-xl bg-[#00354a] text-white font-bold text-sm cursor-pointer"
            >
              Voltar para Orçamentos
            </button>
          </div>
        )}
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <OrcaJaApp />
    </ErrorBoundary>
  );
}
