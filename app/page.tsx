import FlashcardLibrary from '@/components/FlashcardLibrary'
import { supabaseServer } from '@/lib/supabase/server'

export const instant = false

export default async function HomePage() {
  const supabase = await supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()

  return <FlashcardLibrary isSignedIn={Boolean(user)} />
}
