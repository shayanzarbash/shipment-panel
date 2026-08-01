import type { Metadata, Viewport } from "next";
import { defaultLocale, messages } from "@/src/i18n";
import { AppProviders } from "@/src/providers";
import "./globals.css";

export const metadata: Metadata = {
  applicationName: messages[defaultLocale]["app.title"],
  title: messages[defaultLocale]["app.title"],
  description: messages[defaultLocale]["app.description"],
  appleWebApp: {
    capable: true,
    title: messages[defaultLocale]["app.title"],
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#476887",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" dir="ltr" className="h-full antialiased">
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
