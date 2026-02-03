import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { WorkspaceWithRole } from "@/lib/types";

async function getWorkspaces(): Promise<WorkspaceWithRole[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return [];

  const { data: memberships } = await supabase
    .from("workspace_members")
    .select(`
      role,
      workspace:workspaces (
        id,
        name,
        owner_id,
        created_at,
        updated_at
      )
    `)
    .eq("user_id", user.id);

  if (!memberships) return [];

  return memberships.map((m) => ({
    ...(m.workspace as unknown as WorkspaceWithRole),
    role: m.role,
  }));
}

export default async function DashboardPage() {
  const workspaces = await getWorkspaces();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Workspaces</h1>
          <p className="text-gray-600 mt-1">Select a workspace or create a new one</p>
        </div>
        <Link href="/workspace/new">
          <Button>
            <svg className="mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New Workspace
          </Button>
        </Link>
      </div>

      {workspaces.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 mb-4">
              <svg className="h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No workspaces yet</h3>
            <p className="text-gray-500 mb-4">Create your first workspace to get started</p>
            <Link href="/workspace/new">
              <Button>Create Workspace</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((workspace) => (
            <Link key={workspace.id} href={`/workspace/${workspace.id}`}>
              <Card className="hover:border-primary-300 hover:shadow-md transition-all cursor-pointer h-full">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-100 text-primary-600 font-semibold">
                      {workspace.name.charAt(0).toUpperCase()}
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      workspace.role === "owner"
                        ? "bg-primary-100 text-primary-700"
                        : "bg-gray-100 text-gray-700"
                    }`}>
                      {workspace.role}
                    </span>
                  </div>
                  <h3 className="mt-4 font-semibold text-gray-900">{workspace.name}</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    Created {new Date(workspace.created_at).toLocaleDateString()}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
