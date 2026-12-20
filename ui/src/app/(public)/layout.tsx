import { MobileShell } from "@/components/layout/MobileShell";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <MobileShell>
      <main className="flex-1 flex flex-col overflow-y-auto">{children}</main>
    </MobileShell>
  );
}
