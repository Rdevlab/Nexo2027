// The existing JSON files may name their fields differently. Each logical field lists the
// names we recognise; when writing we reuse the name already present in the record.
const A = {
  name: ['name', 'fullName', 'full_name', 'studentName', 'teacherName', 'className', 'title'],
  username: ['username', 'userName', 'login'],
  email: ['email', 'mail'],
  phone: ['phone', 'mobile', 'contact', 'phoneNumber'],
  subject: ['subject', 'subjects', 'specialization'],
  role: ['role'],
  status: ['status', 'approval'],
  hash: ['passwordHash'],
  salt: ['salt'],
  plain: ['password'],
  roll: ['roll', 'rollNo', 'rollNumber'],
  guardian: ['guardian', 'parent', 'parentName'],
  fatherName: ['fatherName', 'father_name', 'father'],
  classId: ['classId', 'class_id', 'class', 'className', 'grade'],
  teacherId: ['teacherId', 'teacher_id', 'teacher'],
  classes: ['classes', 'classIds', 'assignedClasses'],
}
export const get = (r, k) => { for (const a of A[k]) if (r[a] !== undefined) return r[a] }
export const put = (r, k, v) => ({ ...r, [A[k].find((x) => x in r) || A[k][0]]: v })
export const nextStudentRoll = (students) => {
  const rolls = students.map((s) => String(get(s, 'roll') ?? '')).filter((roll) => /^\d+$/.test(roll))
  const next = rolls.reduce((max, roll) => Math.max(max, Number(roll)), 0) + 1
  const width = Math.max(0, ...rolls.map((roll) => roll.length))
  return String(next).padStart(width, '0')
}
export const idOf = (r, kind) =>
  kind === 'classes' ? r.id ?? r.classId ?? r.code : r.id ?? r.teacherId ?? r.studentId ?? r.code ?? r.username
export const nameOf = (r) => get(r, 'name') ?? 'Unnamed'
export const isAdmin = (r) => String(get(r, 'role') || '').toLowerCase() === 'admin'
export const statusOf = (r) => String(get(r, 'status') || 'approved').toLowerCase()
export const loginKeys = (r) =>
  [get(r, 'username'), r.id, r.teacherId, get(r, 'email')].filter(Boolean).map((x) => String(x).toLowerCase())
export const SUBJECTS = ['Math', 'Science', 'English', 'History']
export const today = () => new Date().toISOString().slice(0, 10)
export const firstSubject = (u) => { const s = get(u, 'subject'); return String((Array.isArray(s) ? s[0] : s) || SUBJECTS[0]) }
export const levelName = (level) => typeof level === 'string' ? level : level?.name ?? ''
export const latestRound = (rounds = []) => rounds[rounds.length - 1] || ''

export const inClass = (s, c) => {
  const ref = String(get(s, 'classId') ?? '')
  return !!ref && (ref === String(idOf(c, 'classes')) || ref === String(nameOf(c)))
}
export const currentStudentClass = (student, classes) => {
  const history = Array.isArray(student.classHistory) ? student.classHistory : []
  const latest = history[history.length - 1]
  if (latest) {
    return classes.find((item) =>
      (latest.classId != null && String(idOf(item, 'classes')) === String(latest.classId))
      || (latest.className && String(nameOf(item)) === String(latest.className)),
    ) || null
  }
  return classes.find((item) => inClass(student, item)) || null
}
export const currentStudentLevel = (student, classes) => {
  const current = currentStudentClass(student, classes)
  if (current) return nameOf(current)
  const history = Array.isArray(student.classHistory) ? student.classHistory : []
  return history[history.length - 1]?.className || ''
}
export const levelFee = (levels, name) => {
  const key = String(name || '').trim().toLowerCase()
  return Number(levels.find((level) => levelName(level).trim().toLowerCase() === key)?.fee) || 0
}
export function calculatePaidFeeShares(students, classes, levels, teachers) {
  const teacherShares = Object.fromEntries(
    teachers.filter((teacher) => !isAdmin(teacher)).map((teacher) => [String(idOf(teacher)), { amount: 0, feeBase: 0, students: 0 }]),
  )
  let totalPaidFees = 0
  for (const student of students) {
    if (String(student.feeStatus || '').toLowerCase() !== 'paid') continue
    const assignedClass = currentStudentClass(student, classes)
    if (!assignedClass) continue
    const fee = levelFee(levels, nameOf(assignedClass))
    totalPaidFees += fee
    const teacherRef = String(get(assignedClass, 'teacherId') ?? '')
    const teacher = teachers.find((item) =>
      !isAdmin(item) && [idOf(item), get(item, 'username')].filter(Boolean).map(String).includes(teacherRef),
    )
    if (!teacher) continue
    const entry = teacherShares[String(idOf(teacher))]
    entry.feeBase += fee
    entry.amount += fee * 0.7
    entry.students += 1
  }
  const teacherTotal = Object.values(teacherShares).reduce((sum, item) => sum + item.amount, 0)
  const adminShare = totalPaidFees * 0.3
  const unassignedTeacherShare = totalPaidFees * 0.7 - teacherTotal
  return { totalPaidFees, teacherTotal, adminShare, unassignedTeacherShare, teacherShares }
}
export const teacherOwns = (c, t) => {
  const ref = String(get(c, 'teacherId') ?? '')
  const mine = [idOf(t), get(t, 'username')].filter(Boolean).map(String)
  if (ref && mine.includes(ref)) return true
  const list = get(t, 'classes')
  return Array.isArray(list) && list.map(String).some((x) => x === String(idOf(c, 'classes')) || x === String(nameOf(c)))
}
export const myClasses = (t, classes) => classes.filter((c) => teacherOwns(c, t))
// Does the data link students to classes by class id or by class name?
export const classRef = (c, students, classes) => {
  const s = students.find((x) => get(x, 'classId'))
  const byName = s && !classes.some((k) => String(idOf(k, 'classes')) === String(get(s, 'classId')))
  return byName ? nameOf(c) : idOf(c, 'classes')
}

