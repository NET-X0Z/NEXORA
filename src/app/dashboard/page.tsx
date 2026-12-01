import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

type MembershipRow = {
  organization_id: string;
  role: "owner" | "admin" | "manager" | "member";
};

type OrganizationRow = {
  id: string;
  name: string;
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login");

  const email = typeof data.claims.email === "string" ? data.claims.email : "Account";
  const membershipResult = await supabase
    .from("organization_members")
    .select("organization_id, role")
    .limit(20);

  const memberships = (membershipResult.data ?? []) as unknown as MembershipRow[];
  const organizationIds = memberships.map((membership) => membership.organization_id);

  let organizations: OrganizationRow[] = [];
  if (organizationIds.length > 0) {
    const organizationResult = await supabase
      .from("organizations")
      .select("id, name")
      .in("id", organizationIds);
    organizations = (organizationResult.data ?? []) as unknown as OrganizationRow[];
  }

  const organizationNames = new Map(
    organizations.map((organization) => [organization.id, organization.name])
  );

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <Link className="brand" href="/">NEXORA<span>.</span></Link>
        <span className="top-label">{email}</span>
      </header>
      <section className="dashboard-hero">
        <p className="eyebrow">COMMAND CENTER</p>
        <h1>Workspace overview.</h1>
        <p className="intro">Fondasi organisasi digital kamu sudah siap dikembangkan.</p>
      </section>
      <section className="modules">
        <div className="section-heading">
          <div><p className="eyebrow">YOUR WORKSPACES</p><h2>Organizations</h2></div>
        </div>
        {memberships.length === 0 ? (
          <article className="module-card">
            <h3>Belum ada organisasi</h3>
            <p>Buat organisasi pertama melalui modul organisasi yang akan diaktifkan pada tahap berikutnya.</p>
          </article>
        ) : (
          <div className="grid">
            {memberships.map((membership) => (
              <article className="module-card" key={membership.organization_id}>
                <h3>{organizationNames.get(membership.organization_id) ?? "Organization"}</h3>
                <p>Role: {membership.role}</p>
              </article>
            ))}
          </div>
        )}
      </section>
      <form action="/auth/signout" method="post">
        <button className="secondary">Keluar</button>
      </form>
    </main>
  );
}
