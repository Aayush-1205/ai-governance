import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "field-sizing-content min-h-20 py-2 w-full min-w-0 rounded-md border border-input bg-inset px-3 text-sm text-foreground hover:border-line-strong focus-visible:border-ring aria-invalid:border-destructive disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
