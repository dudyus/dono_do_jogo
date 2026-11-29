"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Home, Wallet, History } from "lucide-react"
import { UserDropdown } from "@/components/user-dropdown"

export function Header() {
  const pathname = usePathname()

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-4 sm:flex-nowrap sm:px-8 border-b border-border">
      <div className="flex items-center gap-2">
        <Link href="/" className="text-primary font-bold text-xl sm:text-2xl">
          Dono do Jogo
        </Link>
      </div>

      <nav aria-label="Navegação principal" className="order-last flex w-full items-center justify-between gap-3 sm:order-none sm:w-auto sm:justify-start sm:gap-6">
        <NavItem href="/" icon={<Home className="w-4 h-4" />} label="Início" active={pathname === "/"} />
        <NavItem href="/banca" icon={<Wallet className="w-4 h-4" />} label="Carteira" active={pathname === "/banca"} />
        <NavItem href="/historico" icon={<History className="w-4 h-4" />} label="Histórico" active={pathname === "/historico"} />
      </nav>

      <UserDropdown />
    </header>
  )
}

function NavItem({ href, icon, label, active = false }: { href: string; icon: React.ReactNode; label: string; active?: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-2 text-sm transition-colors ${
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {icon}
      <span>{label}</span>
    </Link>
  )
}
