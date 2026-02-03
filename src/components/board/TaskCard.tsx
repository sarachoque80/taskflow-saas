"use client";

import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Task } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TaskModal } from "./TaskModal";

interface TaskCardProps {
  task: Task;
  isOverlay?: boolean;
  onUpdate?: (taskId: string, updates: Partial<Task>) => void;
  onDelete?: (taskId: string) => void;
}

export function TaskCard({ task, isOverlay, onUpdate, onDelete }: TaskCardProps) {
  const [showModal, setShowModal] = useState(false);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: {
      type: "task",
      task,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...listeners}
        onClick={() => !isOverlay && setShowModal(true)}
        className={cn(
          "bg-white rounded-lg shadow-sm border border-gray-200 p-3 cursor-pointer hover:shadow-md transition-shadow",
          isDragging && "opacity-50 shadow-lg",
          isOverlay && "shadow-lg rotate-2"
        )}
      >
        {task.color && (
          <div
            className="w-full h-1.5 rounded-full mb-2"
            style={{ backgroundColor: task.color }}
          />
        )}
        <p className="text-sm text-gray-800">{task.title}</p>
        {task.description && (
          <div className="flex items-center gap-1 mt-2 text-gray-400">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
            </svg>
          </div>
        )}
      </div>

      {showModal && onUpdate && onDelete && (
        <TaskModal
          task={task}
          onClose={() => setShowModal(false)}
          onUpdate={onUpdate}
          onDelete={onDelete}
        />
      )}
    </>
  );
}
