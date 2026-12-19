import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Coins, History, LogIn, Menu, Plus, Settings, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import { Sidebar, TOOL_ITEMS } from './components/Sidebar';
import { ChatWorkspace } from './components/ChatWorkspace';
import { VideoStudioView } from './components/VideoStudioView';
import { GameStudioView, type StudioLaunchRequest } from './components/GameStudioView';
import { PrismaStudioView } from './components/PrismaStudioView';
import { EditorStudioView } from './components/EditorStudioView';
import { HistoryView } from './components/HistoryView';
import { ImageStudioView } from './components/ImageStudioView';
import { AiImageProView } from './components/AiImageProView';
import { MusicGeneratorView } from './components/MusicGeneratorView';
import { KindleBookStudioView } from './components/KindleBookStudioView';
import { HomeworkHelperView } from './components/HomeworkHelperView';
import { YoutubeSeoView } from './components/YoutubeSeoView';
import { CodingAssistantView } from './components/CodingAssistantView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { BuyCreditsModal } from './components/BuyCreditsModal';
import { AuthModal } from './components/AuthModal';
import {
  BrainstormingView,
  StoryGeneratorView,
  SummarizerView,
  TranslatorView,
  VoiceAssistantView,
} from './components/UtilityToolsView';
import { TextToSpeechView } from './components/TextToSpeechView';
import { SettingsModal } from './components/SettingsModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  checkGoogleRedirectResult,
  saveCloudHistoryItem,
  subscribeToAuthState,
  syncOwnerUsageToFirestore,
  syncUserProfileDoc,
  testConnection,
} from './firebase';
import {
  formatCreditBalanceLabel,
  STARTER_CREDIT_TENTHS,
} from './utils/creditsConfig';
import {
  consumeToolCreditsAndGetReceipt,
  fetchProviders,
  getOrCreateGuestUid,
  loadSavedNexoraLocalUser,
  refundConsumeReceipt,
  setActiveAccountIdentity,
  streamChatCompletion,
  subscribeAccountUpdates,
  subscribeBuyCreditsTrigger,
  syncAccountWithServer,
  type NexoraLocalUser,
} from './utils/apiClient';
import { generateNexoraChatReply } from './utils/nexoraChatbot';
import {
  appendMessageToSession,
  buildSystemPrompt,
  createChatSession,
  DEFAULT_SETTINGS,
  getModelSpec,
  updateLastAssistantMessage,
} from './utils/nexoraLogic';
import type {
  AccountCreditRecord,
  ChatAttachment,
  ChatSession,
  EditorLaunchPayload,
  GameTargetEngine,
  ProviderStatus,
  ToolId,
  UserSettings,
  VideoStoryboard,
} from './types/nexora';

const SESSIONS_STORAGE_KEY = 'nexora_sessions_v1';
const SETTINGS_STORAGE_KEY = 'nexora_settings_v1';

function loadInitialSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    const hasEngineChoice = parsed?.chatEngineMode === 'nexora' || parsed?.chatEngineMode === 'external';
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      chatEngineMode: hasEngineChoice ? parsed.chatEngineMode : 'nexora',
      selectedModelId: hasEngineChoice ? (parsed.selectedModelId || DEFAULT_SETTINGS.selectedModelId) : DEFAULT_SETTINGS.selectedModelId,
      profile: {
        ...DEFAULT_SETTINGS.profile,
        ...(parsed?.profile || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadInitialSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (!raw) return [createChatSession()];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return [createChatSession()];
  } catch {
    return [createChatSession()];
  }
}

