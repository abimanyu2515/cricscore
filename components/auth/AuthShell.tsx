interface AuthShellProps {
  message: string
  children: React.ReactNode
}

const AuthShell = ({ message, children }: AuthShellProps) => (
  <main className="min-h-screen flex flex-col items-center justify-center gap-6 px-6 py-10">
    <div className="text-center font-mono">
      <h1 className="text-2xl">
        <span className="text-cyan-300">CRIC</span>
        <span className="text-[#b9e03c]">SCORE</span>
      </h1>
      <p className="mt-2 text-xs text-zinc-500">{message}</p>
    </div>
    {children}
  </main>
)

export default AuthShell
