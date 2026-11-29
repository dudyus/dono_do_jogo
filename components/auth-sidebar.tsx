import Link from "next/link"

interface AuthSidebarProps {
  title: string
  subtitle: string
  ctaText: string
  ctaButtonText: string
  ctaHref: string
}

export function AuthSidebar({
  title,
  subtitle,
  ctaText,
  ctaButtonText,
  ctaHref,
}: AuthSidebarProps) {
  return (
    <div className="flex flex-col items-center justify-center bg-primary px-5 py-7 sm:p-12 text-center">
      
      <h1 className="text-3xl font-bold text-primary-foreground mb-3 sm:text-5xl sm:mb-6 text-balance leading-tight">
        {title}
      </h1>

      <p className="text-primary-foreground text-base mb-4 sm:text-xl sm:mb-12 max-w-md leading-relaxed">
        {subtitle}
      </p>

      <p className="text-primary-foreground text-base mb-3 sm:mb-4 sm:mt-12">
        {ctaText}
      </p>

      <Link
        href={ctaHref}
        className="w-full max-w-xs bg-primary-foreground text-primary py-3 rounded-md font-medium hover:bg-primary-foreground/90 transition-colors"
      >
        {ctaButtonText}
      </Link>

    </div>
  )
}