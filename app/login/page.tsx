import { Eye, Lock, Scale, Shield } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PersonaButtons } from "@/components/LoginScreen";
import { Logo } from "@/components/Logo";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { getWorkspace } from "@/lib/governance/queries";
import { snapshot } from "@/lib/json";

export const metadata: Metadata = { title: "Sign in" };

const PILLAR_SUMMARY = [
  { name: "Bias", Icon: Scale, text: "Outcomes are tested across groups." },
  { name: "Privacy", Icon: Lock, text: "Personal data has a lawful basis." },
  { name: "Transparency", Icon: Eye, text: "People know when AI is used." },
  { name: "Security", Icon: Shield, text: "Access and outputs are controlled." },
];

async function Personas() {
  await connection();
  return <PersonaButtons initial={snapshot(await getWorkspace())} />;
}

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh flex-col">
      <div className="flex min-h-17 justify-end p-4 sm:min-h-21 sm:p-6">
        <Suspense>
          <ThemeSwitcher showLabel />
        </Suspense>
      </div>
      <div className="mx-auto grid w-full max-w-4xl flex-1 content-center gap-8 px-4 pb-16 sm:px-6 md:grid-cols-2 md:items-center">
        <div>
          <Logo className="size-12" />
          <h1 className="mt-4 text-2xl font-semibold">AI Governance</h1>
          <p className="mt-1 text-muted-foreground">
            Keep an inventory of AI systems, score their risk and track the work that follows.
          </p>
          <ul className="mt-6 grid gap-3">
            {PILLAR_SUMMARY.map(({ name, Icon, text }) => (
              <li key={name} className="flex gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-brand-soft">
                  <Icon aria-hidden className="size-4" />
                </span>
                <span className="leading-tight">
                  <span className="block font-medium">{name}</span>
                  <span className="text-muted-foreground">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <Suspense fallback={<div role="status" className="h-64 animate-pulse rounded-xl bg-muted"><span className="sr-only">Loading personas</span></div>}>
          <Personas />
        </Suspense>
      </div>
    </main>
  );
}
