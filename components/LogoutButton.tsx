    'use client'

    import { useRouter } from 'next/navigation'
    import { supabaseBrowser } from '@/lib/supabase/client'
    import { useLanguage } from '@/components/LanguageProvider'

    export default function LogoutButton() {
    const router = useRouter()
    const supabase = supabaseBrowser()
        const { language } = useLanguage()

    const handleLogout = async () => {
        await supabase.auth.signOut()
        router.push('/login')
        router.refresh()
    }

    return (
        <button
        type="button"
        onClick={handleLogout}
        className="px-4 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50"
        >
        {language === 'id' ? 'Keluar' : 'Log out'}
        </button>
    )
    }
