import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';

import { SignInForm } from './sign-in-form';

const meta = {
  title: 'Blocks/SignInForm',
  component: SignInForm,
  args: { onSubmit: fn() },
} satisfies Meta<typeof SignInForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithServerError: Story = {
  args: { error: 'Wrong email or password.' },
};
export const Pending: Story = { args: { pending: true } };
