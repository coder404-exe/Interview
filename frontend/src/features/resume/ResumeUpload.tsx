import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import api from '@/lib/api'

export function ResumeUpload() {
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
    }
  }

  const handleUpload = async () => {
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await api.post('/resume/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      navigate({ to: '/resume/status', search: { id: res.data.resume_id } })
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Upload failed')
      setUploading(false)
    }
  }

  return (
    <div className="max-w-md mx-auto mt-10 p-6 bg-white rounded-lg shadow-md border border-gray-200">
      <h2 className="text-2xl font-semibold mb-6">Upload Your Resume</h2>
      <p className="text-gray-600 mb-4">
        We'll automatically extract your education, experience, and skills to personalize your interview prep.
      </p>
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">Select PDF or DOCX</label>
        <input 
          type="file" 
          accept=".pdf,.docx" 
          onChange={handleFileChange}
          className="block w-full text-sm text-gray-500
            file:mr-4 file:py-2 file:px-4
            file:rounded-full file:border-0
            file:text-sm file:font-semibold
            file:bg-indigo-50 file:text-indigo-700
            hover:file:bg-indigo-100"
        />
      </div>
      {error && <p className="text-red-500 text-sm mb-4">{error}</p>}
      <button 
        onClick={handleUpload} 
        disabled={!file || uploading}
        className="w-full bg-indigo-600 text-white font-medium py-2 px-4 rounded hover:bg-indigo-700 disabled:opacity-50"
      >
        {uploading ? 'Uploading...' : 'Upload & Continue'}
      </button>
    </div>
  )
}
