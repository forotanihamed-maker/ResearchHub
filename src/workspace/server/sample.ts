import type { DB } from "./db";
import { one } from "./db";
import { token, authenticate, current } from "./account";
import { createOrg } from "./organizations";
import { command } from "./commands";
import { sample } from "../sample";
import { colors } from "../model";
import { requireRule } from "../rules";
export async function localSample(db: DB, old: string, role: unknown = "owner") {
  const secret = await authenticate(
    db,
    {
      action: "register",
      name: sample.owner,
      email: token().slice(0, 24) + "@example.invalid",
      password: token().slice(0, 40),
    },
    old
  );
  const user = await current(db, secret);
  requireRule(user);
  const { org } = await createOrg(db, user, { ...sample, color: colors[0], days: [0, 1, 2, 3, 4] });
  // Demo accounts and permissions exist only in this fresh sample company.
  const add = async (kind: "admin" | "staff") => {
    const session = await authenticate(
      db,
      {
        action: "register",
        name: sample[kind],
        email: token().slice(0, 24) + "@example.invalid",
        password: token().slice(0, 40),
      },
      ""
    );
    const person = await current(db, session);
    requireRule(person);
    await db.query("INSERT INTO ws_members(org_id,account_id,role) VALUES($1,$2,$3)", [
      org,
      person.id,
      kind,
    ]);
    return { session, id: person.id };
  };
  const staff = await add("staff");
  const manager = role === "admin" ? await add("admin") : null;
  const selected = role === "staff" ? staff.session : (manager?.session ?? secret);
  for (const person of [secret, staff.session, manager?.session]) {
    if (person && person !== selected) await authenticate(db, { action: "logout" }, person);
  }
  const template = await one<{ id: number }>(
    db,
    "SELECT id FROM ws_templates WHERE org_id=$1 ORDER BY id DESC LIMIT 1",
    [org]
  );
  const args = {
    action: "createProject",
    org,
    template: template.id,
    mode: "weighted",
    deadline: null,
    description: "",
    approval: true,
    team: [],
  };
  await command(db, user, { ...args, revision: 0, name: sample.second });
  const { project } = await command(db, user, {
    ...args,
    revision: 1,
    name: sample.project,
    team: [staff.id, ...(manager ? [manager.id] : [])],
    duties: { [staff.id]: sample.duty },
  });
  let revision = 0;
  for (const t of sample.tasks) {
    const common = { org, project, revision: revision++ };
    await command(db, user, {
      ...common,
      ...t,
      action: "task",
      priority: t.status === "review" ? "high" : "medium",
      approval: null,
      assignee: t.stage === 2 ? staff.id : user.id,
      description: "",
      deadline: null,
    });
    const { id } = await one<{ id: number }>(
      db,
      "SELECT id FROM ws_tasks WHERE project_id=$1 ORDER BY id DESC LIMIT 1",
      [project]
    );
    const steps =
      t.status === "done"
        ? ["submit", "approve"]
        : t.status === "review"
          ? ["submit"]
          : t.status === "doing"
            ? ["start"]
            : [];
    for (const step of steps)
      await command(db, user, { ...common, id, action: "status", step, revision: revision++ });
  }
  await command(db, user, { org, project, revision: revision++, action: "stage", stage: 2 });
  await command(db, user, {
    org,
    project,
    revision: revision++,
    action: "report",
    percent: 60,
    reason: "بازبینی طرح نهایی باقی مانده است.",
  });
  await command(db, user, {
    org,
    project,
    revision,
    action: "message",
    body: sample.note,
    shared: true,
  });
  return selected;
}
