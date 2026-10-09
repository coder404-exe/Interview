import { useEffect, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import api from '@/lib/api'

export function ResumeParsingStatus() {
  const search = useSearch({ strict: false }) as { id?: string }
  const [status, setStatus] = useState('pending')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    if (!search.id) {
      navigate({ to: '/resume/upload' })
      return
    }

    const interval = setInterval(async () => {
      try {
        const res = await api.get(`/resume/${search.id}/status`)
        setStatus(res.data.status)
        if (res.data.status === 'completed') {
          clearInterval(interval)
          navigate({ to: '/resume/confirm', search: { id: search.id } })
        } else if (res.data.status === 'failed') {
          clearInterval(interval)
          setError('Parsing failed. Please try again or fill your profile manually.')
        }
      } catch (err) {
        console.error(err)
      }
    }, 2000)

    return () => clearInterval(interval)
  }, [search.id, navigate])

  return (
    <div className="flex flex-col items-center justify-center h-64">
      <h2 className="text-xl font-semibold mb-4">Parsing your resume...</h2>
      {status === 'pending' && <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>}
      {error && <p className="text-red-500 mt-4">{error}</p>}
    </div>
  )
}