export function getMarks(s) {
  const raw = s.marks ?? s.grades, out = {}
  if (Array.isArray(raw)) raw.forEach((m) => { const k = m.subject ?? m.name; if (k) out[k] = Number(m.score ?? m.marks ?? m.mark ?? 0) })
  else if (raw && typeof raw === 'object') Object.entries(raw).forEach(([k, v]) => (out[k] = Number(typeof v === 'object' ? v?.score : v) || 0))
  return out
}
export function setMarks(s, map) {
  const key = 'grades' in s && !('marks' in s) ? 'grades' : 'marks'
  return { ...s, [key]: Array.isArray(s[key]) ? Object.entries(map).map(([subject, score]) => ({ subject, score })) : map }
}
const yes = (v) => v === true || v === 1 || /^(p|present|true|yes)$/i.test(String(v))
export function getAtt(s) {
  const raw = s.attendance, out = {}
  if (Array.isArray(raw)) raw.forEach((a) => { if (a.date) out[a.date] = yes(a.status ?? a.present) })
  else if (raw && typeof raw === 'object') Object.entries(raw).forEach(([d, v]) => (out[d] = yes(v)))
  return out
}
export function setAtt(s, map) {
  const raw = s.attendance
  let val
  if (Array.isArray(raw)) val = Object.entries(map).map(([date, p]) => ({ date, status: p ? 'present' : 'absent' }))
  else {
    const bool = raw && Object.values(raw).some((v) => typeof v === 'boolean')
    val = Object.fromEntries(Object.entries(map).map(([d, p]) => [d, bool ? p : p ? 'present' : 'absent']))
  }
  return { ...s, attendance: val }
}
export const attPct = (s) => { const v = Object.values(getAtt(s)); return v.length ? Math.round((v.filter(Boolean).length * 100) / v.length) : null }
export const avgMark = (s) => { const v = Object.values(getMarks(s)); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null }

// ---- Clean schema ----
// teachers: id, username, name, email, phone, subject, role, status, passwordHash, salt
// students: id, name, roll, classId (a class id), guardian, phone, marks {subject: n}, attendance {date: "present"|"absent"}
// classes:  id, name, teacherId (a teacher id)
const CANON = { name: 'name', username: 'username', email: 'email', phone: 'phone', subject: 'subject', role: 'role', status: 'status', hash: 'passwordHash', salt: 'salt', roll: 'roll', guardian: 'guardian', fatherName: 'fatherName', classId: 'classId', teacherId: 'teacherId' }
function canon(r, keys) {
  const out = { ...r }
  for (const k of keys) {
    const v = get(r, k)
    A[k].forEach((a) => delete out[a])
    if (v !== undefined && v !== null && v !== '') out[CANON[k]] = v
  }
  return out
}
let counter = 0
const gen = (p) => p + Date.now().toString(36) + (counter++).toString(36)
export function tidy({ teachers, students, classes, levels = [], rounds = [], finance = [], notifications = [], chat = [] }) {
  const cs = [], seenC = new Set()
  classes.forEach((c) => {
    let id = idOf(c, 'classes'); if (id == null || seenC.has(String(id))) id = gen('cls'); seenC.add(String(id))
    const o = canon(c, ['name', 'teacherId']); delete o.classId; delete o.code
    cs.push({ ...o, id, name: String(nameOf(c)), teacherId: o.teacherId ?? '' })
  })
  const ts = [], seenT = new Set()
  teachers.forEach((t) => {
    let id = idOf(t); if (id == null || seenT.has(String(id))) id = gen('tch'); seenT.add(String(id))
    const o = canon(t, ['name', 'username', 'email', 'phone', 'subject', 'role', 'status', 'hash', 'salt'])
    const list = get(t, 'classes')
    if (Array.isArray(list)) list.forEach((x) => { const c = cs.find((k) => String(k.id) === String(x) || k.name === String(x)); if (c && !c.teacherId) c.teacherId = id })
    A.classes.forEach((a) => delete o[a]); delete o.teacherId; delete o.studentId; delete o.password; delete o.code
    ts.push({ ...o, id, username: o.username ?? String(id), role: String(o.role || 'teacher').toLowerCase(), status: String(o.status || 'approved').toLowerCase() })
  })
  cs.forEach((c) => { const t = ts.find((x) => String(x.id) === String(c.teacherId) || String(x.username) === String(c.teacherId)); if (t) c.teacherId = t.id })
  const ss = [], seenS = new Set()
  students.forEach((s) => {
    let id = idOf(s); if (id == null || seenS.has(String(id))) id = gen('stu'); seenS.add(String(id))
    const o = canon(s, ['name', 'roll', 'guardian', 'fatherName', 'phone', 'classId'])
    delete o.studentId; delete o.code; delete o.grades
    const ref = String(o.classId ?? ''); const c = cs.find((k) => String(k.id) === ref || k.name === ref)
    if (c) o.classId = c.id
    ss.push({ ...o, id, marks: getMarks(s), attendance: Object.fromEntries(Object.entries(getAtt(s)).map(([d, p]) => [d, p ? 'present' : 'absent'])) })
  })
  return { teachers: ts, students: ss, classes: cs, levels, rounds, finance, notifications, chat }
}
