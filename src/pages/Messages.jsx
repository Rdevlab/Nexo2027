import { useState } from 'react'
import { FiEdit2, FiSend, FiTrash2, FiX } from 'react-icons/fi'
import { randomHex, useData } from '../lib/store'
import { Badge, Button, Card, Empty, Field, PageTitle, SelectField, cx } from '../components/ui'
import { idOf, isAdmin, nameOf, statusOf } from '../lib/model'

const messageTime = (value) => value ? new Date(value).toLocaleString() : 'Unknown date'

export function AdminMessages() {
  const { data, user, mutate } = useData()
  const [recipient, setRecipient] = useState('')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const teachers = data.teachers.filter((teacher) => !isAdmin(teacher) && statusOf(teacher) === 'approved')
  const sent = [...(data.notifications || [])].sort((a, b) => String(b.sentAt).localeCompare(String(a.sentAt)))

  async function send(event) {
    event.preventDefault()
    if (!recipient || !title.trim() || !message.trim()) {
      setFeedback('Choose a teacher or all approved teachers, then enter a title and message.')
      return
    }
    const recipientIds = recipient === '*'
      ? teachers.map((teacher) => String(idOf(teacher)))
      : teachers.some((teacher) => String(idOf(teacher)) === recipient) ? [recipient] : []
    if (!recipientIds.length) {
      setFeedback('There are no approved teachers in the selected audience.')
      return
    }
    setBusy(true)
    setFeedback('')
    const record = {
      id: `msg-${Date.now()}-${randomHex(8)}`,
      title: title.trim(),
      message: message.trim(),
      senderId: String(idOf(user)),
      senderName: nameOf(user),
      recipientIds,
      sentAt: new Date().toISOString(),
      readReceipts: {},
    }
    const saved = await mutate('notifications', (items) => [...items, record], `Send notification: ${record.title}`)
    setBusy(false)
    if (!saved) {
      setFeedback('The message could not be saved to the database. Check the sync error and try again.')
      return
    }
    setTitle('')
    setMessage('')
    setRecipient('')
    setFeedback('Message sent.')
  }

  function startEditing(item) {
    setEditing({ id: item.id, title: item.title, message: item.message })
    setFeedback('')
  }

  async function saveEdit(event) {
    event.preventDefault()
    if (!editing.title.trim() || !editing.message.trim()) {
      setFeedback('Enter both a title and a message.')
      return
    }
    setBusy(true)
    setFeedback('')
    const updatedAt = new Date().toISOString()
    const saved = await mutate('notifications', (items) => items.map((item) =>
      item.id === editing.id
        ? { ...item, title: editing.title.trim(), message: editing.message.trim(), editedAt: updatedAt, readReceipts: {} }
        : item,
    ), `Edit notification: ${editing.title.trim()}`)
    setBusy(false)
    if (!saved) {
      setFeedback('The message could not be updated. Check the sync error and try again.')
      return
    }
    setEditing(null)
    setFeedback('Message updated. Its recipients will see it as unread.')
  }

  async function deleteMessage(item) {
    setBusy(true)
    setFeedback('')
    const saved = await mutate('notifications', (items) => items.filter((record) => record.id !== item.id), `Delete notification: ${item.title}`)
    setBusy(false)
    if (!saved) {
      setFeedback('The message could not be deleted. Check the sync error and try again.')
      return
    }
    setDeleting(null)
    if (editing?.id === item.id) setEditing(null)
    setFeedback('Message deleted.')
  }

  return (
    <>
      <PageTitle title="Messages" sub="Send a message to an approved teacher and review its read receipts." />
      <Card className="mb-5">
        <form onSubmit={send} className="space-y-3">
          <SelectField label="Send to" value={recipient} onChange={(event) => setRecipient(event.target.value)} required>
            <option value="">Choose a recipient</option>
            <option value="*">All approved teachers ({teachers.length})</option>
            {teachers.map((teacher) => <option key={idOf(teacher)} value={String(idOf(teacher))}>{nameOf(teacher)}</option>)}
          </SelectField>
          <Field label="Title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required />
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-600 dark:text-slate-300">Message</span>
            <textarea className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-900" rows={4} value={message} onChange={(event) => setMessage(event.target.value)} maxLength={4000} required />
          </label>
          {feedback && <p role="status" className={cx('text-sm', feedback === 'Message sent.' ? 'text-emerald-700' : 'text-red-600')}>{feedback}</p>}
          <Button disabled={busy || !teachers.length}><FiSend />{busy ? 'Sending...' : 'Send message'}</Button>
        </form>
      </Card>
      <h2 className="mb-3 font-bold">Sent messages</h2>
      {feedback && !editing && <p role="status" className={cx('mb-3 text-sm', feedback.startsWith('Message sent') || feedback.startsWith('Message updated') || feedback.startsWith('Message deleted') ? 'text-emerald-700' : 'text-red-600')}>{feedback}</p>}
      {!sent.length ? <Empty text="No messages have been sent yet." /> : (
        <div className="space-y-3">{sent.map((item) => {
          const targets = (item.recipientIds || []).map((id) => teachers.find((teacher) => String(idOf(teacher)) === String(id)) || data.teachers.find((teacher) => String(idOf(teacher)) === String(id)))
          const receipts = item.readReceipts || {}
          const readCount = (item.recipientIds || []).filter((id) => receipts[String(id)]?.readAt).length
          return (
            <Card key={item.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><div className="font-bold">{item.title}</div><div className="text-xs text-slate-500">Sent {messageTime(item.sentAt)} · {readCount}/{(item.recipientIds || []).length} read</div></div>
                <div className="flex items-center gap-2">
                  <Badge tone={readCount === (item.recipientIds || []).length ? 'green' : 'amber'}>{readCount === (item.recipientIds || []).length ? 'Read by all' : 'Awaiting read'}</Badge>
                  <Button variant="ghost" disabled={busy} onClick={() => startEditing(item)} aria-label={`Edit ${item.title}`}><FiEdit2 />Edit</Button>
                  <Button variant="danger" disabled={busy} onClick={() => setDeleting(item.id)} aria-label={`Delete ${item.title}`}><FiTrash2 />Delete</Button>
                </div>
              </div>
              {deleting === item.id && <div role="alert" className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
                <span className="flex-1">Delete this message for all recipients? This cannot be undone.</span>
                <Button variant="danger" disabled={busy} onClick={() => deleteMessage(item)}>Yes, delete</Button>
                <Button variant="ghost" disabled={busy} onClick={() => setDeleting(null)}>Cancel</Button>
              </div>}
              {editing?.id === item.id ? (
                <form onSubmit={saveEdit} className="mt-3 space-y-3">
                  <Field label="Title" value={editing.title} onChange={(event) => setEditing({ ...editing, title: event.target.value })} maxLength={120} required />
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium text-slate-600 dark:text-slate-300">Message</span>
                    <textarea className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-900" rows={4} value={editing.message} onChange={(event) => setEditing({ ...editing, message: event.target.value })} maxLength={4000} required />
                  </label>
                  {feedback && <p role="status" className="text-sm text-red-600">{feedback}</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={busy}><FiSend />{busy ? 'Saving...' : 'Save changes'}</Button>
                    <Button type="button" variant="ghost" disabled={busy} onClick={() => { setEditing(null); setFeedback('') }}><FiX />Cancel</Button>
                  </div>
                  <p className="text-xs text-slate-500">Recipients stay the same. Saving changes marks the message unread for all recipients.</p>
                </form>
              ) : (
                <>
                  {item.editedAt && <div className="mt-2 text-xs text-slate-500">Edited {messageTime(item.editedAt)}</div>}
                  <p className="mt-3 whitespace-pre-wrap text-sm">{item.message}</p>
                </>
              )}
              <div className="mt-3 flex flex-wrap gap-2">{(item.recipientIds || []).map((id) => {
                const teacher = targets.find((entry) => entry && String(idOf(entry)) === String(id))
                const receipt = receipts[String(id)]
                return <Badge key={id} tone={receipt?.readAt ? 'green' : 'slate'}>{teacher ? nameOf(teacher) : `Teacher ${id}`}: {receipt?.readAt ? `Read ${messageTime(receipt.readAt)}` : 'Unread'}</Badge>
              })}</div>
            </Card>
          )
        })}</div>
      )}
    </>
  )
}

export function TeacherMessages({ notes }) {
  const { data, user, mutate } = useData()
  const teacherId = String(idOf(user))
  const messages = (data.notifications || [])
    .filter((item) => (item.recipientIds || []).some((id) => String(id) === teacherId))
    .sort((a, b) => String(b.sentAt).localeCompare(String(a.sentAt)))

  async function markRead(item) {
    if (item.readReceipts?.[teacherId]?.readAt) return
    await mutate('notifications', (items) => items.map((record) => {
      if (record.id !== item.id || record.readReceipts?.[teacherId]?.readAt) return record
      return {
        ...record,
        readReceipts: {
          ...(record.readReceipts || {}),
          [teacherId]: { readAt: new Date().toISOString() },
        },
      }
    }), `Read notification: ${item.title}`)
  }

  return (
    <>
      <PageTitle title="Notifications" sub="Messages from your admin, plus class and attendance reminders." />
      <h2 className="mb-3 font-bold">Messages from admin</h2>
      {!messages.length ? <Empty text="You have no messages from admin." /> : (
        <div className="mb-6 space-y-3">{messages.map((item) => {
          const isRead = !!item.readReceipts?.[teacherId]?.readAt
          return (
            <Card key={item.id} className={cx('border-l-4', isRead ? 'border-l-slate-300' : 'border-l-emerald-600')}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><div className="font-bold">{item.title}</div><div className="text-xs text-slate-500">From {item.senderName || 'Admin'} · {messageTime(item.sentAt)}</div></div>
                <Badge tone={isRead ? 'green' : 'amber'}>{isRead ? 'Read' : 'New'}</Badge>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm">{item.message}</p>
              {!isRead && <Button className="mt-3" variant="soft" onClick={() => markRead(item)}>Mark as read</Button>}
            </Card>
          )
        })}</div>
      )}
      <h2 className="mb-3 font-bold">Class and attendance reminders</h2>
      <div className="space-y-3">{notes.map((note) => (
        <Card key={note.id} className="flex items-start gap-3">
          <Badge tone={note.tone}>{note.tone === 'red' ? 'Urgent' : note.tone === 'amber' ? 'To do' : 'Info'}</Badge>
          <div><div className="font-semibold">{note.title}</div><div className="text-sm text-slate-500">{note.text}</div></div>
        </Card>
      ))}</div>
    </>
  )
}
