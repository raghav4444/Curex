export interface FefoBatchCandidate {
  id: string;
  batchNumber: string;
  expiryDate: string; // YYYY-MM-DD
  quantityOnHand: number;
  quantityReserved: number;
  isDisposed: boolean;
  rackLocation?: string | null;
}

export interface FefoAllocationStep {
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  suggestedQuantity: number;
  remainingAfterPick: number;
  rackLocation: string | null;
  daysUntilExpiry: number;
}

export interface FefoRecommendationResult {
  requestedQuantity: number;
  allocatedQuantity: number;
  unfulfilledQuantity: number;
  advisoryOnly: true;
  note: string;
  allocations: FefoAllocationStep[];
  excludedExpiredBatchCount: number;
}

export function calculateDaysUntilExpiry(expiryDate: string, asOfDate: Date = new Date()): number {
  const todayUtc = Date.UTC(asOfDate.getUTCFullYear(), asOfDate.getUTCMonth(), asOfDate.getUTCDate());
  const [y, m, d] = expiryDate.split("-").map(Number);
  const expUtc = Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
  return Math.floor((expUtc - todayUtc) / 86_400_000);
}

/**
 * Advisory FEFO (First-Expiring, First-Out) recommendation calculator.
 * Strictly excludes expired batches (daysUntilExpiry <= 0) and disposed batches.
 * Never auto-dispenses medicine; a pharmacist must confirm physical dispensing.
 */
export function calculateFefoAllocations(
  batches: readonly FefoBatchCandidate[],
  requestedQuantity: number,
  asOfDate: Date = new Date()
): FefoRecommendationResult {
  if (requestedQuantity <= 0) {
    return {
      requestedQuantity,
      allocatedQuantity: 0,
      unfulfilledQuantity: 0,
      advisoryOnly: true,
      note: "Advisory FEFO breakdown; zero quantity requested.",
      allocations: [],
      excludedExpiredBatchCount: 0,
    };
  }

  let excludedExpired = 0;
  const eligible: Array<FefoBatchCandidate & { available: number; daysUntilExpiry: number }> = [];

  for (const batch of batches) {
    if (batch.isDisposed) continue;
    const daysUntilExpiry = calculateDaysUntilExpiry(batch.expiryDate, asOfDate);
    if (daysUntilExpiry <= 0) {
      if (batch.quantityOnHand > 0) excludedExpired += 1;
      continue;
    }
    const available = Math.max(0, batch.quantityOnHand - batch.quantityReserved);
    if (available > 0) {
      eligible.push({ ...batch, available, daysUntilExpiry });
    }
  }

  eligible.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

  let remainingNeed = requestedQuantity;
  const allocations: FefoAllocationStep[] = [];

  for (const candidate of eligible) {
    if (remainingNeed <= 0) break;
    const take = Math.min(remainingNeed, candidate.available);
    allocations.push({
      batchId: candidate.id,
      batchNumber: candidate.batchNumber,
      expiryDate: candidate.expiryDate,
      suggestedQuantity: take,
      remainingAfterPick: candidate.available - take,
      rackLocation: candidate.rackLocation ?? null,
      daysUntilExpiry: candidate.daysUntilExpiry,
    });
    remainingNeed -= take;
  }

  const allocatedQuantity = requestedQuantity - remainingNeed;
  return {
    requestedQuantity,
    allocatedQuantity,
    unfulfilledQuantity: remainingNeed,
    advisoryOnly: true,
    note: "FEFO recommendation only. Verify prescription requirements and physical batch label before dispensing.",
    allocations,
    excludedExpiredBatchCount: excludedExpired,
  };
}

export type PublicAvailabilityStatus =
  | "AVAILABLE"
  | "LIMITED_STOCK"
  | "OUT_OF_STOCK"
  | "CONTACT_STORE";

export function derivePublicAvailability(
  batches: readonly FefoBatchCandidate[],
  reorderThreshold: number,
  asOfDate: Date = new Date()
): PublicAvailabilityStatus {
  let validAvailableUnits = 0;
  for (const batch of batches) {
    if (batch.isDisposed) continue;
    const days = calculateDaysUntilExpiry(batch.expiryDate, asOfDate);
    if (days <= 0) continue; // Expired batches are ALWAYS excluded from public stock
    validAvailableUnits += Math.max(0, batch.quantityOnHand - batch.quantityReserved);
  }

  if (validAvailableUnits <= 0) return "OUT_OF_STOCK";
  if (validAvailableUnits <= Math.max(5, Math.floor(reorderThreshold * 0.5))) {
    return "LIMITED_STOCK";
  }
  return "AVAILABLE";
}
