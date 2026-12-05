export function idOrSlugWhere(normalized: string): {
  OR: Array<{ id: string } | { slug: string }>;
} {
  return { OR: [{ id: normalized }, { slug: normalized }] };
}

export const softDeleteActive = { deletedAt: null } as const;
