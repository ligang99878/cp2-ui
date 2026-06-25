// ── OpenAPI 3.0 类型定义（仅 API Explorer 消费所需子集） ──

export interface OpenApiSpec {
  openapi: string;
  info: { title: string; description?: string; version: string };
  paths: Record<string, PathItem>;
  tags?: TagObject[];
  components?: { schemas?: Record<string, SchemaObject> };
}

export interface TagObject {
  name: string;
  description?: string;
}

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete' | 'options' | 'head';

export interface PathItem {
  [method: string]: OperationObject | undefined;
}

export interface OperationObject {
  tags?: string[];
  summary?: string;
  description?: string;
  operationId?: string;
  parameters?: ParameterObject[];
  requestBody?: RequestBodyObject;
  responses?: Record<string, ResponseObject>;
  security?: Record<string, string[]>[];
  deprecated?: boolean;
}

export interface ParameterObject {
  name: string;
  in: 'query' | 'path' | 'header' | 'cookie';
  required?: boolean;
  description?: string;
  schema?: SchemaObject;
}

export interface RequestBodyObject {
  description?: string;
  required?: boolean;
  content?: Record<string, MediaTypeObject>;
}

export interface ResponseObject {
  description?: string;
  content?: Record<string, MediaTypeObject>;
}

export interface MediaTypeObject {
  schema?: SchemaObject;
}

export interface SchemaObject {
  type?: string;
  format?: string;
  description?: string;
  properties?: Record<string, SchemaObject>;
  items?: SchemaObject;
  required?: string[];
  enum?: (string | number)[];
  $ref?: string;
  allOf?: SchemaObject[];
  oneOf?: SchemaObject[];
  anyOf?: SchemaObject[];
  nullable?: boolean;
  example?: unknown;
  default?: unknown;
}

/** 扁平化后的端点条目 */
export interface EndpointEntry {
  method: HttpMethod;
  path: string;
  operation: OperationObject;
  tag: string;
}
