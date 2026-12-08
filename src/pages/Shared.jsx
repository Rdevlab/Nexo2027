import { useState } from 'react'
import { FiArrowLeft, FiBell, FiSettings, FiMoon, FiSun, FiLogOut, FiCloud, FiAlertCircle, FiSearch, FiChevronRight, FiTrash2, FiCamera, FiX, FiMessageSquare } from 'react-icons/fi'
import { useData } from '../lib/store'
import { Avatar, Badge, Button, Card, Empty, Field, Modal, PageTitle, SelectField, cx } from '../components/ui'
import { attPct, avgMark, classRef, currentStudentLevel, firstSubject, get, getAtt, getMarks, idOf, inClass, isAdmin, latestRound, levelFee, levelName, myClasses, nameOf, nextStudentRoll, put, setAtt, setMarks, statusOf, SUBJECTS, today } from '../lib/model'
import { printTable } from '../lib/print'

export function useNav(home) {
  const [stack, setStack] = useState([home])
  return {
    route: stack[stack.length - 1],
    go: (r) => setStack((s) => [...s, r]),
    back: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)),
    tab: (r) => setStack(r.page === home.page ? [home] : [home, r]),
    canBack: stack.length > 1,
  }
}

export function SyncChip() {
  const { status, reload } = useData()
  const bad = status.state === 'error'
  return (
    <button onClick={reload} title={bad ? status.msg : 'Tap to reload the latest data'} className={cx('hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs sm:inline-flex', bad ? 'border-red-300 text-red-600' : 'border-slate-200 text-slate-500 dark:border-slate-700')}>
      {bad ? <FiAlertCircle /> : <FiCloud />}{bad ? 'Not saved' : status.state === 'saving' ? 'Saving...' : status.state === 'saved' ? 'Saved to database' : 'Connected'}
    </button>
  )
}

