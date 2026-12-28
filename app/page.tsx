import { redirect } from 'next/navigation'
import { supabaseServer } from '@/lib/supabase/server'

export const instant = false

export default async function HomePage() {
  const supabase = await supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()

  if (user) {
    redirect('/dashboard')
  } else {
    redirect('/login')
  }
}
