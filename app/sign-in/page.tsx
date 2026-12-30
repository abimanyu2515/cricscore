import AuthShell from '@/components/auth/AuthShell'
import SignInForm from '@/components/auth/SignInForm'

const SignInPage = () => (
  <AuthShell message="ARE YOU A THUNDERBOLT? SIGN IN OR REQUEST ACCESS.">
    <SignInForm />
  </AuthShell>
)

export default SignInPage
