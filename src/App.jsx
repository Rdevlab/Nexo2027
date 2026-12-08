import { FiAlertTriangle } from 'react-icons/fi'
import { DataProvider, useData } from './lib/store'
import { isAdmin } from './lib/model'
import { Button } from './components/ui'
import AuthPage from './pages/Auth'
import TeacherApp from './pages/Teacher'
import AdminApp from './pages/Admin'

function Notice({ title, children, retry }) {
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="max-w-md space-y-3 text-center">
        <FiAlertTriangle className="mx-auto text-3xl text-amber-500" /><h1 className="text-xl font-bold">{title}</h1>
        <div className="text-sm text-slate-500">{children}</div>{retry && <Button onClick={retry}>Try again</Button>}
      </div>
    </div>
  )
}
function Root() {
  const { data, error, user, reload } = useData()
  if (error === 'missing-config') return <Notice title="Database is not configured">Copy <code>.env.example</code> to <code>.env</code>, fill in your database connection settings, then restart <code>npm run dev</code>.</Notice>
  if (error) return <Notice title="Could not load the data" retry={reload}>{error}</Notice>
  if (!data) return <div className="grid min-h-screen place-items-center text-slate-500">Loading from database...</div>
  if (!user) return <AuthPage />
  return isAdmin(user) ? <AdminApp /> : <TeacherApp />
}
export default function App() { return <DataProvider><Root /></DataProvider> }
