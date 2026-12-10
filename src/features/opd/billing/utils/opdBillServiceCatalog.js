export function findMatchingOpdServices(services, query) {
  const normalizedQuery = String(query ?? '').trim().toLowerCase();
  if (!normalizedQuery) return [];

  return (services ?? []).filter((service) =>
    String(service?.name ?? '').toLowerCase().includes(normalizedQuery),
  );
}
