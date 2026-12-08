import { useState } from 'react'
import { FiGrid, FiUserCheck, FiUsers, FiUser, FiBookOpen, FiSettings, FiPlus, FiCheck, FiX, FiBell, FiLogOut, FiLayers, FiDollarSign, FiRefreshCw, FiFileText, FiMessageCircle, FiMessageSquare, FiChevronLeft, FiChevronRight, FiArrowUpRight, FiActivity, FiAlertTriangle } from 'react-icons/fi'
import { useData } from '../lib/store'
import { Avatar, Badge, Button, Card, Empty, Field, Modal, PageTitle, SelectField, cx } from '../components/ui'
import { attPct, get, idOf, inClass, isAdmin, nameOf, put, statusOf } from '../lib/model'
import DataTools from './DataTools'
import { AdminFinance } from './Finance'
import Reports from './Reports'
import { ClassView, NotificationsPage, SettingsPage, StudentList, StudentPanel, TopBar, buildNotes, useNav } from './Shared'
import { AdminMessages } from './Messages'
import ChatRoom from './Chat'

const tone = { approved: 'green', pending: 'amber', rejected: 'red' }

export default function AdminApp() {
  const { data, user, mutate, logout } = useData()
  const nav = useNav({ page: 'dashboard' })
  const [panel, setPanel] = useState(undefined) // undefined closed, null = new student
  const [editT, setEditT] = useState(null)
  const [editC, setEditC] = useState(undefined)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const { route } = nav
  const teachers = data.teachers.filter((t) => !isAdmin(t))
  const pending = teachers.filter((t) => statusOf(t) === 'pending')
  const approved = teachers.filter((t) => statusOf(t) === 'approved')
  const count = buildNotes(user, data, true).filter((n) => n.id !== 'ok').length
  const decide = (t, s) => mutate('teachers', (l) => l.map((x) => (idOf(x) === idOf(t) ? put(x, 'status', s) : x)), `${s === 'approved' ? 'Approve' : 'Decline'} teacher: ${nameOf(t)}`)
  const teacherName = (c) => { const r = String(get(c, 'teacherId') ?? ''); const t = data.teachers.find((x) => String(idOf(x)) === r || String(get(x, 'username')) === r); return t ? nameOf(t) : 'Unassigned' }

  const items = [['dashboard', 'Dashboard', FiGrid], ['approvals', 'Approvals', FiUserCheck], ['teachers', 'Teachers', FiUsers], ['students', 'Students', FiUser], ['classes', 'Classes', FiBookOpen], ['levels', 'Levels', FiLayers], ['rounds', 'Rounds', FiRefreshCw], ['reports', 'Reports', FiFileText], ['finance', 'Finance', FiDollarSign], ['messages', 'Messages', FiMessageCircle], ['chat', 'Staff chat', FiMessageSquare], ['settings', 'Settings', FiSettings]]
  const active = route.page === 'class' ? 'classes' : route.page
  const titles = Object.fromEntries(items.map(([k, l]) => [k, l])); titles.class = 'Class'; titles.notifications = 'Notifications'

  const Approvals = ({ short }) => (
    !pending.length ? <Empty text="No account requests are waiting." /> : (
      <div className="space-y-3">{(short ? pending.slice(0, 4) : pending).map((t) => (
        <Card key={idOf(t)} className="flex flex-wrap items-center gap-3"><Avatar name={nameOf(t)} picture={t.profilePicture} />
          <div className="min-w-0 flex-1"><div className="font-semibold">{nameOf(t)}</div><div className="truncate text-xs text-slate-500">{[get(t, 'subject'), get(t, 'email'), get(t, 'phone')].filter(Boolean).join(', ') || 'No details given'}</div></div>
          <Button onClick={() => decide(t, 'approved')}><FiCheck />Approve</Button><Button variant="danger" onClick={() => decide(t, 'rejected')}><FiX />Decline</Button></Card>))}</div>)
  )

  const page = () => {
    switch (route.page) {
      case 'approvals': return <><PageTitle title="Account approvals" sub="Teachers can sign in only after you approve them." /><Approvals /></>
      case 'teachers': return (<>
        <PageTitle title="Teachers" sub={`${approved.length} approved`} />
        {!teachers.length ? <Empty text="No teacher accounts yet." /> : <div className="space-y-2">{teachers.map((t) => (
          <button key={idOf(t)} onClick={() => setEditT(t)} className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left hover:border-emerald-600 dark:border-slate-800 dark:bg-slate-900">
            <Avatar name={nameOf(t)} picture={t.profilePicture} /><div className="flex-1"><div className="font-semibold">{nameOf(t)}</div><div className="text-xs text-slate-500">{[].concat(get(t, 'subject') ?? []).join(', ') || 'No subject'}, {data.classes.filter((c) => String(get(c, 'teacherId')) === String(idOf(t))).map(nameOf).join(', ') || 'no classes'}</div></div>
            <Badge tone={tone[statusOf(t)] || 'slate'}>{statusOf(t)}</Badge></button>))}</div>}
      </>)
      case 'students': return (<>
        <PageTitle title="Students" sub={`${data.students.length} enrolled`}><Button onClick={() => setPanel(null)}><FiPlus />Add student</Button></PageTitle>
        <StudentList students={data.students} classes={data.classes} rounds={data.rounds} onOpen={setPanel} />
      </>)
      case 'classes': return (<>
        <PageTitle title="Classes" sub="Assign each class to a teacher."><Button onClick={() => setEditC(null)}><FiPlus />Add class</Button></PageTitle>
        {!data.classes.length ? <Empty text="No classes yet." /> : <div className="grid gap-3 sm:grid-cols-2">{data.classes.map((c) => (
          <Card key={idOf(c, 'classes')}><div className="flex items-center justify-between"><span className="text-lg font-bold">{nameOf(c)}</span><Badge>{data.students.filter((s) => inClass(s, c)).length} students</Badge></div>
            <div className="mt-1 text-sm text-slate-500">{[c.time, c.round].filter(Boolean).join(' · ') || 'No time or round set'} · Teacher: {teacherName(c)}</div>
            <div className="mt-3 flex gap-2"><Button variant="soft" onClick={() => nav.go({ page: 'class', id: idOf(c, 'classes') })}>Open</Button><Button variant="ghost" onClick={() => setEditC(c)}>Edit</Button></div></Card>))}</div>}
      </>)
      case 'levels': return <LevelManager levels={data.levels} mutate={mutate} />
      case 'rounds': return <RoundManager rounds={data.rounds} mutate={mutate} />
      case 'reports': return <Reports />
      case 'finance': return <AdminFinance />
      case 'messages': return <AdminMessages />
      case 'chat': return <ChatRoom />
      case 'class': return <ClassView id={route.id} admin />
      case 'notifications': return <NotificationsPage admin go={nav.tab} />
      case 'settings': return <><SettingsPage /><div className="mt-4"><DataTools /></div></>
      default: {
        const low = data.students.filter((s) => { const p = attPct(s); return p !== null && p < 75 })
        const attendanceValues = data.students.map(attPct).filter((value) => value !== null)
        const avgAttendance = attendanceValues.length
          ? Math.round(attendanceValues.reduce((total, value) => total + value, 0) / attendanceValues.length)
          : null
        const unassignedClasses = data.classes.filter((c) => !get(c, 'teacherId')).length
        const stats = [
          { icon: FiUser, label: 'Students enrolled', value: data.students.length, detail: 'Student records', tone: 'cyan' },
          { icon: FiUsers, label: 'Active teachers', value: approved.length, detail: 'Approved accounts', tone: 'violet' },
          { icon: FiBookOpen, label: 'Classes', value: data.classes.length, detail: `${unassignedClasses} without a teacher`, tone: 'blue' },
          { icon: FiUserCheck, label: 'Pending approvals', value: pending.length, detail: pending.length ? 'Ready for review' : 'You’re all caught up', tone: 'amber' },
        ]
        return (<>
          <section className="relative mb-6 overflow-hidden rounded-3xl border border-cyan-300/20 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-5 text-white shadow-[0_18px_50px_-28px_rgba(34,211,238,0.65)] sm:p-8">
            <div className="pointer-events-none absolute inset-0 opacity-60" style={{ backgroundImage: 'radial-gradient(rgba(103,232,249,.16) 1px, transparent 1px)', backgroundSize: '22px 22px' }} />
            <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
            <div className="relative grid items-center gap-8 md:grid-cols-[1fr_auto]">
              <div>
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-cyan-100">
                  <FiActivity className="text-cyan-300" /> NEXO ADMIN OVERVIEW
                </div>
                <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Welcome back, {nameOf(user)}</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">A clear view of your school, people, and the items that need your attention.</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <button onClick={() => nav.tab({ page: 'approvals' })} className="inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-950/30 transition hover:bg-cyan-200">
                    Review approvals <FiArrowUpRight />
                    {pending.length > 0 && <span className="rounded-full bg-slate-950/10 px-2 py-0.5 text-xs">{pending.length}</span>}
                  </button>
                  <button onClick={() => nav.tab({ page: 'reports' })} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-cyan-200/50 hover:bg-white/10">
                    View reports <FiArrowUpRight />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm sm:p-5">
                <div
                  role="img"
                  aria-label={avgAttendance === null ? 'No attendance data yet' : `Average attendance ${avgAttendance}%`}
                  className="grid h-24 w-24 shrink-0 place-items-center rounded-full p-[7px] shadow-[0_0_28px_-10px_rgba(34,211,238,0.7)]"
                  style={{ background: `conic-gradient(#22d3ee 0deg ${((avgAttendance || 0) * 3.6)}deg, rgba(148,163,184,.2) ${((avgAttendance || 0) * 3.6)}deg 360deg)` }}
                >
                  <div className="grid h-full w-full place-items-center rounded-full bg-slate-950 text-center">
                    <div><div className="text-2xl font-extrabold text-white">{avgAttendance === null ? '—' : `${avgAttendance}%`}</div><div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Average</div></div>
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">Attendance health</div>
                  <div className="mt-1 text-xs leading-5 text-slate-400">Based on {attendanceValues.length} student record{attendanceValues.length === 1 ? '' : 's'} with attendance data.</div>
                  <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-200"><span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(103,232,249,0.9)]" />Live school snapshot</div>
                </div>
              </div>
            </div>
          </section>

          <section aria-label="School statistics" className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map(({ icon: I, label, value, detail, tone: color }) => {
              const iconTone = {
                cyan: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200',
                violet: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200',
                blue: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200',
                amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
              }[color]
              return (
                <Card key={label} className="relative overflow-hidden !p-4 sm:!p-5">
                  <div className="absolute -right-7 -top-8 h-24 w-24 rounded-full bg-cyan-400/[0.06]" />
                  <div className="relative flex items-start justify-between gap-3">
                    <div className="min-w-0"><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div><div className="mt-2 text-3xl font-extrabold tracking-tight">{value}</div><div className="mt-1 truncate text-xs text-slate-500">{detail}</div></div>
                    <span className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-xl', iconTone)}><I /></span>
                  </div>
                </Card>
              )
            })}
          </section>

          <div className="grid gap-5 xl:grid-cols-[1.15fr_1fr]">
            <Card className="overflow-hidden !p-0">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-100 text-lg text-violet-800 dark:bg-violet-950 dark:text-violet-200"><FiUserCheck /></span>
                  <div><h3 className="font-bold">Waiting for approval</h3><p className="mt-0.5 text-xs text-slate-500">{pending.length ? `${pending.length} teacher request${pending.length === 1 ? '' : 's'} need a review` : 'No requests waiting right now'}</p></div>
                </div>
                <button onClick={() => nav.tab({ page: 'approvals' })} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-cyan-700 transition hover:text-cyan-900 dark:text-cyan-300">View all <FiChevronRight /></button>
              </div>
              <div className="p-4 sm:p-5"><Approvals short /></div>
            </Card>

            <Card className="overflow-hidden !p-0">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-lg text-amber-800 dark:bg-amber-950 dark:text-amber-200"><FiAlertTriangle /></span>
                  <div><h3 className="font-bold">Attendance watch</h3><p className="mt-0.5 text-xs text-slate-500">Students below the 75% threshold</p></div>
                </div>
                <Badge tone={low.length ? 'red' : 'green'}>{low.length} at risk</Badge>
              </div>
              {!low.length ? <Empty text="Nobody is below 75% right now." /> : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {low.slice(0, 5).map((student) => {
                    const percentage = attPct(student) || 0
                    return (
                      <button key={idOf(student)} onClick={() => setPanel(student)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/50 sm:px-5">
                        <Avatar name={nameOf(student)} picture={student.profilePicture} size="h-9 w-9" />
                        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{nameOf(student)}</span><span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><span className="block h-full rounded-full bg-amber-500" style={{ width: `${percentage}%` }} /></span></span>
                        <Badge tone="red">{percentage}%</Badge>
                      </button>
                    )
                  })}
                </div>
              )}
              {low.length > 5 && <button onClick={() => nav.tab({ page: 'students' })} className="w-full border-t border-slate-100 px-5 py-3 text-left text-sm font-semibold text-cyan-700 hover:bg-slate-50 dark:border-slate-800 dark:text-cyan-300 dark:hover:bg-slate-800/50">See all {low.length} students <FiArrowUpRight className="inline" /></button>}
            </Card>
          </div>
        </>)
      }
    }
  }
  return (
    <div className="admin-neon h-[100dvh] overflow-hidden md:flex">
      <aside className={cx('sticky top-0 hidden h-full shrink-0 flex-col overflow-hidden border-r border-cyan-400/20 bg-slate-950 p-4 text-cyan-50 shadow-[8px_0_32px_-18px_rgba(34,211,238,0.65)] transition-[width] duration-200 md:flex', sidebarCollapsed ? 'w-20' : 'w-64')}>
        <div className={cx('mb-4 flex shrink-0 items-center gap-2 rounded-xl border border-cyan-300/15 bg-slate-900/80 p-2 shadow-[0_0_18px_-8px_rgba(34,211,238,0.55)]', sidebarCollapsed && 'flex-col')}>
          <Avatar name={nameOf(user)} picture={user.profilePicture} size={sidebarCollapsed ? 'h-11 w-11 text-lg ring-2 ring-cyan-300/50 shadow-[0_0_14px_-3px_rgba(34,211,238,0.8)]' : 'h-12 w-12 text-lg ring-2 ring-cyan-300/50 shadow-[0_0_14px_-3px_rgba(34,211,238,0.8)]'} />
          {!sidebarCollapsed && <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold text-white">{nameOf(user)}</div><div className="text-xs font-medium text-cyan-300">Administrator</div></div>}
          <button type="button" onClick={() => setSidebarCollapsed((value) => !value)} aria-label={sidebarCollapsed ? 'Show sidebar titles' : 'Hide sidebar titles'} aria-expanded={!sidebarCollapsed} title={sidebarCollapsed ? 'Show titles' : 'Hide titles'} className="shrink-0 rounded-md p-1.5 text-cyan-200 transition hover:bg-cyan-300/10 hover:text-white">
            {sidebarCollapsed ? <FiChevronRight /> : <FiChevronLeft />}
          </button>
        </div>
        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain pr-1 [scrollbar-color:rgba(34,211,238,0.35)_transparent] [scrollbar-width:thin]">{items.map(([k, l, I]) => (
          <button key={k} title={sidebarCollapsed ? l : undefined} aria-label={l} onClick={() => nav.tab({ page: k })} className={cx('group flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-sm font-semibold transition duration-200', sidebarCollapsed && 'justify-center px-2', active === k ? 'border-cyan-300/40 bg-cyan-400/15 text-white shadow-[0_0_18px_-5px_rgba(34,211,238,0.8)]' : 'border-transparent text-slate-300 hover:border-cyan-300/20 hover:bg-cyan-400/10 hover:text-cyan-100')}><I className={cx('shrink-0 transition-colors', active === k ? 'text-cyan-300 drop-shadow-[0_0_6px_rgba(103,232,249,0.9)]' : 'text-slate-400 group-hover:text-cyan-300')} />{!sidebarCollapsed && <span className="flex-1 text-left">{l}</span>}{k === 'approvals' && pending.length > 0 && <span className={cx('rounded-full bg-amber-300 px-2 text-xs font-bold text-slate-950 shadow-[0_0_12px_-3px_rgba(252,211,77,0.9)]', !sidebarCollapsed && 'ml-auto')}>{pending.length}</span>}</button>))}</nav>
        <div className="mt-3 shrink-0 border-t border-cyan-300/15 pt-3">
          <button onClick={logout} title={sidebarCollapsed ? 'Sign out' : undefined} aria-label="Sign out" className={cx('group flex w-full items-center gap-3 rounded-lg border border-rose-400/35 bg-rose-500/10 px-3 py-3 text-sm font-bold text-rose-100 shadow-[0_0_16px_-10px_rgba(251,113,133,0.9)] transition hover:border-rose-300/70 hover:bg-rose-500/20 hover:text-white hover:shadow-[0_0_20px_-8px_rgba(251,113,133,0.9)]', sidebarCollapsed && 'justify-center px-2')}><FiLogOut className="shrink-0 text-rose-300 transition-colors group-hover:text-white" />{!sidebarCollapsed && <span>Sign out</span>}</button>
        </div>
      </aside>
      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar title={titles[route.page]} nav={nav} count={count} onBell={() => nav.go({ page: 'notifications' })} onChat={() => nav.go({ page: 'chat' })} onSettings={() => nav.go({ page: 'settings' })} user={user} />
        <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 bg-white px-2 py-1.5 md:hidden dark:border-slate-800 dark:bg-slate-900">{items.map(([k, l]) => (
          <button key={k} onClick={() => nav.tab({ page: k })} className={cx('whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold', active === k ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100' : 'text-slate-500')}>{l}{k === 'approvals' && pending.length ? ` (${pending.length})` : ''}</button>))}</div>
        <main className={cx('mx-auto w-full max-w-5xl min-h-0 flex-1 p-4 md:p-8', route.page === 'chat' ? 'flex flex-col overflow-hidden' : 'overflow-y-auto overscroll-contain')}>{page()}</main>
      </div>
      {panel !== undefined && <StudentPanel student={panel} admin onClose={() => setPanel(undefined)} />}
      {editT && <TeacherModal t={editT} onClose={() => setEditT(null)} />}
      {editC !== undefined && <ClassModal c={editC} teachers={approved} onClose={() => setEditC(undefined)} />}
    </div>
  )
}

