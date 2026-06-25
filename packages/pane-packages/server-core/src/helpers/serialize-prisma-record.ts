/**
 * Serialize a Prisma record for JSON response.
 * Converts BigInt values to strings and Date objects to ISO strings.
 */
export function serializePrismaRecord(record: unknown): unknown {
  if (record === null || record === undefined) {
    return record;
  }

  if (typeof record === 'bigint') {
    return record.toString();
  }

  if (record instanceof Date) {
    return record.toISOString();
  }

  if (Array.isArray(record)) {
    return record.map(serializePrismaRecord);
  }

  // Handle Prisma Decimal (decimal.js) objects — convert to JS number.
  // Decimal instances have internal properties d (digits), e (exponent), s (sign)
  // and must be converted before the generic object branch expands them into
  // a plain { d, e, s } structure that loses the numeric semantics.
  if (
    typeof record === 'object' &&
    'toNumber' in record &&
    typeof record.toNumber === 'function' &&
    'd' in record &&
    'e' in record &&
    's' in record
  ) {
    return (record as { toNumber(): number }).toNumber();
  }

  if (typeof record === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(record)) {
      result[key] = serializePrismaRecord(value);
    }
    return result;
  }

  return record;
}
