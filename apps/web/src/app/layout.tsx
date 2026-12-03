import { listProjects } from "@proman/core";
import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { CommandPalette } from "@/components/command-palette";
import { NavProvider, Sidebar } from "@/components/sidebar";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" });

export const metadata: Metadata = { title: { default: "ProMan", template: "%s · ProMan" } };
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const recent = (await listProjects()).filter((p) => p.status !== "archived").slice(0, 8);
  const nav = recent.map(({ id, name, prefix, status }) => ({ id, name, prefix, status }));
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        {/* Apply a saved light/dark choice before first paint (set from the ⌘K palette). */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("proman.theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}` }} />
      </head>
      <body className="flex min-h-dvh">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <NavProvider projects={nav}>
          <Sidebar projects={nav} />
          <div className="flex min-w-0 flex-1 flex-col">{children}</div>
          <CommandPalette />
        </NavProvider>
      </body>
    </html>
  );
}
