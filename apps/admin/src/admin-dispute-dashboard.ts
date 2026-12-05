interface AdminDisputeDashboardRow {
  id: string;
  orderId: string;
  category: string;
  status: string;
}

export function summarizeAdminDisputes<T extends AdminDisputeDashboardRow>(
  disputes: readonly T[] | null,
): { count: number | null; preview: T[] } {
  if (disputes === null) return { count: null, preview: [] };
  return { count: disputes.length, preview: disputes.slice(0, 3) };
}
