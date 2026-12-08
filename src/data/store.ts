import { useQuery, useQueryClient } from '@tanstack/react-query'
import { backend } from './client'
import { changeSchema, dataSchema, empty, type Change } from './model'
export function useStore(owner: string) {
  const qc = useQueryClient()
  const queryKey = ['workspace', owner]
  const query = useQuery({queryKey, queryFn: async () => {
    const tables = ['tasks','categories','focus_sessions'] as const
    const entries = await Promise.all(tables.map(async table => {
      const { data,error } = await backend().from(table).select('*').eq('user_id',owner)
      if (error) throw error
      return [table,data]
    }))
    return dataSchema.parse(Object.fromEntries(entries))
  }})
  async function save(changes: Change[]) {
    const {error} = await backend().rpc('pace_apply',{changes:changes.map(c=>changeSchema.parse(c))})
    if (error) throw new Error(error.message)
    await qc.invalidateQueries({queryKey})
  }
  return {data:query.data ?? empty(),save,status:query.isFetching?'Syncing':'Synced',error:query.error?.message}
}
