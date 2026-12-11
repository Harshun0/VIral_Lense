import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { AuthProvider, ToastProvider } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocuLens — Ask your documents, verify every answer",
  description: "Upload contracts, policies and reports. Ask in plain language. Every answer shows the exact page it came from.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <AuthProvider>
          <ToastProvider>{children}</ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
