export type MemberRole = "admin" | "member";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string;
  role: MemberRole;
  created_at: string;
  profile?: Profile;
}

export interface WorkspaceWithRole extends Workspace {
  role: MemberRole;
}

export interface Invitation {
  id: string;
  workspace_id: string;
  token: string;
  created_by: string;
  expires_at: string;
  used_at: string | null;
  used_by: string | null;
  created_at: string;
}

export interface Project {
  id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface Column {
  id: string;
  project_id: string;
  name: string;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  project_id: string;
  workspace_id: string;
  column_id: string | null;
  title: string;
  description: string | null;
  status: "draft" | "in_review" | "approved" | "done";
  position: number;
  color: string | null;
  assignee_id: string | null;
  created_by: string | null;
  approved_by: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface ColumnWithTasks extends Column {
  tasks: Task[];
}

export interface BoardData {
  project: Project;
  columns: ColumnWithTasks[];
}