export default function App() {
  const isStandalonePrisma = useMemo(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      return sp.get('studio') === 'prisma3d' || (window.location.hash || '').includes('studio=prisma3d');
    } catch {
      return false;
    }
  }, []);

  const [settings, setSettings] = useState<UserSettings>(loadInitialSettings);
  const [sessions, setSessions] = useState<ChatSession[]>(loadInitialSessions);
  const [activeSessionId, setActiveSessionId] = useState<string>(
    () => loadInitialSessions()[0]?.id || ''
  );
  const [activeTool, setActiveTool] = useState<ToolId>(() => {
    try {
      const toolParam = new URLSearchParams(window.location.search).get('tool') as ToolId | null;
      if (toolParam && TOOL_ITEMS.some((t) => t.id === toolParam)) {
        return toolParam;
      }
    } catch {}
    return 'chat';
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [buyCreditsOpen, setBuyCreditsOpen] = useState(false);
  const [buyCreditsReason, setBuyCreditsReason] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [localUser, setLocalUser] = useState<NexoraLocalUser | null>(() => loadSavedNexoraLocalUser());
  const [accountRecord, setAccountRecord] = useState<AccountCreditRecord | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [selectedGameProjectId, setSelectedGameProjectId] = useState<string>('');
  const [selectedVideoBoard, setSelectedVideoBoard] = useState<VideoStoryboard | null>(null);
  const [studioLaunchRequest, setStudioLaunchRequest] = useState<StudioLaunchRequest | null>(null);
  const [editorLaunchPayload, setEditorLaunchPayload] = useState<EditorLaunchPayload | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (isStandalonePrisma) return;
    fetchProviders().then(setProviders).catch(() => {});
    void testConnection();
    void checkGoogleRedirectResult();

    let currentFbUser: User | null = null;
    const unsubAcct = subscribeAccountUpdates((acct) => {
      setAccountRecord(acct);
      if (currentFbUser && !currentFbUser.isAnonymous) {
        void syncOwnerUsageToFirestore(currentFbUser, acct).catch(() => {});
      }
    });
    const unsubBuy = subscribeBuyCreditsTrigger((reason) => {
      setBuyCreditsReason(reason || null);
      setBuyCreditsOpen(true);
    });

    const unsubAuth = subscribeToAuthState(async (user) => {
      currentFbUser = user;
      setFirebaseUser(user);
      const guestUid = getOrCreateGuestUid();
      if (user) {
        const displayName = user.displayName || user.email?.split('@')[0] || 'NEXORA Creator';
        setActiveAccountIdentity({
          uid: user.uid,
          email: user.email || '',
          displayName,
          photoURL: user.photoURL || undefined,
        });
        setSettings((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            name: displayName,
            role: user.emailVerified ? 'Verified Creator' : 'Creator (Verify Email)',
            avatarUrl: user.photoURL || prev.profile.avatarUrl,
          },
        }));
        if (!user.isAnonymous) {
          await syncUserProfileDoc(user).catch(() => {});
        }
        const idToken = await user.getIdToken().catch(() => undefined);
        await syncAccountWithServer({
          uid: user.uid,
          email: user.email || undefined,
          displayName,
          photoURL: user.photoURL || undefined,
          idToken,
          guestUidToMerge: guestUid,
        }).catch(() => {});
      } else {
        const savedLocal = loadSavedNexoraLocalUser();
        if (savedLocal) {
          setLocalUser(savedLocal);
          setActiveAccountIdentity(savedLocal);
          setSettings((prev) => ({
            ...prev,
            profile: {
              ...prev.profile,
              name: savedLocal.displayName,
              role: 'NEXORA Creator',
            },
          }));
          await syncAccountWithServer({
            uid: savedLocal.uid,
            email: savedLocal.email,
            displayName: savedLocal.displayName,
            guestUidToMerge: guestUid,
          }).catch(() => {});
        } else {
          setActiveAccountIdentity({
            uid: guestUid,
            displayName: settings.profile.name || 'Guest Creator',
          });
          await syncAccountWithServer({
            uid: guestUid,
            displayName: settings.profile.name || 'Guest Creator',
          }).catch(() => {});
        }
      }
    });

    return () => {
      unsubAcct();
      unsubBuy();
      unsubAuth();
    };
  }, [isStandalonePrisma]);

  // Sync theme to documentElement
  useEffect(() => {
    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  // Persist chat sessions (strip large base64 payloads if quota is tight)
  useEffect(() => {
    try {
      const compact = sessions.map((s) => ({
        ...s,
        messages: s.messages.map((m) => ({
          ...m,
          attachments: m.attachments?.map((a) => ({
            ...a,
            dataBase64: a.dataBase64 && a.dataBase64.length > 180000 ? undefined : a.dataBase64,
          })),
        })),
      }));
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // ignore storage quota errors
    }
  }, [sessions]);

  const activeSession = useMemo(() => {
    return sessions.find((s) => s.id === activeSessionId) || sessions[0];
  }, [sessions, activeSessionId]);

  const activeToolMeta = useMemo(() => {
    return TOOL_ITEMS.find((t) => t.id === activeTool) || TOOL_ITEMS[0];
  }, [activeTool]);

  const handleNewChat = () => {
    const fresh = createChatSession();
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setActiveTool('chat');
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== id);
      if (filtered.length === 0) {
        const fresh = createChatSession();
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (id === activeSessionId) {
        setActiveSessionId(filtered[0].id);
      }
      return filtered;
    });
  };

  const handleClearHistory = () => {
    const fresh = createChatSession();
    setSessions([fresh]);
    setActiveSessionId(fresh.id);
  };

  const handleSendMessage = async (text: string, attachments: ChatAttachment[]) => {
    if (!activeSession || isStreaming) return;
    const sessionId = activeSession.id;

    const userMsgId = `u_${Date.now()}`;
    const assistantMsgId = `a_${Date.now() + 1}`;

    const withUser = appendMessageToSession(activeSession, {
      id: userMsgId,
      role: 'user',
      content: text.trim() || 'Analyze the attached file(s).',
      createdAt: Date.now(),
      attachments,
    });

    const useNexoraNative =
      settings.chatEngineMode !== 'external' || settings.selectedModelId === 'nexora-core-1';
    const activeModel = useNexoraNative
      ? getModelSpec('nexora-core-1')
      : getModelSpec(settings.selectedModelId);

    const withPlaceholder = appendMessageToSession(withUser, {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAt: Date.now() + 1,
      modelLabel: useNexoraNative ? 'NEXORA Core · Unlimited' : activeModel.label,
    });

    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? withPlaceholder : s))
    );

    let consumeReceipt: string | null = null;
    try {
      consumeReceipt = await consumeToolCreditsAndGetReceipt('chat');
    } catch (creditErr) {
      const msg =
        creditErr instanceof Error
          ? creditErr.message
          : 'Credits required to continue chatting.';
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? updateLastAssistantMessage(s, assistantMsgId, msg, true)
            : s
        )
      );
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);

    try {
      const lastUserText = (text || '').trim();
      const hasTextAttachments = attachments.some((a) => Boolean(a.textContent));
      const isShortIdentityOnly =
        /^\s*(who are you|who made you|what model are you|do you use (?:google )?gemini credits)\??\s*$/i.test(
          lastUserText
        );

      let finalAssistantText = '';

      if (useNexoraNative && (hasTextAttachments || isShortIdentityOnly)) {
        const fullReply = generateNexoraChatReply({
          messages: withUser.messages,
          language: settings.language,
          responseStyle: settings.responseStyle,
          attachments,
          customInstructions: settings.customInstructions,
        });
        finalAssistantText = fullReply;
        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId
              ? updateLastAssistantMessage(s, assistantMsgId, fullReply, false)
              : s
          )
        );
      } else {
        const systemInstruction = buildSystemPrompt(
          settings.language,
          settings.responseStyle,
          settings.customInstructions
        );

        try {
          finalAssistantText = await streamChatCompletion(
            withUser.messages,
            systemInstruction,
            (partialText) => {
              setSessions((prev) =>
                prev.map((s) =>
                  s.id === sessionId
                    ? updateLastAssistantMessage(s, assistantMsgId, partialText, false)
                    : s
                )
              );
            },
            controller.signal,
            useNexoraNative ? 'nexora' : activeModel.provider,
            useNexoraNative ? 'nexora-core-1' : activeModel.id,
            true
          );
        } catch (streamErr) {
          if ((streamErr as Error)?.name === 'AbortError' || !useNexoraNative) {
            throw streamErr;
          }
          const fallbackReply = generateNexoraChatReply({
            messages: withUser.messages,
            language: settings.language,
            responseStyle: settings.responseStyle,
            attachments,
            customInstructions: settings.customInstructions,
          });
          finalAssistantText = fallbackReply;
          setSessions((prev) =>
            prev.map((s) =>
              s.id === sessionId
                ? updateLastAssistantMessage(s, assistantMsgId, fallbackReply, false)
                : s
            )
          );
        }
      }

      if (firebaseUser?.emailVerified && finalAssistantText) {
        void saveCloudHistoryItem(firebaseUser, {
          id: sessionId,
          category: 'chat',
          title: withUser.title || (text.trim().slice(0, 60) || 'AI Chat'),
          subtitle: `${withUser.messages.length} messages · ${activeModel.label}`,
          prompt: text.trim().slice(0, 2000),
          summary: finalAssistantText.slice(0, 2000),
        });
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return;
      }
      if (consumeReceipt) {
        void refundConsumeReceipt(consumeReceipt);
      }
      const message =
        err instanceof Error ? err.message : 'Failed to reach NEXORA AI backend.';
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? updateLastAssistantMessage(s, assistantMsgId, message, true)
            : s
        )
      );
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
  };

  if (isStandalonePrisma) {
    return <PrismaStudioView standalone />;
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-slate-50 text-slate-900 dark:bg-[#090D16] dark:text-slate-100 safe-area-px">
      <Sidebar
        activeTool={activeTool}
        onSelectTool={setActiveTool}
        sessions={sessions}
        activeSessionId={activeSession?.id || ''}
        onSelectSession={setActiveSessionId}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenBuyCredits={() => {
          setBuyCreditsReason(null);
          setBuyCreditsOpen(true);
        }}
        onOpenAuth={() => setAuthModalOpen(true)}
        creditTenths={accountRecord?.creditTenths ?? STARTER_CREDIT_TENTHS}
        isUnlimited={Boolean(accountRecord?.isUnlimited)}
        signedInEmail={firebaseUser?.email || localUser?.email || null}
        profile={settings.profile}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Workspace Top Header */}
        <header className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/90 px-3 backdrop-blur-sm dark:border-slate-800/80 dark:bg-[#0D1321]/92 sm:px-6 safe-area-pt">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                {activeToolMeta.label}
              </span>
              <span className="hidden text-xs text-slate-400 md:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden text-xs text-slate-500 dark:text-slate-400 md:inline whitespace-nowrap">
                {settings.language} · {settings.responseStyle}
                {(settings.customInstructions || '').trim() ? ' · Custom Rules' : ''}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => {
                setBuyCreditsReason(null);
                setBuyCreditsOpen(true);
              }}
              aria-label="Purchase Credits"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-500/20 dark:text-amber-300 whitespace-nowrap tabular-nums"
            >
              <Coins className="h-3.5 w-3.5 shrink-0" />
              <span>
                {formatCreditBalanceLabel(
                  accountRecord?.creditTenths ?? STARTER_CREDIT_TENTHS,
                  accountRecord?.isUnlimited
                )}{' '}
                Cr
              </span>
              {!accountRecord?.isUnlimited && (
                <span className="hidden sm:inline opacity-80">· Buy</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('admin')}
              aria-label="Admin Dashboard"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTool === 'admin'
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-cyan-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden md:inline">Admin</span>
            </button>

            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              aria-label={firebaseUser || localUser ? 'Account Profile' : 'Sign In'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {firebaseUser
                  ? (firebaseUser.displayName?.split(' ')[0] || 'Account')
                  : localUser
                    ? (localUser.displayName?.split(' ')[0] || 'Account')
                    : 'Sign In'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('history')}
              aria-label="Creation History"
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTool === 'history'
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-cyan-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">History</span>
            </button>
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Chat</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Workspace settings"
              className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Active Tool Viewport */}
        <main className="min-h-0 flex-1 overflow-hidden">
          {activeTool === 'chat' && (
            <ChatWorkspace
              messages={activeSession?.messages || []}
              isStreaming={isStreaming}
              onSendMessage={handleSendMessage}
              onStopStreaming={handleStopStreaming}
              onSwitchTool={setActiveTool}
              settings={settings}
              providers={providers}
              onSelectModel={(modelId) =>
                setSettings((prev) => ({
                  ...prev,
                  chatEngineMode: modelId === 'nexora-core-1' ? 'nexora' : 'external',
                  selectedModelId: modelId,
                }))
              }
              onSwitchEngineMode={(mode) =>
                setSettings((prev) => ({
                  ...prev,
                  chatEngineMode: mode,
                  selectedModelId:
                    mode === 'nexora'
                      ? 'nexora-core-1'
                      : prev.selectedModelId === 'nexora-core-1'
                        ? 'gemini-4-hydrogen'
                        : prev.selectedModelId,
                }))
              }
            />
          )}
          {activeTool === 'video' && (
            <VideoStudioView
              language={settings.language}
              voiceName={settings.voiceName}
              ttsProvider={settings.ttsProvider}
              elevenLabsVoiceId={settings.elevenLabsVoiceId}
              initialStoryboard={selectedVideoBoard}
              onEditStoryboard={(board) => {
                setEditorLaunchPayload({
                  mode: 'video',
                  storyboard: board,
                  nonce: Date.now(),
                });
                setActiveTool('editor');
              }}
            />
          )}
          {activeTool === 'game' && (
            <GameStudioView
              initialProjectId={selectedGameProjectId}
              launchRequest={studioLaunchRequest}
              isUnlimited={Boolean(accountRecord?.isUnlimited)}
              onOpenInEditor={({ title, code, language, engine }) => {
                setEditorLaunchPayload({
                  mode: 'code',
                  title,
                  code,
                  language,
                  engine,
                  nonce: Date.now(),
                });
                setActiveTool('editor');
              }}
            />
          )}
          {activeTool === 'prisma3d' && <PrismaStudioView />}
          {activeTool === 'editor' && (
            <EditorStudioView
              launchPayload={editorLaunchPayload}
              onApplyVideoStoryboard={(board) => {
                setSelectedVideoBoard(board);
                setActiveTool('video');
              }}
            />
          )}
          {activeTool === 'history' && (
            <HistoryView
              sessions={sessions}
              firebaseUser={firebaseUser}
              onSelectChatSession={setActiveSessionId}
              onOpenGameProject={(projectId) => {
                setSelectedGameProjectId(projectId);
                setActiveTool('game');
              }}
              onOpenVideoStoryboard={(board) => {
                setSelectedVideoBoard(board);
                setActiveTool('video');
              }}
              onEditInStudio={(payload) => {
                setEditorLaunchPayload({
                  ...payload,
                  nonce: Date.now(),
                });
                setActiveTool('editor');
              }}
              onSwitchTool={setActiveTool}
              onDeleteChatSession={handleDeleteSession}
            />
          )}
          {activeTool === 'image' && (
            <ImageStudioView
              onOpenInEditor={({ title, imageUrl }) => {
                setEditorLaunchPayload({
                  mode: 'photo',
                  title,
                  imageUrl,
                  nonce: Date.now(),
                });
                setActiveTool('editor');
              }}
            />
          )}
          {activeTool === 'image_pro' && (
            <AiImageProView
              isUnlimited={Boolean(accountRecord?.isUnlimited)}
              onOpenInEditor={({ title, imageUrl }) => {
                setEditorLaunchPayload({
                  mode: 'photo',
                  title,
                  imageUrl,
                  nonce: Date.now(),
                });
                setActiveTool('editor');
              }}
            />
          )}
          {activeTool === 'music' && (
            <MusicGeneratorView
              language={settings.language}
              isUnlimited={Boolean(accountRecord?.isUnlimited)}
            />
          )}
          {activeTool === 'ebook' && (
            <KindleBookStudioView
              language={settings.language}
              defaultAuthorName={settings.profile.name}
              isUnlimited={Boolean(accountRecord?.isUnlimited)}
            />
          )}
          {activeTool === 'coding' && (
            <CodingAssistantView
              outputLanguage={settings.language}
              isUnlimited={Boolean(accountRecord?.isUnlimited)}
            />
          )}
          {activeTool === 'homework' && (
            <HomeworkHelperView
              language={settings.language}
              voiceName={settings.voiceName}
              ttsProvider={settings.ttsProvider}
              elevenLabsVoiceId={settings.elevenLabsVoiceId}
            />
          )}
          {activeTool === 'story' && (
            <StoryGeneratorView
              language={settings.language}
              voiceName={settings.voiceName}
              ttsProvider={settings.ttsProvider}
              elevenLabsVoiceId={settings.elevenLabsVoiceId}
            />
          )}
          {activeTool === 'youtube' && (
            <YoutubeSeoView language={settings.language} />
          )}
          {activeTool === 'translator' && <TranslatorView />}
          {activeTool === 'summarizer' && (
            <SummarizerView language={settings.language} />
          )}
          {activeTool === 'tts' && (
            <TextToSpeechView
              voiceName={settings.voiceName}
              ttsProvider={settings.ttsProvider}
              elevenLabsVoiceId={settings.elevenLabsVoiceId}
              onChangeTtsSettings={(patch) =>
                setSettings((prev) => ({ ...prev, ...patch }))
              }
            />
          )}
          {activeTool === 'voice' && (
            <VoiceAssistantView
              language={settings.language}
              voiceName={settings.voiceName}
              ttsProvider={settings.ttsProvider}
              elevenLabsVoiceId={settings.elevenLabsVoiceId}
              onChangeTtsSettings={(patch) =>
                setSettings((prev) => ({ ...prev, ...patch }))
              }
            />
          )}
          {activeTool === 'brainstorming' && (
            <BrainstormingView language={settings.language} />
          )}
          {activeTool === 'admin' && <AdminDashboardView firebaseUser={firebaseUser} />}
        </main>
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={setSettings}
        onClearHistory={handleClearHistory}
      />

      <BuyCreditsModal
        open={buyCreditsOpen}
        onClose={() => setBuyCreditsOpen(false)}
        currentCreditTenths={accountRecord?.creditTenths ?? STARTER_CREDIT_TENTHS}
        isUnlimited={Boolean(accountRecord?.isUnlimited)}
        initialReason={buyCreditsReason}
        firebaseUser={firebaseUser}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        firebaseUser={firebaseUser}
        localUser={localUser}
        onLocalUserChange={(u) => {
          setLocalUser(u);
          if (u) {
            setSettings((prev) => ({
              ...prev,
              profile: {
                ...prev.profile,
                name: u.displayName,
                role: 'NEXORA Creator',
              },
            }));
          } else if (!firebaseUser) {
            const guestUid = getOrCreateGuestUid();
            setActiveAccountIdentity({
              uid: guestUid,
              displayName: settings.profile.name || 'Guest Creator',
            });
            void syncAccountWithServer({
              uid: guestUid,
              displayName: settings.profile.name || 'Guest Creator',
            }).catch(() => {});
          }
        }}
      />
      <OfflineIndicator />
    </div>
  );
}
