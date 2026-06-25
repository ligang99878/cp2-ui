import '@testing-library/jest-dom/vitest';

// 全局清理 localStorage，避免 Zustand persist 残留状态
beforeEach(() => {
  localStorage.clear();
});
