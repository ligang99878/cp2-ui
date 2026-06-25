/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SKIP_AUTH?: string;
  readonly VITE_DEV_TOKEN?: string;
  readonly VITE_MDM_API_URL?: string;
  readonly VITE_IAM_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
