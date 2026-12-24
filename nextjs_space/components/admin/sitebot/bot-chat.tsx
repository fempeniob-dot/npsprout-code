'use client'

import { useState, useRef, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Bot, Send, FileText, CheckSquare, BarChart3, ListPlus, Zap, BookOpen, Brain, RefreshCw } from 'lucide-react'
import { FadeIn } from '@/components/ui/animate'

interface Message {
  id: string
  role: 'bot' | 'user'
  text: string
  data?: any
}

const quickActions = [
  { label: 'New Post', icon: FileText, action: 'create_post', needsInput: true, inputLabel: 'Post title' },
  { label: 'Add Task', icon: ListPlus, action: 'create_task', needsInput: true, inputLabel: 'Task name' },
  { label: 'My Posts', icon: BookOpen, action: 'list_posts', needsInput: false },
  { label: 'My Tasks', icon: CheckSquare, action: 'list_tasks', needsInput: false },
  { label: 'Stats', icon: BarChart3, action: 'get_stats', needsInput: false },
  { label: 'Pending Tasks', icon: Zap, action: 'list_tasks', data: { filter: 'pending' }, needsInput: false },
  { label: 'Knowledge Status', icon: Brain, action: 'knowledge_status', needsInput: false },
  { label: 'Refresh Knowledge', icon: RefreshCw, action: 'refresh_knowledge', needsInput: false },
]