function LevelManager({ levels, mutate }) {
  const [newLevel, setNewLevel] = useState('')
  const [newFee, setNewFee] = useState('0')
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState('')
  const add = (e) => {
    e.preventDefault()
    const value = newLevel.trim()
    if (!value) return
    if (!Number.isFinite(Number(newFee)) || Number(newFee) < 0) return setError('Enter a valid fee of zero or more.')
    if (levels.some((level) => String(level.name).toLowerCase() === value.toLowerCase())) return setError('That level already exists.')
    setError('')
    mutate('levels', (list) => [...list, { name: value, fee: Number(newFee) || 0 }], `Add English level: ${value}`)
    setNewLevel('')
    setNewFee('0')
  }
  const save = (e) => {
    e.preventDefault()
    const value = editing.value.trim()
    if (!value) return setError('Level name cannot be empty.')
    if (!Number.isFinite(Number(editing.fee)) || Number(editing.fee) < 0) return setError('Enter a valid fee of zero or more.')
    if (levels.some((level) => String(level.name).toLowerCase() === value.toLowerCase() && level.name !== editing.original)) return setError('That level already exists.')
    setError('')
    mutate('levels', (list) => list.map((level) => level.name === editing.original ? { name: value, fee: Number(editing.fee) } : level), `Update English level: ${editing.original}`)
    setEditing(null)
  }
  const remove = (level) => {
    if (!window.confirm(`Remove "${level.name}" from the available English levels? Existing student records will keep this value.`)) return
    mutate('levels', (list) => list.filter((item) => item.name !== level.name), `Remove English level: ${level.name}`)
  }
  return (
    <>
      <PageTitle title="English levels" sub="Manage student level choices and their fees in AFN. Existing student records keep their saved values when a level is renamed or removed." />
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      <form onSubmit={add} className="mb-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <Field label="Add a level" value={newLevel} onChange={(e) => setNewLevel(e.target.value)} placeholder="e.g. Beginner" />
        <Field label="Fee (AFN)" type="number" min="0" step="any" value={newFee} onChange={(e) => setNewFee(e.target.value)} />
        <Button className="self-end" disabled={!newLevel.trim()}><FiPlus />Add</Button>
      </form>
      {!levels.length ? <Empty text="No English levels have been configured." /> : (
        <div className="space-y-2">
          {levels.map((level) => (
            <Card key={level.name} className="flex items-center gap-2 !p-3">
              {editing?.original === level.name ? (
                <form onSubmit={save} className="flex flex-1 items-end gap-2">
                  <Field label="Level name" value={editing.value} onChange={(e) => setEditing({ ...editing, value: e.target.value })} autoFocus />
                  <Field label="Fee (AFN)" type="number" min="0" step="any" value={editing.fee} onChange={(e) => setEditing({ ...editing, fee: e.target.value })} />
                  <Button>Save</Button>
                  <Button type="button" variant="ghost" onClick={() => { setEditing(null); setError('') }}>Cancel</Button>
                </form>
              ) : (
                <>
                  <span className="flex-1 font-semibold">{level.name} <span className="text-sm font-normal text-slate-500">· {new Intl.NumberFormat().format(Number(level.fee) || 0)} AFN</span></span>
                  <Button variant="ghost" onClick={() => { setEditing({ original: level.name, value: level.name, fee: String(level.fee ?? 0) }); setError('') }}>Edit</Button>
                  <Button variant="danger" onClick={() => remove(level)}>Remove</Button>
                </>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  )
}

function RoundManager({ rounds, mutate }) {
  const [newRound, setNewRound] = useState('')
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState('')
  const add = (e) => {
    e.preventDefault()
    const value = newRound.trim()
    if (!value) return
    if (rounds.some((round) => round.toLowerCase() === value.toLowerCase())) return setError('That round already exists.')
    setError('')
    mutate('rounds', (list) => [...list, value], `Add round: ${value}`)
    setNewRound('')
  }
  const save = (e) => {
    e.preventDefault()
    const value = editing.value.trim()
    if (!value) return setError('Round name cannot be empty.')
    if (rounds.some((round) => round.toLowerCase() === value.toLowerCase() && round !== editing.original)) return setError('That round already exists.')
    setError('')
    mutate('rounds', (list) => list.map((round) => round === editing.original ? value : round), `Rename round: ${editing.original} to ${value}`)
    if (value !== editing.original) {
      mutate('students', (list) => list.map((student) => student.round === editing.original ? { ...student, round: value } : student), `Update student round assignments: ${value}`)
      mutate('classes', (list) => list.map((cls) => cls.round === editing.original ? { ...cls, round: value } : cls), `Update class round assignments: ${value}`)
    }
    setEditing(null)
  }
  const remove = (round) => {
    if (!window.confirm(`Remove "${round}" from available rounds? Existing student scores and class assignments will remain saved.`)) return
    mutate('rounds', (list) => list.filter((item) => item !== round), `Remove round: ${round}`)
  }
  return (
    <>
      <PageTitle title="Rounds" sub="Add, rename, or remove rounds used for classes and student scores." />
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      <form onSubmit={add} className="mb-4 flex gap-2">
        <Field label="Add a round" value={newRound} onChange={(e) => setNewRound(e.target.value)} placeholder="e.g. Round 4" />
        <Button className="self-end" disabled={!newRound.trim()}><FiPlus />Add</Button>
      </form>
      {!rounds.length ? <Empty text="No rounds have been configured." /> : (
        <div className="space-y-2">
          {rounds.map((round) => (
            <Card key={round} className="flex items-center gap-2 !p-3">
              {editing?.original === round ? (
                <form onSubmit={save} className="flex flex-1 items-end gap-2">
                  <Field label="Round name" value={editing.value} onChange={(e) => setEditing({ ...editing, value: e.target.value })} autoFocus />
                  <Button>Save</Button>
                  <Button type="button" variant="ghost" onClick={() => { setEditing(null); setError('') }}>Cancel</Button>
                </form>
              ) : (
                <>
                  <span className="flex-1 font-semibold">{round}</span>
                  <Button variant="ghost" onClick={() => { setEditing({ original: round, value: round }); setError('') }}>Edit</Button>
                  <Button variant="danger" onClick={() => remove(round)}>Remove</Button>
                </>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  )
}

function TeacherModal({ t, onClose }) {
  const { mutate, setPassword } = useData()
  const [f, setF] = useState({ name: nameOf(t), username: get(t, 'username') ?? '', email: get(t, 'email') ?? '', phone: get(t, 'phone') ?? '', subject: [].concat(get(t, 'subject') ?? []).join(', '), status: statusOf(t), pw: '' })
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const id = idOf(t)
  function save() {
    if (!f.name.trim()) return setError('Enter the teacher name.')
    mutate('teachers', (l) => l.map((x) => { if (idOf(x) !== id) return x; let r = x; for (const k of ['name', 'username', 'email', 'phone', 'subject', 'status']) r = put(r, k, f[k]); return r }), `Update teacher: ${f.name}`)
    if (f.pw.length >= 8) setPassword(t, f.pw)
    onClose()
  }
  const del = () => { mutate('teachers', (l) => l.filter((x) => idOf(x) !== id), `Remove teacher: ${nameOf(t)}`); onClose() }
  return (
    <Modal title="Edit teacher" onClose={onClose} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Full name" value={f.name} onChange={set('name')} /></div>
        <Field label="Username" value={f.username} onChange={set('username')} /><Field label="Subject" value={f.subject} onChange={set('subject')} />
        <Field label="Email" type="email" value={f.email} onChange={set('email')} /><Field label="Phone" type="tel" value={f.phone} onChange={set('phone')} />
        <SelectField label="Account status" value={f.status} onChange={set('status')}><option value="approved">Approved</option><option value="pending">Pending</option><option value="rejected">Rejected</option></SelectField>
        <Field label="Set a new password (optional)" type="password" value={f.pw} onChange={set('pw')} placeholder="At least 8 characters" />
        {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      </div>
      <div className="mt-5 flex gap-2"><Button variant="danger" onClick={del}>Delete</Button><Button variant="ghost" className="ml-auto" onClick={onClose}>Cancel</Button><Button onClick={save}>Save changes</Button></div>
    </Modal>
  )
}

function ClassModal({ c, teachers, onClose }) {
  const { data, mutate } = useData()
  const [name, setName] = useState(c ? nameOf(c) : '')
  const [tid, setTid] = useState(c ? String(get(c, 'teacherId') ?? '') : '')
  const [time, setTime] = useState(c?.time ?? '')
  const [round, setRound] = useState(c?.round ?? '')
  const id = c ? idOf(c, 'classes') : null
  function save() {
    if (!name.trim()) return
    const apply = (x) => ({ ...put(put(x, 'name', name.trim()), 'teacherId', tid), time, round })
    mutate('classes', (l) => (c ? l.map((x) => (idOf(x, 'classes') === id ? apply(x) : x)) : [...l, apply({ id: 'cls' + Date.now().toString(36) })]), `${c ? 'Update' : 'Add'} class: ${name}`)
    onClose()
  }
  const del = () => { mutate('classes', (l) => l.filter((x) => idOf(x, 'classes') !== id), `Remove class: ${nameOf(c)}`); onClose() }
  return (
    <Modal title={c ? 'Edit class' : 'Add class'} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Class name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. 8A" />
        <Field label="Class time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        <SelectField label="Round" value={round} onChange={(e) => setRound(e.target.value)}>
          <option value="">No round</option>{data.rounds.map((item) => <option key={item} value={item}>{item}</option>)}
        </SelectField>
        <SelectField label="Teacher" value={tid} onChange={(e) => setTid(e.target.value)}><option value="">Unassigned</option>{teachers.map((t) => <option key={idOf(t)} value={idOf(t)}>{nameOf(t)}</option>)}</SelectField>
      </div>
      <div className="mt-5 flex gap-2">{c && <Button variant="danger" onClick={del}>Delete</Button>}<Button variant="ghost" className="ml-auto" onClick={onClose}>Cancel</Button><Button onClick={save}>Save changes</Button></div>
    </Modal>
  )
}
