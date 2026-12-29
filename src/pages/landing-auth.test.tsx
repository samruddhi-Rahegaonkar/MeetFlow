import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthPage } from './AuthPage';
import { LandingPage } from './LandingPage';

describe('MeetFlow entry experience', () => {
  it('explains the product value and shows a real path to registration', () => {
    const html = renderToStaticMarkup(createElement(LandingPage, { onAuth: vi.fn() }));
    expect(html).toContain('Good meetings move');
    expect(html).toContain('Start your workspace');
    expect(html).toContain('OpenAI Whisper');
    expect(html).toContain('Anthropic');
  });

  it('renders the sign-in form with accessible email and password fields', () => {
    const html = renderToStaticMarkup(createElement(AuthPage, {
      mode: 'login',
      onBack: vi.fn(),
      onAuthenticated: vi.fn()
    }));
    expect(html).toContain('Sign in to MeetFlow');
    expect(html).toContain('name="email"');
    expect(html).toContain('name="password"');
    expect(html).toContain('aria-label="Show password"');
  });

  it('requires a name and a minimum-length password at registration', () => {
    const html = renderToStaticMarkup(createElement(AuthPage, {
      mode: 'register',
      onBack: vi.fn(),
      onAuthenticated: vi.fn()
    }));
    expect(html).toContain('name="name"');
    expect(html).toContain('minLength="8"');
    expect(html).toContain('Create your account');
  });
});
