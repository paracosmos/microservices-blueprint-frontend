import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from './button';

const meta = {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Button' },
  argTypes: {
    variant: {
      control: 'select',
      options: [
        'default',
        'secondary',
        'outline',
        'ghost',
        'destructive',
        'link',
      ],
    },
    size: { control: 'select', options: ['default', 'xs', 'sm', 'lg'] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Outline: Story = { args: { variant: 'outline' } };
export const Destructive: Story = { args: { variant: 'destructive' } };
const REQUEST_MS = 2000;

export const Loading: Story = { args: { loading: true, children: '저장' } };
export const LocksUntilSettled: Story = {
  args: {
    children: '2초 걸리는 요청',
    onClick: () => new Promise((resolve) => setTimeout(resolve, REQUEST_MS)),
  },
};
