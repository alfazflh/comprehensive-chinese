    'use client'

    import { useState } from 'react'
    import { supabaseBrowser } from '@/lib/supabase/client'

    export default function FileUploader({ userId }: { userId: string }) {
    const [uploading, setUploading] = useState(false)
    const [uploadedUrl, setUploadedUrl] = useState<string | null>(null)
    const supabase = supabaseBrowser()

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
        const { data } = supabase.storage.from('uploads').getPublicUrl(filePath)
        setUploadedUrl(data.publicUrl)
        }
    }

    return (
        <div className="p-5 border rounded-xl space-y-4">
        <label className="block font-medium">Upload File (Gambar, PDF, Dokumen, dll)</label>
        <input type="file" onChange={handleUpload} disabled={uploading} className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-black file:text-white hover:file:bg-gray-800" />
        {uploading && <p className="text-sm text-blue-600">Sedang mengunggah...</p>}
        {uploadedUrl && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm break-all">
            <p className="font-semibold text-green-800 mb-1">Berhasil diunggah!</p>
            <a href={uploadedUrl} target="_blank" rel="noreferrer" className="text-blue-600 underline">{uploadedUrl}</a>
            </div>
        )}
        </div>
    )
    }
