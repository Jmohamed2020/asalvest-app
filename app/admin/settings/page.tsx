import { PageHeader } from "@/components/shell/portal-shell";
import { ActionForm } from "@/components/action-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { createClient } from "@/lib/supabase/server";
import { loadCooperatives } from "@/lib/data/herd";
import { addCooperative, createLogin, resetPassword } from "./actions";

export default async function SettingsPage() {
  const supabase = await createClient();
  const [coops, { data: people }] = await Promise.all([
    loadCooperatives(supabase),
    supabase.from("profiles").select("id, full_name, email, role, cooperative:cooperatives(name)").order("role").order("email"),
  ]);
  return (
    <>
      <PageHeader title="Cooperatives & Logins" description="Add cooperatives and give their staff a login. Cooperative staff only ever see their own cooperative's members and animals." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Cooperatives</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <THead><TR><TH>Name</TH><TH>County</TH><TH>Contact</TH></TR></THead>
              <TBody>{coops.map((c) => <TR key={c.id}><TD className="font-medium">{c.name}</TD><TD>{c.county}</TD><TD>{c.contact_phone}</TD></TR>)}</TBody>
            </Table>
            <div className="mt-4">
              <ActionForm action={addCooperative} submitLabel="Add cooperative" resetOnSuccess inline>
                <Field label="Name"><Input name="name" placeholder="Garissa Coop C" /></Field>
                <Field label="County"><Input name="county" defaultValue="Garissa" className="w-32" /></Field>
                <Field label="Contact phone"><Input name="contact_phone" className="w-36" /></Field>
              </ActionForm>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Create a login</CardTitle>
            <CardDescription>Give the person their email and temporary password in private.</CardDescription>
          </CardHeader>
          <CardContent>
            <ActionForm action={createLogin} submitLabel="Create login" resetOnSuccess>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Full name"><Input name="full_name" /></Field>
                <Field label="Email"><Input name="email" type="email" required /></Field>
                <Field label="Temporary password" hint="At least 8 characters"><Input name="password" type="text" required minLength={8} /></Field>
                <Field label="Role">
                  <Select name="role" defaultValue="cooperative_user">
                    <option value="cooperative_user">Cooperative staff</option>
                    <option value="asalvest_admin">ASALvest admin</option>
                  </Select>
                </Field>
                <Field label="Cooperative (staff only)" className="sm:col-span-2">
                  <Select name="cooperative_id" defaultValue="">
                    <option value="">—</option>
                    {coops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                </Field>
              </div>
            </ActionForm>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader><CardTitle>People with access</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <THead><TR><TH>Name</TH><TH>Email</TH><TH>Role</TH><TH>Cooperative</TH><TH>Change password</TH></TR></THead>
            <TBody>
              {(people ?? []).map((p) => (
                <TR key={p.id}>
                  <TD>{p.full_name}</TD>
                  <TD>{p.email}</TD>
                  <TD><Badge tone={p.role === "asalvest_admin" ? "blue" : "green"}>{p.role === "asalvest_admin" ? "Admin" : "Coop staff"}</Badge></TD>
                  <TD>{(p.cooperative as unknown as { name: string } | null)?.name ?? "—"}</TD>
                  <TD>
                    <ActionForm action={resetPassword} submitLabel="Set" inline submitClassName="h-8 px-3 text-xs">
                      <input type="hidden" name="id" value={p.id} />
                      <Input name="password" placeholder="New password" className="h-8 w-36" minLength={8} />
                    </ActionForm>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
