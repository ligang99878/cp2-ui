import { apiClient } from '../api-client';

/**
 * Custom instance for orval generated API client.
 * Reuses the existing apiClient (axios instance) which already has:
 * - baseURL configured
 * - Auth token injection via request interceptor
 * - Response unwrapping ({ success, data, timestamp } → data)
 * - 401 handling
 */
export const customInstance = async <T>(
  url: string,
  options?: RequestInit,
): Promise<T> => {
  const method = (options?.method ?? 'GET').toUpperCase();

  // Extract body — orval passes it as options.body (string or FormData)
  let data: unknown = undefined;
  if (options?.body) {
    if (typeof options.body === 'string') {
      try {
        data = JSON.parse(options.body);
      } catch {
        data = options.body;
      }
    } else {
      data = options.body;
    }
  }

  // Build params from URL search params (orval puts query params in the URL)
  const [rawPathname = '', search] = url.split('?');
  // orval generates URLs from OpenAPI spec which includes the NestJS global
  // prefix /mdm (e.g. /mdm/auth/login). Strip it so apiClient (baseURL: '/mdm')
  // doesn't double the prefix.
  const pathname = rawPathname.replace(/^\/mdm/, '');
  const params = search
    ? Object.fromEntries(new URLSearchParams(search))
    : undefined;

  const response = await apiClient({
    url: pathname,
    method,
    data,
    params,
    ...(options?.signal ? { signal: options.signal } : {}),
  });

  const result: T = response.data;
  return result;
};

export default customInstance;
