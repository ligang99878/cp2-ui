import { useMemo } from 'react';

import { buildFieldMap } from './formula-serializer';
import type { FormulaContext, FieldGroup, FieldDef } from './types';

interface UseFormulaFieldsReturn {
  fieldGroups: FieldGroup[];
  allFields: FieldDef[];
  fieldMap: Map<string, { label: string; unit?: string }>;
  isLoading: boolean;
}

export function useFormulaFields(context: FormulaContext): UseFormulaFieldsReturn {
  const fieldGroups: FieldGroup[] = useMemo(() => {
    if (context.fieldGroups && context.fieldGroups.length > 0) return context.fieldGroups;
    return [];
  }, [context.fieldGroups]);

  const allFields: FieldDef[] = useMemo(
    () => fieldGroups.flatMap((g) => g.fields),
    [fieldGroups],
  );

  const fieldMap = useMemo(() => buildFieldMap(allFields), [allFields]);

  return { fieldGroups, allFields, fieldMap, isLoading: false };
}
