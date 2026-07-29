import type { Metadata, Viewport } from "next";
import { DM_Sans, Manrope } from "next/font/google";
import { headers } from "next/headers";
import Script from "next/script";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-body",
  subsets: ["latin"],
});

const manrope = Manrope({
  variable: "--font-display",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ??
    requestHeaders.get("host") ??
    "localhost:3000";
  const protocol =
    requestHeaders.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https");
  const metadataBase = new URL(`${protocol}://${host}`);

  return {
    metadataBase,
    title: {
      default: "Dose em Dia",
      template: "%s · Dose em Dia",
    },
    description:
      "Uma rotina visual e privada para organizar os horários informados na sua prescrição.",
    applicationName: "Dose em Dia",
    manifest: "/manifest.webmanifest",
    formatDetection: {
      telephone: false,
    },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: "Dose em Dia",
      title: "Dose em Dia",
      description: "Sua rotina de medicamentos, com clareza.",
      images: [
        {
          url: "/og.png",
          width: 1732,
          height: 909,
          alt: "Dose em Dia — sua rotina de medicamentos, com clareza.",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "Dose em Dia",
      description: "Sua rotina de medicamentos, com clareza.",
      images: ["/og.png"],
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#173e38",
  colorScheme: "light dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <Script src="/theme-init.js" strategy="beforeInteractive" />
      </head>
      <body className={`${dmSans.variable} ${manrope.variable}`}>
        {children}
      </body>
    </html>
  );
}
