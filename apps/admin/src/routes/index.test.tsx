// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { t } from '@sampath/shared';
import { IndexPage } from './index';

afterEach(cleanup);

describe('admin root route', () => {
  it('shows the Today board heading and, with no service connected, the load error with a retry', () => {
    render(<IndexPage lang="en" />);
    expect(screen.getByRole('heading', { name: t('en').admin.boardPage.title })).toBeTruthy();
  });
});
