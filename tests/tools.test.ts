import { describe, expect, it } from "vitest";
import { csvProfile, normalizeIndonesianPhone, parseRupiah, provinceLookup, sourceLog } from "../src/tools.js";
describe("tools", () => {
  it("profiles csv", () => { const r=csvProfile("name,score\nA,10\nB,\nA,10"); expect(r.rows).toBe(3); expect(r.duplicateRows).toBe(1); expect(r.profile[1].missing).toBe(1); expect(r.profile[1].numericMean).toBe(10); });
  it("builds source log", () => { const r=sourceLog([{title:"A",url:"https://example.com/a#x"},{title:"A2",url:"https://example.com/a"},{title:"Bad",url:"nope"}]); expect(r.count).toBe(1); expect(r.duplicatesRemoved).toBe(1); expect(r.invalidUrls).toEqual(["nope"]); expect(r.markdown).toContain("example.com/a"); });
  it("looks up province", () => { expect(provinceLookup("36").province).toBe("Banten"); expect(provinceLookup("papua barat daya").matches[0].code).toBe("96"); });
  it("parses rupiah", () => { expect(parseRupiah("Rp1.500.000").amountIdr).toBe(1500000); expect(parseRupiah("2,5 juta").amountIdr).toBe(2500000); });
  it("normalizes phone", () => { expect(normalizeIndonesianPhone("0812-3456-7890").e164).toBe("+6281234567890"); });
});
