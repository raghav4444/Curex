import { describe, expect, it } from "vitest";
import {
  calculateFefoAllocations,
  derivePublicAvailability,
  type FefoBatchCandidate,
} from "@aetherrx/inventory";

describe("FEFO batch allocation & availability rules", () => {
  const fixedNow = new Date("2026-12-10T00:00:00Z");

  const sampleBatches: FefoBatchCandidate[] = [
    {
      id: "batch-expired",
      batchNumber: "EXP001",
      expiryDate: "2026-12-01",
      quantityOnHand: 50,
      quantityReserved: 0,
      isDisposed: false,
      rackLocation: "QUARANTINE",
    },
    {
      id: "batch-disposed",
      batchNumber: "DSP001",
      expiryDate: "2027-03-01",
      quantityOnHand: 30,
      quantityReserved: 0,
      isDisposed: true,
    },
    {
      id: "batch-later",
      batchNumber: "B2027-DEC",
      expiryDate: "2027-12-15",
      quantityOnHand: 40,
      quantityReserved: 5,
      isDisposed: false,
      rackLocation: "A2",
    },
    {
      id: "batch-soonest",
      batchNumber: "B2027-JAN",
      expiryDate: "2027-01-10",
      quantityOnHand: 15,
      quantityReserved: 3,
      isDisposed: false,
      rackLocation: "A1",
    },
  ];

  it("allocates strictly from earliest valid non-expired, non-disposed batch first and respects reserved units", () => {
    const res = calculateFefoAllocations(sampleBatches, 20, fixedNow);

    expect(res.advisoryOnly).toBe(true);
    expect(res.excludedExpiredBatchCount).toBe(1);
    expect(res.allocatedQuantity).toBe(20);
    expect(res.unfulfilledQuantity).toBe(0);
    expect(res.allocations).toEqual([
      expect.objectContaining({
        batchNumber: "B2027-JAN",
        suggestedQuantity: 12, // 15 on hand - 3 reserved
        remainingAfterPick: 0,
      }),
      expect.objectContaining({
        batchNumber: "B2027-DEC",
        suggestedQuantity: 8,
        remainingAfterPick: 27, // 35 available - 8 picked
      }),
    ]);
  });

  it("excludes expired stock when deriving public availability status", () => {
    const expiredOnly: FefoBatchCandidate[] = [
      {
        id: "exp",
        batchNumber: "E1",
        expiryDate: "2026-12-05",
        quantityOnHand: 200,
        quantityReserved: 0,
        isDisposed: false,
      },
    ];

    expect(derivePublicAvailability(expiredOnly, 20, fixedNow)).toBe("OUT_OF_STOCK");

    const limitedOnly: FefoBatchCandidate[] = [
      {
        id: "lim",
        batchNumber: "L1",
        expiryDate: "2027-05-01",
        quantityOnHand: 8,
        quantityReserved: 0,
        isDisposed: false,
      },
    ];
    expect(derivePublicAvailability(limitedOnly, 20, fixedNow)).toBe("LIMITED_STOCK");
  });
});