export function SiteBotChat() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'bot',
      text: 'Hey! I\'m your SiteBot assistant for NP Sprout. Use the buttons below or type a message to get started!',
    },
  ])
  const [inputValue, setInputValue] = useState('')
  const [loading, setLoading] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const sendAction = async (action: string, data?: any) => {
    setLoading(true)
    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: formatActionLabel(action, data),
    }
    setMessages((prev) => [...prev, userMsg])

    try {
      const res = await fetch('/api/admin/sitebot/bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, data }),
      })
      const result = await res.json()
      const botMsg: Message = {
        id: `b-${Date.now()}`,
        role: 'bot',
        text: result?.reply ?? 'Something went wrong.',
        data: result,
      }
      setMessages((prev) => [...prev, botMsg])
    } catch {
      setMessages((prev) => [...prev, { id: `b-${Date.now()}`, role: 'bot', text: 'Network error. Please try again.' }])
    } finally {
      setLoading(false)
    }
  }

  const formatActionLabel = (action: string, data?: any) => {
    switch (action) {
      case 'create_post': return `Create post: "${data?.title ?? ''}"`
      case 'create_task': return `Add task: "${data?.name ?? ''}"`
      case 'list_posts': return 'Show my posts'
      case 'list_tasks': return data?.filter === 'pending' ? 'Show pending tasks' : 'Show all tasks'
      case 'get_stats': return 'Show my stats'
      case 'complete_task': return `Complete task: ${data?.taskId ?? ''}`
      case 'publish_post': return `Publish post: ${data?.postId ?? ''}`
      case 'knowledge_status': return 'Is Ava up to date?'
      case 'refresh_knowledge': return 'Refresh Ava\'s knowledge'
      default: return action
    }
  }

  const handleQuickAction = (qa: typeof quickActions[0]) => {
    if (qa.needsInput) {
      if (!inputValue.trim()) {
        setMessages((prev) => [...prev, {
          id: `b-${Date.now()}`,
          role: 'bot',
          text: `Type a ${qa.inputLabel?.toLowerCase()} in the input box, then tap "${qa.label}" again.`,
        }])
        return
      }
      const data = qa.action === 'create_post' ? { title: inputValue.trim() } : { name: inputValue.trim() }
      setInputValue('')
      sendAction(qa.action, data)
    } else {
      sendAction(qa.action, qa.data)
    }
  }

  const handleSend = () => {
    if (!inputValue.trim()) return
    const text = inputValue.trim()
    setInputValue('')

    // Parse natural language
    const lower = text.toLowerCase()
    if (lower.startsWith('post:') || lower.startsWith('new post:')) {
      const title = text.replace(/^(new )?post:\s*/i, '').trim()
      sendAction('create_post', { title })
    } else if (lower.startsWith('task:') || lower.startsWith('add task:')) {
      const name = text.replace(/^(add )?task:\s*/i, '').trim()
      sendAction('create_task', { name })
    } else if (lower.includes('my posts') || lower.includes('list posts') || lower.includes('show posts')) {
      sendAction('list_posts')
    } else if (lower.includes('my tasks') || lower.includes('list tasks') || lower.includes('show tasks')) {
      sendAction('list_tasks')
    } else if (lower.includes('pending')) {
      sendAction('list_tasks', { filter: 'pending' })
    } else if (lower.includes('stats') || lower.includes('dashboard') || lower.includes('overview')) {
      sendAction('get_stats')
    } else if (lower.includes('refresh knowledge') || lower.includes('update ava') || lower.includes('sync ava') || lower.includes('refresh ava')) {
      sendAction('refresh_knowledge')
    } else if (lower.includes('knowledge') || lower.includes('ava')) {
      sendAction('knowledge_status')
    } else {
      // Default: treat as task creation
      sendAction('create_task', { name: text })
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-11rem)]">
      <FadeIn>
        <div className="mb-4">
          <h1 className="text-2xl font-semibold tracking-tight">Bot Assistant</h1>
          <p className="text-sm text-muted-foreground mt-1">Tap buttons or type commands to manage your hub</p>
        </div>
      </FadeIn>

      {/* Chat Messages */}
      <Card className="flex-1 overflow-hidden">
        <div ref={scrollRef} className="h-full overflow-y-auto p-4 space-y-4">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex items-start gap-2 max-w-[80%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                {msg.role === 'bot' && (
                  <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4 text-primary" />
                  </div>
                )}
                <div className={`rounded-xl px-4 py-2.5 text-sm ${
                  msg.role === 'user'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted'
                }`}>
                  <p>{msg.text}</p>
                  {/* Render list data if available */}
                  {msg?.data?.posts && (
                    <div className="mt-2 space-y-1">
                      {(msg.data.posts as any[]).slice(0, 5).map((p: any) => (
                        <div key={p?.id} className="flex items-center justify-between gap-2 text-xs bg-background/50 rounded p-2">
                          <span className="truncate">{p?.title ?? 'Untitled'}</span>
                          <span className="capitalize opacity-70 shrink-0">{p?.status ?? 'draft'}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {msg?.data?.tasks && (
                    <div className="mt-2 space-y-1">
                      {(msg.data.tasks as any[]).slice(0, 5).map((t: any) => (
                        <div key={t?.id} className="flex items-center justify-between gap-2 text-xs bg-background/50 rounded p-2">
                          <span className="truncate">{t?.completed ? '✓' : '○'} {t?.name ?? 'Untitled'}</span>
                          <span className="capitalize opacity-70 shrink-0">{t?.priority ?? 'medium'}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                  <Bot className="w-4 h-4 text-primary animate-pulse" />
                </div>
                <div className="bg-muted rounded-xl px-4 py-2.5 text-sm">
                  <span className="animate-pulse">Thinking...</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Quick Action Buttons */}
      <div className="mt-3 flex flex-wrap gap-2">
        {quickActions.map((qa) => (
          <Button
            key={qa.label}
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={() => handleQuickAction(qa)}
            disabled={loading}
          >
            <qa.icon className="w-3.5 h-3.5" />
            {qa.label}
          </Button>
        ))}
      </div>

      {/* Input */}
      <div className="mt-3 flex gap-2">
        <Input
          placeholder="Type a title/name, then tap a button — or type 'post: My Title' ..."
          value={inputValue}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInputValue(e.target.value)}
          onKeyDown={(e: React.KeyboardEvent) => e.key === 'Enter' && handleSend()}
          disabled={loading}
        />
        <Button onClick={handleSend} disabled={loading || !inputValue.trim()} size="icon">
          <Send className="w-4 h-4" />
        </Button>
      </div>
    </div>
  )
}
