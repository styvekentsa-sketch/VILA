import { Building2, KeyRound, ShieldCheck } from 'lucide-react'

const ACCOUNTS = [
  { role: 'Tenant', email: 'tenant@vila.test', icon: KeyRound },
  { role: 'Landlord', email: 'landlord@vila.test', icon: Building2 },
  { role: 'Admin', email: 'admin@vila.test', icon: ShieldCheck },
]

/** Fills the login form during the demonstration. Left out of production builds. */
export default function DemoAccounts({ onPick }) {
  if (!import.meta.env.DEV) return null
  return (
    <fieldset className="mt-6 rounded-xl border border-dashed border-line p-4">
      <legend className="px-2 text-sm font-medium text-muted">Demo accounts</legend>
      <div className="grid grid-cols-3 gap-2">
        {ACCOUNTS.map(({ role, email, icon: Icon }) => (
          <button key={role} type="button" onClick={() => onPick({ email, password: 'password' })}
            className="grid justify-items-center gap-1 rounded-xl border border-line p-3 text-sm font-medium hover:border-coral">
            <Icon className="size-5 text-coral" /> {role}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
