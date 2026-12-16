import ThemeSwitch from './ThemeSwitch.jsx'

export default function AuthCard({ title, subtitle, children }) {
  return (
    <div className="grid min-h-full place-items-center px-4 py-8">
      <div className="card w-full max-w-md p-6 md:p-8">
        <img src="/vila-logo.png" alt="VILA" className="mb-5 size-14 rounded-xl border border-line bg-white p-1" />
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-1 mb-6 text-muted">{subtitle}</p>
        {children}
        <ThemeSwitch className="mt-6 border-t border-line pt-5 md:hidden" />
      </div>
    </div>
  )
}
