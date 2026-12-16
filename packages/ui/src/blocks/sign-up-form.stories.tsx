import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { SignUpForm } from './sign-up-form';

const meta = {
  title: 'Blocks/SignUpForm',
  component: SignUpForm,
  args: { onSubmit: fn() },
} satisfies Meta<typeof SignUpForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithTerms: Story = {
  args: {
    terms: [
      {
        id: 'tos',
        kind: 'TOS',
        version: '1',
        title: '이용약관',
        content: '1. 목적\n이 약관은 서비스의 이용 조건을 정합니다.',
        contentUrl: 'https://example.com/terms',
        required: true,
        effectiveAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 'marketing',
        kind: 'MARKETING',
        version: '1',
        title: '마케팅 정보 수신',
        content: '새 소식을 이메일로 보냅니다.',
        contentUrl: null,
        required: false,
        effectiveAt: '2026-01-01T00:00:00Z',
      },
    ],
  },
};
export const WithServerError: Story = {
  args: { error: '이미 가입된 이메일입니다.' },
};
export const Pending: Story = { args: { pending: true } };