export function TopBar({ title, nav, count, onBell, onChat, onSettings, onLogout, user }) {
  const { status } = useData()
  const ib = 'relative grid h-10 w-10 place-items-center rounded-full text-lg hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800'
  return (
    <>
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-slate-200 bg-white/90 px-3 py-2 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <button className={ib} onClick={nav.back} disabled={!nav.canBack} aria-label="Back"><FiArrowLeft /></button>
        <h1 className="min-w-0 flex-1 truncate text-base font-bold">{title}</h1>
        <SyncChip />
        <button className={ib} onClick={onBell} aria-label="Notifications"><FiBell />{count > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{count}</span>}</button>
        <button className={ib} onClick={onChat} aria-label="Staff chat" title="Staff chat"><FiMessageSquare /></button>
        <button className={ib} onClick={onSettings} aria-label="Settings"><FiSettings /></button>
        {onLogout && <button className={cx(ib, 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950')} onClick={onLogout} aria-label="Sign out" title="Sign out"><FiLogOut /></button>}
        {user && <Avatar name={nameOf(user)} picture={user.profilePicture} />}
      </header>
      {status.state === 'error' && <div role="alert" className="bg-red-50 px-4 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{status.msg}</div>}
    </>
  )
}

export function buildNotes(user, data, admin) {
  const out = []
  const classes = admin ? data.classes : myClasses(user, data.classes)
  const students = data.students.filter((s) => classes.some((c) => inClass(s, c)))
  if (admin) {
    const p = data.teachers.filter((t) => !isAdmin(t) && statusOf(t) === 'pending')
    if (p.length) out.push({ id: 'pending', tone: 'amber', title: `${p.length} account request${p.length > 1 ? 's' : ''} waiting`, text: p.map(nameOf).join(', '), page: 'approvals' })
    const un = data.classes.filter((c) => !get(c, 'teacherId'))
    if (un.length) out.push({ id: 'unassigned', tone: 'amber', title: 'Classes without a teacher', text: un.map(nameOf).join(', '), page: 'classes' })
  }
  const low = students.filter((s) => { const p = attPct(s); return p !== null && p < 75 })
  if (low.length) out.push({ id: 'low', tone: 'red', title: `${low.length} student${low.length > 1 ? 's' : ''} below 75% attendance`, text: low.slice(0, 6).map(nameOf).join(', ') })
  const t = today()
  const miss = classes.filter((c) => { const l = data.students.filter((s) => inClass(s, c)); return l.length && l.some((s) => getAtt(s)[t] === undefined) })
  if (miss.length) out.push({ id: 'att', tone: 'amber', title: 'Attendance not taken today', text: miss.map(nameOf).join(', ') })
  if (!out.length) out.push({ id: 'ok', tone: 'green', title: 'You are all caught up', text: 'Nothing needs your attention right now.' })
  return out
}

export function NotificationsPage({ admin, go }) {
  const { data, user } = useData()
  const notes = buildNotes(user, data, admin)
  return (
    <>
      <PageTitle title="Notifications" />
      <div className="space-y-3">
        {notes.map((n) => (
          <Card key={n.id} className="flex items-start gap-3">
            <Badge tone={n.tone}>{n.tone === 'red' ? 'Urgent' : n.tone === 'amber' ? 'To do' : 'Info'}</Badge>
            <div className="flex-1"><div className="font-semibold">{n.title}</div><div className="text-sm text-slate-500">{n.text}</div></div>
            {n.page && admin && <Button variant="soft" onClick={() => go({ page: n.page })}>Open</Button>}
          </Card>
        ))}
      </div>
    </>
  )
}

export function SettingsPage() {
  const { user, logout, changePassword } = useData()
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const [p, setP] = useState({ old: '', next: '', again: '' })
  const [msg, setMsg] = useState({ ok: false, text: '' })
  const toggle = () => { const d = !dark; setDark(d); document.documentElement.classList.toggle('dark', d); localStorage.setItem('nexo.theme', d ? 'dark' : 'light') }
  async function save(e) {
    e.preventDefault()
    if (p.next.length < 8) return setMsg({ ok: false, text: 'Use at least 8 characters for the new password.' })
    if (p.next !== p.again) return setMsg({ ok: false, text: 'The new passwords do not match.' })
    try { await changePassword(p.old, p.next); setP({ old: '', next: '', again: '' }); setMsg({ ok: true, text: 'Password changed.' }) } catch (x) { setMsg({ ok: false, text: x.message }) }
  }
  return (
    <>
      <PageTitle title="Settings" sub={`Signed in as ${nameOf(user)}`} />
      <div className="space-y-4">
        <ProfileEditor />
        <Card className="flex items-center justify-between">
          <div><div className="font-semibold">Appearance</div><div className="text-sm text-slate-500">{dark ? 'Dark' : 'Light'} theme</div></div>
          <Button variant="ghost" onClick={toggle}>{dark ? <FiSun /> : <FiMoon />}{dark ? 'Use light' : 'Use dark'}</Button>
        </Card>
        <Card>
          <form onSubmit={save} className="space-y-3">
            <div className="font-semibold">Change password</div>
            {!(get(user, 'hash')) && <p className="text-sm text-slate-500">This account has no password set in the app yet. Sign out and back in once to set it up.</p>}
            <Field label="Current password" type="password" value={p.old} onChange={(e) => setP({ ...p, old: e.target.value })} />
            <Field label="New password" type="password" value={p.next} onChange={(e) => setP({ ...p, next: e.target.value })} />
            <Field label="Repeat new password" type="password" value={p.again} onChange={(e) => setP({ ...p, again: e.target.value })} />
            {msg.text && <p className={cx('text-sm', msg.ok ? 'text-emerald-700' : 'text-red-600')}>{msg.text}</p>}
            <Button>Update password</Button>
          </form>
        </Card>
        <Button variant="danger" onClick={logout}><FiLogOut /> Sign out</Button>
      </div>
    </>
  )
}

async function optimizeProfilePicture(file) {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.')
  if (file.size > 8 * 1024 * 1024) throw new Error('Choose an image smaller than 8 MB.')
  const imageUrl = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = imageUrl
    await image.decode()
    const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not process this image.')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const picture = canvas.toDataURL('image/jpeg', 0.82)
    if (picture.length > 500000) throw new Error('This image is too detailed. Choose a smaller image.')
    return picture
  } finally {
    URL.revokeObjectURL(imageUrl)
  }
}

export function ProfileEditor() {
  const { data, user, mutate } = useData()
  const [form, setForm] = useState({
    name: nameOf(user),
    username: get(user, 'username') ?? '',
    email: get(user, 'email') ?? '',
    phone: get(user, 'phone') ?? '',
    subject: [].concat(get(user, 'subject') ?? []).join(', '),
    profilePicture: user.profilePicture || '',
  })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  async function choosePicture(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    setNotice('')
    try {
      const profilePicture = await optimizeProfilePicture(file)
      setForm((current) => ({ ...current, profilePicture }))
    } catch (issue) {
      setError(issue.message)
    }
  }

  async function save(event) {
    event.preventDefault()
    const username = form.username.trim()
    const email = form.email.trim().toLowerCase()
    if (!form.name.trim() || !username) {
      setError('Name and username are required.')
      return
    }
    const taken = data.teachers.some((record) =>
      String(idOf(record)) !== String(idOf(user))
      && [get(record, 'username'), get(record, 'email')].filter(Boolean).some((value) =>
        [username, email].filter(Boolean).includes(String(value).trim().toLowerCase()),
      ),
    )
    if (taken) {
      setError('That username or email is already used by another account.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    const saved = await mutate('teachers', (list) => list.map((record) => {
      if (String(idOf(record)) !== String(idOf(user))) return record
      let updated = record
      updated = put(updated, 'name', form.name.trim())
      updated = put(updated, 'username', username)
      updated = put(updated, 'email', email)
      updated = put(updated, 'phone', form.phone.trim())
      updated = put(updated, 'subject', form.subject.split(',').map((item) => item.trim()).filter(Boolean))
      return { ...updated, profilePicture: form.profilePicture }
    }), `Update profile: ${form.name.trim()}`)
    setBusy(false)
    if (!saved) {
      setError('Your profile could not be saved. Check the sync error and try again.')
      return
    }
    setNotice('Profile saved.')
  }

  return (
    <Card>
      <form onSubmit={save} className="space-y-3">
        <div className="mb-2 font-semibold">Profile information</div>
        <div className="flex items-center gap-4">
          <Avatar name={form.name} picture={form.profilePicture} size="h-20 w-20 text-3xl" />
          <div className="space-y-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
              <FiCamera />Choose profile picture
              <input type="file" accept="image/*" className="sr-only" onChange={choosePicture} />
            </label>
            {form.profilePicture && <Button type="button" variant="ghost" onClick={() => setForm((current) => ({ ...current, profilePicture: '' }))}><FiX />Remove picture</Button>}
            <p className="text-xs text-slate-500">Images are resized before saving.</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Full name" value={form.name} onChange={set('name')} maxLength={100} required />
          <Field label="Username" value={form.username} onChange={set('username')} maxLength={50} required />
          <Field label="Email" type="email" value={form.email} onChange={set('email')} maxLength={254} />
          <Field label="Phone" type="tel" value={form.phone} onChange={set('phone')} maxLength={40} />
          <div className="sm:col-span-2"><Field label="Subject(s), comma separated" value={form.subject} onChange={set('subject')} maxLength={200} /></div>
        </div>
        <p className="text-xs text-slate-500">Role, account status, assigned classes, and student records cannot be changed here.</p>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
        <Button disabled={busy}>{busy ? 'Saving...' : 'Save profile'}</Button>
      </form>
    </Card>
  )
}

export function StudentList({ students, onOpen, classes, rounds = [] }) {
  const [q, setQ] = useState('')
  const [round, setRound] = useState(() => latestRound(rounds))
  const selectedRound = !round || rounds.includes(round) ? round : latestRound(rounds)
  const l = students.filter((s) => (!selectedRound || s.round === selectedRound) && `${nameOf(s)} ${get(s, 'classId') ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <div className="relative mb-3"><FiSearch className="absolute left-3 top-3.5 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or class" className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-600 dark:border-slate-700 dark:bg-slate-900" /></div>
      <SelectField className="mb-3" label="Filter by round" value={selectedRound} onChange={(e) => setRound(e.target.value)}>
        <option value="">All rounds</option>{rounds.map((item) => <option key={item} value={item}>{item}</option>)}
      </SelectField>
      {!l.length ? <Empty text="No students to show." /> : (
        <div className="space-y-2">
          {l.map((s) => { const p = attPct(s), a = avgMark(s), c = classes.find((k) => inClass(s, k)), feePaid = s.feeStatus === 'paid'; return (
            <button key={idOf(s)} onClick={() => onOpen(s)} className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left hover:border-emerald-600 dark:border-slate-800 dark:bg-slate-900">
              <Avatar name={nameOf(s)} />
              <div className="min-w-0 flex-1"><div className="truncate font-semibold">{nameOf(s)}</div><div className="text-xs text-slate-500">{c ? nameOf(c) : 'No class'}{get(s, 'roll') ? `, roll ${get(s, 'roll')}` : ''}{s.round ? `, ${s.round}` : ''}{a !== null ? `, avg ${a}` : ''}</div></div>
              <Badge tone={feePaid ? 'green' : 'red'}>{feePaid ? 'Paid' : 'Not paid'}</Badge>
              {p !== null && <Badge tone={p < 75 ? 'red' : 'green'}>{p}%</Badge>}<FiChevronRight className="text-slate-400" />
            </button>) })}
        </div>)}
    </>
  )
}

export function StudentPanel({ student, admin, onClose }) {
  const { data, mutate } = useData()
  const id = student ? idOf(student) : null
  const live = student ? data.students.find((s) => idOf(s) === id) || student : null
  const [f, setF] = useState({ name: student ? nameOf(student) : '', roll: student ? get(student, 'roll') ?? '' : nextStudentRoll(data.students), classId: '', guardian: student ? get(student, 'guardian') ?? '' : '', fatherName: student ? get(student, 'fatherName') ?? '' : '', phone: student ? get(student, 'phone') ?? '' : '', feeStatus: student?.feeStatus === 'paid' ? 'paid' : 'not paid' })
  const [round, setRound] = useState(student?.round ?? latestRound(data.rounds))
  const selectedRound = !round || data.rounds.includes(round) ? round : latestRound(data.rounds)
  const cur = student ? data.classes.find((c) => inClass(student, c)) : null
  const [cls, setCls] = useState(cur ? String(idOf(cur, 'classes')) : '')
  const [newPastLevel, setNewPastLevel] = useState('')
  const [newScoreRound, setNewScoreRound] = useState('')
  const [roundError, setRoundError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const att = live ? getAtt(live) : {}
  const pastLevels = Array.isArray(live?.pastEnglishLevels) ? live.pastEnglishLevels : []
  const englishLevels = [...new Set([...(data.levels || []).map(levelName), live?.englishLevel, ...pastLevels].filter(Boolean))]
  const currentLevel = live ? currentStudentLevel(live, data.classes) : ''
  const currentFee = levelFee(data.levels, currentLevel)

  function saveInfo() {
    if (!f.name.trim()) return
    const klass = data.classes.find((c) => String(idOf(c, 'classes')) === cls)
    const apply = (s, roll = f.roll) => {
      let r = s
      for (const k of ['name', 'roll', 'guardian', 'fatherName', 'phone']) r = put(r, k, k === 'roll' ? roll : f[k])
      const previousClassId = String(get(s, 'classId') ?? '')
      const nextClassRef = klass ? classRef(klass, data.students, data.classes) : ''
      const history = Array.isArray(s.classHistory) ? s.classHistory : []
      const assignmentChanged = String(nextClassRef) !== previousClassId
      const nextHistory = klass && (assignmentChanged || !history.length)
        ? [...history, { classId: String(idOf(klass, 'classes')), className: nameOf(klass), assignedAt: new Date().toISOString() }]
        : history
      return { ...put(r, 'classId', nextClassRef), round: selectedRound, feeStatus: f.feeStatus, classHistory: nextHistory }
    }
    mutate('students', (l) => (student ? l.map((s) => (idOf(s) === id ? apply(s) : s)) : [...l, apply({ id: 'stu' + Date.now().toString(36), marks: {}, attendance: {}, scores: {} }, nextStudentRoll(l))]), `${student ? 'Update' : 'Add'} student: ${f.name}`)
    onClose()
  }
  const updatePastLevels = (levels) => {
    if (!student) return
    mutate('students', (l) => l.map((s) => (idOf(s) === id ? { ...s, pastEnglishLevels: levels } : s)), `English level history: ${nameOf(student)}`)
  }
  const addScoreRound = () => {
    const value = newScoreRound.trim()
    if (!value) return
    if (data.rounds.some((item) => item.toLowerCase() === value.toLowerCase())) {
      setRoundError('That score round already exists.')
      return
    }
    setRoundError('')
    mutate('rounds', (list) => [...list, value], `Add score round: ${value}`)
    setNewScoreRound('')
  }
  const del = () => { mutate('students', (l) => l.filter((s) => idOf(s) !== id), `Remove student: ${nameOf(student)}`); onClose() }
  const days = Object.entries(att).sort().reverse().slice(0, 10)
  const p = live ? attPct(live) : null

  return (
    <Modal title={student ? nameOf(student) : 'Add student'} onClose={onClose} wide>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Full name" value={f.name} onChange={set('name')} readOnly={!admin} />
          <Field label="Father name" value={f.fatherName} onChange={set('fatherName')} readOnly={!admin} />
          <SelectField label="Class" value={cls} onChange={(e) => setCls(e.target.value)} disabled={!admin}>
            <option value="">No class</option>{data.classes.map((c) => <option key={idOf(c, 'classes')} value={idOf(c, 'classes')}>{nameOf(c)}</option>)}
          </SelectField>
          <Field label="Roll no." value={student ? f.roll : nextStudentRoll(data.students)} onChange={set('roll')} readOnly={!admin || !student} />
          <Field label="Phone number" type="tel" value={f.phone} onChange={set('phone')} readOnly={!admin} />
          <SelectField label="Fee status" value={f.feeStatus} onChange={set('feeStatus')} disabled={!admin}>
            <option value="not paid">Not paid</option><option value="paid">Paid</option>
          </SelectField>
          <SelectField label="Round" value={selectedRound} onChange={(e) => setRound(e.target.value)} disabled={!admin}>
            <option value="">No round</option>{data.rounds.map((item) => <option key={item} value={item}>{item}</option>)}
          </SelectField>
        </div>
        {student && <>
          {admin && <div className="flex items-end gap-2">
            <Field label="Add score round" value={newScoreRound} onChange={(e) => { setNewScoreRound(e.target.value); setRoundError('') }} placeholder="e.g. Final exam" />
            <Button type="button" variant="soft" disabled={!newScoreRound.trim()} onClick={addScoreRound}>Add round</Button>
          </div>}
          {roundError && <p role="alert" className="text-sm text-red-600">{roundError}</p>}
          <div className="pt-2 text-sm font-bold">Level history</div>
          <Field label="Current level (latest assigned class)" value={currentLevel || 'Not assigned'} readOnly />
          <Field label="Fee for this level" value={`${new Intl.NumberFormat().format(currentFee)} AFN`} readOnly />
          <div className="space-y-2">
            <div className="text-sm font-semibold">Past levels</div>
            {admin && pastLevels.map((level, index) => (
              <div key={`${index}-${level}`} className="flex items-end gap-2">
                <SelectField label={`Past level ${index + 1}`} value={level} onChange={(e) => updatePastLevels(pastLevels.map((item, i) => i === index ? e.target.value : item))}>
                  {englishLevels.map((option) => <option key={option} value={option}>{option}</option>)}
                </SelectField>
                <Button type="button" variant="danger" onClick={() => updatePastLevels(pastLevels.filter((_, i) => i !== index))}>Remove</Button>
              </div>
            ))}
            {!pastLevels.length && <p className="text-sm text-slate-500">No past levels recorded.</p>}
            {admin && <div className="flex items-end gap-2">
              <SelectField label="Add a past level" value={newPastLevel} onChange={(e) => setNewPastLevel(e.target.value)}>
                <option value="">Select a level</option>{englishLevels.map((level) => <option key={level} value={level}>{level}</option>)}
              </SelectField>
              <Button type="button" variant="soft" disabled={!newPastLevel} onClick={() => { updatePastLevels([...pastLevels, newPastLevel]); setNewPastLevel('') }}>Add level</Button>
            </div>}
          </div>
          <div className="pt-2 text-sm font-bold">Attendance {p === null ? '' : `(${p}% over ${Object.keys(att).length} days)`}</div>
          {days.length ? <div className="flex flex-wrap gap-2">{days.map(([d, v]) => <Badge key={d} tone={v ? 'green' : 'red'}>{d.slice(5)} {v ? 'P' : 'A'}</Badge>)}</div> : <p className="text-sm text-slate-500">No attendance recorded yet.</p>}
        </>}
        {!admin && <p className="text-sm text-slate-500">Only an admin can change student details.</p>}
        <div className="flex gap-2 pt-2">
          {admin && student && <Button variant="danger" onClick={del}><FiTrash2 />Remove</Button>}
          <Button variant="ghost" className="ml-auto" onClick={onClose}>{admin ? 'Cancel' : 'Close'}</Button>
          {admin && <Button onClick={saveInfo}>Save changes</Button>}
        </div>
      </div>
    </Modal>
  )
}

export function ClassView({ id, admin }) {
  const { data, mutate, user } = useData()
  const c = data.classes.find((x) => String(idOf(x, 'classes')) === String(id))
  const [tab, setTab] = useState('attendance'), [date, setDate] = useState(today()), [subject, setSubject] = useState(firstSubject(user)), [open, setOpen] = useState(null)
  const [resultRound, setResultRound] = useState(c?.round || latestRound(data.rounds))
  const selectedResultRound = !resultRound || data.rounds.includes(resultRound) ? resultRound : latestRound(data.rounds)
  const [printError, setPrintError] = useState('')
  if (!c) return <Empty text="This class no longer exists." />
  const list = data.students.filter((s) => inClass(s, c))
  const allSubjects = [...new Set([...SUBJECTS, ...data.students.flatMap((s) => Object.keys(getMarks(s)))])]
  const printResult = () => {
    const ok = printTable(
      `${nameOf(c)} — ${selectedResultRound || 'Results'}`,
      `Student results · ${selectedResultRound || 'No round selected'} · ${new Date().toLocaleDateString()}`,
      ['Roll no.', 'Student', 'Father name', 'Score'],
      list.map((student) => [get(student, 'roll') || '', nameOf(student), get(student, 'fatherName') || '', student.scores?.[selectedResultRound] ?? 'Not recorded']),
    )
    setPrintError(ok ? '' : 'Allow pop-ups to print or save this report as PDF.')
  }
  const printAttendance = () => {
    const attendance = list.map((student) => {
      const state = getAtt(student)[date]
      return [get(student, 'roll') || '', nameOf(student), get(student, 'fatherName') || '', state === true ? 'Present' : state === false ? 'Absent' : 'Not recorded']
    })
    const ok = printTable(`${nameOf(c)} — Attendance`, `Attendance sheet · ${date}`, ['Roll no.', 'Student', 'Father name', 'Status'], attendance)
    setPrintError(ok ? '' : 'Allow pop-ups to print or save the attendance sheet as PDF.')
  }
  const mark = (ids, present) => mutate('students', (l) => l.map((s) => (ids.includes(idOf(s)) ? setAtt(s, { ...getAtt(s), [date]: present }) : s)), `Attendance ${date}: ${nameOf(c)}`)
  const setMark = (s, v) => {
    const n = Math.max(0, Math.min(100, parseFloat(v)))
    if (isNaN(n)) return
    mutate('students', (l) => l.map((x) => (idOf(x) === idOf(s) ? setMarks(x, { ...getMarks(x), [subject]: n }) : x)), `Marks ${subject}: ${nameOf(s)}`)
  }
  const setRoundScore = (s, value) => {
    if (!selectedResultRound) return
    const scores = { ...(s.scores || {}) }
    if (value === '') delete scores[selectedResultRound]
    else {
      const score = Number(value)
      if (!Number.isFinite(score) || score < 0 || score > 100) return
      scores[selectedResultRound] = score
    }
    mutate('students', (students) => students.map((student) => (idOf(student) === idOf(s) ? { ...student, scores } : student)), `Score ${selectedResultRound}: ${nameOf(s)}`)
  }
  const tb = (k, l) => <button onClick={() => setTab(k)} className={cx('flex-1 rounded-lg py-2 text-sm font-semibold', tab === k ? 'bg-white shadow dark:bg-slate-700' : 'text-slate-500')}>{l}</button>
  return (
    <>
      <PageTitle title={nameOf(c)} sub={[`${list.length} student${list.length === 1 ? '' : 's'}`, c.time, c.round].filter(Boolean).join(' · ')}>
        <div className="flex flex-wrap gap-2">
          <SelectField label="Result round" value={selectedResultRound} onChange={(e) => setResultRound(e.target.value)}>
            <option value="">Select a round</option>{data.rounds.map((item) => <option key={item} value={item}>{item}</option>)}
          </SelectField>
          <Button type="button" variant="soft" disabled={!selectedResultRound} onClick={printResult}>Print result / PDF</Button>
          <Button type="button" variant="ghost" onClick={printAttendance}>Print attendance</Button>
        </div>
      </PageTitle>
      {printError && <p role="alert" className="mb-3 text-sm text-red-600">{printError}</p>}
      <div className="mb-4 flex gap-1 rounded-xl bg-slate-200 p-1 dark:bg-slate-800">{tb('attendance', 'Attendance')}{tb('marks', 'Marks')}{tb('students', 'Students')}</div>
      {!list.length ? <Empty text="No students are in this class yet." /> : tab === 'attendance' ? (
        <>
          <div className="mb-3 flex items-end gap-3"><div className="flex-1"><Field label="Date" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value || today())} /></div>
            <Button variant="soft" onClick={() => mark(list.map(idOf), true)}>All present</Button></div>
          <div className="space-y-2">{list.map((s) => { const v = getAtt(s)[date]; return (
            <Card key={idOf(s)} className="flex items-center gap-3 !p-3"><Avatar name={nameOf(s)} /><div className="flex-1 truncate font-semibold">{nameOf(s)}</div>
              <button onClick={() => mark([idOf(s)], true)} className={cx('rounded-lg border px-3 py-2 text-sm font-semibold', v === true ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-300 dark:border-slate-700')}>Present</button>
              <button onClick={() => mark([idOf(s)], false)} className={cx('rounded-lg border px-3 py-2 text-sm font-semibold', v === false ? 'border-red-600 bg-red-600 text-white' : 'border-slate-300 dark:border-slate-700')}>Absent</button></Card>) })}</div>
        </>
      ) : tab === 'marks' ? (
        <>
          <div className="mb-3 text-sm font-semibold">Round scores {selectedResultRound ? `· ${selectedResultRound}` : ''}</div>
          {!selectedResultRound ? <p className="mb-4 text-sm text-slate-500">Select a result round above to enter scores.</p> : (
            <div className="mb-5 space-y-2">{list.map((s) => (
              <Card key={`${idOf(s)}-${selectedResultRound}`} className="flex items-center gap-3 !p-3"><Avatar name={nameOf(s)} /><div className="flex-1 truncate font-semibold">{nameOf(s)}</div>
                <input type="number" min="0" max="100" defaultValue={s.scores?.[selectedResultRound] ?? ''} onBlur={(e) => setRoundScore(s, e.target.value)} aria-label={`${selectedResultRound} score for ${nameOf(s)}`} className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-right text-sm dark:border-slate-700 dark:bg-slate-900" /></Card>
            ))}</div>
          )}
          <label className="mb-3 block text-sm"><span className="mb-1 block font-medium text-slate-600 dark:text-slate-300">Subject</span>
            <input list="subs" value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900" />
            <datalist id="subs">{allSubjects.map((s) => <option key={s} value={s} />)}</datalist></label>
          <div className="space-y-2">{list.map((s) => (
            <Card key={idOf(s) + subject} className="flex items-center gap-3 !p-3"><Avatar name={nameOf(s)} /><div className="flex-1 truncate font-semibold">{nameOf(s)}</div>
              <input type="number" min="0" max="100" defaultValue={getMarks(s)[subject] ?? ''} onBlur={(e) => e.target.value !== '' && setMark(s, e.target.value)} aria-label={`${subject} mark for ${nameOf(s)}`} className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-right text-sm dark:border-slate-700 dark:bg-slate-900" /></Card>))}</div>
        </>
      ) : <StudentList students={list} classes={data.classes} rounds={data.rounds} onOpen={setOpen} />}
      {open && <StudentPanel student={open} admin={admin} onClose={() => setOpen(null)} />}
    </>
  )
}
