    import { redirect } from 'next/navigation'
    import { supabaseServer } from '@/lib/supabase/server'
    import FileUploader from '@/components/FileUploader'
    import LogoutButton from '@/components/LogoutButton'

    export const instant = false

    export default async function DashboardPage() {
    const supabase = await supabaseServer()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) redirect('/login')

    return (
        <main className="max-w-xl mx-auto mt-12 p-6 space-y-6">
        <div className="flex justify-between items-center border-b pb-4">
            <div>
            <h1 className="text-xl font-bold">Dashboard</h1>
            <p className="text-sm text-gray-500">{user.email}</p>
            </div>
            <LogoutButton />
        </div>

        <FileUploader userId={user.id} />
        </main>
    )
    }
