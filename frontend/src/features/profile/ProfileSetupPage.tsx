import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useAuth } from '@/features/auth/AuthContext'
import api from '@/lib/api'

// Use a flat string-based schema so react-hook-form inputs stay as strings
// We convert graduation_year on submit, not in zod
const schema = z.object({
  first_name: z.string().min(1, 'First name is required').max(100),
  last_name: z.string().min(1, 'Last name is required').max(100),
  phone: z.string().optional(),
  college: z.string().optional(),
  degree: z.string().optional(),
  branch: z.string().optional(),
  graduation_year: z.string().optional(),
  experience_level: z.enum(['fresher', 'intern', '1-2 years', '3-5 years', '5+ years']).optional(),
  bio: z.string().max(500, 'Bio must be under 500 characters').optional(),
  github_url: z.union([z.string().url('Enter a valid URL'), z.literal('')]).optional(),
  linkedin_url: z.union([z.string().url('Enter a valid URL'), z.literal('')]).optional(),
  target_role: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

interface ProfileSetupPageProps {
  onComplete: () => void
}

export function ProfileSetupPage({ onComplete }: ProfileSetupPageProps) {
  const { user } = useAuth()
  const [serverError, setServerError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { experience_level: 'fresher' },
  })

  const onSubmit = async (values: FormValues) => {
    setLoading(true)
    setServerError(null)
    try {
      const graduation_year = values.graduation_year
        ? parseInt(values.graduation_year, 10)
        : null
      const payload = {
        ...values,
        graduation_year,
        github_url: values.github_url || null,
        linkedin_url: values.linkedin_url || null,
        experience_level: values.experience_level || null,
      }
      await api.post('/profile/me', payload)
      onComplete()
    } catch (err: unknown) {
      const msg = err && typeof err === 'object' && 'response' in err
        ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
        : null
      setServerError(msg || 'Failed to save profile. Please try again.')
    }
    setLoading(false)
  }

  const inputClass =
    'w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring'
  const labelClass = 'block text-sm font-medium text-foreground mb-1'
  const errorClass = 'mt-1 text-xs text-destructive'

  return (
    <div className="min-h-screen bg-secondary py-10 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-foreground">Set up your profile</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Tell us about yourself so we can personalize your preparation journey.
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Signed in as <span className="font-medium">{user?.email}</span>
          </p>
        </div>

        <div className="rounded-xl border border-border bg-background p-8 shadow-sm">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {/* Name */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="first-name" className={labelClass}>
                  First name <span className="text-destructive">*</span>
                </label>
                <input id="first-name" className={inputClass} placeholder="Arjun" {...register('first_name')} />
                {errors.first_name && <p className={errorClass}>{errors.first_name.message}</p>}
              </div>
              <div>
                <label htmlFor="last-name" className={labelClass}>
                  Last name <span className="text-destructive">*</span>
                </label>
                <input id="last-name" className={inputClass} placeholder="Sharma" {...register('last_name')} />
                {errors.last_name && <p className={errorClass}>{errors.last_name.message}</p>}
              </div>
            </div>

            {/* Academic */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="college" className={labelClass}>College / University</label>
                <input id="college" className={inputClass} placeholder="IIT Bombay" {...register('college')} />
              </div>
              <div>
                <label htmlFor="degree" className={labelClass}>Degree</label>
                <input id="degree" className={inputClass} placeholder="B.Tech" {...register('degree')} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="branch" className={labelClass}>Branch / Major</label>
                <input id="branch" className={inputClass} placeholder="Computer Science" {...register('branch')} />
              </div>
              <div>
                <label htmlFor="graduation-year" className={labelClass}>Graduation year</label>
                <input
                  id="graduation-year"
                  type="number"
                  className={inputClass}
                  placeholder="2026"
                  {...register('graduation_year')}
                />
                {errors.graduation_year && <p className={errorClass}>{errors.graduation_year.message}</p>}
              </div>
            </div>

            {/* Experience */}
            <div>
              <label htmlFor="experience-level" className={labelClass}>Experience level</label>
              <select id="experience-level" className={inputClass} {...register('experience_level')}>
                <option value="fresher">Fresher</option>
                <option value="intern">Intern</option>
                <option value="1-2 years">1–2 years</option>
                <option value="3-5 years">3–5 years</option>
                <option value="5+ years">5+ years</option>
              </select>
            </div>

            {/* Target role */}
            <div>
              <label htmlFor="target-role" className={labelClass}>Target role</label>
              <input id="target-role" className={inputClass} placeholder="Software Engineer" {...register('target_role')} />
            </div>

            {/* Bio */}
            <div>
              <label htmlFor="bio" className={labelClass}>Short bio</label>
              <textarea
                id="bio"
                rows={3}
                className={inputClass}
                placeholder="I'm a CS student passionate about system design..."
                {...register('bio')}
              />
              {errors.bio && <p className={errorClass}>{errors.bio.message}</p>}
            </div>

            {/* Links */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="github-url" className={labelClass}>GitHub URL</label>
                <input id="github-url" className={inputClass} placeholder="https://github.com/you" {...register('github_url')} />
                {errors.github_url && <p className={errorClass}>{errors.github_url.message}</p>}
              </div>
              <div>
                <label htmlFor="linkedin-url" className={labelClass}>LinkedIn URL</label>
                <input id="linkedin-url" className={inputClass} placeholder="https://linkedin.com/in/you" {...register('linkedin_url')} />
                {errors.linkedin_url && <p className={errorClass}>{errors.linkedin_url.message}</p>}
              </div>
            </div>

            {serverError && (
              <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3">
                <p className="text-sm text-destructive">{serverError}</p>
              </div>
            )}

            <button
              id="profile-setup-submit"
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-primary py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {loading ? 'Saving…' : 'Save and continue'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
