import "./globals.css";
import type { Metadata } from "next";
import { BuilderRoot } from "./builder-root";

export const metadata: Metadata = {
  title: "Croc Build",
  description: "In-browser React component builder",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <BuilderRoot>
          <div className="min-h-screen">
            <nav className="border-b px-6 py-3 flex gap-4 items-center">
              <a href="/" className="font-semibold">
                Croc Build
              </a>
              <a href="/" className="text-sm text-muted-foreground hover:text-foreground">
                Home
              </a>
              <a
                href="/marketing"
                className="text-sm text-muted-foreground hover:text-foreground"
              >Pages</a>
              <a
                href="/dashboard"
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                Dashboard
              </a>
              <span className="ml-auto text-xs text-muted-foreground">
                Press ⌘B to toggle builder
              </span>
            </nav>
            {children}
          </div>
        </BuilderRoot>
      </body>
    </html>
  );
}
