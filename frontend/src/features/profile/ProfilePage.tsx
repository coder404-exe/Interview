import { useState, useEffect } from 'react'
import { useAuth } from '@/features/auth/AuthContext'
import api from '@/lib/api'
import { Loading } from '@/components/Loading'
import { User, LogOut, Edit2, ExternalLink, Link } from 'lucide-react'

interface Profile {
  id: string
  first_name: string
  last_name: string
  phone?: string
  college?: string
  degree?: string
  branch?: string
  graduation_year?: number
  experience_level?: string
  bio?: string
  github_url?: string
  linkedin_url?: string
  target_role?: string
  target_companies?: string[]
}

interface ProfilePageProps {
  onNavigateSetup: () => void
}

export function ProfilePage({ onNavigateSetup }: ProfilePageProps) {
  const { user, signOut } = useAuth()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.get<Profile>('/profile/me')
      .then((res) => setProfile(res.data))
      .catch((err) => {
        if (err.response?.status === 404) {
          // No profile yet — redirect to setup
          onNavigateSetup()
        } else {
          setError('Failed to load profile. Please try again.')
        }
      })
      .finally(() => setLoading(false))
  }, [onNavigateSetup])

  if (loading) return <Loading />
  if (error) return (
    <div className="flex min-h-screen items-center justify-center">
      <p className="text-destructive">{error}</p>
    </div>
  )
  if (!profile) return null

  return (
    <div className="min-h-screen bg-secondary py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header card */}
        <div className="rounded-xl border border-border bg-background p-6 shadow-sm flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center">
              <User className="h-7 w-7 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">
                {profile.first_name} {profile.last_name}
              </h1>
              <p className="text-sm text-muted-foreground">{user?.email}</p>
              {profile.target_role && (
                <span className="inline-block mt-1 text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                  Target: {profile.target_role}
                </span>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              id="edit-profile"
              onClick={onNavigateSetup}
              className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm text-foreground hover:bg-secondary transition-colors"
            >
              <Edit2 className="h-3.5 w-3.5" /> Edit
            </button>
            <button
              id="signout-button"
              onClick={signOut}
              className="flex items-center gap-1.5 rounded-md border border-destructive/30 px-3 py-1.5 text-sm text-destructive hover:bg-destructive/5 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </div>

        {/* Academic info */}
        <div className="rounded-xl border border-border bg-background p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-foreground uppercase tracking-wide mb-4">Academic</h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            {[
              ['College', profile.college],
              ['Degree', profile.degree],
              ['Branch', profile.branch],
              ['Graduation Year', profile.graduation_year],
              ['Experience', profile.experience_level],
              ['Phone', profile.phone],
            ].map(([label, value]) =>
              value ? (
                <div key={String(label)}>
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="text-foreground font-medium">{String(value)}</p>
                </div>
              ) : null
            )}
          </div>
        </div>

        {/* Bio */}
        {profile.bio && (
          <div className="rounded-xl border border-border bg-background p-6 shadow-sm">
            <h2 className="text-sm font-semibold text-foreground uppercase tracking-wide mb-3">Bio</h2>
            <p className="text-sm text-foreground/80 leading-relaxed">{profile.bio}</p>
          </div>
        )}

        {/* Links */}
        {(profile.github_url || profile.linkedin_url) && (
          <div className="rounded-xl border border-border bg-background p-6 shadow-sm flex gap-4">
            {profile.github_url && (
              <a href={profile.github_url} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm text-foreground hover:text-primary transition-colors">
                <Link className="h-4 w-4" /> GitHub
              </a>
            )}
            {profile.linkedin_url && (
              <a href={profile.linkedin_url} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm text-foreground hover:text-primary transition-colors">
                <ExternalLink className="h-4 w-4" /> LinkedIn
              </a>
            )}
          </div>
        )}

        {/* Next step placeholder */}
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-primary mb-1">What's next?</h2>
          <p className="text-sm text-foreground/70">
            Phase 2 will include resume upload and skill extraction. Your personalized roadmap will be generated after that.
          </p>
        </div>
      </div>
    </div>
  )
}
