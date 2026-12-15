import { describe, expect, it } from "vitest";
import { OFFICER_AVATARS } from "./OfficerAvatar";

const roleTitles = {
  "property-custodian": "Property Custodian",
  "property-officer": "Property Officer",
  "administrative-aide": "Administrative Aide"
};

describe("role-based officer avatars", () => {
  it("provides only the remaining matching role portraits in both gender groups", () => {
    expect(new Set(OFFICER_AVATARS.map((avatar) => avatar.id)).size).toBe(6);

    for (const gender of ["Men", "Women"]) {
      const avatars = OFFICER_AVATARS.filter((avatar) => avatar.gender === gender);
      expect(avatars).toHaveLength(3);
      expect(avatars.map((avatar) => avatar.roleId).sort()).toEqual(Object.keys(roleTitles).sort());
      expect(avatars.every((avatar) => avatar.label === roleTitles[avatar.roleId])).toBe(true);
    }
  });
});
