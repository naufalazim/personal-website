import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPostAction } from './actions';
import { PostEditor } from './post-editor';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('./actions', () => ({
  createPostAction: vi.fn(),
  updatePostAction: vi.fn(),
  startImageUploadAction: vi.fn(),
  finishImageUploadAction: vi.fn(),
}));

describe('PostEditor', () => {
  beforeEach(() => vi.mocked(createPostAction).mockReset());

  it.each(['Write', 'Preview'])(
    'publishes every field from the %s tab',
    async (tab) => {
      const user = userEvent.setup();
      const { container } = render(
        <PostEditor mode="create" previewAction={async () => 'preview'} />
      );

      await user.type(screen.getByLabelText('Title'), 'My post');
      await user.type(
        container.querySelector('textarea[name="content"]')!,
        'Hello there'
      );
      await user.click(screen.getByRole('tab', { name: tab }));
      await user.click(screen.getByRole('button', { name: 'Publish' }));

      const formData = vi.mocked(createPostAction).mock.calls[0][0];
      expect(Object.fromEntries(formData)).toMatchObject({
        title: 'My post',
        slug: 'my-post',
        content: 'Hello there',
        status: 'published',
      });
    }
  );
});
