import { UserOutlined, MailOutlined, PhoneOutlined, SaveOutlined } from '@ant-design/icons';
import { Divider, PageContainer, SectionStack, Space, Spin, designTokens, CapsuleTabs, PaneCard } from '@pane/web-core';
import { useAuthStore } from '@pane/web-core';
import { Form, Input, Button, Descriptions, App } from 'antd';
import React, { useState, useEffect } from 'react';

import styles from './AccountProfilePage.module.css';

import { useAccountProfileQuery, useUpdateProfileMutation } from '@/hooks/pages/useAccountProfileQueries';

export default function AccountProfilePage() {
  const [form] = Form.useForm();
  const [editing, setEditing] = useState(false);
  const { message } = App.useApp();
  const user = useAuthStore((s) => s.user);
  const setAuth = useAuthStore((s) => s.setAuth);
  const accessToken = useAuthStore((s) => s.accessToken);

  const { data: profile, isLoading } = useAccountProfileQuery();

  useEffect(() => {
    if (profile) {
      form.setFieldsValue({
        realName: profile.realName || '',
        email: profile.email || '',
        phone: profile.phone || ''
      });
    }
  }, [profile, form]);

  const updateMutation = useUpdateProfileMutation();

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      updateMutation.mutate(values, {
        onSuccess: (updatedUser) => {
          message.success('个人资料已更新');
          setEditing(false);
          if (accessToken) {
            setAuth({ ...user, ...updatedUser }, accessToken);
          }
        },
        onError: (err: unknown) => {
          let dataMsg: string | undefined;
          let errMsg: string | undefined;
          if (err && typeof err === 'object') {
            if ('data' in err) {
              const d = err.data;
              if (d && typeof d === 'object' && 'message' in d && typeof d.message === 'string') dataMsg = d.message;
            }
            if ('message' in err && typeof err.message === 'string') errMsg = err.message;
          }
          message.error(dataMsg || errMsg || '更新失败');
        }
      });
    } catch {
      // validation error
    }
  };

  if (isLoading) {
    return (
      <CapsuleTabs
        items={[
          {
            key: 'main',
            label: '个人资料',
            children: (
              <PageContainer>
                <div className={styles.flexCenter}>
                  <Spin />
                </div>
              </PageContainer>
            )
          }
        ]}
      />
    );
  }

  return (
    <CapsuleTabs
      items={[
        {
          key: 'main',
          label: '个人资料',
          children: (
            <PageContainer>
              <SectionStack>
                {/* 页面标题 */}
                <div className={styles.flexCenter2}>
                  <div>
                    <h2
                      style={{
                        fontSize: designTokens.fontSizeHeading03,
                        fontWeight: designTokens.fontWeightSemibold,
                        color: designTokens.textPrimary,
                        margin: 0
                      }}
                    >
                      个人资料
                    </h2>
                    <p
                      style={{
                        fontSize: designTokens.fontSizeBody,
                        color: designTokens.textSecondary,
                        marginTop: designTokens.spacing02,
                        marginBottom: 0
                      }}
                    >
                      查看和编辑您的个人信息
                    </p>
                  </div>
                  {!editing && (
                    <Button type='primary' onClick={() => setEditing(true)}>
                      编辑资料
                    </Button>
                  )}
                </div>

                <Divider style={{ margin: `${designTokens.spacing04}px 0` }} />

                {/* 账号信息（只读） */}
                <PaneCard title='账号信息' size='small'>
                  <Descriptions
                    column={1}
                    colon={false}
                    styles={{
                      label: { width: 100, color: designTokens.textSecondary }
                    }}
                  >
                    <Descriptions.Item label='用户名'>{profile?.username || '-'}</Descriptions.Item>
                    <Descriptions.Item label='用户 ID'>{profile?.id || '-'}</Descriptions.Item>
                  </Descriptions>
                </PaneCard>

                {/* 可编辑信息 */}
                <PaneCard title='基本信息' size='small'>
                  {editing ? (
                    <Form form={form} layout='vertical' className={styles.maxW480}>
                      <Form.Item name='realName' label='姓名' rules={[{ required: true, message: '请输入姓名' }]}>
                        <Input prefix={<UserOutlined />} placeholder='请输入姓名' />
                      </Form.Item>

                      <Form.Item name='email' label='邮箱' rules={[{ type: 'email', message: '请输入有效的邮箱地址' }]}>
                        <Input prefix={<MailOutlined />} placeholder='请输入邮箱' />
                      </Form.Item>

                      <Form.Item name='phone' label='手机号'>
                        <Input prefix={<PhoneOutlined />} placeholder='请输入手机号' />
                      </Form.Item>

                      <Form.Item className={styles.mb0}>
                        <Space>
                          <Button
                            type='primary'
                            icon={<SaveOutlined />}
                            onClick={handleSave}
                            loading={updateMutation.isPending}
                          >
                            保存
                          </Button>
                          <Button
                            onClick={() => {
                              setEditing(false);
                              form.setFieldsValue(profile);
                            }}
                          >
                            取消
                          </Button>
                        </Space>
                      </Form.Item>
                    </Form>
                  ) : (
                    <Descriptions
                      column={1}
                      colon={false}
                      styles={{
                        label: {
                          width: 100,
                          color: designTokens.textSecondary
                        }
                      }}
                    >
                      <Descriptions.Item label='姓名'>{profile?.realName || '-'}</Descriptions.Item>
                      <Descriptions.Item label='邮箱'>{profile?.email || '-'}</Descriptions.Item>
                      <Descriptions.Item label='手机号'>{profile?.phone || '-'}</Descriptions.Item>
                    </Descriptions>
                  )}
                </PaneCard>
              </SectionStack>
            </PageContainer>
          )
        }
      ]}
    />
  );
}
