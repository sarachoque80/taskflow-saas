-- TaskFlow Database Schema
-- Version 1.0

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- TYPES
-- ============================================

CREATE TYPE member_role AS ENUM ('owner', 'member');

-- ============================================
-- TABLES
-- ============================================

-- Profiles (extends auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Workspaces
CREATE TABLE public.workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(name) <= 50),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_workspaces_owner ON workspaces(owner_id);

-- Workspace Members
CREATE TABLE public.workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role member_role NOT NULL DEFAULT 'member',
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(workspace_id, user_id)
);

CREATE INDEX idx_workspace_members_workspace ON workspace_members(workspace_id);
CREATE INDEX idx_workspace_members_user ON workspace_members(user_id);

-- Invitations
CREATE TABLE public.invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  created_by UUID NOT NULL REFERENCES auth.users(id),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  used_at TIMESTAMPTZ,
  used_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_invitations_token ON invitations(token);
CREATE INDEX idx_invitations_workspace ON invitations(workspace_id);

-- Projects
CREATE TABLE public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) <= 100),
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_projects_workspace ON projects(workspace_id);

-- Columns
CREATE TABLE public.columns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) <= 50),
  position FLOAT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_columns_project ON columns(project_id);
CREATE INDEX idx_columns_position ON columns(project_id, position);

-- Tasks
CREATE TABLE public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  column_id UUID NOT NULL REFERENCES columns(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) <= 500),
  description TEXT,
  position FLOAT NOT NULL DEFAULT 0,
  color TEXT CHECK (color IS NULL OR color ~ '^#[0-9a-fA-F]{6}$'),
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_tasks_column ON tasks(column_id);
CREATE INDEX idx_tasks_position ON tasks(column_id, position);

-- ============================================
-- HELPER FUNCTIONS
-- ============================================

-- Check if user is a workspace member
CREATE OR REPLACE FUNCTION is_workspace_member(ws_id UUID, usr_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM workspace_members
    WHERE workspace_id = ws_id AND user_id = usr_id
  );
$$ LANGUAGE SQL SECURITY DEFINER;

-- Check if user is workspace owner
CREATE OR REPLACE FUNCTION is_workspace_owner(ws_id UUID, usr_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM workspace_members
    WHERE workspace_id = ws_id AND user_id = usr_id AND role = 'owner'
  );
$$ LANGUAGE SQL SECURITY DEFINER;

-- Get workspace_id from project
CREATE OR REPLACE FUNCTION get_workspace_id_from_project(proj_id UUID)
RETURNS UUID AS $$
  SELECT workspace_id FROM projects WHERE id = proj_id;
$$ LANGUAGE SQL SECURITY DEFINER;

-- Get workspace_id from column
CREATE OR REPLACE FUNCTION get_workspace_id_from_column(col_id UUID)
RETURNS UUID AS $$
  SELECT p.workspace_id
  FROM columns c
  JOIN projects p ON c.project_id = p.id
  WHERE c.id = col_id;
$$ LANGUAGE SQL SECURITY DEFINER;

-- Get workspace_id from task
CREATE OR REPLACE FUNCTION get_workspace_id_from_task(tsk_id UUID)
RETURNS UUID AS $$
  SELECT p.workspace_id
  FROM tasks t
  JOIN columns c ON t.column_id = c.id
  JOIN projects p ON c.project_id = p.id
  WHERE t.id = tsk_id;
$$ LANGUAGE SQL SECURITY DEFINER;

-- ============================================
-- TRIGGERS
-- ============================================

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Auto-add owner as member when workspace is created
CREATE OR REPLACE FUNCTION add_owner_as_member()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO workspace_members (workspace_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'owner');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_add_owner_as_member
AFTER INSERT ON workspaces
FOR EACH ROW EXECUTE FUNCTION add_owner_as_member();

-- Auto-create default columns when project is created
CREATE OR REPLACE FUNCTION create_default_columns()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO columns (project_id, name, position) VALUES
    (NEW.id, 'To Do', 1),
    (NEW.id, 'In Progress', 2),
    (NEW.id, 'Done', 3);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_create_default_columns
