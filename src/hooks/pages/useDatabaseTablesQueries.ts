import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '../query-keys';

import { apiClient } from '@/api-client';

// Database table metadata row
type DbTableRow = { id?: string | number } & Record<string, unknown>;

export interface TableMetaRow {
  tableName: string;
  label: string;
  domain: string;
  description: string;
  primaryKey: string;
}

interface SchemaColumn {
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
}

export type { SchemaColumn };

export function useDatabaseTablesListQuery() {
  return useQuery<TableMetaRow[]>({
    queryKey: queryKeys.databaseTable.all,
    queryFn: async () => {
      const res = await apiClient.get('/api/database-tables');
      return res.data ?? [];
    },
    staleTime: 30_000,
  });
}

export function useDatabaseTableMetaQuery(tableName: string | undefined) {
  return useQuery<DbTableRow[], Error, DbTableRow | null>({
    queryKey: queryKeys.databaseTable.all,
    queryFn: async () => {
      const res = await apiClient.get('/api/database-tables');
      return res.data ?? [];
    },
    select: (list) => list.find((t) => t.tableName === tableName) ?? null,
    enabled: !!tableName,
    staleTime: 30_000,
  });
}

export function useDatabaseTableSchemaQuery(tableName: string | undefined) {
  return useQuery<DbTableRow>({
    queryKey: queryKeys.databaseTable.schema(tableName),
    queryFn: async () => {
      const res = await apiClient.get(`/api/database-tables/${tableName}/schema`);
      return res.data ?? null;
    },
    enabled: !!tableName,
    staleTime: 30_000,
  });
}
