import { useState } from 'react'
import { FiHome, FiBookOpen, FiUsers, FiUser, FiBell, FiSettings, FiChevronRight, FiDollarSign, FiCheckSquare, FiMessageSquare, FiArrowUpRight, FiCheckCircle, FiLogOut } from 'react-icons/fi'
import { useData } from '../lib/store'
import { Badge, Card, Empty, PageTitle, cx } from '../components/ui'
import { attPct, get, getAtt, idOf, inClass, myClasses, nameOf, statusOf, today } from '../lib/model'
import { ClassView, ProfileEditor, SettingsPage, StudentList, StudentPanel, TopBar, buildNotes, useNav } from './Shared'
import { TeacherSalary } from './Finance'
import { TeacherMessages } from './Messages'
import ChatRoom from './Chat'

export default function TeacherApp() {
  const { data, user, logout } = useData()
  const nav = useNav({ page: 'home' })
  const [open, setOpen] = useState(null)
  const { route } = nav
  const mine = myClasses(user, data.classes)
  const students = data.students.filter((s) => mine.some((c) => inClass(s, c)))
  const teacherId = String(idOf(user))
  const unreadMessages = (data.notifications || []).filter((item) =>
    (item.recipientIds || []).some((id) => String(id) === teacherId) && !item.readReceipts?.[teacherId]?.readAt,
  ).length
  const count = buildNotes(user, data, false).filter((n) => n.id !== 'ok').length + unreadMessages
  const titles = { home: 'Home', classes: 'My classes', attendance: 'Attendance', class: 'Class', students: 'Students', account: 'My account', finance: 'Finance', notifications: 'Notifications', chat: 'Staff chat', settings: 'Settings' }
  const pcts = students.map(attPct).filter((x) => x !== null)
  const avgAtt = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : '-'
  const todayClasses = mine.map((c) => {
    const classStudents = data.students.filter((s) => inClass(s, c))
    return {
      classItem: c,
      studentCount: classStudents.length,
      done: classStudents.length > 0 && classStudents.every((s) => getAtt(s)[today()] !== undefined),
    }
  })
  const completedToday = todayClasses.filter((item) => item.done).length

  const Tile = ({ icon: I, label, sub, page, onClick }) => (
    <button onClick={onClick || (() => nav.go({ page }))} className="group flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-800">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-lg text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"><I /></span>
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{label}</span><span className="block truncate text-xs text-slate-500">{sub}</span></span><FiChevronRight className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-emerald-600" />
    </button>
  )
  const page = () => {
    switch (route.page) {
      case 'classes': return (<>
        <PageTitle title="My classes" sub="Open a class to take attendance or enter marks." />
        {!mine.length ? <Empty text="No classes are assigned to you yet. Ask the admin to assign one." /> : (
          <div className="grid gap-3 sm:grid-cols-2">{mine.map((c) => { const l = data.students.filter((s) => inClass(s, c)); const done = l.length && l.every((s) => getAtt(s)[today()] !== undefined); return (
            <button key={idOf(c, 'classes')} onClick={() => nav.go({ page: 'class', id: idOf(c, 'classes') })} className="rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-emerald-600 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between"><span className="text-lg font-bold">{nameOf(c)}</span><Badge tone={done ? 'green' : 'amber'}>{done ? 'Attendance done' : 'Attendance due'}</Badge></div>
              <div className="mt-1 text-sm text-slate-500">{l.length} students{c.time ? ` · ${c.time}` : ''}{c.round ? ` · ${c.round}` : ''}</div></button>) })}</div>)}
      </>)
      case 'attendance': return (<>
        <PageTitle title="Attendance" sub="Choose one of your classes to take or review attendance." />
        {!mine.length ? <Empty text="No classes are assigned to you yet." /> : (
          <div className="grid gap-3 sm:grid-cols-2">{mine.map((c) => {
            const classStudents = data.students.filter((s) => inClass(s, c))
            const done = classStudents.length > 0 && classStudents.every((s) => getAtt(s)[today()] !== undefined)
            return (
              <button key={idOf(c, 'classes')} onClick={() => nav.go({ page: 'class', id: idOf(c, 'classes') })} className="rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-emerald-600 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2"><span className="text-lg font-bold">{nameOf(c)}</span><Badge tone={done ? 'green' : 'amber'}>{done ? 'Attendance done' : 'Attendance due'}</Badge></div>
                <div className="mt-1 text-sm text-slate-500">{classStudents.length} students{c.time ? ` · ${c.time}` : ''}{c.round ? ` · ${c.round}` : ''}</div>
                <span className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><FiCheckSquare />Take attendance</span>
              </button>
            )
          })}</div>
        )}
      </>)
      case 'class': return <ClassView id={route.id} admin={false} />
      case 'students': return (<><PageTitle title="Students" sub="Students in your classes" /><StudentList students={students} classes={data.classes} rounds={data.rounds} onOpen={setOpen} /></>)
      case 'finance': return <TeacherSalary />
      case 'chat': return <ChatRoom />
      case 'account': return (<>
        <PageTitle title="My account" />
        <div className="space-y-4">
          <ProfileEditor />
          <Card className="space-y-2">
            <div className="font-semibold">Account status</div>
            <Badge tone={statusOf(user) === 'approved' ? 'green' : 'amber'}>{statusOf(user)}</Badge>
            <div className="text-sm text-slate-500">Assigned classes: {mine.map(nameOf).join(', ') || 'None'}</div>
          </Card>
        </div>
      </>)
      case 'notifications': return <TeacherMessages notes={buildNotes(user, data, false)} />
      case 'settings': return <SettingsPage />
      default: return (<>
        <section className="relative mb-5 overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-800 via-emerald-900 to-slate-950 p-6 text-white shadow-lg shadow-emerald-950/10 sm:p-8">
          <div className="pointer-events-none absolute -right-12 -top-20 h-56 w-56 rounded-full bg-emerald-400/10 blur-2xl" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-emerald-100">
                <FiCheckCircle /> Your teaching overview
              </div>
              <div className="text-sm text-emerald-100">Welcome back,</div>
              <h2 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">{nameOf(user)}</h2>
              <p className="mt-2 text-sm text-emerald-100/80">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            </div>
            <button onClick={() => nav.go({ page: 'attendance' })} className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-white px-4 py-3 text-sm font-bold text-emerald-900 shadow-sm transition hover:bg-emerald-50 sm:self-auto">
              <FiCheckSquare /> Take attendance <FiArrowUpRight />
            </button>
          </div>
        </section>

        <section aria-label="Teaching summary" className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { icon: FiBookOpen, label: 'My classes', value: mine.length, detail: 'Assigned to you' },
            { icon: FiUsers, label: 'My students', value: students.length, detail: 'Across all classes' },
            { icon: FiBell, label: 'Avg attendance', value: avgAtt === '-' ? '-' : `${avgAtt}%`, detail: 'Across your students' },
          ].map(({ icon: I, label, value, detail }) => (
            <Card key={label} className="flex items-center gap-4 p-4 sm:p-5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-xl text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"><I /></span>
              <div className="min-w-0"><div className="text-2xl font-extrabold leading-none">{value}</div><div className="mt-1 text-sm font-semibold">{label}</div><div className="mt-0.5 text-xs text-slate-500">{detail}</div></div>
            </Card>
          ))}
        </section>

        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
              <div><h3 className="font-bold">Today’s classes</h3><p className="mt-0.5 text-xs text-slate-500">{completedToday} of {mine.length} attendance records complete</p></div>
              <button onClick={() => nav.go({ page: 'classes' })} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-400">View all <FiChevronRight /></button>
            </div>
            {todayClasses.length ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {todayClasses.map(({ classItem, studentCount, done }) => (
                  <button key={idOf(classItem, 'classes')} onClick={() => nav.go({ page: 'class', id: idOf(classItem, 'classes') })} className="flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/50 sm:px-5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-emerald-700 dark:bg-slate-800 dark:text-emerald-300"><FiBookOpen /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{nameOf(classItem)}</span><span className="block text-xs text-slate-500">{studentCount} students{classItem.time ? ` · ${classItem.time}` : ''}{classItem.round ? ` · ${classItem.round}` : ''}</span></span>
                    <Badge tone={done ? 'green' : 'amber'}>{done ? 'Done' : 'Due'}</Badge>
                    <FiChevronRight className="shrink-0 text-slate-400" />
                  </button>
                ))}
              </div>
            ) : <Empty text="No classes are assigned to you yet." />}
          </Card>

          <div className="space-y-5">
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-bold">Quick access</h3>
                {count > 0 && <button onClick={() => nav.go({ page: 'notifications' })} className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">{count} to review</button>}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <Tile icon={FiCheckSquare} label="Attendance" sub="Take attendance" page="attendance" />
                <Tile icon={FiUsers} label="Students" sub="Profiles and progress" page="students" />
                <Tile icon={FiDollarSign} label="Finance" sub="Your 70% share" page="finance" />
                <Tile icon={FiMessageSquare} label="Staff chat" sub="Chat with your team" page="chat" />
                <Tile icon={FiBell} label="Notifications" sub={unreadMessages ? `${unreadMessages} new message${unreadMessages === 1 ? '' : 's'}` : count ? `${count} need attention` : 'All caught up'} page="notifications" />
                <Tile icon={FiUser} label="My account" sub="Your details" page="account" />
                <Tile icon={FiSettings} label="Settings" sub="Theme and password" page="settings" />
                <Tile icon={FiLogOut} label="Sign out" sub="End your session" onClick={logout} />
              </div>
            </section>

            <Card className="bg-slate-50 dark:bg-slate-900/70">
              <div className="flex items-center justify-between gap-3">
                <div><div className="text-sm font-bold">Attendance overview</div><div className="mt-1 text-xs text-slate-500">Average across your students</div></div>
                <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">{avgAtt === '-' ? '-' : `${avgAtt}%`}</div>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${avgAtt === '-' ? 0 : avgAtt}%` }} />
              </div>
            </Card>
          </div>
        </div>
      </>)
    }
  }
  const tabs = [['home', 'Home', FiHome], ['classes', 'Classes', FiBookOpen], ['attendance', 'Attendance', FiCheckSquare], ['chat', 'Chat', FiMessageSquare], ['students', 'Students', FiUsers], ['finance', 'Finance', FiDollarSign], ['account', 'Account', FiUser]]
  const active = route.page === 'class' ? 'attendance' : route.page
  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden">
      <div className="shrink-0"><TopBar title={titles[route.page]} nav={nav} count={count} onBell={() => nav.go({ page: 'notifications' })} onChat={() => nav.go({ page: 'chat' })} onSettings={() => nav.go({ page: 'settings' })} onLogout={logout} user={user} /></div>
      <main className={cx('mx-auto min-h-0 w-full max-w-5xl flex-1 p-4 pb-32 sm:px-6 sm:pt-6 sm:pb-32', route.page === 'chat' ? 'flex flex-col overflow-hidden' : 'overflow-y-auto overscroll-contain')}>{page()}</main>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-5xl">{tabs.map(([k, l, I]) => (
          <button key={k} onClick={() => nav.tab({ page: k })} className={cx('flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-semibold', active === k ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500')}><I className="text-xl" />{l}</button>))}</div>
      </nav>
      {open && <StudentPanel student={open} admin={false} onClose={() => setOpen(null)} />}
    </div>
  )
}