AFTER INSERT ON projects
FOR EACH ROW EXECUTE FUNCTION create_default_columns();

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_workspaces_updated_at
BEFORE UPDATE ON workspaces
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_projects_updated_at
BEFORE UPDATE ON projects
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_columns_updated_at
BEFORE UPDATE ON columns
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_tasks_updated_at
BEFORE UPDATE ON tasks
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_profiles_updated_at
BEFORE UPDATE ON profiles
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE columns ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "Users can read own profile"
ON profiles FOR SELECT
USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
ON profiles FOR UPDATE
USING (auth.uid() = id);

-- WORKSPACES
CREATE POLICY "Members can read workspace"
ON workspaces FOR SELECT
USING (is_workspace_member(id, auth.uid()));

CREATE POLICY "Authenticated users can create workspace"
ON workspaces FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = owner_id);

CREATE POLICY "Owner can update workspace"
ON workspaces FOR UPDATE
USING (is_workspace_owner(id, auth.uid()));

CREATE POLICY "Owner can delete workspace"
ON workspaces FOR DELETE
USING (is_workspace_owner(id, auth.uid()));

-- WORKSPACE MEMBERS
CREATE POLICY "Members can read workspace members"
ON workspace_members FOR SELECT
USING (is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "System can insert members"
ON workspace_members FOR INSERT
WITH CHECK (true);

CREATE POLICY "Owner can delete members"
ON workspace_members FOR DELETE
USING (
  is_workspace_owner(workspace_id, auth.uid()) AND
  user_id != auth.uid()
);

-- INVITATIONS
CREATE POLICY "Owner can manage invitations"
ON invitations FOR ALL
USING (is_workspace_owner(workspace_id, auth.uid()));

CREATE POLICY "Anyone can read valid invitation by token"
ON invitations FOR SELECT
USING (used_at IS NULL AND expires_at > NOW());

CREATE POLICY "Authenticated users can use invitation"
ON invitations FOR UPDATE
USING (
  auth.uid() IS NOT NULL AND
  used_at IS NULL AND
  expires_at > NOW()
)
WITH CHECK (used_by = auth.uid());

-- PROJECTS
CREATE POLICY "Members can read projects"
ON projects FOR SELECT
USING (is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Members can create projects"
ON projects FOR INSERT
WITH CHECK (
  is_workspace_member(workspace_id, auth.uid()) AND
  auth.uid() = created_by
);

CREATE POLICY "Creator or owner can update project"
ON projects FOR UPDATE
USING (
  created_by = auth.uid() OR
  is_workspace_owner(workspace_id, auth.uid())
);

CREATE POLICY "Creator or owner can delete project"
ON projects FOR DELETE
USING (
  created_by = auth.uid() OR
  is_workspace_owner(workspace_id, auth.uid())
);

-- COLUMNS
CREATE POLICY "Members can read columns"
ON columns FOR SELECT
USING (is_workspace_member(get_workspace_id_from_project(project_id), auth.uid()));

CREATE POLICY "Members can create columns"
ON columns FOR INSERT
WITH CHECK (is_workspace_member(get_workspace_id_from_project(project_id), auth.uid()));

CREATE POLICY "Members can update columns"
ON columns FOR UPDATE
USING (is_workspace_member(get_workspace_id_from_project(project_id), auth.uid()));

CREATE POLICY "Members can delete columns"
ON columns FOR DELETE
USING (
  is_workspace_member(get_workspace_id_from_project(project_id), auth.uid()) AND
  NOT EXISTS (SELECT 1 FROM tasks WHERE column_id = columns.id)
);

-- TASKS
CREATE POLICY "Members can read tasks"
ON tasks FOR SELECT
USING (is_workspace_member(get_workspace_id_from_column(column_id), auth.uid()));

CREATE POLICY "Members can create tasks"
ON tasks FOR INSERT
WITH CHECK (
  is_workspace_member(get_workspace_id_from_column(column_id), auth.uid()) AND
  auth.uid() = created_by
);

CREATE POLICY "Members can update tasks"
ON tasks FOR UPDATE
USING (is_workspace_member(get_workspace_id_from_column(column_id), auth.uid()));

CREATE POLICY "Creator or owner can delete tasks"
ON tasks FOR DELETE
USING (
  created_by = auth.uid() OR
  is_workspace_owner(get_workspace_id_from_column(column_id), auth.uid())
);
