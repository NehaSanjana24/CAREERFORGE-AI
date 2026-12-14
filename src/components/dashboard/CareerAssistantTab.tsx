import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, Send, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { AssistantMessageRecord, CareerAnalysisRecord } from '../../types/career';

interface CareerAssistantTabProps {
  analysis: CareerAnalysisRecord;
}

const STARTER_QUESTIONS = [
  'What skills should I learn first based on my gaps?',
  'Am I ready for my target career path right now?',
  'How can I improve my resume for better ATS alignment?',
  'Which practical projects should I build next?',
  'What should I study this week?',
  'How should I prepare for technical interviews?',
];

export const CareerAssistantTab: React.FC<CareerAssistantTabProps> = ({ analysis }) => {
  const { authFetch } = useAuth();
  const [messages, setMessages] = useState<AssistantMessageRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingHistory(true);
    setError(null);
    authFetch(`/api/analyses/${analysis.id}/chat`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      })
      .catch(() => {
        if (active) setError('Unable to load previous assistant messages.');
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, [analysis.id, authFetch]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendMessage = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || sending) return;
    setError(null);
    setSending(true);
    setInput('');

    const optimisticUser: AssistantMessageRecord = {
      id: Date.now(),
      analysisId: analysis.id,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await authFetch(`/api/analyses/${analysis.id}/chat`, {
        method: 'POST',
        body: JSON.stringify({ message: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Assistant could not respond.');
      }
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        data.userMessage,
        data.assistantMessage,
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reach Career Assistant.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Suggested Prompts */}
      <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#0D1424] p-5 space-y-4">
        <div className="flex items-center gap-2 text-cyan-400 text-xs font-medium">
          <Sparkles className="h-4 w-4" />
          <span>Context-Aware Advisor</span>
        </div>
        <h2 className="font-display text-lg font-bold text-white">AI Career Assistant</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          Grounded in your extracted resume, skill-gap matrix, selected path (
          <span className="text-slate-200 font-medium">{analysis.selectedCareerPath}</span>),
          and roadmap completion status.
        </p>

        <div className="pt-2 space-y-2">
          <p className="text-xs font-semibold text-slate-300">Ask a question</p>
          {STARTER_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending}
              onClick={() => sendMessage(q)}
              className="w-full rounded-lg border border-slate-800 bg-[#070B14] px-3.5 py-2.5 text-left text-xs text-slate-300 hover:border-violet-500/60 hover:text-white transition-colors disabled:opacity-60"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation Panel */}
      <div className="lg:col-span-8 flex h-[620px] flex-col rounded-xl border border-slate-800 bg-[#0D1424]">
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {loadingHistory ? (
            <div className="flex items-center justify-center h-full text-sm text-slate-400 gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading conversation history...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6">
              <p className="font-display text-base font-semibold text-white">
                Start a conversation with your Career Assistant
              </p>
              <p className="mt-2 max-w-md text-xs text-slate-400">
                Select one of the starter prompts on the left or ask anything about your skill gaps,
                projects, resume improvements, or interview prep.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-violet-600 text-white'
                      : 'border border-slate-800 bg-[#070B14] text-slate-200'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-[#070B14] px-4 py-3 text-xs text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                Reviewing your roadmap and profile...
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {error && (
          <div className="mx-6 mb-3 flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3.5 py-2 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="border-t border-slate-800 p-4 flex gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about skill priorities, weekly study plan, projects, or interviews..."
            className="flex-1 rounded-lg border border-slate-700 bg-[#070B14] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50 transition-colors"
          >
            <Send className="h-4 w-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
};
