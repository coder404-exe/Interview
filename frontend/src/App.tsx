import { RouterProvider, createRouter, createRoute, createRootRoute, useNavigate, Navigate } from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, useAuth } from './features/auth/AuthContext'
import { LoginPage } from './features/auth/LoginPage'
import { SignupPage } from './features/auth/SignupPage'
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage'
import { ResetPasswordPage } from './features/auth/ResetPasswordPage'
import { ProfileSetupPage } from './features/profile/ProfileSetupPage'
import { ProfilePage } from './features/profile/ProfilePage'
import { ResumeUpload } from './features/resume/ResumeUpload'
import { ResumeParsingStatus } from './features/resume/ResumeParsingStatus'
import { ResumeConfirm } from './features/resume/ResumeConfirm'
import { NotFound } from './components/NotFound'
import { Loading } from './components/Loading'
import { ErrorBoundary } from './components/ErrorBoundary'

const queryClient = new QueryClient()

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  if (!user) {
    return <Navigate to="/login" />
  }
  return <>{children}</>
}

const rootRoute = createRootRoute({
  errorComponent: () => <ErrorBoundary />,
  notFoundComponent: () => <NotFound />,
})

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: function Login() {
    const { user, loading } = useAuth()
    const navigate = useNavigate()
    
    if (loading) return <Loading />
    if (user) {
      return <Navigate to="/profile" />
    }
    
    return (
      <LoginPage
        onNavigateSignup={() => navigate({ to: '/signup' })}
        onNavigateForgot={() => navigate({ to: '/forgot-password' })}
      />
    )
  },
})

const signupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/signup',
  component: function Signup() {
    const navigate = useNavigate()
    return <SignupPage onNavigateLogin={() => navigate({ to: '/login' })} />
  },
})

const forgotPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/forgot-password',
  component: function ForgotPassword() {
    const navigate = useNavigate()
    return <ForgotPasswordPage onNavigateLogin={() => navigate({ to: '/login' })} />
  },
})

const resetPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/reset-password',
  component: function ResetPwd() {
    const navigate = useNavigate()
    return <ResetPasswordPage onSuccess={() => navigate({ to: '/login' })} />
  },
})

const profileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/profile',
  component: function Profile() {
    const navigate = useNavigate()
    return (
      <ProtectedRoute>
        <ProfilePage onNavigateSetup={() => navigate({ to: '/profile/setup' })} />
      </ProtectedRoute>
    )
  },
})

const profileSetupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/profile/setup',
  component: function ProfileSetup() {
    const navigate = useNavigate()
    return (
      <ProtectedRoute>
        <ProfileSetupPage onComplete={() => navigate({ to: '/resume/upload' })} />
      </ProtectedRoute>
    )
  },
})

const resumeUploadRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/resume/upload',
  component: function ResumeUploadPage() {
    return (
      <ProtectedRoute>
        <ResumeUpload />
      </ProtectedRoute>
    )
  },
})

const resumeStatusRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/resume/status',
  component: function ResumeStatusPage() {
    return (
      <ProtectedRoute>
        <ResumeParsingStatus />
      </ProtectedRoute>
    )
  },
})

const resumeConfirmRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/resume/confirm',
  component: function ResumeConfirmPage() {
    return (
      <ProtectedRoute>
        <ResumeConfirm />
      </ProtectedRoute>
    )
  },
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: function Index() {
    const { user, loading } = useAuth()
    if (loading) return <Loading />
    return <Navigate to={user ? '/profile' : '/login'} />
  },
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  signupRoute,
  forgotPasswordRoute,
  resetPasswordRoute,
  profileRoute,
  profileSetupRoute,
  resumeUploadRoute,
  resumeStatusRoute,
  resumeConfirmRoute,
])

const router = createRouter({ routeTree })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  )
}

export default App
