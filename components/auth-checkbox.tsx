"use client"

import { Check } from "lucide-react"

interface AuthCheckboxProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export function AuthCheckbox({ label, checked, onChange }: AuthCheckboxProps) {
  return (
    <label className="flex items-center gap-2 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={`w-4 h-4 border rounded flex peer-focus-visible:ring-2 peer-focus-visible:ring-primary items-center justify-center transition-colors ${
          checked 
            ? "bg-primary border-primary" 
            : "border-muted-foreground/50 bg-transparent"
        }`}
      >
        {checked && <Check className="w-3 h-3 text-background" />}
      </span>
      <span className="text-sm text-primary">{label}</span>
    </label>
  )
}
