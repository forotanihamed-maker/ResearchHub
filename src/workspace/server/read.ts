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
import { feedbackRequestEvent, latestFeedbackRequest } from "./collaboration";
import { projectFields, scope, work, type Work, type Scope } from "./access";
import { rows, type DB } from "./db";
import { taskFields, tasks } from "./projects";

// Older audit entries embedded weights or a percentage in server-generated text.
function historyLabel(event: string) {
  if (event === feedbackRequestEvent) return "درخواست بازخورد از مشتری";
  if (event.startsWith("گزارش مدیر از ")) return "ثبت گزارش قبلی مدیر";
  return event
    .replace(/^(افزودن «[\s\S]*») با وزن \d+$/, "$1")
    .replace(/^(ویرایش «[\s\S]*»)، وزن از \d+ به \d+$/, "$1");
}

function summary(p: Project, client: boolean): Summary {
  const common = { id: p.id, name: p.name, closed: p.closed };
  if (client)
    return {
      ...common,
      ...(p.share_stages ? { stages: p.stages, stage: p.stage } : {}),
      ...(p.share_deadline ? { deadline: p.deadline } : {}),
    };
  return {
    ...common,
    stage: p.stage,
    stages: p.stages,
    deadline: p.deadline,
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
  const canReadFeedback = !client || p.share_feedback;
  const feedback = canReadFeedback
    ? { feedback_requested_at: await latestFeedbackRequest(db, org.id, p.id) }
    : {};
  const reviews = !canReadFeedback
    ? []
    : await rows<Review>(
        db,
        `SELECT a.name,r.accepted,r.comment,r.account_id,r.created_at,to_json(r.report_time) AS requested_at FROM ws_reviews r JOIN ws_accounts a ON a.id=r.account_id
 WHERE org_id=$1 AND project_id=$2 AND ($3 OR account_id=$4) ORDER BY r.created_at DESC LIMIT 100`,
        [...base, !client, user.id]
      );
  if (client)
    return {
      ...summary(p, true),
      ...feedback,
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
    `SELECT h.id,a.name,h.event,h.created_at FROM ws_history h JOIN ws_accounts a ON a.id=h.actor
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
    ...feedback,
    manage,
    client: false,
    tasks: list,
    team: team.map((m) => m.account_id),
    duties: Object.fromEntries(
      team
        .filter((m) => m.title)
        .map(({ account_id, title, responsibility }) => [account_id, { title, responsibility }])
    ),
    messages,
    files,
    reviews,
    history: history.map((row) => ({ ...row, event: historyLabel(row.event) })),
    review_count: list.filter((t) => t.status === "review").length,
  };
}
async function overview({ db, org, user }: Scope, state: Snapshot) {
  const client = org.role === "client",
    manager = admin(org.role);
  const params = [org.id, user.id, manager];
  const list = await rows<Project>(
    db,
    `SELECT ${projectFields} FROM ws_projects p
 WHERE p.org_id=$1 AND ($3 OR EXISTS(SELECT 1 FROM ws_team t WHERE t.org_id=p.org_id AND t.project_id=p.id AND t.account_id=$2))
 ORDER BY p.updated_at DESC,p.id DESC`,
    params
  );
  if (client) {
    state.projects = list.map((p) => summary(p, true));
    return;
  }
  const projectIds = list.map((p) => p.id);
  const pending = await rows<{ project_id: number; count: number }>(
    db,
    `SELECT project_id,count(*)::int AS count FROM ws_tasks
     WHERE org_id=$1 AND project_id=ANY($2::int[]) AND status='review' GROUP BY project_id`,
    [org.id, projectIds]
  );
  const counts = new Map(pending.map((row) => [row.project_id, row.count]));
  state.projects = list.map((p) => ({
    ...summary(p, false),
    review_count: counts.get(p.id) ?? 0,
  }));
  state.myTasks = await rows<Task>(
    db,
    `SELECT ${taskFields} FROM ws_tasks t JOIN ws_projects p ON p.org_id=t.org_id AND p.id=t.project_id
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
