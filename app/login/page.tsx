    'use client'

    import { useState } from 'react'
    import { useRouter } from 'next/navigation'
    import { supabaseBrowser } from '@/lib/supabase/client'

    export default function LoginPage() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const router = useRouter()
    const supabase = supabaseBrowser()

    const handleEmailLogin = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        setLoading(false)
        if (error) return alert('Gagal login: ' + error.message)
        router.push('/dashboard')
        router.refresh()
    }

    const handleSignUp = async () => {
        if (!email || !password) return alert('Isi email dan password dulu ya')
        setLoading(true)
        const { error } = await supabase.auth.signUp({ email, password })
        setLoading(false)
        if (error) return alert('Gagal daftar: ' + error.message)
        alert('Berhasil daftar! Cek email untuk konfirmasi atau langsung coba masuk.')
    }

    const handleGoogleLogin = async () => {
        await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback` },
        })
    }

    return (
        <div className="max-w-sm mx-auto mt-20 p-6 border rounded-xl space-y-4">
        <h1 className="text-xl font-bold text-center">Masuk ke Aplikasi</h1>
        <button type="button" onClick={handleGoogleLogin} className="w-full py-2.5 border rounded-lg font-medium hover:bg-gray-50">
            Lanjutkan dengan Google
        </button>
        <div className="text-center text-xs text-gray-400">ATAU</div>
        <form onSubmit={handleEmailLogin} className="space-y-3">
            <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full p-2.5 border rounded-lg" required />
            <input type="password" placeholder="Password (min. 6 karakter)" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full p-2.5 border rounded-lg" required />
            <div className="flex gap-2">
            <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-black text-white rounded-lg font-medium disabled:opacity-50">
                {loading ? 'Proses...' : 'Masuk'}
            </button>
            <button type="button" onClick={handleSignUp} disabled={loading} className="flex-1 py-2.5 border border-black rounded-lg font-medium disabled:opacity-50">
                Daftar Baru
            </button>
            </div>
        </form>
        </div>
    )
    }
