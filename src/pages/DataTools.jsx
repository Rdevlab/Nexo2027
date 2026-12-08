import { useEffect, useState } from 'react'
import { FiDatabase, FiTrash2, FiRefreshCw } from 'react-icons/fi'
import { CFG, KINDS, deleteFile, hashPw, listDir, putFile, randomHex, useData } from '../lib/store'
import { get, idOf, tidy } from '../lib/model'
import { Button, Card } from '../components/ui'

const base = (p) => p.split('/').pop()

export default function DataTools() {
  const { data, mutate, reload } = useData()
  const [busy, setBusy] = useState(false), [ask, setAsk] = useState(false), [msg, setMsg] = useState(''), [files, setFiles] = useState([])
  const refresh = () => listDir('backup').then(setFiles).catch((e) => setMsg(e.message))
  useEffect(() => { refresh() }, [])

  async function tidyAll() {
    setBusy(true); setAsk(false); setMsg('')
    try {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-')
      for (const k of KINDS) await putFile(`backup/${stamp}-${base(CFG.files[k])}`, JSON.stringify(data[k], null, 2) + '\n', `Backup before tidy: ${base(CFG.files[k])}`)
      let hashed = 0
      const teachers = []
      for (const t of data.teachers) {
        const plain = get(t, 'plain')
        if (plain !== undefined && !get(t, 'hash')) { const salt = randomHex(16); teachers.push({ ...t, passwordHash: await hashPw(String(plain), salt), salt }); hashed++ } else teachers.push(t)
      }
      const clean = tidy({ teachers, students: data.students, classes: data.classes, levels: data.levels, rounds: data.rounds, finance: data.finance, notifications: data.notifications, chat: data.chat })
      const ok = await Promise.all(KINDS.map((k) => mutate(k, () => clean[k], `Tidy ${base(CFG.files[k])}`)))
      setMsg(ok.every(Boolean) ? `Done. ${clean.teachers.length} teachers, ${clean.students.length} students and ${clean.classes.length} classes now use the clean structure.${hashed ? ` ${hashed} plain-text password${hashed > 1 ? 's were' : ' was'} replaced with a secure hash.` : ''} A backup of the old files is in the backup folder.` : 'Some files could not be saved. Check the red message at the top.')
      refresh()
    } catch (e) { setMsg(e.message) }
    setBusy(false)
  }
  async function sample() {
    setBusy(true); setMsg('')
    const cls = [{ id: 'cls8a', name: '8A', teacherId: '' }, { id: 'cls8b', name: '8B', teacherId: '' }]
    const names = [['Aisha Khan', 'cls8a'], ['Ben Carter', 'cls8a'], ['Chloe Martin', 'cls8a'], ['Daniel Osei', 'cls8b'], ['Elena Rossi', 'cls8b'], ['Farid Haddad', 'cls8b']]
    const stu = names.map(([name, classId], i) => ({ id: 'stu' + (i + 1), name, roll: String(i + 1), classId, guardian: '', phone: '', marks: { Math: 60 + ((i * 7) % 35), Science: 55 + ((i * 11) % 40), English: 65 + ((i * 5) % 30), History: 50 + ((i * 13) % 45) }, scores: {}, attendance: {} }))
    await mutate('classes', () => cls, 'Add sample classes'); await mutate('students', () => stu, 'Add sample students')
    setMsg('Sample classes and students added. Assign teachers on the Classes page.'); setBusy(false)
  }
  async function remove(f) {
    try { await deleteFile(f.path, f.sha, `Delete ${f.path}`); refresh() } catch (e) { setMsg(e.message) }
  }
  return (
    <Card className="space-y-4">
      <div className="flex items-center gap-2 font-semibold"><FiDatabase /> Data tools</div>
      <p className="text-sm text-slate-500">Files in use: {Object.values(CFG.files).join(', ')}. Missing files are created automatically.</p>
      {msg && <p className="rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">{msg}</p>}
      <div className="space-y-2">
        <div className="text-sm font-semibold">Tidy and restructure</div>
        <p className="text-sm text-slate-500">Backs up the data files, then rewrites them in one clean structure: consistent field names, marks and attendance in one format, classes linked by id, duplicates and missing ids fixed, and plain-text passwords replaced with hashes.</p>
        {!ask ? <Button variant="soft" disabled={busy} onClick={() => setAsk(true)}>Tidy data</Button> : (
          <div className="flex flex-wrap items-center gap-2"><span className="text-sm text-amber-600">This rewrites your files. Continue?</span><Button disabled={busy} onClick={tidyAll}>Yes, tidy now</Button><Button variant="ghost" onClick={() => setAsk(false)}>Cancel</Button></div>)}
      </div>
      {!data.students.length && !data.classes.length && (
        <div className="space-y-2"><div className="text-sm font-semibold">Start with sample data</div><Button variant="soft" disabled={busy} onClick={sample}>Add sample classes and students</Button></div>)}
      <div className="space-y-2">
        <div className="flex items-center justify-between"><div className="text-sm font-semibold">Backups in the repository</div><button onClick={refresh} aria-label="Refresh" className="p-1 text-slate-500"><FiRefreshCw /></button></div>
        {!files.length ? <p className="text-sm text-slate-500">No backups yet.</p> : files.map((f) => (
          <div key={f.sha} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-800"><span className="truncate">{f.name}</span><button onClick={() => remove(f)} aria-label={`Delete ${f.name}`} className="p-1 text-red-600"><FiTrash2 /></button></div>))}
      </div>
      <Button variant="ghost" onClick={reload}><FiRefreshCw />Reload data from database</Button>
    </Card>
  )
}
