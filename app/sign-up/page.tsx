import { Suspense } from 'react'
import AuthShell from '@/components/auth/AuthShell'
import SignUpForm from '@/components/auth/SignUpForm'

const SignUpPage = () => (
  <AuthShell message="ACCOUNT CREATION NEEDS AN APPROVED ACCESS REQUEST.">
    <Suspense fallback={<p className="font-mono text-xs text-zinc-500">{'// LOADING...'}</p>}>
      <SignUpForm />
    </Suspense>
  </AuthShell>
)

export default SignUpPage
