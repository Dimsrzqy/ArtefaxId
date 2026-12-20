import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Web Artefax: Operasional Event, Inventori & Keuangan",
  description:
    "Aplikasi internal Artefax untuk penugasan event, pencatatan inventori barang, RAB, keuangan event, dan invoice.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${poppins.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-bg text-ink font-sans selection:bg-accent/20 selection:text-ink"
      >
        {children}
      </body>
    </html>
  );
}
