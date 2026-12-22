import { describe, expect, it } from "vitest";

import { parseListingEventBody } from "@/lib/validation/listing-event";

const A = "4b5b4536-ace1-4bca-9c7b-c071507ec390";
const B = "6f9d6783-0000-4000-8000-000000000001";

describe("parseListingEventBody", () => {
  it("accepts one listing and one event", () => {
    expect(parseListingEventBody(JSON.stringify({ l: A, e: "view" }))).toEqual({
      listings: [A],
      event: "view",
    });
  });

  it("accepts a batch of impressions and drops duplicates", () => {
    expect(parseListingEventBody(JSON.stringify({ l: [A, B, A], e: "impression" }))).toEqual({
      listings: [A, B],
      event: "impression",
    });
  });

  it("refuses a batch for anything but impressions", () => {
    expect(parseListingEventBody(JSON.stringify({ l: [A, B], e: "call" }))).toBeNull();
  });

  it("refuses junk", () => {
    expect(parseListingEventBody("")).toBeNull();
    expect(parseListingEventBody("{")).toBeNull();
    expect(parseListingEventBody(JSON.stringify({ l: "nope", e: "view" }))).toBeNull();
    expect(parseListingEventBody(JSON.stringify({ l: A, e: "hack" }))).toBeNull();
    expect(parseListingEventBody("x".repeat(5000))).toBeNull();
  });
});
