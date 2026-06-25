import { Routes, Route, Navigate } from 'react-router-dom';
import { Suspense, lazy } from 'react';
import { Spin } from '@pane/web-core';

// 登录页
const LoginScreen = lazy(() => import('@pane/web-core/components/auth/LoginScreen'));

// 主布局（AuthGuard + DashboardLayout）
const DashboardLayout = lazy(() => import('./dashboard-layout'));

function Loading() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
      <Spin size="large" />
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        {/* 公开页面 */}
        <Route path="/login" element={<LoginScreen />} />

        {/* 所有需要认证的页面走 DashboardLayout */}
        <Route path="/*" element={<DashboardLayout />} />
      </Routes>
    </Suspense>
  );
}
