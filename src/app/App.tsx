import { Auth, useIdentity } from '../features/Auth'
import { useStore } from '../data/store'
function Workspace({owner}:{owner:string}) {
  const {data,status,error}=useStore(owner)
  return <main><h1>Today</h1><p>{status} · {data.tasks.length} tasks</p>{error}</main>
}
export default function App() {
  const user=useIdentity()
  return user === undefined ? <p role="status">Opening Pace…</p> : user ? <Workspace key={user} owner={user}/> : <Auth/>
}
