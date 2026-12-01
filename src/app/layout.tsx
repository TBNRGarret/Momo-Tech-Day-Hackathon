import type { Metadata } from "next";
import "./globals.css";
import { StudioNav } from "@/components/StudioNav";

export const metadata: Metadata = {
  title: "Cognitive Shield Studio — Adaptive Safety Intervention",
  description: "Human-Centered, AI-Powered Future Workspace for Fintech Risk Operations and Adaptive Payment Protection",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen text-slate-900 antialiased selection:bg-momo selection:text-white">
        <StudioNav />
        {children}
      </body>
    </html>
  );
}
