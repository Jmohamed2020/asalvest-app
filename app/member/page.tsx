import { createServiceClient } from "@/lib/supabase/server";
import { loadDataset } from "@/lib/server/store";
import { memberView } from "@/lib/domain/member-view";
import { nairobiToday } from "@/lib/domain/compute";
import { getMemberSession } from "@/lib/server/member-session";
import { LiveMember } from "@/ui/live";
import { memberLogin, memberLogout } from "./actions";

export const metadata = { title: "ASALvest – Member view" };

export default async function MemberPage() {
  const id = await getMemberSession();
  const vm = id ? memberView(await loadDataset(createServiceClient()), id, nairobiToday()) : null;
  return <LiveMember vm={vm} login={memberLogin} logout={memberLogout} />;
}
