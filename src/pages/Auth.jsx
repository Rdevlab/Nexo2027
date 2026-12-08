import { useState } from 'react'
import { FiBookOpen, FiCheckCircle } from 'react-icons/fi'
import { useData } from '../lib/store'
import { Button, Field } from '../components/ui'

export default function AuthPage() {
  const { login, signup, setupAdmin, hasAdmin } = useData()
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ name: '', username: '', email: '', phone: '', subject: '', password: '', confirm: '' })
  const [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  const m = hasAdmin ? mode : 'admin'
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault(); setErr(''); setOk('')
    if (m !== 'login') {
      if (!f.name.trim() || !f.username.trim()) return setErr('Enter your full name and a username.')
      if (f.password.length < 8) return setErr('Use at least 8 characters for the password.')
      if (f.password !== f.confirm) return setErr('The two passwords do not match.')
    }
    setBusy(true)
    try {
      if (m === 'login') await login(f.username, f.password)
      else if (m === 'signup') { await signup(f); setOk('Request sent. You can sign in as soon as the admin approves your account.'); setMode('login'); setF({ ...f, password: '', confirm: '' }) }
      else await setupAdmin(f)
    } catch (x) { setErr(x.message) }
    setBusy(false)
  }

  const title = { login: 'Sign in', signup: 'Create your account', admin: 'Set up the admin account' }[m]
  return (
    <div className="min-h-screen md:grid md:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-emerald-950 p-12 text-emerald-50 md:flex">
        <div className="flex items-center gap-3 text-lg font-bold"><FiBookOpen className="text-2xl" /> Nexo Educational Center</div>
        <div>
          <h2 className="text-4xl font-extrabold leading-tight">One register for every class.</h2>
          <p className="mt-4 max-w-md text-emerald-200">Teachers record marks and attendance for their classes. The admin approves new teachers and keeps students, classes and accounts accurate.</p>
        </div>
        <p className="text-sm text-emerald-300">Teacher accounts are active only after admin approval.</p>
      </aside>
      <main className="flex min-h-screen items-center justify-center p-6 md:min-h-0">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <div className="flex items-center gap-2 font-bold md:hidden"><FiBookOpen /> Nexo Educational Center</div>
          <div><h1 className="text-2xl font-extrabold">{title}</h1>
            {m === 'admin' && <p className="mt-1 text-sm text-slate-500">No admin exists yet. The account you create here becomes the only admin, so do this first.</p>}</div>
          {ok && <p className="flex gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"><FiCheckCircle className="mt-0.5 shrink-0" />{ok}</p>}
          {m !== 'login' && <Field label="Full name" value={f.name} onChange={set('name')} autoComplete="name" />}
          <Field label={m === 'login' ? 'Username or email' : 'Username'} value={f.username} onChange={set('username')} autoComplete="username" autoCapitalize="none" />
          {m !== 'login' && <>
            <Field label="Email" type="email" value={f.email} onChange={set('email')} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Phone" type="tel" value={f.phone} onChange={set('phone')} />
              {m === 'signup' && <Field label="Subject" value={f.subject} onChange={set('subject')} />}
            </div>
          </>}
          <Field label="Password" type="password" value={f.password} onChange={set('password')} autoComplete={m === 'login' ? 'current-password' : 'new-password'} />
          {m !== 'login' && <Field label="Confirm password" type="password" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" />}
          {err && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{err}</p>}
          <Button className="w-full" disabled={busy}>{busy ? 'Please wait...' : m === 'login' ? 'Sign in' : m === 'signup' ? 'Send request' : 'Create admin account'}</Button>
          {hasAdmin && (
            <p className="text-center text-sm text-slate-500">
              {m === 'login' ? 'New teacher?' : 'Already approved?'}{' '}
              <button type="button" className="font-semibold text-emerald-700 dark:text-emerald-400" onClick={() => { setMode(m === 'login' ? 'signup' : 'login'); setErr(''); setOk('') }}>
                {m === 'login' ? 'Create an account' : 'Sign in'}
              </button>
            </p>
          )}
        </form>
      </main>
    </div>
  )
}
