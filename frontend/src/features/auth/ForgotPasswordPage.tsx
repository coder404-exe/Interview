import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { BrainCircuit } from 'lucide-react'

const schema = z.object({
  email: z.string().email('Enter a valid email'),
})
type FormValues = z.infer<typeof schema>

interface ForgotPasswordPageProps {
  onNavigateLogin: () => void
}

export function ForgotPasswordPage({ onNavigateLogin }: ForgotPasswordPageProps) {
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (values: FormValues) => {
    setLoading(true)
    setServerError(null)
    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) {
      setServerError(error.message)
    } else {
      setSent(true)
    }
    setLoading(false)
  }

  if (sent) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-secondary p-4">
        <div className="w-full max-w-md rounded-xl border border-border bg-background p-8 shadow-sm text-center">
          <h2 className="text-xl font-bold text-foreground mb-3">Check your email</h2>
          <p className="text-muted-foreground text-sm">
            If an account exists with that email, we've sent a password reset link.
          </p>
          <button onClick={onNavigateLogin} className="mt-6 text-primary hover:underline text-sm font-medium">
            Back to sign in
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-secondary p-4">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-8">
          <BrainCircuit className="h-10 w-10 text-primary mb-3" />
          <h1 className="text-2xl font-bold text-foreground">Reset your password</h1>
          <p className="text-muted-foreground text-sm mt-1">We'll send you a reset link</p>
        </div>
        <div className="rounded-xl border border-border bg-background p-8 shadow-sm">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label htmlFor="forgot-email" className="block text-sm font-medium text-foreground mb-1">
                Email
              </label>
              <input
                id="forgot-email"
                type="email"
                placeholder="you@university.edu"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                {...register('email')}
              />
              {errors.email && <p className="mt-1 text-xs text-destructive">{errors.email.message}</p>}
            </div>
            {serverError && (
              <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3">
                <p className="text-sm text-destructive">{serverError}</p>
              </div>
            )}
            <button
              id="forgot-submit"
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {loading ? 'Sending…' : 'Send reset link'}
            </button>
          </form>
          <p className="mt-4 text-center text-sm">
            <button onClick={onNavigateLogin} className="text-primary hover:underline font-medium">
              Back to sign in
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
