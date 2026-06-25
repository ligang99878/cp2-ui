import { useMutation } from '@tanstack/react-query';

import { apiClient } from '@/api-client';

export function useSendVerificationCodeMutation() {
  return useMutation({
    mutationFn: (phone: string) =>
      apiClient.post('/tenants/register/send-code', { phone }),
    onError: (error) => { console.error('验证码发送失败', error); },
  });
}

export function useRegisterTenantMutation() {
  return useMutation({
    mutationFn: (data: {
      name: string;
      adminPhone: string;
      adminRealName: string;
      verificationCode: string;
      adminPassword: string;
      code?: string;
      adminUsername?: string;
    }) => apiClient.post('/tenants/register', data),
    onError: (error) => { console.error('注册失败', error); },
  });
}
