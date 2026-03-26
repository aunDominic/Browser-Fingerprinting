import Link from "next/link"

type AppViewRailProps = {
  active: "dashboard" | "canvas"
}

const VIEWS = [
  { href: "/", label: "Dashboard", key: "dashboard" },
  { href: "/canvas", label: "Canvas Lab", key: "canvas" },
] as const

export function AppViewRail({ active }: AppViewRailProps) {
  return (
    <nav className="viewRail" aria-label="Application views">
      {VIEWS.map(view => (
        <Link
          key={view.key}
          href={view.href}
          className={`viewChip ${active === view.key ? "is-active" : ""}`}
        >
          {view.label}
        </Link>
      ))}
    </nav>
  )
}
