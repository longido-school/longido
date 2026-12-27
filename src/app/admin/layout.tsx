
import type { ReactNode } from "react";
import DashboardSwitcher from "@/components/DashboardSwitcher";

export default function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      <DashboardSwitcher />
      {children}
    </>
  );
}
