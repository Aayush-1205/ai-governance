"use client";

import { DeploymentStage } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { useCreateSystem, useUpdateSystem } from "@/hooks/use-governance-queries";
import { label } from "@/lib/format";
import {
  CLEARABLE_PROFILE_FIELDS,
  CreateAiSystemSchema,
  HumanOversightSchema,
  LIMITS,
  SystemTypeSchema,
} from "@/lib/schemas";
import { Surface } from "./Surface";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";

export type SystemFormValues = {
  name: string;
  department: string;
  systemType: string;
  deploymentStage: string;
  description: string;
  usagePurpose: string;
  vendor: string;
  modelVersion: string;
  affectedUserGroup: string;
  docsUrl: string;
  humanOversightLevel: string;
  handlesPersonalData: boolean;
  gdprApplicable: boolean;
  highImpactDomain: boolean;
  dataCategories: string;
  complianceFrameworks: string;
  subprocessors: string;
};

const EMPTY: SystemFormValues = {
  name: "",
  department: "",
  systemType: "",
  deploymentStage: "PROTOTYPE",
  description: "",
  usagePurpose: "",
  vendor: "",
  modelVersion: "",
  affectedUserGroup: "",
  docsUrl: "",
  humanOversightLevel: "",
  handlesPersonalData: false,
  gdprApplicable: false,
  highImpactDomain: false,
  dataCategories: "",
  complianceFrameworks: "",
  subprocessors: "",
};

// Where the schema's own message would be unclear. Length limits word themselves.
const MESSAGES: Record<string, string> = {
  systemType: "Choose a system type.",
  "profile.docsUrl": "Enter a full address starting with http:// or https://, up to 500 characters.",
  "governanceContext.humanOversightLevel": "Choose a level of human oversight.",
};

// One item per line, so an item may contain commas.
const list = (value: string) => value.split("\n").map((item) => item.trim()).filter(Boolean);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function toPayload(v: SystemFormValues) {
  const optional = Object.fromEntries(
    CLEARABLE_PROFILE_FIELDS.filter((key) => v[key].trim()).map((key) => [key, v[key].trim()]),
  );
  return {
    name: v.name.trim(),
    department: v.department.trim(),
    systemType: v.systemType,
    deploymentStage: v.deploymentStage,
    profile: {
      description: v.description.trim(),
      usagePurpose: v.usagePurpose.trim(),
      ...optional,
    } as Record<string, unknown>,
    governanceContext: {
      humanOversightLevel: v.humanOversightLevel,
      handlesPersonalData: v.handlesPersonalData,
      gdprApplicable: v.gdprApplicable,
      highImpactDomain: v.highImpactDomain,
      dataCategories: list(v.dataCategories),
      complianceFrameworks: list(v.complianceFrameworks),
      subprocessors: list(v.subprocessors),
    } as Record<string, unknown>,
  };
}

// Only what changed. A cleared optional profile field is sent as null.
function toPatch(before: SystemFormValues, after: SystemFormValues) {
  const a = toPayload(before);
  const b = toPayload(after);
  const changed = (from: Record<string, unknown>, to: Record<string, unknown>) =>
    Object.fromEntries(
      [...new Set([...Object.keys(from), ...Object.keys(to)])]
        .filter((key) => !same(from[key], to[key]))
        .map((key) => [key, to[key] ?? null]),
    );

  const patch: Record<string, unknown> = {};
  for (const key of ["name", "department", "systemType", "deploymentStage"] as const) {
    if (a[key] !== b[key]) patch[key] = b[key];
  }
  for (const key of ["profile", "governanceContext"] as const) {
    const diff = changed(a[key], b[key]);
    if (Object.keys(diff).length > 0) patch[key] = diff;
  }
  return patch;
}

type A11y = { id: string; "aria-invalid"?: true; "aria-describedby"?: string };

