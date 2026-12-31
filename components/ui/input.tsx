import * as React from "react"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-9 py-1 pointer-coarse:h-11 w-full min-w-0 rounded-md border border-input bg-inset px-3 text-sm text-foreground hover:border-line-strong focus-visible:border-ring aria-invalid:border-destructive disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Input }
