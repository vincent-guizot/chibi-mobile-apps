"use client";

import { useRouter } from "next/navigation";
import { Permission } from "@/contracts";
import { useAccess } from "@/stores/session";
import { AdminPage, Guard } from "@/components/admin/ui";
import { EventForm } from "@/components/admin/EventForm";

export default function NewEventPage() {
  const router = useRouter();
  const { can } = useAccess();
  return (
    <Guard allowed={can(Permission.EVENTS_MANAGE)}>
      <AdminPage title="Event baru" description="Disimpan sebagai draft. Publikasikan dari halaman detail setelah dicek." back="/admin/events">
        <EventForm onSaved={(e) => router.replace(`/admin/events/${e.id}`)} />
      </AdminPage>
    </Guard>
  );
}