const LIST_HINT = `One per line, up to ${LIMITS.listItems} items of ${LIMITS.listItem} characters.`;

export function SystemForm(
  props:
    | { mode: "create" }
    | { mode: "edit"; id: string; initial: SystemFormValues; assessed: boolean; onDone: () => void },
) {
  const router = useRouter();
  const create = useCreateSystem();
  const update = useUpdateSystem(props.mode === "edit" ? props.id : "");
  const initial = props.mode === "edit" ? props.initial : EMPTY;
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const formId = useId();

  // Cache Components keeps a left page mounted. Drop old errors so a return
  // visit starts clean; typed values are kept.
  useLayoutEffect(
    () => () => {
      setErrors({});
      setFailure("");
    },
    [],
  );

  const set = <K extends keyof SystemFormValues>(key: K, value: SystemFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const patch = props.mode === "edit" ? toPatch(initial, values) : null;
  const willReassess =
    props.mode === "edit" &&
    props.assessed &&
    patch !== null &&
    ("deploymentStage" in patch || "governanceContext" in patch);

  function fail(next: Record<string, string>, message: string) {
    setErrors(next);
    setFailure(message);
    // Wait for the summary to render before moving focus to it.
    requestAnimationFrame(() => summary.current?.focus());
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const payload = toPayload(values);
    const parsed = CreateAiSystemSchema.safeParse(payload);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const path = issue.path.slice(0, 2).join(".");
        next[path] ??= MESSAGES[path] ?? issue.message;
      }
      return fail(next, "Fix the marked fields.");
    }

    if (patch && Object.keys(patch).length === 0) {
      if (props.mode === "edit") props.onDone();
      return;
    }

    setSaving(true);
    setFailure("");
    setErrors({});
    const result =
      props.mode === "create"
        ? await create.mutateAsync(payload)
        : await update.mutateAsync(patch);
    setSaving(false);

    if (!result.ok) {
      const next: Record<string, string> = {};
      for (const [path, messages] of Object.entries(result.details)) {
        const key = path.split(".").slice(0, 2).join(".");
        next[key] ??= MESSAGES[key] ?? messages[0];
      }
      return fail(next, result.error);
    }

    if (props.mode === "create") {
      // Cache Components keeps this page mounted, so clear it for the next visit.
      setValues(EMPTY);
      router.push(`/systems/${result.data.id}`);
    } else {
      props.onDone();
    }
    router.refresh();
  }

  // Shared wiring for label, hint and error of one control.
  function field(path: string, name: string, control: (a11y: A11y) => React.ReactNode, hint?: string) {
    const id = `${formId}-${path}`;
    const error = errors[path];
    const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
    return (
      <div className="grid content-start gap-1">
        <Label htmlFor={id}>{name}</Label>
        {control({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy || undefined })}
        {hint && (
          <p id={`${id}-hint`} className="text-xs text-muted-foreground">
            {hint}
          </p>
        )}
        {error && (
          <p id={`${id}-error`} className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  }

  const text = (path: string, name: string, key: keyof SystemFormValues, max: number, type = "text") =>
    field(path, name, (a11y) => (
      <Input {...a11y} type={type} maxLength={max} value={values[key] as string} onChange={(e) => set(key, e.target.value)} />
    ));

  const area = (path: string, name: string, key: keyof SystemFormValues, hint: string, max?: number) =>
    field(path, name, (a11y) => (
      <Textarea {...a11y} rows={3} maxLength={max} value={values[key] as string} onChange={(e) => set(key, e.target.value)} />
    ), hint);

  const select = (path: string, name: string, key: keyof SystemFormValues, options: readonly string[]) =>
    field(path, name, (a11y) => (
      <Select
        value={values[key] as string}
        // Radix reports "" when its hidden native select resets; ignore it.
        onValueChange={(value) => value && set(key, value)}
      >
        <SelectTrigger {...a11y}>
          <SelectValue placeholder="Choose one" />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {label(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ));

  const check = (name: string, key: "handlesPersonalData" | "gdprApplicable" | "highImpactDomain", hint: string) => (
    <div className="flex items-start gap-2 rounded-md border p-3 has-data-[state=checked]:border-brand has-data-[state=checked]:bg-brand-soft">
      <Checkbox
        id={`${formId}-${key}`}
        aria-describedby={`${formId}-${key}-hint`}
        checked={values[key]}
        onCheckedChange={(value) => set(key, value === true)}
        className="mt-0.5"
      />
      <div>
        <Label htmlFor={`${formId}-${key}`}>{name}</Label>
        <p id={`${formId}-${key}-hint`} className="mt-1 text-xs text-muted-foreground">
          {hint}
        </p>
      </div>
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      {failure && (
        <div ref={summary} tabIndex={-1} role="alert" className="rounded-md bg-danger-bg p-3 text-destructive">
          <p className="font-medium">{failure}</p>
          {Object.entries(errors).map(([path, message]) => (
            <p key={path}>
              <a href={`#${formId}-${path}`} className="underline">
                {message}
              </a>
            </p>
          ))}
        </div>
      )}

      <Surface title="System identity">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("name", "Name", "name", LIMITS.name)}
          {text("department", "Department", "department", LIMITS.name)}
          {select("systemType", "System type", "systemType", SystemTypeSchema.options)}
          {select("deploymentStage", "Deployment stage", "deploymentStage", Object.values(DeploymentStage))}
          <div className="sm:col-span-2">
            {area("profile.description", "Description", "description", `10 to ${LIMITS.longText} characters.`, LIMITS.longText)}
          </div>
          <div className="sm:col-span-2">{text("profile.usagePurpose", "Usage purpose", "usagePurpose", LIMITS.longText)}</div>
          {text("profile.vendor", "Vendor (optional)", "vendor", LIMITS.shortText)}
          {text("profile.modelVersion", "Model version (optional)", "modelVersion", LIMITS.shortText)}
          {text("profile.affectedUserGroup", "Affected users (optional)", "affectedUserGroup", LIMITS.shortText)}
          {text("profile.docsUrl", "Documentation link (optional)", "docsUrl", LIMITS.url, "url")}
        </div>
      </Surface>

      <Surface title="Governance context">
        <div className="grid gap-4">
          {select("governanceContext.humanOversightLevel", "Human oversight", "humanOversightLevel", HumanOversightSchema.options)}
          <fieldset className="grid gap-2 sm:grid-cols-3">
            <legend className="mb-1 font-medium">What applies to this system?</legend>
            {check("Handles personal data", "handlesPersonalData", "Raises the privacy score.")}
            {check("GDPR applies", "gdprApplicable", "Raises the privacy score and tags actions GDPR.")}
            {check("High-impact domain", "highImpactDomain", "Hiring, credit, health or legal. Raises bias and transparency.")}
          </fieldset>
          {area("governanceContext.dataCategories", "Data categories (optional)", "dataCategories", LIST_HINT)}
          {area("governanceContext.complianceFrameworks", "Compliance frameworks (optional)", "complianceFrameworks", `${LIST_HINT} For example GDPR, EU AI Act, ISO 42001.`)}
          {area("governanceContext.subprocessors", "Subprocessors (optional)", "subprocessors", LIST_HINT)}
        </div>
      </Surface>

      {willReassess && (
        <p role="status" className="rounded-md bg-warn-bg p-3 text-warn-text">
          Saving will mark this system as needing reassessment, because its deployment stage or
          governance context changed.
        </p>
      )}

      <div className="flex justify-end gap-2">
        {props.mode === "edit" && (
          <Button type="button" variant="ghost" onClick={props.onDone}>
            Discard changes
          </Button>
        )}
        <Button type="submit" disabled={saving}>
          {saving ? "Saving" : props.mode === "create" ? "Register system" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
