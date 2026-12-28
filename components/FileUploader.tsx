    'use client'

    import { useState, useEffect, useCallback } from 'react'
    import { supabaseBrowser } from '@/lib/supabase/client'

    type FileItem = {
    name: string
    id: string | null
    created_at: string | null
    }


    export default function FileUploader({ userId }: { userId: string }) {
    const [uploading, setUploading] = useState(false)
    const [files, setFiles] = useState<FileItem[]>([])
    const [loadingFiles, setLoadingFiles] = useState(true)
    const supabase = supabaseBrowser()

    // Ambil daftar file dari folder userId
    const fetchFiles = useCallback(async () => {
        setLoadingFiles(true)
        const { data, error } = await supabase.storage.from('uploads').list(userId, {
        limit: 100,
        sortBy: { column: 'created_at', order: 'desc' },
        })

        if (!error && data) {
        setFiles(data.filter((f) => f.name !== '.emptyFolderPlaceholder'))
        }
        setLoadingFiles(false)
    }, [supabase, userId])

    useEffect(() => {
        fetchFiles()
    }, [fetchFiles])

    // Upload file baru
    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        if (file.size > 10 * 1024 * 1024) return alert('Ukuran file maksimal 10MB')

        setUploading(true)
        const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_')
        const filePath = `${userId}/${Date.now()}-${cleanFileName}`

        const { error } = await supabase.storage.from('uploads').upload(filePath, file)
        setUploading(false)

        if (error) {
        alert('Gagal upload: ' + error.message)
        } else {
        e.target.value = '' // Reset input file
        fetchFiles() // Refresh daftar file otomatis
        }
    }

    // Hapus file
    const handleDelete = async (fileName: string) => {
        if (!confirm(`Yakin ingin menghapus ${fileName}?`)) return

        const { error } = await supabase.storage
        .from('uploads')
        .remove([`${userId}/${fileName}`])

        if (error) {
        alert('Gagal menghapus: ' + error.message)
        } else {
        fetchFiles()
        }
    }

    return (
        <div className="space-y-6">
        {/* Kotak Upload */}
        <div className="p-5 border rounded-xl space-y-3">
            <label className="block font-medium">Upload File Baru (Gambar, PDF, Dokumen, dll)</label>
            <input
            type="file"
            onChange={handleUpload}
            disabled={uploading}
            className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-black file:text-white hover:file:bg-gray-800"
            />
            {uploading && <p className="text-sm text-blue-600">Sedang mengunggah...</p>}
        </div>

        {/* Daftar File */}
        <div className="p-5 border rounded-xl space-y-4">
            <h2 className="font-semibold">File Saya ({files.length})</h2>

            {loadingFiles ? (
            <p className="text-sm text-gray-500">Memuat daftar file...</p>
            ) : files.length === 0 ? (
            <p className="text-sm text-gray-400">Belum ada file yang di-upload.</p>
            ) : (
            <ul className="divide-y">
                {files.map((file) => {
                const { data } = supabase.storage
                    .from('uploads')
                    .getPublicUrl(`${userId}/${file.name}`)

                return (
                    <li key={file.id || file.name} className="py-3 flex items-center justify-between gap-4">
                    <span className="text-sm truncate">{file.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                        <a
                        href={data.publicUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 text-xs bg-gray-100 rounded-md hover:bg-gray-200"
                        >
                        Buka
                        </a>
                        <button
                        onClick={() => handleDelete(file.name)}
                        className="px-3 py-1.5 text-xs text-red-600 bg-red-50 rounded-md hover:bg-red-100"
                        >
                        Hapus
                        </button>
                    </div>
                    </li>
                )
                })}
            </ul>
            )}
        </div>
        </div>
    )
    }
