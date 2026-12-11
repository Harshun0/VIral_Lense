import type { Metadata } from "next";
import { AuthProvider, ToastProvider } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocuLens — Ask your documents, check every answer",
  description: "Upload contracts, policies and reports. Ask in plain language. Every answer shows the exact page it came from.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">
        <AuthProvider>
          <ToastProvider>{children}</ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
