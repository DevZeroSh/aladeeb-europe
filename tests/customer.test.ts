import { describe, expect, it } from "vitest";
import { details, trackingPath } from "../src/components/customer/validation";

const valid = {
  name: "Example",
  email: "guest@example.invalid",
  phone: "+310000000",
  address: { street: "Street 1", city: "City", postcode: "1000", country: "NL" },
  terms: true,
};

describe("Guest checkout", () => {
  it("accepts a guest without an account and drops client supplied money fields", () => {
    expect(details.parse({ ...valid, total: -1, price: 1, role: "admin" })).toEqual(valid);
  });
  it.each([
    { terms: false },
    { email: "broken" },
    { phone: "123" },
    { billing: { country: "NL" } },
    { name: "   " },
    { address: { ...valid.address, country: "NL2" } },
  ])("rejects incomplete fields %j", (changes) => {
    expect(details.safeParse({ ...valid, ...changes }).success).toBe(false);
  });
  it("accepts an independent billing address", () => {
    const billing = { ...valid.address, country: "DE" };
    expect(details.parse({ ...valid, billing }).billing).toEqual(billing);
  });
  it("keeps tokens in one query value and omits unneeded credentials", () => {
    expect(trackingPath("AL-00")).toBe("AL-00");
    expect(trackingPath("abc/def", "a&injected=true")).toBe("abc%2Fdef?token=a%26injected%3Dtrue");
  });
});
