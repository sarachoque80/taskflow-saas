"use client";

import { useState, useCallback } from "react";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
  DragOverEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  horizontalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Column } from "./Column";
import { TaskCard } from "./TaskCard";
import { AddColumnButton } from "./AddColumnButton";
import { ColumnWithTasks, Task } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { generatePosition } from "@/lib/utils";

interface BoardProps {
  projectId: string;
  workspaceId: string;
  initialColumns: ColumnWithTasks[];
}

export function Board({ projectId, initialColumns }: BoardProps) {
  const [columns, setColumns] = useState<ColumnWithTasks[]>(initialColumns);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [activeColumn, setActiveColumn] = useState<ColumnWithTasks | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor)
  );

  const findColumnByTaskId = useCallback((taskId: string) => {
    return columns.find((col) => col.tasks.some((task) => task.id === taskId));
  }, [columns]);

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const activeType = active.data.current?.type;

    if (activeType === "task") {
      const column = findColumnByTaskId(active.id as string);
      const task = column?.tasks.find((t) => t.id === active.id);
      setActiveTask(task || null);
    } else if (activeType === "column") {
      const column = columns.find((col) => col.id === active.id);
      setActiveColumn(column || null);
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeType = active.data.current?.type;
    if (activeType !== "task") return;

    const activeTaskId = active.id as string;
    const overId = over.id as string;
    const overType = over.data.current?.type;

    const activeColumn = findColumnByTaskId(activeTaskId);
    let overColumn: ColumnWithTasks | undefined;

    if (overType === "task") {
      overColumn = findColumnByTaskId(overId);
    } else if (overType === "column") {
      overColumn = columns.find((col) => col.id === overId);
    }

    if (!activeColumn || !overColumn || activeColumn.id === overColumn.id) return;

    setColumns((prevColumns) => {
      const activeColumnIndex = prevColumns.findIndex((col) => col.id === activeColumn.id);
      const overColumnIndex = prevColumns.findIndex((col) => col.id === overColumn!.id);

      const activeTask = activeColumn.tasks.find((t) => t.id === activeTaskId)!;

      // Remove from active column
      const newActiveColumn = {
        ...prevColumns[activeColumnIndex],
        tasks: prevColumns[activeColumnIndex].tasks.filter((t) => t.id !== activeTaskId),
      };

      // Add to over column
      const overTaskIndex = overColumn!.tasks.findIndex((t) => t.id === overId);
      const insertIndex = overTaskIndex >= 0 ? overTaskIndex : overColumn!.tasks.length;

      const newOverColumn = {
        ...prevColumns[overColumnIndex],
        tasks: [
          ...prevColumns[overColumnIndex].tasks.slice(0, insertIndex),
          { ...activeTask, column_id: overColumn!.id },
          ...prevColumns[overColumnIndex].tasks.slice(insertIndex),
        ],
      };

      const newColumns = [...prevColumns];
      newColumns[activeColumnIndex] = newActiveColumn;
      newColumns[overColumnIndex] = newOverColumn;

      return newColumns;
    });
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    setActiveTask(null);
    setActiveColumn(null);

    if (!over) return;

    const activeType = active.data.current?.type;
    const overId = over.id as string;

    if (activeType === "column") {
      const activeIndex = columns.findIndex((col) => col.id === active.id);
      const overIndex = columns.findIndex((col) => col.id === overId);

      if (activeIndex !== overIndex) {
        const newColumns = arrayMove(columns, activeIndex, overIndex);
        setColumns(newColumns);

        // Update positions in database
        const supabase = createClient();
        const updates = newColumns.map((col, index) => ({
          id: col.id,
          position: index + 1,
        }));

        for (const update of updates) {
          await supabase
            .from("columns")
            .update({ position: update.position })
            .eq("id", update.id);
        }
      }
    } else if (activeType === "task") {
      const activeTaskId = active.id as string;
      const column = findColumnByTaskId(activeTaskId);

      if (column) {
        const taskIndex = column.tasks.findIndex((t) => t.id === activeTaskId);
        const task = column.tasks[taskIndex];

        // Calculate new position
        const prevTask = column.tasks[taskIndex - 1];
        const nextTask = column.tasks[taskIndex + 1];
        const newPosition = generatePosition(
          prevTask?.position || null,
          nextTask?.position || null
        );

        // Update in database
        const supabase = createClient();
        await supabase
          .from("tasks")
          .update({
            column_id: task.column_id,
            position: newPosition,
          })
          .eq("id", activeTaskId);
      }
    }
  };

  const handleAddColumn = async (name: string) => {
    const supabase = createClient();
    const maxPosition = Math.max(...columns.map((c) => c.position), 0);

    const { data, error } = await supabase
      .from("columns")
      .insert({
        project_id: projectId,
        name,
        position: maxPosition + 1,
      })
      .select()
      .single();

    if (!error && data) {
      setColumns([...columns, { ...data, tasks: [] }]);
    }
  };

  const handleAddTask = async (columnId: string, title: string) => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return;

    const column = columns.find((c) => c.id === columnId);
    const maxPosition = Math.max(...(column?.tasks.map((t) => t.position) || []), 0);

    const { data, error } = await supabase
      .from("tasks")
      .insert({
        column_id: columnId,
        title,
        position: maxPosition + 1,
        created_by: user.id,
      })
      .select()
      .single();

    if (!error && data) {
      setColumns(
        columns.map((col) =>
          col.id === columnId
            ? { ...col, tasks: [...col.tasks, data] }
            : col
        )
      );
    }
  };

  const handleUpdateColumn = async (columnId: string, name: string) => {
    const supabase = createClient();
    await supabase.from("columns").update({ name }).eq("id", columnId);

    setColumns(
      columns.map((col) => (col.id === columnId ? { ...col, name } : col))
    );
  };

  const handleDeleteColumn = async (columnId: string) => {
    const column = columns.find((c) => c.id === columnId);
    if (column && column.tasks.length > 0) {
      alert("Cannot delete column with tasks. Move or delete tasks first.");
      return;
    }

    const supabase = createClient();
    await supabase.from("columns").delete().eq("id", columnId);

    setColumns(columns.filter((col) => col.id !== columnId));
  };

  const handleUpdateTask = async (taskId: string, updates: Partial<Task>) => {
    const supabase = createClient();
    await supabase.from("tasks").update(updates).eq("id", taskId);

    setColumns(
      columns.map((col) => ({
        ...col,
        tasks: col.tasks.map((task) =>
          task.id === taskId ? { ...task, ...updates } : task
        ),
      }))
    );
  };

  const handleDeleteTask = async (taskId: string) => {
    const supabase = createClient();
    await supabase.from("tasks").delete().eq("id", taskId);

    setColumns(
      columns.map((col) => ({
        ...col,
        tasks: col.tasks.filter((task) => task.id !== taskId),
      }))
    );
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="flex h-full overflow-x-auto p-6 gap-4 bg-gray-100">
        <SortableContext
          items={columns.map((col) => col.id)}
          strategy={horizontalListSortingStrategy}
        >
          {columns.map((column) => (
            <Column
              key={column.id}
              column={column}
              onAddTask={handleAddTask}
              onUpdateColumn={handleUpdateColumn}
              onDeleteColumn={handleDeleteColumn}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
            />
          ))}
        </SortableContext>

        <AddColumnButton onAdd={handleAddColumn} />
      </div>

      <DragOverlay>
        {activeTask && <TaskCard task={activeTask} isOverlay />}
        {activeColumn && (
          <div className="w-72 bg-gray-200 rounded-lg p-3 opacity-80">
            <h3 className="font-semibold">{activeColumn.name}</h3>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
