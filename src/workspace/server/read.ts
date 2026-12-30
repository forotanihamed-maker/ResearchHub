import {
  admin,
  type Account,
  type Snapshot,
  type Summary,
  type Project,
  type Portal,
  type Attachment,
  type Note,
  type Review,
  type Timeline,
  type Task,
  type Member,
  type Person,
  type Template,
  type Invitation,
} from "../model";
import { progress } from "../rules";
import { scope, work, type Work, type Scope } from "./access";
import { rows, type DB } from "./db";
import { tasks } from "./projects";

function summary(p: Project, client: boolean): Summary {
  const common = { id: p.id, name: p.name, closed: p.closed };
  if (client)
    return {
      ...common,
      ...(p.share_progress ? { reported: p.reported, reported_at: p.reported_at } : {}),
      ...(p.share_stages ? { stages: p.stages, stage: p.stage } : {}),
      ...(p.share_deadline ? { deadline: p.deadline } : {}),
    };
  return {
    ...common,
    stage: p.stage,
    stages: p.stages,
    deadline: p.deadline,
    reported: p.reported,
    reported_at: p.reported_at,
    mode: p.mode,
  };
}
async function details(ctx: Work): Promise<Project | Portal> {
  const { org, p, db, client, manage, user } = ctx;
  const base = [org.id, p.id];
  const files =
    client && !p.share_files
      ? []
      : await rows<Attachment>(
          db,
          `SELECT id,name,octet_length(content) AS size,shared,CASE WHEN $3 THEN author END AS author
 FROM ws_files WHERE org_id=$1 AND project_id=$2 AND ($3 OR shared) ORDER BY id DESC`,
          [...base, !client]
        );
  const messages = await rows<Note>(
    db,
    `SELECT m.id,a.name,m.body,m.shared,m.created_at FROM ws_messages m JOIN ws_accounts a ON a.id=m.author
 WHERE org_id=$1 AND project_id=$2 AND ($3 OR shared) ORDER BY m.id DESC LIMIT 100`,
    [...base, !client]
  );
  const reviews =
    client && !p.share_progress
      ? []
      : await rows<Review>(
          db,
          `SELECT a.name,r.accepted,r.comment,r.account_id,r.created_at,r.report_time FROM ws_reviews r JOIN ws_accounts a ON a.id=r.account_id
 WHERE org_id=$1 AND project_id=$2 AND ($3 OR account_id=$4) ORDER BY r.created_at DESC LIMIT 100`,
          [...base, !client, user.id]
        );
  if (client)
    return {
      ...summary(p, true),
      client: true,
      revision: p.revision,
      share_files: p.share_files,
      files,
      messages,
      reviews,
    };
  const list = await tasks(ctx);
  const history = await rows<Timeline>(
    db,
    `SELECT h.id,a.name,h.event,h.before_value::float AS before_value,h.after_value::float AS after_value,h.created_at FROM ws_history h JOIN ws_accounts a ON a.id=h.actor
 WHERE org_id=$1 AND project_id=$2 ORDER BY h.id DESC LIMIT 100`,
    base
  );
  const team = await rows<{ account_id: number; title: string; responsibility: string }>(
    db,
    "SELECT account_id,title,responsibility FROM ws_team WHERE org_id=$1 AND project_id=$2",
    base
  );
  return {
    ...p,
    manage,
    client: false,
    tasks: list,
    team: team.map((m) => m.account_id),
    duties: Object.fromEntries(
      team
        .filter((m) => m.title)
        .map(({ account_id, title, responsibility }) => [account_id, { title, responsibility }])
    ),
    calculated: progress(list, p.mode),
    messages,
    files,
    reviews,
    history,
    review_count: list.filter((t) => t.status === "review").length,
    todo_count: list.filter((t) => t.status === "todo" || t.status === "doing").length,
  };
}
async function overview({ db, org, user }: Scope, state: Snapshot) {
  const client = org.role === "client",
    manager = admin(org.role);
  const params = [org.id, user.id, manager];
  const list = await rows<Project>(
    db,
    `SELECT p.*,p.reported::float AS reported,p.deadline::text AS deadline FROM ws_projects p
 WHERE p.org_id=$1 AND ($3 OR EXISTS(SELECT 1 FROM ws_team t WHERE t.org_id=p.org_id AND t.project_id=p.id AND t.account_id=$2))
 ORDER BY p.updated_at DESC,p.id DESC`,
    params
  );
  if (client) {
    state.projects = list.map((p) => summary(p, true));
    return;
  }
  const projectIds = list.map((p) => p.id);
  const scores = await rows<Pick<Task, "project_id" | "weight" | "status">>(
    db,
    `SELECT project_id,weight,status FROM ws_tasks WHERE org_id=$1 AND project_id=ANY($2::int[])`,
    [org.id, projectIds]
  );
  const grouped = new Map<number, typeof scores>();
  for (const task of scores) {
    const group = grouped.get(task.project_id) ?? [];
    group.push(task);
    grouped.set(task.project_id, group);
  }
  state.projects = list.map((p) => {
    const group = grouped.get(p.id) ?? [];
    return {
      ...summary(p, false),
      calculated: progress(group, p.mode),
      review_count: group.filter((t) => t.status === "review").length,
      todo_count: group.filter((t) => t.status === "todo" || t.status === "doing").length,
    };
  });
  state.myTasks = await rows<Task>(
    db,
    `SELECT t.*,t.deadline::text AS deadline FROM ws_tasks t JOIN ws_projects p ON p.org_id=t.org_id AND p.id=t.project_id
 WHERE t.org_id=$1 AND project_id=ANY($2::int[]) AND NOT p.closed AND (assignee=$3 OR (status='review' AND $4)) AND status NOT IN ('done','cancelled')
 ORDER BY t.deadline NULLS LAST,t.id DESC`,
    [org.id, projectIds, user.id, manager]
  );
  const directory = manager;
  state.members = await rows<Member>(
    db,
    `SELECT a.id,a.name,m.role,m.active,m.unit_id,CASE WHEN $2 THEN a.email END AS email
 FROM ws_members m JOIN ws_accounts a ON a.id=m.account_id WHERE m.org_id=$1 AND ($2 OR m.active)
 AND ($3 OR m.account_id=$4 OR EXISTS(SELECT 1 FROM ws_team t WHERE t.org_id=m.org_id AND t.account_id=m.account_id AND t.project_id=ANY($5::int[])))
 ORDER BY a.name`,
    [org.id, manager, directory, user.id, projectIds]
  );
  if (directory) {
    state.templates = await rows<Template>(
      db,
      "SELECT id,name,stages FROM ws_templates WHERE org_id=$1 ORDER BY id DESC",
      [org.id]
    );
    state.units = await rows<Person>(
      db,
      "SELECT id,name FROM ws_units WHERE org_id=$1 ORDER BY id",
      [org.id]
    );
  }
  if (manager)
    state.invites = await rows<Invitation>(
      db,
      "SELECT id,email,role,expires_at FROM ws_invites WHERE org_id=$1 AND expires_at>now() ORDER BY id DESC",
      [org.id]
    );
}
export async function snapshot(db: DB, user: Account | null, orgId?: number, project?: number) {
  const state: Snapshot = {
    user,
    orgs: [],
    members: [],
    templates: [],
    units: [],
    projects: [],
    myTasks: [],
    invites: [],
  };
  if (!user) return state;
  state.orgs = await rows<Snapshot["orgs"][number]>(
    db,
    `SELECT o.id,o.name,m.role FROM ws_orgs o JOIN ws_members m ON m.org_id=o.id WHERE m.account_id=$1 AND m.active ORDER BY o.id`,
    [user.id]
  );
  const id = orgId ?? state.orgs[0]?.id;
  if (!id) return state;
  const ctx = await scope(db, user, id);
  const { org } = ctx;
  const { id: orgKey, name, role, contact, logo, color, industry, days, revision } = org;
  state.org = {
    id: orgKey,
    status: org.status,
    name,
    role,
    contact,
    logo,
    color,
    industry,
    days,
    revision,
    ...(role === "owner"
      ? {
          plan: org.plan,
          capacity: org.capacity,
          starts_at: org.starts_at,
          ends_at: org.ends_at,
          support_until: org.support_until,
          requested: org.requested,
          setup_status: org.setup_status,
          setup_contact: org.setup_contact,
        }
      : {}),
  };
  await overview(ctx, state);
  if (project) state.project = await details(await work(ctx, project));
  return state;
}
