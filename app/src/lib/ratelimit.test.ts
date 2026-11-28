import { describe, expect, it } from "vitest";
import { checkBudget } from "./ratelimit";

describe("защита бюджета", () => {
  it("21-й запрос с одного адреса за 10 минут отклоняется, через 10 минут — снова можно", () => {
    const t = 1_000_000;
    for (let i = 0; i < 20; i++) expect(checkBudget("1.1.1.1", t + i)).toBeNull();
    expect(checkBudget("1.1.1.1", t + 100)).toMatch(/много запросов/);
    expect(checkBudget("2.2.2.2", t + 100)).toBeNull();
    expect(checkBudget("1.1.1.1", t + 10 * 60_000 + 50)).toBeNull();
  });
});
