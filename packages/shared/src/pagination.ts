export interface PaginationArgs {
  first?: number;
  after?: string;
  last?: number;
  before?: string;
}

export interface PageInfo {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  startCursor: string | null;
  endCursor: string | null;
}

export interface Edge<T> {
  cursor: string;
  node: T;
}

export interface Connection<T> {
  edges: Edge<T>[];
  pageInfo: PageInfo;
  totalCount: number;
}

export function encodeCursor(value: string): string {
  return Buffer.from(value).toString('base64');
}

export function decodeCursor(cursor: string): string {
  return Buffer.from(cursor, 'base64').toString('utf-8');
}

export interface PaginateOptions<T> {
  items: T[];
  totalCount: number;
  getCursor: (item: T) => string;
  first?: number;
  after?: string;
  last?: number;
  before?: string;
}

export function paginate<T>({
  items,
  totalCount,
  getCursor,
  first,
  after,
  last,
  before,
}: PaginateOptions<T>): Connection<T> {
  let edges: Edge<T>[] = items.map((item) => ({
    cursor: encodeCursor(getCursor(item)),
    node: item,
  }));

  // Apply after cursor
  if (after) {
    const afterIndex = edges.findIndex((edge) => edge.cursor === after);
    if (afterIndex !== -1) {
      edges = edges.slice(afterIndex + 1);
    }
  }

  // Apply before cursor
  if (before) {
    const beforeIndex = edges.findIndex((edge) => edge.cursor === before);
    if (beforeIndex !== -1) {
      edges = edges.slice(0, beforeIndex);
    }
  }

  // Apply first limit
  const hasNextPage = first ? edges.length > first : false;
  if (first) {
    edges = edges.slice(0, first);
  }

  // Apply last limit
  const hasPreviousPage = last ? edges.length > last : false;
  if (last) {
    edges = edges.slice(-last);
  }

  const pageInfo: PageInfo = {
    hasNextPage,
    hasPreviousPage: hasPreviousPage || !!after,
    startCursor: edges.length > 0 ? edges[0].cursor : null,
    endCursor: edges.length > 0 ? edges[edges.length - 1].cursor : null,
  };

  return {
    edges,
    pageInfo,
    totalCount,
  };
}

export interface OffsetPaginationArgs {
  limit?: number;
  offset?: number;
}

export interface OffsetPaginationResult<T> {
  items: T[];
  totalCount: number;
  hasMore: boolean;
  limit: number;
  offset: number;
}

export function paginateWithOffset<T>(
  items: T[],
  totalCount: number,
  args: OffsetPaginationArgs
): OffsetPaginationResult<T> {
  const limit = Math.min(args.limit || 20, 100); // Max 100 items per page
  const offset = args.offset || 0;

  return {
    items,
    totalCount,
    hasMore: offset + items.length < totalCount,
    limit,
    offset,
  };
}
