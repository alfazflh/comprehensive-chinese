import { redirect } from 'next/navigation'
import { supabaseServer } from '@/lib/supabase/server'
import FileUploader from '@/components/FileUploader'

export default async function DashboardPage() {
  const supabase = await supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  return (
    <main className="max-w-xl mx-auto mt-12 p-6 space-y-6">
      <div className="border-b pb-4">
        <h1 className="text-xl font-bold">Dashboard</h1>
        <p className="text-sm text-gray-500">Login sebagai: {user.email}</p>
      </div>
      <FileUploader userId={user.id} />
    </main>
  )
}
