import { describe, expect, it } from "vitest";
import { canonical, sign, verify } from "./integrity";

const secret = "test-secret-0123456789-0123456789-abc";

describe("целостность оценивания", () => {
  it("canonical не зависит от порядка ключей", () => {
    expect(canonical({ b: 1, a: { d: [1, { y: 2, x: 1 }], c: null } })).toBe(canonical({ a: { c: null, d: [1, { x: 1, y: 2 }] }, b: 1 }));
  });
  it("подпись сходится для того же состояния", () => {
    const s = { verdicts: { C1: { status: "missing" } }, turns: [{ id: "t1", text: "x" }] };
    expect(verify(s, sign(s, secret), secret)).toBe(true);
  });
  it("подделка вердикта ломает подпись", () => {
    const s = { verdicts: { C1: { status: "missing", evidence: [] } } };
    const sig = sign(s, secret);
    const forged = { verdicts: { C1: { status: "met", evidence: ["t2"] } } };
    expect(verify(forged, sig, secret)).toBe(false);
  });
  it("подпись чужим секретом не принимается, пустая — тоже", () => {
    const s = { a: 1 };
    expect(verify(s, sign(s, "другой-секрет-0123456789-0123456789"), secret)).toBe(false);
    expect(verify(s, undefined, secret)).toBe(false);
    expect(verify(s, "мусор", secret)).toBe(false);
  });
});
