"use client";

import { useId } from "react";
import { label as humanize } from "@/lib/format";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

// Radix reserves the empty string, so "All" has its own value here.
const ALL = "ALL";

export function FilterSelect({
  name,
  value,
  options,
  onChange,
  text = humanize,
  allLabel = "All",
}: {
  name: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  text?: (option: string) => string;
  // Null removes the "All" choice, for settings that always have a value.
  allLabel?: string | null;
}) {
  const id = useId();
  return (
    <div className="grid min-w-0 gap-1">
      <Label htmlFor={id} className="text-xs font-normal text-muted-foreground">
        {name}
      </Label>
      <Select value={value || ALL} onValueChange={(next) => onChange(next === ALL ? "" : next)}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {allLabel !== null && <SelectItem value={ALL}>{allLabel}</SelectItem>}
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {text(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
