import {
  admin,
  type Command,
  type Result,
  type Task,
  type Stage,
  type Role,
  modes,
  priorities,
  weights,
} from "../model";
import { actionLabels, permit, progress, requireRule, transition } from "../rules";
import { bool, date, ids, key, num, record, str } from "../input";
import { type Scope, type Work } from "./access";
import { one, rows } from "./db";

export async function tasks({ db, p, org }: Work) {
  return rows<Task>(
    db,
    "SELECT t.*,deadline::text AS deadline FROM ws_tasks t WHERE org_id=$1 AND project_id=$2 ORDER BY id",
    [org.id, p.id]
  );
}
async function team(ctx: Scope, c: Command, creating = false) {
  const { org, user, db } = ctx;
  permit(admin(org.role));
  const selected = ids(c.team);
  if (creating && !selected.includes(user.id)) selected.push(user.id);
  const members = await rows<{ id: number; role: Role }>(
    db,
    "SELECT account_id AS id,role FROM ws_members WHERE org_id=$1 AND active AND account_id=ANY($2::int[])",
    [org.id, selected]
  );
  requireRule(members.length === selected.length, "اعضای پروژه معتبر نیستند.");
  const duties = record(c.duties ?? {});
  const staff = new Set(members.filter((m) => m.role === "staff").map((m) => String(m.id)));
  requireRule(
    Object.keys(duties).every((k) => staff.has(k)),
    "عنوان فقط برای کارمندان منتخب مجاز است."
  );
  return members.map(({ id, role }) => {
    if (role !== "staff") return { id, title: "", responsibility: "" };
    requireRule(Object.hasOwn(duties, id), "عنوان کارمند در پروژه را وارد کنید.");
    const duty = record(duties[id]);
    return {
      id,
      title: str(duty.title, 80),
      responsibility: str(duty.responsibility ?? "", 350, 0),
    };
  });
}
async function addMembers(
  db: Scope["db"],
  org: number,
  project: number,
  members: Awaited<ReturnType<typeof team>>
) {
  await db.query(
    `INSERT INTO ws_team(org_id,project_id,account_id,title,responsibility)
    SELECT $1,$2,id,title,responsibility FROM jsonb_to_recordset($3::jsonb) AS t(id int,title text,responsibility text)
    ON CONFLICT(org_id,project_id,account_id) DO UPDATE SET title=excluded.title,responsibility=excluded.responsibility`,
    [org, project, JSON.stringify(members)]
  );
}
export async function createProject(ctx: Scope, c: Command): Promise<Result> {
  const { org, user, db } = ctx;
  const selected = await team(ctx, c, true);
  const template = await one<{ stages: Stage[] }>(
    db,
    "SELECT stages FROM ws_templates WHERE org_id=$1 AND id=$2",
    [org.id, num(c.template)]
  );
  const { id } = await one<{ id: number }>(
    db,
    `INSERT INTO ws_projects(org_id,name,description,deadline,stages,mode,approval)
 VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [
      org.id,
      str(c.name, 120),
      str(c.description, 2500, 0),
      date(c.deadline),
      JSON.stringify(template.stages),
      key(c.mode, modes),
      bool(c.approval),
    ]
  );
  await addMembers(db, org.id, id, selected);
  await db.query(
    "INSERT INTO ws_history(org_id,project_id,actor,event) VALUES($1,$2,$3,'ایجاد پروژه')",
    [org.id, id, user.id]
  );
  return { project: id };
}

export async function saveProject(ctx: Work, c: Command) {
  const { db, org, p, manage } = ctx;
  permit(manage);
  const selected = await team(ctx, c);
  const where = [org.id, p.id, selected.map((m) => m.id)];
  const removed = await rows(
    db,
    `SELECT 1 FROM ws_tasks WHERE org_id=$1 AND project_id=$2 AND NOT (assignee=ANY($3::int[])) AND status NOT IN ('done','cancelled') LIMIT 1`,
    where
  );
  requireRule(!removed.length, "پیش از حذف عضو، مسئول وظایف باز او را تغییر دهید.", 409);
  await db.query(
    "UPDATE ws_tasks SET assignee=NULL WHERE org_id=$1 AND project_id=$2 AND NOT (assignee=ANY($3::int[]))",
    where
  );
  await db.query(
    "DELETE FROM ws_team WHERE org_id=$1 AND project_id=$2 AND NOT (account_id=ANY($3::int[]))",
    where
  );
  await addMembers(db, org.id, p.id, selected);
  const mode = key(c.mode, modes);
  await db.query(
    `UPDATE ws_projects SET name=$3,description=$4,deadline=$5,mode=$6,approval=$7,
 share_progress=$8,share_stages=$9,share_deadline=$10,share_files=$11 WHERE org_id=$1 AND id=$2`,
    [
      org.id,
      p.id,
      str(c.name, 120),
      str(c.description, 2500, 0),
      date(c.deadline),
      mode,
      bool(c.approval),
      bool(c.share_progress),
      bool(c.share_stages),
      bool(c.share_deadline),
      bool(c.share_files),
    ]
  );
  p.mode = mode;
  return "تغییر تنظیمات، تیم یا دسترسی مشتری";
}
export async function saveTask(ctx: Work, c: Command, list: Task[]) {
  const { db, p, org, manage } = ctx;
  permit(manage);
  const weight = num(c.weight),
    title = str(c.title, 200);
  requireRule(weights.includes(weight), "وزن معتبر انتخاب کنید.");
  const assignee = c.assignee === null ? null : num(c.assignee);
  if (assignee)
    await one(
      db,
      `SELECT 1 FROM ws_team t JOIN ws_members m USING(org_id,account_id)
 WHERE t.org_id=$1 AND t.project_id=$2 AND t.account_id=$3 AND m.active AND m.role<>'client'`,
      [org.id, p.id, assignee]
    );
  const approval = c.approval === null ? null : bool(c.approval);
  const values = [
    org.id,
    p.id,
    title,
    str(c.description, 3000, 0),
    num(c.stage, 0, p.stages.length - 1),
    assignee,
    weight,
    key(c.priority, priorities),
    date(c.deadline),
    approval,
  ];
  if (c.id) {
    const old = list.find((t) => t.id === c.id);
    requireRule(old, "وظیفه یافت نشد.", 404);
    requireRule(
      old.status === "todo" || old.status === "doing",
      "برای تغییر وظیفه، ابتدا آن را به جریان کار برگردانید.",
      409
    );
    await db.query(
      `UPDATE ws_tasks SET title=$3,description=$4,stage=$5,assignee=$6,weight=$7,priority=$8,deadline=$9,approval=$10 WHERE org_id=$1 AND project_id=$2 AND id=$11`,
      [...values, old.id]
    );
    return (
      "ویرایش «" +
      title +
      "»" +
      (old.weight !== weight ? "، وزن از " + old.weight + " به " + weight : "")
    );
  }
  await db.query(
    "INSERT INTO ws_tasks(org_id,project_id,title,description,stage,assignee,weight,priority,deadline,approval) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
    values
  );
  return "افزودن «" + title + "» با وزن " + weight;
}
export async function changeStatus(ctx: Work, c: Command, list: Task[]) {
  const { db, p, user, org, manage } = ctx;
  const task = list.find((t) => t.id === c.id);
  requireRule(task, "وظیفه یافت نشد.", 404);
  const action = key(c.step, actionLabels);
  const status = transition(task, p.approval, action, manage, user.id === task.assignee);
  const reason = action === "return" ? str(c.reason, 500) : "";
  await db.query(
    "UPDATE ws_tasks SET status=$4,feedback=$5 WHERE org_id=$1 AND project_id=$2 AND id=$3",
    [org.id, p.id, task.id, status, reason]
  );
  return (
    (status === "review" ? "ارسال برای تأیید" : actionLabels[action]) +
    " «" +
    task.title +
    "»" +
    (reason ? "، " + reason : "")
  );
}
export async function updateProject(ctx: Work, c: Command) {
  const { db, org, p, user, manage } = ctx;
  const base = [org.id, p.id];
  const list = await tasks(ctx);
  const before = progress(list, p.mode);
  let event: string;
  if (c.action === "close") {
    permit(manage);
    const closed = bool(c.closed);
    requireRule(
      !closed || list.every((t) => t.status === "done" || t.status === "cancelled"),
      "ابتدا وظایف باز و در انتظار تأیید را تعیین تکلیف کنید.",
      409
    );
    await db.query("UPDATE ws_projects SET closed=$3 WHERE org_id=$1 AND id=$2", [...base, closed]);
    event = closed ? "بستن پروژه" : "بازگشایی پروژه";
  } else {
    requireRule(!p.closed, "پروژه بسته شده است.", 409);
    switch (c.action) {
      case "settings":
        event = await saveProject(ctx, c);
        break;
      case "task":
        event = await saveTask(ctx, c, list);
        break;
      case "status":
        event = await changeStatus(ctx, c, list);
        break;
      case "stage": {
        permit(manage);
        const stage = num(c.stage, 0, p.stages.length - 1);
        await db.query("UPDATE ws_projects SET stage=$3 WHERE org_id=$1 AND id=$2", [
          ...base,
          stage,
        ]);
        event = "تغییر مرحله به «" + p.stages[stage].name + "»";
        break;
      }
      case "report": {
        permit(manage);
        const percent = c.percent;
        requireRule(
          typeof percent === "number" &&
            Number.isFinite(percent) &&
            percent >= 0 &&
            percent <= 100 &&
            Number(percent.toFixed(2)) === percent,
          "درصد را با حداکثر دو رقم اعشار وارد کنید."
        );
        const reason = str(c.reason, 500, percent === before ? 0 : 1);
        await db.query(
          "UPDATE ws_projects SET reported=$3,reported_at=clock_timestamp() WHERE org_id=$1 AND id=$2",
          [...base, percent]
        );
        event =
          "گزارش مدیر از " +
          (p.reported ?? "نامشخص") +
          " به " +
          percent +
          "٪" +
          (reason ? "، " + reason : "");
        break;
      }
      default:
        requireRule(false, "عملیات ناشناخته است.");
    }
  }
  const after = progress(await tasks(ctx), p.mode);
  await db.query(
    "INSERT INTO ws_history(org_id,project_id,actor,event,before_value,after_value) VALUES($1,$2,$3,$4,$5,$6)",
    [...base, user.id, event, before, after]
  );
}
