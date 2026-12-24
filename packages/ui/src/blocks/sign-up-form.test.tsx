import type { Terms } from '@blueprint/schema';
import { renderCommon as render } from '@blueprint/i18n/testing';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { SignUpForm } from './sign-up-form';

const terms: Terms[] = [
  {
    id: 't-tos',
    kind: 'TOS',
    version: '1',
    title: '이용약관',
    content: '제1조 목적',
    contentUrl: 'https://example.com/terms',
    required: true,
    effectiveAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 't-marketing',
    kind: 'MARKETING',
    version: '1',
    title: '마케팅 수신',
    content: '소식을 보냅니다.',
    contentUrl: 'javascript:alert(1)',
    required: false,
    effectiveAt: '2026-01-01T00:00:00Z',
  },
];
const secret = 'correct-horse-battery';

const fill = async () => {
  await userEvent.type(screen.getByLabelText('이메일'), 'lee@example.com');
  await userEvent.type(screen.getByLabelText('비밀번호'), secret);
  await userEvent.type(screen.getByLabelText('닉네임'), ' lee ');
};
const submit = () =>
  userEvent.click(screen.getByRole('button', { name: '가입하기' }));
const all = () => screen.getByRole('checkbox', { name: '전체 동의' });
const tos = () => screen.getByRole('checkbox', { name: '[필수] 이용약관' });
const marketing = () =>
  screen.getByRole('checkbox', { name: '[선택] 마케팅 수신' });

describe('SignUpForm', () => {
  it('ties each validation error to its input and does not submit', async () => {
    const onSubmit = vi.fn();
    render(<SignUpForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('비밀번호'), 'too-short');
    await submit();

    const email = screen.getByLabelText('이메일');
    expect(email).toBeInvalid();
    expect(email).toHaveAccessibleDescription(
      '올바른 이메일 주소를 입력해 주세요.',
    );
    expect(screen.getByLabelText('비밀번호')).toHaveAccessibleDescription(
      /비밀번호는 15자 이상 128자 이하여야 합니다\.$/,
    );
    expect(screen.getByLabelText('닉네임')).toHaveAccessibleDescription(
      '닉네임을 입력해 주세요.',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('asks for no agreement when no terms are in effect', async () => {
    const onSubmit = vi.fn();
    render(<SignUpForm onSubmit={onSubmit} />);

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await fill();
    await submit();

    expect(onSubmit).toHaveBeenCalledWith(
      {
        email: 'lee@example.com',
        password: secret,
        nickname: 'lee',
        agreedTermsIds: [],
      },
      expect.anything(),
    );
  });

  it('refuses to submit without the required terms', async () => {
    const onSubmit = vi.fn();
    render(<SignUpForm terms={terms} onSubmit={onSubmit} />);

    await fill();
    await userEvent.click(marketing());
    await submit();

    expect(
      await screen.findByText('필수 약관에 모두 동의해 주세요.'),
    ).toBeInTheDocument();
    expect(tos()).toBeInvalid();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('moves focus to the first required item that is still missing', async () => {
    const privacy = { ...terms[0]!, id: 't-privacy', title: '개인정보' };
    render(<SignUpForm terms={[...terms, privacy]} onSubmit={vi.fn()} />);

    await fill();
    await userEvent.click(tos());
    await submit();

    await waitFor(() =>
      expect(
        screen.getByRole('checkbox', { name: '[필수] 개인정보' }),
      ).toHaveFocus(),
    );
  });

  it('keeps the values out of the address when sent before hydration', () => {
    const { container } = render(<SignUpForm onSubmit={vi.fn()} />);
    expect(container.querySelector('form')).toHaveAttribute('method', 'post');
  });

  it('submits only the terms the member agreed to', async () => {
    const onSubmit = vi.fn();
    render(<SignUpForm terms={terms} onSubmit={onSubmit} />);

    await fill();
    await userEvent.click(tos());
    await submit();

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ agreedTermsIds: ['t-tos'] }),
      expect.anything(),
    );
  });

  it('checks and clears every item at once', async () => {
    render(<SignUpForm terms={terms} onSubmit={vi.fn()} />);

    await userEvent.click(all());
    expect(tos()).toBeChecked();
    expect(marketing()).toBeChecked();

    await userEvent.click(marketing());
    expect(all()).not.toBeChecked();

    await userEvent.click(all());
    await userEvent.click(all());
    expect(tos()).not.toBeChecked();
    expect(marketing()).not.toBeChecked();
  });

  it('shows the agreed text and links only web addresses', () => {
    render(<SignUpForm terms={terms} onSubmit={vi.fn()} />);

    expect(screen.getByText('제1조 목적')).toBeInTheDocument();
    expect(screen.getByText('소식을 보냅니다.')).toBeInTheDocument();
    const links = [...document.querySelectorAll('a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      'https://example.com/terms',
    ]);
  });

  it('says that the original applies and shows it under a translation', () => {
    const [tosTerms, marketingTerms] = terms.map((item) => ({
      ...item,
      locale: 'ko' as const,
    }));
    const translated = {
      ...tosTerms!,
      locale: 'en' as const,
      title: 'Terms of service',
      content: 'Article 1',
    };
    render(
      <SignUpForm
        terms={[translated, marketingTerms!]}
        originals={[tosTerms!, marketingTerms!]}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByText('Article 1')).toHaveAttribute('lang', 'en');
    expect(screen.getByText('제1조 목적')).toHaveAttribute('lang', 'ko');
    expect(screen.getAllByText(/원문이 기준입니다/)).toHaveLength(1);
    const agree = screen.getByRole('checkbox', {
      name: '[필수] Terms of service',
    });
    expect(
      within(agree.closest('label')!).getByText('Terms of service'),
    ).toHaveAttribute('lang', 'en');
  });

  it('says nothing about an original when the backend names no language', () => {
    render(<SignUpForm terms={terms} onSubmit={vi.fn()} />);
    expect(screen.queryByText(/원문이 기준입니다/)).not.toBeInTheDocument();
  });

  it('shows the password on request', async () => {
    render(<SignUpForm onSubmit={vi.fn()} />);
    const toggle = screen.getByRole('button', { name: '입력한 값 표시' });

    expect(screen.getByLabelText('비밀번호')).toHaveAttribute(
      'type',
      'password',
    );
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('비밀번호')).toHaveAttribute('type', 'text');
  });

  it('shows the server error it is given and blocks a second submit', () => {
    render(
      <SignUpForm
        pending
        error="이미 가입된 이메일입니다."
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      '이미 가입된 이메일입니다.',
    );
    const submit = screen.getByRole('button', { name: '가입하기' });
    expect(submit).toHaveAttribute('aria-busy', 'true');
    expect(submit).toHaveAttribute('aria-disabled', 'true');
  });

  it('signs up once when submitted twice before the request ends', async () => {
    const onSubmit = vi.fn(() => new Promise<void>(() => {}));
    const { container } = render(<SignUpForm onSubmit={onSubmit} />);
    await fill();
    const form = container.querySelector('form')!;

    await act(async () => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
