import { useEffect, useRef, useState } from 'react'
import { FiCheck, FiCornerUpLeft, FiEdit2, FiMessageSquare, FiSend, FiTrash2, FiX } from 'react-icons/fi'
import { randomHex, useData } from '../lib/store'
import { Avatar, Badge, Button, Card, Empty, PageTitle, cx } from '../components/ui'
import { idOf, isAdmin, nameOf, statusOf } from '../lib/model'

const timeLabel = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Unknown time' : date.toLocaleString()
}

export default function ChatRoom() {
  const { data, user, mutate } = useData()
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef(null)
  const messages = Array.isArray(data.chat) ? data.chat : []
  const members = data.teachers.filter((record) => isAdmin(record) || statusOf(record) === 'approved')

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length])

  async function send(event) {
    event.preventDefault()
    const body = text.trim()
    if (!body || busy) return
    if (body.length > 3000) {
      setError('Messages must be 3,000 characters or fewer.')
      return
    }
    setBusy(true)
    setError('')
    if (editingId) {
      const saved = await mutate('chat', (items) => items.map((item) =>
        item.id === editingId && String(item.senderId) === String(idOf(user)) && !item.deletedAt
          ? { ...item, message: body, editedAt: new Date().toISOString() }
          : item,
      ), `Edit chat message by ${nameOf(user)}`)
      setBusy(false)
      if (!saved) {
        setError('Message could not be updated. Check the sync status and try again.')
        return
      }
      setText('')
      setEditingId(null)
      return
    }
    const record = {
      id: `chat-${Date.now()}-${randomHex(8)}`,
      senderId: String(idOf(user)),
      senderName: nameOf(user),
      senderRole: isAdmin(user) ? 'Admin' : 'Teacher',
      message: body,
      sentAt: new Date().toISOString(),
      ...(replyTo ? { replyTo: { id: replyTo.id, senderName: replyTo.senderName, message: replyTo.message.slice(0, 180) } } : {}),
    }
    const saved = await mutate('chat', (items) => [...items, record], `Chat message from ${record.senderName}`)
    setBusy(false)
    if (!saved) {
      setError('Message could not be sent. Check the sync status and try again.')
      return
    }
    setText('')
    setReplyTo(null)
  }

  function startEditing(item) {
    setEditingId(item.id)
    setConfirmDeleteId(null)
    setReplyTo(null)
    setText(item.message)
    setError('')
  }

  function cancelEditing() {
    setEditingId(null)
    setText('')
    setError('')
  }

  async function deleteMessage(item) {
    setBusy(true)
    setError('')
    const deletedAt = new Date().toISOString()
    const saved = await mutate('chat', (items) => items.map((record) =>
      record.id === item.id && String(record.senderId) === String(idOf(user)) && !record.deletedAt
        ? { ...record, message: '', replyTo: null, deletedAt, deletedById: String(idOf(user)), deletedByName: nameOf(user) }
        : record,
    ), `Delete chat message by ${nameOf(user)}`)
    setBusy(false)
    if (!saved) {
      setError('Message could not be deleted. Check the sync status and try again.')
      return
    }
    setConfirmDeleteId(null)
    if (editingId === item.id) cancelEditing()
  }

  function onComposerKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col">
      <div className="shrink-0"><PageTitle title="Staff chat" sub="A shared room for admins and approved teachers." /></div>
      <Card className="flex min-h-0 flex-1 flex-col overflow-hidden !p-0">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 text-lg text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"><FiMessageSquare /></span>
            <div><div className="font-bold">Teachers &amp; Admin</div><div className="text-xs text-slate-500">Shared staff room</div></div>
          </div>
          <Badge tone="green">{members.length} members</Badge>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-white p-4 dark:bg-slate-900 sm:p-6">
          {!messages.length ? (
            <div className="flex min-h-64 flex-col items-center justify-center text-center">
              <span className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-2xl text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"><FiMessageSquare /></span>
              <div className="font-semibold">Start the conversation</div>
              <p className="mt-1 max-w-xs text-sm text-slate-500">Share an update or ask a question with the staff team.</p>
            </div>
          ) : messages.map((item, index) => {
            const own = String(item.senderId) === String(idOf(user))
            const deleted = Boolean(item.deletedAt)
            const author = members.find((record) => String(idOf(record)) === String(item.senderId))
            const previous = messages[index - 1]
            const showDate = !previous || new Date(item.sentAt).toDateString() !== new Date(previous.sentAt).toDateString()
            return (
              <div key={item.id}>
                {showDate && <div className="my-5 flex items-center gap-3 text-xs font-medium text-slate-400"><span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" /><span>{new Date(item.sentAt).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span><span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" /></div>}
                <div className={cx('flex items-end gap-2.5', own && 'flex-row-reverse')}>
                  <Avatar name={item.senderName || 'Staff'} picture={author?.profilePicture} size="h-9 w-9 text-sm" />
                  <div className={cx('max-w-[85%] sm:max-w-[75%]', own && 'items-end')}>
                    <div className={cx('mb-1 flex items-center gap-2 text-xs', own && 'justify-end')}>
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{own ? 'You' : item.senderName || 'Staff'}</span>
                      <Badge tone={item.senderRole === 'Admin' ? 'green' : 'slate'}>{item.senderRole || 'Teacher'}</Badge>
                      <time className="text-slate-400">{timeLabel(item.sentAt)}</time>
                    </div>
                    <div className={cx('rounded-2xl px-4 py-3 text-sm shadow-sm', deleted ? 'border border-dashed border-slate-300 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-950' : own ? 'rounded-br-md bg-emerald-700 text-white dark:bg-emerald-600' : 'rounded-bl-md bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100')}>
                      {deleted ? (
                        <p className="italic">This message was deleted by {item.deletedByName || item.senderName || 'a user'}.</p>
                      ) : <>
                      {item.replyTo && <div className={cx('mb-2 rounded-lg border-l-2 px-2.5 py-1.5 text-xs', own ? 'border-emerald-200 bg-emerald-800/60 text-emerald-50' : 'border-emerald-600 bg-white/70 text-slate-600 dark:bg-slate-900 dark:text-slate-300')}>
                        <div className="font-semibold">{item.replyTo.senderName}</div>
                        <div className="line-clamp-2">{item.replyTo.message}</div>
                      </div>}
                      <p className="whitespace-pre-wrap break-words">{item.message}</p>
                      </>}
                    </div>
                    {!deleted && item.editedAt && <div className={cx('mt-1 text-[11px] text-slate-400', own && 'text-right')}>Edited</div>}
                    {own && !deleted && <div className="mt-1 flex gap-2">
                      <button type="button" disabled={busy} onClick={() => startEditing(item)} className="inline-flex items-center gap-1 px-1 text-xs font-semibold text-slate-500 hover:text-emerald-700 disabled:opacity-50 dark:hover:text-emerald-400"><FiEdit2 />Edit</button>
                      <button type="button" disabled={busy} onClick={() => { setConfirmDeleteId(item.id); setError('') }} className="inline-flex items-center gap-1 px-1 text-xs font-semibold text-slate-500 hover:text-red-600 disabled:opacity-50"><FiTrash2 />Delete</button>
                    </div>}
                    {confirmDeleteId === item.id && <div role="alert" className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
                      <span className="flex-1">Delete this message? It will remain marked as deleted.</span>
                      <Button type="button" variant="danger" disabled={busy} className="!px-2 !py-1" onClick={() => deleteMessage(item)}>Delete</Button>
                      <Button type="button" variant="ghost" disabled={busy} className="!px-2 !py-1" onClick={() => setConfirmDeleteId(null)}>Cancel</Button>
                    </div>}
                    {!own && !deleted && <button type="button" onClick={() => setReplyTo(item)} className="mt-1 inline-flex items-center gap-1 px-1 text-xs font-semibold text-slate-500 hover:text-emerald-700 dark:hover:text-emerald-400"><FiCornerUpLeft />Reply</button>}
                  </div>
                </div>
              </div>
            )
          })}
          <div ref={endRef} />
        </div>

        <form onSubmit={send} className="shrink-0 border-t border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950 sm:p-4">
          {editingId && <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/60">
            <span className="font-semibold">Editing your message</span>
            <button type="button" onClick={cancelEditing} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"><FiX />Cancel</button>
          </div>}
          {replyTo && !editingId && <div className="mb-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm dark:border-emerald-900 dark:bg-emerald-950/60">
            <FiCornerUpLeft className="mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-300" />
            <div className="min-w-0 flex-1"><div className="font-semibold">Replying to {replyTo.senderName}</div><div className="truncate text-xs text-slate-500">{replyTo.message}</div></div>
            <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply" className="rounded p-1 text-slate-500 hover:bg-white dark:hover:bg-slate-800"><FiX /></button>
          </div>}
          <div className="flex items-end gap-2">
            <label htmlFor="staff-chat-message" className="sr-only">Write a message</label>
            <textarea id="staff-chat-message" rows={2} maxLength={3000} value={text} onChange={(event) => setText(event.target.value)} onKeyDown={onComposerKeyDown} placeholder={editingId ? 'Edit your message...' : 'Write a message... (Enter to send, Shift+Enter for a new line)'} className="max-h-36 min-h-12 flex-1 resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-900" />
            <Button type="submit" className="h-12 w-12 shrink-0 !px-0" disabled={busy || !text.trim()} aria-label={editingId ? 'Save edited message' : 'Send message'} title={editingId ? 'Save changes' : 'Send message'}>{editingId ? <FiCheck className="text-lg" /> : <FiSend className="text-lg" />}</Button>
          </div>
          <div className="mt-2 flex justify-between gap-3 text-xs text-slate-400">
            <span>Messages refresh about every 20 seconds.</span><span>{text.length}/3000</span>
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
        </form>
      </Card>
      <p className="mt-2 shrink-0 text-center text-xs text-slate-400">Use this room for staff coordination. Chat history is visible to staff with access to this app.</p>
    </div>
  )
}
