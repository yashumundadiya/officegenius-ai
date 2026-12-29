import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { AppProvider } from "@/components/ThemeProvider";

export const metadata: Metadata = {
  title: "OfficeGenius AI — Learn Office. Solve Anything. Work Smarter.",
  description:
    "All-in-one AI-powered Microsoft Excel, Word, and PowerPoint learning, formula search, screenshot problem solver, and practice platform.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="antialiased min-h-screen">
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
