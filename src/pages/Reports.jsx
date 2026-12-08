import { useMemo, useState } from 'react'
import { FiPrinter } from 'react-icons/fi'
import { useData } from '../lib/store'
import { currentStudentLevel, get, idOf, latestRound, levelFee, nameOf } from '../lib/model'
import { Badge, Button, Card, Empty, Field, PageTitle, SelectField } from '../components/ui'
import { printTable } from '../lib/print'

function latestLevel(student, classes) {
  return currentStudentLevel(student, classes) || 'Unassigned'
}

export default function Reports() {
  const { data, mutate } = useData()
  const [section, setSection] = useState('students')
  const [levelFilter, setLevelFilter] = useState('')
  const [roundFilter, setRoundFilter] = useState(() => latestRound(data.rounds))
  const [scoreRound, setScoreRound] = useState(() => latestRound(data.rounds))
  const [feeStatusFilter, setFeeStatusFilter] = useState('')
  const [printError, setPrintError] = useState('')
  const selectedRoundFilter = !roundFilter || data.rounds.includes(roundFilter) ? roundFilter : latestRound(data.rounds)
  const selectedScoreRound = data.rounds.includes(scoreRound) ? scoreRound : latestRound(data.rounds)
  const levels = useMemo(() => [...new Set(data.students.map((student) => latestLevel(student, data.classes)))].sort(), [data.students, data.classes])
  const reportRows = data.students
    .map((student) => {
      const currentLevel = latestLevel(student, data.classes)
      const currentClass = data.classes.find((item) => nameOf(item) === currentLevel)
      const round = student.round || currentClass?.round || ''
      return { student, currentLevel, round }
    })
    .filter(({ currentLevel, round }) => (!levelFilter || currentLevel === levelFilter) && (!selectedRoundFilter || round === selectedRoundFilter))
    .sort((a, b) => a.currentLevel.localeCompare(b.currentLevel) || a.round.localeCompare(b.round) || nameOf(a.student).localeCompare(nameOf(b.student)))
  const feeRows = data.students
    .map((student) => {
      const currentLevel = latestLevel(student, data.classes)
      const feeLevel = currentLevel === 'Unassigned' ? '' : currentLevel
      return {
        student,
        currentLevel,
        feeLevel,
        fee: levelFee(data.levels, feeLevel),
        status: student.feeStatus === 'paid' ? 'paid' : 'not paid',
      }
    })
    .filter(({ currentLevel, status }) => (!levelFilter || currentLevel === levelFilter) && (!feeStatusFilter || status === feeStatusFilter))
    .sort((a, b) => a.currentLevel.localeCompare(b.currentLevel) || nameOf(a.student).localeCompare(nameOf(b.student)))
  const paidFeeTotal = feeRows.filter((row) => row.status === 'paid').reduce((total, row) => total + row.fee, 0)
  const unpaidFeeTotal = feeRows.filter((row) => row.status !== 'paid').reduce((total, row) => total + row.fee, 0)
  const money = (amount) => `${new Intl.NumberFormat().format(amount)} AFN`

  const printReport = () => {
    const headers = ['Level', 'Round', 'Roll no.', 'Student', 'Father name', 'Fee status', ...data.rounds]
    const rows = reportRows.map(({ student, currentLevel, round }) => [
      currentLevel,
      round || 'Not assigned',
      get(student, 'roll') || '',
      nameOf(student),
      get(student, 'fatherName') || '',
      student.feeStatus === 'paid' ? 'Paid' : 'Not paid',
      ...data.rounds.map((item) => student.scores?.[item] ?? ''),
    ])
    const title = 'Student level and round report'
    const subtitle = `Level: ${levelFilter || 'All'} · Round: ${selectedRoundFilter || 'All'} · ${reportRows.length} students`
    setPrintError(printTable(title, subtitle, headers, rows) ? '' : 'Allow pop-ups to print or save the report as PDF.')
  }
  const printFees = () => {
    const rows = feeRows.map(({ student, currentLevel, feeLevel, fee, status }) => [
      currentLevel,
      get(student, 'roll') || '',
      nameOf(student),
      get(student, 'fatherName') || '',
      feeLevel || 'Not set',
      money(fee),
      status === 'paid' ? 'Paid' : 'Not paid',
    ])
    const subtitle = `Level: ${levelFilter || 'All'} · Status: ${feeStatusFilter || 'All'} · ${feeRows.length} students`
    setPrintError(printTable('Student fees report', subtitle, ['Class level', 'Roll no.', 'Student', 'Father name', 'Fee level', 'Fee (AFN)', 'Status'], rows) ? '' : 'Allow pop-ups to print or save the fees report as PDF.')
  }
  const scoreRows = data.students
    .map((student) => ({ student, currentLevel: latestLevel(student, data.classes) }))
    .filter(({ currentLevel }) => !levelFilter || currentLevel === levelFilter)
    .sort((a, b) => a.currentLevel.localeCompare(b.currentLevel) || nameOf(a.student).localeCompare(nameOf(b.student)))
  const saveScore = (student, value) => {
    if (!selectedScoreRound) return
    const scores = { ...(student.scores || {}) }
    if (value === '') delete scores[selectedScoreRound]
    else {
      const score = Number(value)
      if (!Number.isFinite(score) || score < 0 || score > 100) return
      scores[selectedScoreRound] = score
    }
    mutate('students', (list) => list.map((item) => idOf(item) === idOf(student) ? { ...item, scores } : item), `Score ${selectedScoreRound}: ${nameOf(student)}`)
  }
  const printScores = () => {
    const rows = scoreRows.map(({ student, currentLevel }) => [
      currentLevel,
      student.round || '',
      get(student, 'roll') || '',
      nameOf(student),
      get(student, 'fatherName') || '',
      student.scores?.[selectedScoreRound] ?? '',
    ])
    const subtitle = `Round: ${selectedScoreRound || 'Not selected'} · Level: ${levelFilter || 'All'} · ${scoreRows.length} students`
    setPrintError(printTable('Student scores report', subtitle, ['Level', 'Student round', 'Roll no.', 'Student', 'Father name', 'Score'], rows) ? '' : 'Allow pop-ups to print or save the scores report as PDF.')
  }

  return (
    <>
      <PageTitle title="Reports" sub="Student results and fee reports." />
      <div className="mb-4 flex gap-2">
        <Button type="button" variant={section === 'students' ? 'primary' : 'ghost'} onClick={() => { setSection('students'); setPrintError('') }}>Student report</Button>
        <Button type="button" variant={section === 'scores' ? 'primary' : 'ghost'} onClick={() => { setSection('scores'); setPrintError('') }}>Scores</Button>
        <Button type="button" variant={section === 'fees' ? 'primary' : 'ghost'} onClick={() => { setSection('fees'); setPrintError('') }}>Fees report</Button>
      </div>
      {section === 'students' ? <>
      <Card className="mb-4 grid gap-3 sm:grid-cols-3">
        <SelectField label="Filter by level" value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
          <option value="">All levels</option>{levels.map((level) => <option key={level} value={level}>{level}</option>)}
        </SelectField>
        <SelectField label="Filter by round" value={selectedRoundFilter} onChange={(e) => setRoundFilter(e.target.value)}>
          <option value="">All rounds</option>{data.rounds.map((round) => <option key={round} value={round}>{round}</option>)}
        </SelectField>
        <Button type="button" className="self-end" variant="soft" onClick={printReport}><FiPrinter />Print / Save PDF</Button>
      </Card>
      {printError && <p role="alert" className="mb-3 text-sm text-red-600">{printError}</p>}
      <PageTitle title="Students" sub={`${reportRows.length} shown`} />
      {!reportRows.length ? <Empty text="No students match these filters." /> : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead className="bg-slate-100 dark:bg-slate-900">
              <tr>{['Level', 'Round', 'Roll no.', 'Student', 'Father name', 'Fee status', ...data.rounds].map((heading) => <th key={heading} className="whitespace-nowrap px-3 py-2 font-semibold">{heading}</th>)}</tr>
            </thead>
            <tbody>{reportRows.map(({ student, currentLevel, round }) => (
              <tr key={idOf(student)} className="border-t border-slate-200 dark:border-slate-800">
                <td className="px-3 py-2">{currentLevel}</td>
                <td className="px-3 py-2">{round || 'Not assigned'}</td>
                <td className="px-3 py-2">{get(student, 'roll') || '-'}</td>
                <td className="px-3 py-2 font-medium">{nameOf(student)}</td>
                <td className="px-3 py-2">{get(student, 'fatherName') || '-'}</td>
                <td className="px-3 py-2"><Badge tone={student.feeStatus === 'paid' ? 'green' : 'red'}>{student.feeStatus === 'paid' ? 'Paid' : 'Not paid'}</Badge></td>
                {data.rounds.map((item) => <td key={item} className="px-3 py-2">{student.scores?.[item] ?? '-'}</td>)}
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      </> : section === 'scores' ? <>
        <PageTitle title="Scores report" sub="View and edit student scores by round." />
        <Card className="mb-4 grid gap-3 sm:grid-cols-3">
          <SelectField label="Round" value={selectedScoreRound} onChange={(e) => setScoreRound(e.target.value)}>
            <option value="">Select a round</option>{data.rounds.map((round) => <option key={round} value={round}>{round}</option>)}
          </SelectField>
          <SelectField label="Filter by level" value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
            <option value="">All levels</option>{levels.map((level) => <option key={level} value={level}>{level}</option>)}
          </SelectField>
          <Button type="button" className="self-end" variant="soft" disabled={!selectedScoreRound} onClick={printScores}><FiPrinter />Print / Save PDF</Button>
        </Card>
        {!selectedScoreRound ? <Empty text="Add a round before viewing scores." /> : !scoreRows.length ? <Empty text="No students match this level filter." /> : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead className="bg-slate-100 dark:bg-slate-900">
                <tr>{['Level', 'Round', 'Roll no.', 'Student', 'Father name', `${selectedScoreRound} score`].map((heading) => <th key={heading} className="whitespace-nowrap px-3 py-2 font-semibold">{heading}</th>)}</tr>
              </thead>
              <tbody>{scoreRows.map(({ student, currentLevel }) => (
                <tr key={idOf(student)} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="px-3 py-2">{currentLevel}</td>
                  <td className="px-3 py-2">{student.round || '-'}</td>
                  <td className="px-3 py-2">{get(student, 'roll') || '-'}</td>
                  <td className="px-3 py-2 font-medium">{nameOf(student)}</td>
                  <td className="px-3 py-2">{get(student, 'fatherName') || '-'}</td>
                  <td className="w-36 px-3 py-2"><Field aria-label={`${selectedScoreRound} score for ${nameOf(student)}`} type="number" min="0" max="100" defaultValue={student.scores?.[selectedScoreRound] ?? ''} key={`${idOf(student)}-${selectedScoreRound}-${student.scores?.[selectedScoreRound] ?? ''}`} onBlur={(e) => saveScore(student, e.target.value)} /></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </> : <>
        <PageTitle title="Fees report" sub="Expected fees are based on each student's English level fee in Admin → Levels." />
        <Card className="mb-4 grid gap-3 sm:grid-cols-3">
          <SelectField label="Filter by class level" value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
            <option value="">All levels</option>{levels.map((level) => <option key={level} value={level}>{level}</option>)}
          </SelectField>
          <SelectField label="Filter by fee status" value={feeStatusFilter} onChange={(e) => setFeeStatusFilter(e.target.value)}>
            <option value="">All statuses</option><option value="paid">Paid</option><option value="not paid">Not paid</option>
          </SelectField>
          <Button type="button" className="self-end" variant="soft" onClick={printFees}><FiPrinter />Print / Save PDF</Button>
        </Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <Card><div className="text-sm text-slate-500">Fees marked paid</div><div className="mt-1 text-xl font-bold">{money(paidFeeTotal)}</div></Card>
          <Card><div className="text-sm text-slate-500">Outstanding fees</div><div className="mt-1 text-xl font-bold">{money(unpaidFeeTotal)}</div></Card>
          <Card><div className="text-sm text-slate-500">Students shown</div><div className="mt-1 text-xl font-bold">{feeRows.length}</div></Card>
        </div>
        <PageTitle title="Student fees" sub={`${feeRows.length} shown`} />
        {!feeRows.length ? <Empty text="No students match these fee filters." /> : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead className="bg-slate-100 dark:bg-slate-900">
                <tr>{['Class level', 'Round', 'Roll no.', 'Student', 'Father name', 'Fee level', 'Expected fee', 'Status'].map((heading) => <th key={heading} className="whitespace-nowrap px-3 py-2 font-semibold">{heading}</th>)}</tr>
              </thead>
              <tbody>{feeRows.map(({ student, currentLevel, feeLevel, fee, status }) => (
                <tr key={idOf(student)} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="px-3 py-2">{currentLevel}</td>
                  <td className="px-3 py-2">{student.round || '-'}</td>
                  <td className="px-3 py-2">{get(student, 'roll') || '-'}</td>
                  <td className="px-3 py-2 font-medium">{nameOf(student)}</td>
                  <td className="px-3 py-2">{get(student, 'fatherName') || '-'}</td>
                  <td className="px-3 py-2">{feeLevel || 'Not set'}</td>
                  <td className="px-3 py-2">{money(fee)}</td>
                  <td className="px-3 py-2"><Badge tone={status === 'paid' ? 'green' : 'red'}>{status === 'paid' ? 'Paid' : 'Not paid'}</Badge></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </>}
    </>
  )
}
