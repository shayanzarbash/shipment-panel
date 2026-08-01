import { notFound } from "next/navigation";
import { OperationsWorkspace } from "@/src/features/shipments/components";
import { isLocale } from "@/src/i18n";

interface DashboardPageProps {
  params: Promise<{
    locale: string;
  }>;
}

export default async function DashboardPage({ params }: DashboardPageProps) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  return <OperationsWorkspace />;
}
