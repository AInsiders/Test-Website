import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { loadDashboardData } from "@/lib/data";

export const revalidate = 120;

export default async function HomePage() {
  const initial = await loadDashboardData();
  return <DashboardClient initial={initial} />;
}
