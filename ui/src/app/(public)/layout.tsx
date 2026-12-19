import { MobileShell } from "@/components/layout/MobileShell";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <MobileShell>
      <div className="flex-1 flex flex-col overflow-y-auto">{children}</div>
    </MobileShell>
  );
}
