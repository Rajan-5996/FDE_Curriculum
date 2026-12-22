import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Refund Desk", template: "%s" },
  description:
    "Ask about orders and refunds, and approve requests, in one place.",
};

/** Runs before first paint: puts the saved theme and density on <html> so there is no flash. */
const PREFS_SCRIPT = `try{var d=document.documentElement,t=localStorage.getItem("theme"),n=localStorage.getItem("density");if(t&&t!=="system")d.dataset.theme=t;if(n)d.dataset.density=n}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
