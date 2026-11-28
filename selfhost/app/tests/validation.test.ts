import { describe, expect, it } from "vitest";
import { ticketSchema, trackSchema } from "@/lib/validation";

describe("ticketSchema", () => {
  const valid = { name: "Мария Петрова", email: " Maria@Example.com ", orderNumber: "ht-10421", message: "Искам да върна продукта." };

  it("normalises a valid request", () => {
    const r = ticketSchema.parse(valid);
    expect(r.email).toBe("maria@example.com");
    expect(r.orderNumber).toBe("HT-10421");
  });

  it.each([
    ["name", ""],
    ["email", "not-an-email"],
    ["orderNumber", "12345"],
    ["message", "short"],
  ])("rejects an invalid %s", (field, value) => {
    expect(ticketSchema.safeParse({ ...valid, [field]: value }).success).toBe(false);
  });
});

describe("trackSchema", () => {
  it("accepts T-numbers only", () => {
    expect(trackSchema.safeParse({ ticketNumber: "t-1001", email: "a@b.co" }).success).toBe(true);
    expect(trackSchema.safeParse({ ticketNumber: "1001", email: "a@b.co" }).success).toBe(false);
  });
});
