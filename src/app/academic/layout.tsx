
import type { ReactNode } from "react";
import DashboardSwitcher from "@/components/DashboardSwitcher";

export default function AcademicLayout({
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
