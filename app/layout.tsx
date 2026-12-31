import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Providers } from "@/components/Providers";
import { SESSION_SCRIPT } from "@/lib/session";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "AI Governance", template: "%s | AI Governance" },
  description:
    "Inventory AI systems, assess bias, privacy, transparency and security risk, and track mitigations.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The inline scripts set data-theme and may redirect before React hydrates.
    <html lang="en" className={`${geistSans.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + SESSION_SCRIPT }} />
      </head>
      <body className="min-h-full font-sans text-sm">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
