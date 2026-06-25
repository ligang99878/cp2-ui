import { useMutation } from '@tanstack/react-query';
import { useState, useCallback, useRef, useEffect } from 'react';

import { apiClient } from '@/api-client';

export function useForgotPasswordSendCodeMutation() {
  return useMutation({
    mutationFn: (phone: string) =>
      apiClient.post('/auth/forgot-password/send-code', { phone }),
  });
}

export function useForgotPasswordResetMutation() {
  return useMutation({
    mutationFn: (data: { phone: string; code: string; newPassword: string }) =>
      apiClient.post('/auth/forgot-password/reset', data),
  });
}

export function useForgotPassword() {
  const [step, setStep] = useState<'phone' | 'reset' | 'success'>('phone');
  const [countdown, setCountdown] = useState(0);
  const [phone, setPhone] = useState('');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const sendCodeMutation = useForgotPasswordSendCodeMutation();
  const resetMutation = useForgotPasswordResetMutation();

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startCountdown = useCallback(() => {
    setCountdown(60);
    timerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          timerRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  return {
    step,
    setStep,
    countdown,
    phone,
    setPhone,
    sendCodeMutation,
    resetMutation,
    startCountdown,
  };
}
