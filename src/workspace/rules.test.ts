import { expect, it } from "vitest";
import { progress, transition, needsReview, actions } from "./rules";
import { preset } from "./model";
import { date, stages } from "./input";
it("distinguishes effort from priority and ignores cancelled work", () => {
  const list = [
    { weight: 1, status: "done" as const },
    { status: "review" as const, weight: 3 },
    { status: "cancelled" as const, weight: 13 },
  ];
  expect(progress(list, "weighted")).toBe(25);
  expect(progress(list, "simple")).toBe(50);
  expect(progress(list, "manual")).toBe(25);
  expect(progress([], "weighted")).toBeNull();
  expect(progress([list[2]], "weighted")).toBeNull();
});
it.each([
  [true, null, true],
  [false, null, false],
  [true, false, false],
  [false, true, true],
] as const)("default %s and override %s produce review %s", (project, approval, review) => {
  const task = { status: "doing" as const, approval };
  expect(needsReview(task, project)).toBe(review);
  expect(transition(task, project, "submit", false, true)).toBe(review ? "review" : "done");
});
it("keeps submitted work under review until a manager decides", () => {
  const task = { status: "review" as const, approval: null };
  expect(actions(task.status, false, true)).toEqual([]);
  expect(() => transition(task, false, "approve", false, true)).toThrow();
  expect(transition(task, false, "approve", true, false)).toBe("done");
  expect(transition(task, true, "return", true, false)).toBe("doing");
  expect(() => transition({ ...task, status: "todo" }, true, "submit", false, false)).toThrow();
});
it("validates stage order, colors, dates and duplicates", () => {
  const s = preset("عمومی");
  expect(stages(s)).toEqual(s);
  expect(() => stages([s[1], s[1]])).toThrow();
  expect(() => stages([{ ...s[0], color: "invalid" }])).toThrow();
  expect(() => date("2026-02-30")).toThrow();
});
