    'use client'

    import Link from 'next/link'
    import { useState } from 'react'
    import { useRouter } from 'next/navigation'
    import { supabaseBrowser } from '@/lib/supabase/client'

    export default function LoginPage() {
      const [mode, setMode] = useState<'login' | 'register'>('login')
      const [email, setEmail] = useState('')
      const [password, setPassword] = useState('')
      const [loading, setLoading] = useState(false)
      const [message, setMessage] = useState('')
      const [error, setError] = useState('')
      const router = useRouter()
      const supabase = supabaseBrowser()

      const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault()
        setLoading(true)
        setError('')
        setMessage('')

        if (mode === 'login') {
          const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
          setLoading(false)
          if (authError) {
            setError(authError.message)
            return
          }
          router.push('/dashboard')
          router.refresh()
          return
        }

        const { error: authError } = await supabase.auth.signUp({ email, password })
        setLoading(false)
        if (authError) {
          setError(authError.message)
          return
        }
        setMessage('Pendaftaran berhasil. Cek email untuk konfirmasi bila Supabase mengaktifkan verifikasi.')
      }

      const handleGoogleLogin = async () => {
        setError('')
        const { error: authError } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: `${window.location.origin}/auth/callback` },
        })
        if (authError) setError(authError.message)
      }

      return (
        <main className="grid min-h-screen bg-[#f6f5ef] lg:grid-cols-[1fr_480px]">
          <section className="relative hidden overflow-hidden bg-emerald-950 p-10 text-white lg:flex lg:flex-col lg:justify-between">
            <div className="absolute -left-28 -top-28 size-96 rounded-full border border-white/10" />
            <div className="absolute -bottom-40 -right-20 size-[440px] rounded-full border border-[#e2a63b]/20" />
            <Link href="/" className="relative z-10 flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-[#b44b35] font-serif text-2xl font-black">语</span>
              <span>
                <span className="block font-serif text-lg font-bold">Kartu Mandarin</span>
                <span className="text-xs text-emerald-200">Belajar sedikit, setiap hari</span>
              </span>
            </Link>
            <div className="relative z-10 max-w-xl">
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#e2a63b]">Mandarin learning path</p>
              <h1 className="mt-5 font-serif text-5xl font-black leading-tight">
                Bangun kosakata.<br />Raih percakapan.
              </h1>
              <p className="mt-5 max-w-md text-base leading-7 text-emerald-100">
                Latihan gamifikasi HSK 3.0, 3600 kosakata Level 1–5, dan kartu Mandarin dalam satu tempat.
              </p>
              <div className="mt-8 flex gap-3">
                {['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5'].map((label) => (
                  <span key={label} className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold">{label}</span>
                ))}
              </div>
            </div>
            <p className="relative z-10 text-xs text-emerald-200">发展汉语 · 初级综合 · HSK 3.0</p>
          </section>

          <section className="flex items-center justify-center px-5 py-10 sm:px-10">
            <div className="w-full max-w-sm">
              <Link href="/" className="mb-8 flex items-center gap-3 lg:hidden">
                <span className="grid size-10 place-items-center rounded-xl bg-[#b44b35] font-serif text-xl font-black text-white">语</span>
                <span className="font-serif font-bold text-emerald-950">Kartu Mandarin</span>
              </Link>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b44b35]">
                {mode === 'login' ? 'Selamat datang kembali' : 'Mulai perjalananmu'}
              </p>
              <h2 className="mt-2 font-serif text-3xl font-bold text-emerald-950">
                {mode === 'login' ? 'Masuk ke akun' : 'Daftar akun baru'}
              </h2>

              <div className="mt-7 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
                <button type="button" onClick={() => { setMode('login'); setError(''); setMessage('') }} className={`rounded-lg py-2.5 text-sm font-semibold transition ${mode === 'login' ? 'bg-white text-emerald-950 shadow-sm' : 'text-slate-500'}`}>
                  Masuk
                </button>
                <button type="button" onClick={() => { setMode('register'); setError(''); setMessage('') }} className={`rounded-lg py-2.5 text-sm font-semibold transition ${mode === 'register' ? 'bg-white text-emerald-950 shadow-sm' : 'text-slate-500'}`}>
                  Daftar
                </button>
              </div>

              <button type="button" onClick={handleGoogleLogin} className="mt-5 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-emerald-700/30 hover:bg-emerald-50/40">
                <span className="grid size-5 place-items-center rounded-full bg-white text-sm font-black text-blue-600">G</span>
                Lanjutkan dengan Google
              </button>

              <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                atau email
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <label className="block text-sm font-semibold text-slate-700">
                  Email
                  <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nama@email.com" required className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-normal outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10" />
                </label>
                <label className="block text-sm font-semibold text-slate-700">
                  Password
                  <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Minimal 6 karakter" minLength={6} required className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-normal outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10" />
                </label>
                {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
                {message && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{message}</p>}
                <button type="submit" disabled={loading} className="w-full rounded-xl bg-emerald-900 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">
                  {loading ? 'Memproses...' : mode === 'login' ? 'Masuk sekarang' : 'Buat akun'}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-slate-500">
                <Link href="/" className="font-semibold text-emerald-900 hover:underline">← Kembali ke kartu kosakata</Link>
              </p>
            </div>
          </section>
        </main>
      )
    }
