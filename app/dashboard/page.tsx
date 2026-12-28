    import { redirect } from 'next/navigation'
    import { supabaseServer } from '@/lib/supabase/server'
    import HskPractice from '@/components/HskPractice'

    export const instant = false

    export default async function DashboardPage() {
     const supabase = await supabaseServer()
     const { data: { user } } = await supabase.auth.getUser()

     if (!user) redirect('/login')

     const { data, error } = await supabase
       .from('user_progress')
       .select('score, xp, completed_at, hsk_level, lesson_topic, drill_type')
       .eq('user_id', user.id)
       .order('completed_at', { ascending: false })

     const progress = (data ?? []).map((row) => ({
       score: Number(row.score),
       xp: Number(row.xp),
       completed_at: String(row.completed_at),
       hsk_level: Number(row.hsk_level),
       lesson_topic: String(row.lesson_topic),
       drill_type: String(row.drill_type ?? 'choice'),
     }))

     return (
       <HskPractice
         userId={user.id}
         email={user.email ?? ''}
         initialProgress={progress}
         progressError={error?.message ?? null}
       />
     )
    }
