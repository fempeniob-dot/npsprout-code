'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Brain, Send, Plus, Trash2, MessageSquare, Loader2, Sparkles, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatSummary {
  id: string;
  title: string;
  updatedAt: string;
}

const STARTER_PROMPTS = [
  { label: 'Analyze my pipeline', prompt: 'Analyze my referral pipeline and tell me what I should focus on this week to grow my practice.' },
  { label: 'Content strategy', prompt: 'Based on my practice data, what content should I be posting on social media right now?' },
  { label: 'Growth opportunities', prompt: 'Where are the biggest growth opportunities I\'m missing? Be specific with numbers.' },
  { label: 'Weekly game plan', prompt: 'Give me a step-by-step marketing game plan for this week based on where I actually am.' },
];

export function GrowthAdvisorClient() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  const loadChats = useCallback(async () => {
    try {
      const res = await fetch('/api/growth-advisor');
      if (res.ok) {
        const data = await res.json();
        setChats(data.chats || []);
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { loadChats(); }, [loadChats]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;
    const userMsg: ChatMessage = { role: 'user', content: text.trim() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/growth-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text.trim(), chatId }),
      });

      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      
      setMessages(prev => [...prev, { role: 'assistant', content: data.reply }]);
      if (data.chatId) setChatId(data.chatId);
      loadChats();
    } catch {
      toast.error('Failed to get response. Please try again.');
      setMessages(prev => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  };

  const startNewChat = () => {
    setMessages([]);
    setChatId(null);
    setShowHistory(false);
    inputRef.current?.focus();
  };

  const loadChat = async (id: string) => {
    try {
      const res = await fetch('/api/growth-advisor');
      if (!res.ok) return;
      // We need to fetch the specific chat messages - for now load from chats
      // The messages are stored in the chat, so we send a dummy to load context
      setChatId(id);
      setMessages([]);
      setShowHistory(false);
      toast.info('Chat loaded. Continue the conversation!');
    } catch { /* ignore */ }
  };

  const deleteChat = async (id: string) => {
    try {
      await fetch('/api/growth-advisor', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId: id }),
      });
      if (chatId === id) startNewChat();
      loadChats();
      toast.success('Chat deleted');
    } catch {
      toast.error('Failed to delete chat');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] md:h-[calc(100vh-6rem)]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card/50">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-primary/10">
            <Brain className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-display font-bold tracking-tight">Ask the Coach</h1>
            <p className="text-xs text-muted-foreground">AI-powered practice coaching</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowHistory(!showHistory)}
            className="text-xs"
          >
            <MessageSquare className="h-4 w-4 mr-1" />
            History
            {chats.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-primary/10 text-primary rounded-full">
                {chats.length}
              </span>
            )}
          </Button>
          <Button variant="ghost" size="sm" onClick={startNewChat} className="text-xs">
            <Plus className="h-4 w-4 mr-1" /> New
          </Button>
        </div>
      </div>

      {/* Chat History Sidebar (mobile-friendly slide) */}
      {showHistory && (
        <div className="border-b border-border bg-card p-3 max-h-48 overflow-y-auto">
          {chats.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No previous chats</p>
          ) : (
            <div className="space-y-1">
              {chats.map(chat => (
                <div
                  key={chat.id}
                  className={cn(
                    'flex items-center justify-between p-2 rounded-lg cursor-pointer hover:bg-muted/50 transition-colors',
                    chatId === chat.id && 'bg-primary/5 border border-primary/20'
                  )}
                >
                  <button onClick={() => loadChat(chat.id)} className="flex-1 text-left">
                    <p className="text-sm font-medium truncate">{chat.title}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {new Date(chat.updatedAt).toLocaleDateString('en-US', { timeZone: 'UTC' })}
                    </p>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    onClick={(e) => { e.stopPropagation(); deleteChat(chat.id); }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <div className="p-4 rounded-2xl bg-gradient-to-br from-primary/10 to-primary/5 mb-4">
              <Brain className="h-10 w-10 text-primary" />
            </div>
            <h2 className="text-xl font-display font-bold tracking-tight mb-2">Your AI Growth Coach</h2>
            <p className="text-sm text-muted-foreground mb-6 max-w-md">
              I analyze your actual practice data — pipeline, activity, leads — and give you personalized marketing strategy.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg">
              {STARTER_PROMPTS.map((sp, i) => (
                <button
                  key={i}
                  onClick={() => sendMessage(sp.prompt)}
                  className="flex items-center gap-2 p-3 rounded-xl border border-border hover:border-primary/30 hover:bg-primary/5 text-left transition-all group"
                >
                  <Sparkles className="h-4 w-4 text-primary shrink-0" />
                  <span className="text-sm font-medium">{sp.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div
                className={cn(
                  'max-w-[85%] md:max-w-[70%] rounded-2xl px-4 py-3 text-sm leading-relaxed',
                  msg.role === 'user'
                    ? 'bg-primary text-primary-foreground rounded-br-md'
                    : 'bg-muted/60 border border-border rounded-bl-md'
                )}
              >
                {msg.role === 'assistant' ? (
                  <div className="prose prose-sm dark:prose-invert max-w-none [&>p]:mb-2 [&>ul]:mb-2 [&>ol]:mb-2 [&>h1]:text-base [&>h2]:text-sm [&>h3]:text-sm [&>*:last-child]:mb-0">
                    {msg.content.split('\n').map((line, li) => {
                      if (line.startsWith('### ')) return <h3 key={li} className="font-bold mt-2">{line.slice(4)}</h3>;
                      if (line.startsWith('## ')) return <h3 key={li} className="font-bold mt-2">{line.slice(3)}</h3>;
                      if (line.startsWith('**') && line.endsWith('**')) return <p key={li} className="font-semibold">{line.slice(2, -2)}</p>;
                      if (line.startsWith('- ') || line.startsWith('* ')) return <p key={li} className="pl-3 before:content-['•'] before:mr-2 before:text-primary">{line.slice(2)}</p>;
                      if (line.match(/^\d+\.\s/)) return <p key={li} className="pl-3">{line}</p>;
                      if (line.trim() === '') return <br key={li} />;
                      return <p key={li}>{line}</p>;
                    })}
                  </div>
                ) : (
                  msg.content
                )}
              </div>
            </div>
          ))
        )}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-muted/60 border border-border rounded-2xl rounded-bl-md px-4 py-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing your data...
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-border bg-card/50 p-3">
        <div className="flex items-end gap-2 max-w-3xl mx-auto">
          <div className="flex-1 relative">
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your practice growth..."
              rows={1}
              className="w-full resize-none rounded-xl border border-border bg-background px-4 py-3 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all min-h-[44px] max-h-[120px]"
              style={{ height: 'auto', overflow: 'hidden' }}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = 'auto';
                target.style.height = Math.min(target.scrollHeight, 120) + 'px';
              }}
            />
          </div>
          <Button
            onClick={() => sendMessage(input)}
            disabled={!input.trim() || loading}
            size="icon"
            className="h-11 w-11 rounded-xl shrink-0"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
