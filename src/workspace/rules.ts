import type { Mode, Status, Task } from "./model";
export class RuleError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message);
  }
}
export function requireRule(
  value: unknown,
  message = "اطلاعات واردشده معتبر نیست.",
  status = 400
): asserts value {
  if (!value) throw new RuleError(message, status);
}
export function permit(value: unknown): asserts value {
  requireRule(value, "به این بخش دسترسی ندارید.", 403);
}
export function progress(tasks: Pick<Task, "weight" | "status">[], mode: Mode) {
  let total = 0,
    done = 0;
  for (const task of tasks) {
    if (task.status === "cancelled") continue;
    const amount = mode === "simple" ? 1 : task.weight;
    total += amount;
    if (task.status === "done") done += amount;
  }
  // Manual reporting keeps the weighted estimate as a reference for the manager.
  return total === 0 ? null : Math.floor((done * 10000) / total) / 100;
}
export function needsReview(task: { approval: boolean | null }, projectDefault: boolean) {
  return task.approval ?? projectDefault;
}
export type TaskAction = "start" | "submit" | "approve" | "return" | "reopen" | "cancel";
export const actionLabels = {
  start: "شروع",
  submit: "اتمام کار",
  approve: "تأیید",
  return: "بازگشت برای اصلاح",
  reopen: "بازگشایی",
  cancel: "لغو وظیفه",
};
export function actions(status: Status, manager: boolean, assigned: boolean): TaskAction[] {
  if (status === "cancelled" || status === "done") return manager ? ["reopen"] : [];
  if (status === "review") return manager ? ["approve", "return"] : [];
  const result: TaskAction[] = [];
  if (assigned || manager) {
    if (status === "todo") result.push("start");
    result.push("submit");
  }
  if (manager) result.push("cancel");
  return result;
}
export function transition(
  task: Pick<Task, "status" | "approval">,
  projectDefault: boolean,
  action: TaskAction,
  manager: boolean,
  assigned: boolean
): Status {
  permit(actions(task.status, manager, assigned).includes(action));
  switch (action) {
    case "submit":
      return needsReview(task, projectDefault) ? "review" : "done";
    case "approve":
      return "done";
    case "cancel":
      return "cancelled";
    case "reopen":
      return "todo";
    default:
      return "doing";
  }
}
