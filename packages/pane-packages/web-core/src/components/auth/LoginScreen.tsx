import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from '@/lib/next-compat';
import LoginForm from './LoginForm';
import '../../styles/login-screen.css';

/**
 * 登录页 — 标准企业 SaaS 左右分栏布局（Standard Enterprise SaaS Split Layout）
 *
 * 结构：
 *   main.login-page
 *     ├─ section.login-page__brand   左侧品牌展示区（Brand Showcase）
 *     ├─ section.login-page__form    右侧登录表单区（Login Form）
 *     └─ footer.login-page__icp      底部 ICP 备案信息（Footer ICP）
 *
 * 响应式（Responsive）：
 *   < 1024px 隐藏左侧品牌区，右侧表单全宽。
 */
export default function LoginScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLoginSuccess = () => {
    const callbackUrl = searchParams?.get('callbackUrl');
    if (callbackUrl) {
      router.push(callbackUrl);
    } else {
      router.push('/dashboard');
    }
  };

  const modeParam = searchParams?.get('mode');
  const initialMode =
    modeParam === 'register' || modeParam === 'forgot' || modeParam === 'code' || modeParam === 'password'
      ? modeParam
      : undefined;

  // FOUC 防护（Flash Of Unstyled Content prevention）：
  // hydration 完成前用纯白覆盖，避免闪烁。
  if (!mounted) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: '#ffffff',
          zIndex: 9999,
        }}
      />
    );
  }

  return (
    <main className="login-page" data-component="login-page">
      {/* 左侧 · 品牌展示区（Brand Showcase） */}
      <section className="login-page__brand" aria-label="品牌区">
        <div className="login-page__brand-inner">
          <img
            className="login-page__logo"
            src="/images/logo_full.svg"
            alt="智千里 ZQIANLI"
          />
          <h1 className="login-page__title">智千里 · 智能制造管理系统</h1>
          <p className="login-page__subtitle">
            AI-Driven · Intelligent Manufacturing Platform
          </p>
        </div>
      </section>

      {/* 右侧 · 登录表单区（Login Form） */}
      <section className="login-page__form" aria-label="登录表单">
        <div className="login-page__form-inner">
          <LoginForm onSuccess={handleLoginSuccess} initialMode={initialMode} />
        </div>
      </section>

      {/* 底部 · ICP 备案信息（Footer ICP） */}
      <footer className="login-page__icp">
        <span>© 2024 成都智千里科技有限公司</span>
        <span className="login-page__icp-site">www.zqianli.cn</span>
      </footer>
    </main>
  );
}
