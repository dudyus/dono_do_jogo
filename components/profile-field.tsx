"use client"

import { useId } from "react"

interface ProfileFieldProps {
  label: string
  value: string
  type?: "text" | "password"
  buttonText: string
  buttonVariant?: "primary" | "warning"
  onEdit?: () => void
}

export function ProfileField({
  label,
  value,
  type = "text",
  buttonText,
  buttonVariant = "primary",
  onEdit,
}: ProfileFieldProps) {
  const id = useId()
  const displayValue = type === "password" ? "•".repeat(12) : value

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-3">
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block text-sm text-primary mb-2">{label}</label>
        <input
          id={id}
          type={type}
          value={displayValue}
          readOnly
          className="w-full bg-input border border-border rounded-md px-4 py-2.5 text-foreground text-sm focus:outline-none"
        />
      </div>
      <button
        onClick={onEdit}
        className={`self-start sm:self-auto px-2 sm:px-4 py-2.5 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
          buttonVariant === "warning"
            ? "bg-amber-600 hover:bg-amber-700 text-white"
            : "bg-primary hover:bg-primary/80 text-primary-foreground"
        }`}
      >
        {buttonText}
      </button>
    </div>
  )
}
