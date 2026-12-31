import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getNotifications, getOpenFollowUpCount } from "@/lib/queries";
import { AppShell } from "@/components/shell/AppShell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/login");
  const notifications = getNotifications(user.id, 25);
  const openFollowUps = getOpenFollowUpCount(user);
  return (
    <AppShell user={user} initialNotifications={notifications} openFollowUps={openFollowUps}>
      {children}
    </AppShell>
  );
}
