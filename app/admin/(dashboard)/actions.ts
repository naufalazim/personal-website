'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin';
import {
  createPost as dbCreatePost,
  deletePost as dbDeletePost,
  getPostById,
  isSlugTaken,
  updatePost as dbUpdatePost,
} from '@/lib/posts';
import { renderMarkdown } from '@/lib/markdown';
import { createImageUpload, verifyImageUpload } from '@/lib/post-images';
import type { NewPost } from '@/lib/db/schema';

type ActionResult = { error: string } | void;

function parsePostForm(formData: FormData): Omit<NewPost, 'publishedAt'> {
  const title = String(formData.get('title') ?? '').trim();
  const slug = String(formData.get('slug') ?? '').trim();
  const excerpt = String(formData.get('excerpt') ?? '').trim();
  const content = String(formData.get('content') ?? '');
  const coverImage = String(formData.get('coverImage') ?? '').trim();
  const status = formData.get('status') === 'published' ? 'published' : 'draft';
  const tags = String(formData.get('tags') ?? '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);

  return {
    title,
    slug,
    excerpt: excerpt || null,
    content,
    coverImage: coverImage || null,
    tags,
    status,
  };
}

function revalidateBlog(slug?: string) {
  updateTag('posts');
  revalidatePath('/blog');
  revalidatePath('/sitemap.xml');
  revalidatePath('/rss');
  revalidatePath('/');
  if (slug) revalidatePath(`/blog/${slug}`);
}

export async function createPostAction(
  formData: FormData
): Promise<ActionResult> {
  await requireAdmin();
  const data = parsePostForm(formData);

  if (!data.title || !data.slug || !data.content) {
    return { error: 'Title, slug, and content are required.' };
  }

  if (await isSlugTaken(data.slug)) {
    return { error: `Slug "${data.slug}" is already in use.` };
  }

  const post = await dbCreatePost({
    ...data,
    publishedAt: data.status === 'published' ? new Date() : null,
  });

  revalidateBlog(post.slug);
  redirect('/admin');
}

export async function updatePostAction(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  await requireAdmin();
  const existing = await getPostById(id);
  if (!existing) {
    return { error: 'Post not found.' };
  }

  const data = parsePostForm(formData);

  if (!data.title || !data.slug || !data.content) {
    return { error: 'Title, slug, and content are required.' };
  }

  if (data.slug !== existing.slug && (await isSlugTaken(data.slug, id))) {
    return { error: `Slug "${data.slug}" is already in use.` };
  }

  const wasPublished = existing.status === 'published';
  const isNowPublished = data.status === 'published';

  const post = await dbUpdatePost(id, {
    ...data,
    publishedAt:
      isNowPublished && !wasPublished
        ? new Date()
        : (existing.publishedAt ?? (isNowPublished ? new Date() : null)),
  });

  revalidateBlog(existing.slug);
  if (post.slug !== existing.slug) revalidateBlog(post.slug);
  redirect('/admin');
}

export async function deletePostAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const existing = await getPostById(id);
  await dbDeletePost(id);
  revalidateBlog(existing?.slug);
}

/** Step 1 of an image upload: a one-time link for the browser to upload to. */
export async function startImageUploadAction(file: {
  type: string;
  size: number;
}): Promise<{ path: string; token: string } | { error: string }> {
  await requireAdmin();
  return createImageUpload(file);
}

/** Step 2: check what actually arrived, deleting it if it isn't allowed. */
export async function finishImageUploadAction(
  path: string
): Promise<{ url: string } | { error: string }> {
  await requireAdmin();
  return verifyImageUpload(path);
}

/** Renders a draft exactly as the published post would be. */
export async function previewPostAction(markdown: string) {
  await requireAdmin();
  return (await renderMarkdown(markdown)).body;
}
