import { useEffect, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import api from '@/lib/api'

export function ResumeConfirm() {
  const search = useSearch({ strict: false }) as { id?: string }
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    if (!search.id) return
    api.get(`/resume/${search.id}/parsed`)
      .then(res => {
        setData(res.data)
        setLoading(false)
      })
      .catch(err => {
        console.error(err)
        setLoading(false)
      })
  }, [search.id])

  const handleConfirm = async () => {
    try {
      await api.post(`/resume/${search.id}/confirm`, data)
      navigate({ to: '/profile' }) // Done with onboarding
    } catch (err) {
      console.error(err)
    }
  }

  if (loading) return <div>Loading extracted data...</div>
  if (!data) return <div>Failed to load data.</div>

  return (
    <div className="max-w-2xl mx-auto mt-10 p-6 bg-white rounded-lg shadow-md border border-gray-200">
      <h2 className="text-2xl font-semibold mb-6">Confirm Your Details</h2>
      
      <div className="mb-6">
        <h3 className="text-lg font-medium mb-2 border-b pb-2">Skills Found</h3>
        <div className="flex flex-wrap gap-2">
          {data.skills?.map((skill: string) => (
            <span key={skill} className="bg-indigo-100 text-indigo-800 px-3 py-1 rounded-full text-sm">
              {skill}
            </span>
          ))}
          {(!data.skills || data.skills.length === 0) && <p className="text-gray-500 text-sm">No skills automatically detected.</p>}
        </div>
      </div>

      <div className="mb-6">
        <h3 className="text-lg font-medium mb-2 border-b pb-2">Experience</h3>
        {data.experience?.map((exp: any, i: number) => (
          <div key={i} className="mb-2 text-sm text-gray-700">
            <strong>{exp.company}</strong> - {exp.title}
          </div>
        ))}
      </div>

      <div className="mb-6">
        <h3 className="text-lg font-medium mb-2 border-b pb-2">Education</h3>
        {data.education?.map((edu: any, i: number) => (
          <div key={i} className="mb-2 text-sm text-gray-700">
            <strong>{edu.institution}</strong> {edu.degree && `- ${edu.degree}`}
          </div>
        ))}
      </div>

      <button 
        onClick={handleConfirm}
        className="w-full bg-emerald-600 text-white font-medium py-2 px-4 rounded hover:bg-emerald-700"
      >
        Looks Good! Confirm & Continue
      </button>
    </div>
  )
}
