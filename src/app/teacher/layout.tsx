
import type { ReactNode } from "react";
import DashboardSwitcher from "@/components/DashboardSwitcher";

export default function TeacherLayout({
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
