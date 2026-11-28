import { describe, it, expect } from "vitest";
import { score, interRater, type Status } from "./score";

const labels = (...s: Status[]) => s.map((C1,i) => ({ id: String(i), labels: { C1 } }));
const predictions = (...s: Status[]) => labels(...s).map(({ id, labels: pred }) => ({ id, pred }));

describe("offline assessment scoring", () => {
  it("pairs by ID, counts both error directions and computes three-class chance agreement", () => {
    const a = labels("missing","missing","partial","met","met","met");
    const b = predictions("met","missing","partial","partial","met","met").reverse();
    const result = score(a, b, a);
    const v = result.byCriterion.C1;
    expect(v.matrix).toEqual([[1,0,1],[0,1,0],[0,1,2]]);
    expect(v.fcr).toBe(1/2);
    expect(v.mr).toBe(1/3);
    // Observed agreement 4/6, expected (2*1 + 1*2 + 3*3)/36.
    expect(v.kappa).toBeCloseTo(11/23);
    expect(v.disagreementIds).toEqual(["0","3"]);
    expect(result.interRater?.C1.kappa).toBe(1);
  });
  it("can report agreement below chance and undefined rates", () => {
    const flip = interRater(labels("missing","met"), labels("met","missing"));
    expect(flip.C1.kappa).toBe(-1);
    const only = score(labels("partial"), predictions("partial")).byCriterion.C1;
    expect([only.kappa,only.fcr,only.mr]).toEqual([null,null,null]);
  });
  it("rejects silent row loss, duplicates, unknown labels and mismatched criteria", () => {
    const a=labels("met","partial"), b=predictions("met","partial");
    expect(() => score(a,b.slice(1))).toThrow();
    expect(() => score(a,[b[0],b[0]])).toThrow();
    expect(() => score(a,[b[0],{...b[1],id:"new"}])).toThrow();
    expect(() => score(a,[b[0],{...b[1],pred:{C2:"partial"}}])).toThrow();
    expect(() => score(a,[b[0],{...b[1],pred:{C1:"?" as Status}}])).toThrow();
  });
});
