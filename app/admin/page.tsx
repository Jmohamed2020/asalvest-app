import { requireAdmin } from "@/lib/auth/session";
import { loadDataset } from "@/lib/server/store";
import { nairobiToday } from "@/lib/domain/compute";
import { signOut } from "@/app/login/actions";
import { LiveAdmin } from "@/ui/live";
import { runAction, sendAction } from "./actions";

export default async function AdminPage() {
  const { supabase } = await requireAdmin();
  const ds = await loadDataset(supabase);
  return <LiveAdmin initial={ds} today={nairobiToday()} runAction={runAction} sendAction={sendAction} signOut={signOut} />;
}
