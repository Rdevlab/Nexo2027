import { FiX, FiInbox } from 'react-icons/fi'
export const cx = (...a) => a.filter(Boolean).join(' ')
const inputCls = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-900'
export function Button({ variant = 'primary', className, ...p }) {
  const v = {
    primary: 'bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400',
    soft: 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300 dark:hover:bg-emerald-900',
    ghost: 'border border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800',
    danger: 'border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950',
  }[variant]
  return <button className={cx('inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-50', v, className)} {...p} />
}
const Lbl = ({ label, children }) => (
  <label className="block text-sm"><span className="mb-1 block font-medium text-slate-600 dark:text-slate-300">{label}</span>{children}</label>
)
export const Field = ({ label, className, ...p }) => <Lbl label={label}><input className={cx(inputCls, className)} {...p} /></Lbl>
export const SelectField = ({ label, className, children, ...p }) => <Lbl label={label}><select className={cx(inputCls, className)} {...p}>{children}</select></Lbl>
export const Card = ({ className, ...p }) => <div className={cx('rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900', className)} {...p} />
export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className={cx('max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl dark:bg-slate-900 sm:rounded-2xl', wide ? 'sm:max-w-xl' : 'sm:max-w-md')}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"><FiX /></button>
        </div>
        {children}
      </div>
    </div>
  )
}
export function Badge({ tone = 'slate', children }) {
  const t = {
    slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    green: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    red: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
  }[tone]
  return <span className={cx('rounded-full px-2.5 py-0.5 text-xs font-semibold', t)}>{children}</span>
}
export const Avatar = ({ name = '?', picture, size = 'h-10 w-10' }) => (
  <span className={cx('grid shrink-0 place-items-center overflow-hidden rounded-full bg-emerald-800 font-bold text-white dark:bg-emerald-600', size)}>
    {picture
      ? <img src={picture} alt={`${name} profile`} className="h-full w-full object-cover" />
      : String(name).replace(/^(Ms|Mr|Mrs|Dr)\.?\s*/i, '').charAt(0).toUpperCase()}
  </span>
)
export const Empty = ({ text }) => (
  <div className="flex flex-col items-center gap-2 py-12 text-center text-sm text-slate-500"><FiInbox className="text-2xl" />{text}</div>
)
export const Bar = ({ value }) => (
  <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.min(100, value || 0)}%` }} /></div>
)
export const PageTitle = ({ title, sub, children }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>{sub && <p className="text-sm text-slate-500">{sub}</p>}</div>
    {children}
  </div>
)
export const Stat = ({ icon: I, label, value }) => (
  <Card className="flex items-center gap-3">
    <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-xl text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"><I /></span>
    <div><div className="text-2xl font-extrabold leading-none">{value}</div><div className="mt-1 text-xs text-slate-500">{label}</div></div>
  </Card>
)
