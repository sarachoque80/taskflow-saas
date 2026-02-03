import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Board } from "@/components/board/Board";
import { BoardData, ColumnWithTasks } from "@/lib/types";
import Link from "next/link";

interface ProjectPageProps {
  params: Promise<{ workspaceId: string; projectId: string }>;
}

async function getBoardData(projectId: string): Promise<BoardData | null> {
  const supabase = await createClient();

  // Get project
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .single();

  if (projectError || !project) {
    return null;
  }

  // Get columns with tasks
  const { data: columns } = await supabase
    .from("columns")
    .select("*")
    .eq("project_id", projectId)
    .order("position");

  const { data: tasks } = await supabase
    .from("tasks")
    .select("*")
    .in("column_id", columns?.map(c => c.id) || [])
    .order("position");

  // Group tasks by column
  const columnsWithTasks: ColumnWithTasks[] = (columns || []).map(column => ({
    ...column,
    tasks: (tasks || []).filter(task => task.column_id === column.id),
  }));

  return {
    project,
    columns: columnsWithTasks,
  };
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { workspaceId, projectId } = await params;
  const boardData = await getBoardData(projectId);

  if (!boardData) {
    notFound();
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      {/* Project Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b bg-white">
        <div className="flex items-center gap-4">
          <Link
            href={`/workspace/${workspaceId}`}
            className="text-gray-500 hover:text-gray-700"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <h1 className="text-xl font-semibold text-gray-900">
            {boardData.project.name}
          </h1>
        </div>
      </div>

      {/* Board */}
      <div className="flex-1 overflow-hidden">
        <Board
          projectId={projectId}
          workspaceId={workspaceId}
          initialColumns={boardData.columns}
        />
      </div>
    </div>
  );
}
