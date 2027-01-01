import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { testDatabase } from "@/lib/testDatabase";
import { transaction } from "./server/db";
import { localSample } from "./server/sample";
import {
  operatorDetails,
  operatorAction,
  operatorLogin,
  operatorLogout,
  platformOverview,
} from "./server/platform";
import { current, token } from "./server/account";
import { command } from "./server/commands";
import { snapshot } from "./server/read";
import { work, scope } from "./server/access";
import { download } from "./server/collaboration";
import { colors, preset, type Account, type Command, type Project } from "./model";

const url = process.env.WORKSPACE_TEST_DATABASE_URL;
describe.skipIf(!url)("company workspaces on an isolated, empty schema", () => {
  let fixture: Awaited<ReturnType<typeof testDatabase>>;
  const owner = { id: 1, name: "A", email: "a@example.org" };
  const worker = { id: 2, name: "B", email: "b@example.org" };
  const client = { id: 3, name: "C", email: "c@example.org" };
  const other = { id: 4, name: "D", email: "d@example.org" };
  beforeAll(async () => {
    fixture = await testDatabase(url!, readFileSync("src/workspace/schema.sql", "utf8"));
    for (const account of [owner, worker, client, other])
      await fixture.pool.query(
        "INSERT INTO ws_accounts(name,email,password_hash) VALUES($1,$2,'fixture')",
        [account.name, account.email]
      );
  });
  afterAll(async () => {
    await fixture?.close();
  });
  const send = (user: Account, c: Command) =>
    transaction(fixture.pool, (db) => command(db, user, c));
  const get = (u: Account, o: number, p?: number) =>
    transaction(fixture.pool, (db) => snapshot(db, u, o, p), true);
  const orgData = {
    action: "createOrg",
    name: "Example",
    industry: "عمومی",
    days: [0, 1, 2],
    color: colors[0],
  };
  it("provisions a company, rotates owner links and ends operator setup at acceptance", async () => {
    vi.stubEnv("WORKSPACE_OPERATOR_KEY", token());
    try {
      const run = <T>(fn: (db: import("./server/db").DB) => Promise<T>) =>
        transaction(fixture.pool, fn);
      const session = await run((db) => operatorLogin(db, process.env.WORKSPACE_OPERATOR_KEY, ""));
      const apply = (c: Command) => run((db) => operatorAction(db, session, c));
      const info = (id: number) => run((db) => operatorDetails(db, session, id));
      const config = {
        units: ["اجرا", "معماری"],
        templates: [{ name: "طراحی پلان", stages: preset("خدمات") }],
      };
      const terms = {
        months: 6,
        start: null,
        price: 420000,
        discount: 10,
        payment: "paid",
        service: true,
        trial: false,
      };
      const input = {
        ...orgData,
        ...config,
        action: "provision",
        requestId: crypto.randomUUID(),
        owner_name: "Test Owner",
        owner_email: owner.email,
        plan: "start",
        capacity: 2,
        terms,
        issue: false,
        notes: "internal only",
      };
      await expect(apply({ ...input, units: ["X", " X "] })).rejects.toMatchObject({ status: 400 });
      await expect(
        apply({ ...input, templates: [{ name: "Bad", stages: [] }] })
      ).rejects.toMatchObject({ status: 400 });
      await expect(run((db) => operatorAction(db, token(), input))).rejects.toMatchObject({
        status: 401,
      });
      const created = await apply(input);
      const org = created!.org!;
      await expect(apply(input)).rejects.toMatchObject({ code: "23505" });
      expect(await info(org)).toMatchObject({ handoff: "draft", starts_at: null, ...config });
      await expect(get(owner, org)).rejects.toMatchObject({ status: 404 });
      const issue = async (revision: number) =>
        (await apply({ action: "issue", org, revision }))!.token!;
      const preview = (token: string) => send(owner, { action: "ownerOffer", token });
      const first = await issue(0);
      await apply({ action: "revoke", org, revision: 1 });
      await expect(preview(first)).rejects.toMatchObject({ status: 404 });
      const old = await issue(2);
      const edited = await apply({
        ...input,
        action: "updateDraft",
        org,
        revision: 3,
        issue: true,
      });
      await expect(preview(old)).rejects.toMatchObject({ status: 404 });
      await fixture.pool.query(
        "UPDATE ws_provisions SET expires_at=now()-interval '1 second' WHERE org_id=$1",
        [org]
      );
      await expect(preview(edited!.token!)).rejects.toMatchObject({ status: 404 });
      const secret = await issue(4);
      const offer = (await preview(secret)).offer!;
      expect(offer).toMatchObject({ name: input.name, plan: "start", months: 6 });
      expect(offer).not.toHaveProperty("notes");
      const accept = { action: "acceptOwner", token: secret };
      await expect(send(worker, accept)).rejects.toMatchObject({ status: 404 });
      const results = await Promise.allSettled([send(owner, accept), send(owner, accept)]);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      await expect(send(owner, accept)).rejects.toMatchObject({ status: 404 });
      const active = await get(owner, org);
      expect(active.org).toMatchObject({
        role: "owner",
        plan: "start",
        status: "active",
        capacity: 2,
      });
      expect(active.org).not.toHaveProperty("notes");
      expect(active.units.map((u) => u.name)).toEqual(config.units);
      expect(active.templates[0]).toMatchObject(config.templates[0]);
      const after = await info(org);
      expect(after).toMatchObject({ handoff: "accepted", templates: [], units: [] });
      expect(after.ends_at).toBeTruthy();
      await expect(issue(6)).rejects.toMatchObject({ status: 403 });
      await expect(
        apply({ ...input, action: "updateDraft", org, revision: 6 })
      ).rejects.toMatchObject({ status: 403 });
      const add = { action: "configure", org, units: ["فروش"] };
      await expect(apply({ ...add, revision: 6 })).rejects.toMatchObject({ status: 403 });
      await send(owner, { action: "grantSupport", allow: true, org, revision: 6 });
      await apply({ ...add, revision: 7 });
      await send(owner, { action: "grantSupport", allow: false, org, revision: 8 });
      await expect(apply({ ...add, revision: 9 })).rejects.toMatchObject({ status: 403 });
      const invite = { action: "invite", role: "staff", org, email: worker.email, unit_id: null };
      await send(owner, { ...invite, revision: 9 });
      await expect(
        send(owner, { ...invite, email: other.email, revision: 10 })
      ).rejects.toMatchObject({ status: 409 });
      await expect(
        apply({ org, action: "contract", plan: "start", terms, capacity: 1, revision: 10 })
      ).rejects.toMatchObject({ status: 409 });
      await apply({ org, action: "suspend", revision: 10 });
      expect((await get(owner, org)).org?.status).toBe("suspended");
      await expect(
        send(owner, { action: "unit", org, name: "Blocked", revision: 11 })
      ).rejects.toMatchObject({ status: 403 });
      await apply({ org, action: "resume", revision: 11 });
      await apply({
        org,
        action: "contract",
        revision: 12,
        plan: "pro",
        terms: { ...terms, start: "2020-01-02" },
      });
      expect((await get(owner, org)).org?.status).toBe("expired");
      await expect(
        send(owner, { action: "createProject", org, revision: 13 })
      ).rejects.toMatchObject({ status: 403 });
      await apply({ org, action: "renew", revision: 13, plan: "pro", terms });
      expect((await get(owner, org)).org?.status).toBe("active");
      const auto = await apply({
        ...input,
        requestId: crypto.randomUUID(),
        templates: [],
        units: [],
        issue: true,
      });
      await send(owner, { action: "acceptOwner", token: auto!.token });
      expect((await get(owner, auto!.org!)).templates.length).toBeGreaterThan(0);
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it("handles the preview through the same command handlers", async () => {
    await transaction(fixture.pool, async (db) => {
      const preview = await localSample(db, "");
      const user = await current(db, preview);
      const data = await snapshot(db, user);
      expect(data.projects[0]).toMatchObject({ review_count: 1 });
      expect(data.projects[0]).not.toHaveProperty("calculated");
      expect(data.projects[0]).not.toHaveProperty("reported");
      expect(data.myTasks.every((task) => !("weight" in task))).toBe(true);
    });
  });
  it("hides legacy scores and weights without modifying the stored project", async () => {
    const org = (await send(owner, orgData)).org!;
    const state = await get(owner, org);
    const project = (
      await send(owner, {
        action: "createProject",
        org,
        revision: state.org!.revision,
        name: "Existing project",
        template: state.templates[0].id,
        description: "",
        team: [],
        approval: true,
        deadline: null,
      })
    ).project!;
    await send(owner, {
      action: "task",
      org,
      project,
      revision: 0,
      title: "First draft",
      description: "",
      assignee: owner.id,
      priority: "high",
      stage: 0,
      approval: null,
      deadline: null,
    });
    const ids = [org, project];
    await fixture.pool.query(
      "UPDATE ws_projects SET mode='manual', reported=73, reported_at=now(), share_progress=true WHERE org_id=$1 AND id=$2",
      ids
    );
    await fixture.pool.query(
      "UPDATE ws_tasks SET weight=13 WHERE org_id=$1 AND project_id=$2",
      ids
    );
    await fixture.pool.query(
      `INSERT INTO ws_history(org_id,project_id,actor,event,before_value,after_value) VALUES
      ($1,$2,$3,'گزارش مدیر از 0 به 73٪، یک یادداشت',10,73),
      ($1,$2,$3,'افزودن «First draft» با وزن 13',0,10),
      ($1,$2,$3,'ویرایش «First draft»، وزن از 5 به 13',10,20)`,
      [...ids, owner.id]
    );
    const result = await get(owner, org, project);
    const detail = result.project as Project;
    expect(detail.feedback_requested_at).toBeNull();
    for (const field of ["calculated", "reported", "reported_at", "mode", "share_progress"]) {
      expect(detail).not.toHaveProperty(field);
      expect(result.projects[0]).not.toHaveProperty(field);
    }
    for (const task of [...detail.tasks, ...result.myTasks])
      expect(task).not.toHaveProperty("weight");
    for (const entry of detail.history) {
      expect(entry.event).not.toMatch(/٪|وزن|73/);
      expect(entry).not.toHaveProperty("before_value");
      expect(entry).not.toHaveProperty("after_value");
    }
    expect(
      (
        await fixture.pool.query(
          "SELECT reported::int FROM ws_projects WHERE org_id=$1 AND id=$2",
          ids
        )
      ).rows[0].reported
    ).toBe(73);
  });
  it("limits company settings to owners and separates job titles from permissions", async () => {
    const org = (await send(owner, orgData)).org!;
    const run = async (person: Account, c: Command) =>
      send(person, { org, revision: (await get(person, org)).org!.revision, ...c });
    const invite = async (account: Account, role: string) => {
      const { token } = await run(owner, {
        action: "invite",
        role,
        email: account.email,
        unit_id: null,
      });
      await send(account, { action: "redeem", token });
    };
    await expect(invite(other, "manager")).rejects.toMatchObject({ status: 400 });
    await invite(other, "admin");
    await invite(worker, "staff");
    await expect(run(other, { ...orgData, action: "identity" })).rejects.toMatchObject({
      status: 403,
    });
    await expect(run(other, { action: "upgrade", plan: "start" })).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      run(other, { action: "invite", role: "admin", email: client.email, unit_id: null })
    ).rejects.toMatchObject({ status: 403 });
    await expect(run(worker, { action: "createProject" })).rejects.toMatchObject({ status: 403 });
    const data = await get(other, org);
    expect(data.org).not.toHaveProperty("plan");
    const args = {
      action: "createProject",
      name: "Build",
      description: "",
      template: data.templates[0].id,
      approval: false,
      deadline: null,
      team: [worker.id],
    };
    await expect(run(other, args)).rejects.toMatchObject({ status: 400 });
    const first = { title: "مدیر سازمان", responsibility: "بررسی طرح" };
    const { project } = await run(other, { ...args, duties: { [worker.id]: first } });
    const next = await run(owner, { ...args, duties: { [worker.id]: { title: "طراح" } } });
    expect((await get(worker, org, project)).project).toMatchObject({
      manage: false,
      duties: { [worker.id]: first },
    });
    expect((await get(worker, org, next.project)).project).toMatchObject({
      duties: { [worker.id]: { title: "طراح" } },
    });
    const c = {
      org,
      project,
      action: "task",
      revision: 0,
      title: "Proof",
      stage: 0,
      assignee: worker.id,
      approval: null,
      deadline: null,
      description: "",
      priority: "low",
    };
    await expect(send(worker, c)).rejects.toMatchObject({ status: 403 });
    await send(other, c);
    expect((await get(worker, org)).myTasks).toHaveLength(1);
  });
  it("separates operator sessions, guards upgrades and processes assisted onboarding once", async () => {
    const key = token();
    vi.stubEnv("WORKSPACE_OPERATOR_KEY", key);
    try {
      const org = (await send(owner, { ...orgData, setup_contact: "example contact" })).org!;
      const db = fixture.pool;
      const view = (session: string) =>
        transaction(
          db,
          (d) => platformOverview(d, session, new URLSearchParams({ q: String(org) })),
          true
        );
      const apply = (session: string, c: Command) =>
        transaction(db, (d) => operatorAction(d, session, { org, ...c }));
      await expect(view(token())).rejects.toMatchObject({ status: 401 });
      await expect(transaction(db, (d) => operatorLogin(d, "bad", ""))).rejects.toMatchObject({
        status: 401,
      });
      const session = await transaction(db, (d) => operatorLogin(d, key, ""));
      const row = (await view(session)).orgs.find((x) => x.id === org);
      expect(row).toMatchObject({ setup_status: "pending", seats: 1 });
      expect(row).not.toHaveProperty("projects");
      await expect(apply(session, { action: "complete", revision: 0 })).rejects.toMatchObject({
        status: 403,
      });
      await apply(session, { action: "start", revision: 0 });
      await apply(session, { action: "complete", revision: 1 });
      await send(owner, { org, action: "upgrade", plan: "start", revision: 2 });
      await expect(
        apply(session, { action: "approve", plan: "pro", revision: 3 })
      ).rejects.toMatchObject({ status: 403 });
      const cmd = { action: "approve", plan: "start", revision: 3 };
      await expect(apply(token(), cmd)).rejects.toMatchObject({ status: 401 });
      await apply(session, cmd);
      await expect(apply(session, cmd)).rejects.toMatchObject({ status: 409 });
      expect((await get(owner, org)).org).toMatchObject({
        plan: "start",
        setup_status: "done",
        requested: null,
      });
      await transaction(db, (d) => operatorLogout(d, session));
      await expect(view(session)).rejects.toMatchObject({ status: 401 });
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it("isolates membership, snapshots templates, serializes reviews and restricts portal responses", async () => {
    const org = (await send(owner, orgData)).org!;
    const outside = (await send(other, orgData)).org!;
    await expect(get(other, org)).rejects.toMatchObject({ status: 404 });
    const invite = async (user: Account, role: string) => {
      const revision = (await get(owner, org)).org!.revision;
      const { token } = await send(owner, {
        action: "invite",
        role,
        org,
        revision,
        email: user.email,
        unit_id: null,
      });
      await expect(send(other, { action: "redeem", token })).rejects.toMatchObject({ status: 404 });
      await send(user, { action: "redeem", token });
      await expect(send(user, { action: "redeem", token })).rejects.toMatchObject({ status: 404 });
    };
    await invite(worker, "staff");
    await invite(client, "client");
    const s = await get(owner, org);
    const settings = {
      name: "Project",
      description: "Internal brief",
      duties: { [worker.id]: { title: "Designer", responsibility: "First draft" } },
      deadline: "2027-10-01",
      team: [worker.id, client.id],
      approval: true,
    };
    const { project } = await send(owner, {
      action: "createProject",
      ...settings,
      org,
      revision: s.org!.revision,
      template: s.templates[0].id,
    });
    await expect(get(other, outside, project)).rejects.toMatchObject({ status: 404 });
    expect((await get(worker, org, project)).project).toMatchObject({
      manage: false,
      duties: settings.duties,
    });
    const saved = await get(owner, org);
    await send(owner, {
      org,
      action: "template",
      revision: saved.org!.revision,
      id: s.templates[0].id,
      name: "Edited",
      stages: preset("خدمات"),
    });
    expect((await get(owner, org, project)).project?.stages).toEqual(preset("عمومی"));
    let rev = 0;
    const action = (user: Account, c: Command) => send(user, { org, project, revision: rev, ...c });
    const doIt = async (user: Account, c: Command) => {
      await action(user, c);
      rev++;
    };
    const task = {
      action: "task",
      title: "Confidential work",
      description: "",
      stage: 0,
      priority: "medium",
      assignee: worker.id,
      approval: null,
      deadline: null,
    };
    await expect(action(worker, task)).rejects.toMatchObject({ status: 403 });
    await expect(action(owner, { ...task, assignee: other.id })).rejects.toMatchObject({
      status: 404,
    });
    await doIt(owner, task);
    await doIt(owner, { ...task, approval: false, title: "Small job" });
    const data = async () => (await get(owner, org, project)).project as Project;
    const [a, b] = (await data()).tasks;
    await doIt(worker, { action: "status", id: b.id, step: "submit" });
    await doIt(worker, { action: "status", id: a.id, step: "submit" });
    expect((await data()).review_count).toBe(1);
    await expect(action(owner, { action: "close", closed: true })).rejects.toMatchObject({
      status: 409,
    });
    await expect(
      action(worker, { action: "status", id: a.id, step: "approve" })
    ).rejects.toMatchObject({ status: 403 });
    await doIt(owner, { action: "status", id: a.id, step: "return", reason: "Revise" });
    await doIt(worker, { action: "status", id: a.id, step: "submit" });
    const decisions = await Promise.allSettled(
      [1, 2].map(() => action(owner, { action: "status", id: a.id, step: "approve" }))
    );
    expect(decisions.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    rev++;
    expect(await data()).toMatchObject({ review_count: 0, closed: false });
    await expect(action(owner, { action: "report", percent: 90 })).rejects.toMatchObject({
      status: 400,
    });
    await expect(action(owner, { action: "requestFeedback" })).rejects.toMatchObject({
      status: 403,
    });
    await doIt(worker, { action: "message", body: "Internal message", shared: false });
    await doIt(owner, {
      action: "upload",
      file: new File(["hello"], "doc.pdf", { type: "application/pdf" }),
      shared: false,
    });
    const file = (await data()).files[0];
    const readFile = () =>
      transaction(fixture.pool, async (db) =>
        download(await work(await scope(db, client, org), project!), file.id)
      );
    await expect(readFile()).rejects.toMatchObject({ status: 403 });
    const portal = await get(client, org, project);
    expect(portal.members).toHaveLength(0);
    for (const hidden of [
      "description",
      "tasks",
      "duties",
      "team",
      "history",
      "calculated",
      "reported",
      "feedback_requested_at",
      "deadline",
      "stages",
    ])
      expect(portal.project).not.toHaveProperty(hidden);
    expect(portal.project?.messages).toHaveLength(0);
    await doIt(owner, {
      action: "settings",
      ...settings,
      share_feedback: true,
      share_files: true,
      share_stages: false,
      share_deadline: false,
    });
    await expect(readFile()).rejects.toMatchObject({ status: 404 });
    await doIt(owner, { action: "publish", id: file.id, shared: true });
    expect((await readFile()).content.toString()).toBe("hello");
    await expect(action(worker, { action: "requestFeedback" })).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      action(client, { action: "feedback", accepted: true, comment: "" })
    ).rejects.toMatchObject({ status: 409 });
    await doIt(owner, { action: "requestFeedback" });
    const request = (await get(client, org, project)).project!;
    expect(request.feedback_requested_at).toBeTruthy();
    expect(request).not.toHaveProperty("reported");
    await doIt(client, { action: "feedback", accepted: false, comment: "Changes" });
    await expect(
      action(client, { action: "feedback", accepted: true, comment: "" })
    ).rejects.toMatchObject({ code: "23505" });
    expect((await data()).reviews[0].requested_at).toBe(request.feedback_requested_at);
    await doIt(owner, { action: "requestFeedback" });
    await doIt(client, { action: "feedback", accepted: true, comment: "" });
    expect((await data()).reviews).toHaveLength(2);
    await doIt(owner, { action: "close", closed: true });
    await expect(action(owner, task)).rejects.toMatchObject({ status: 409 });
  });
});
