import { Source_Serif_4 } from 'next/font/google';

const sourceSerif = Source_Serif_4({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  axes: ['opsz'],
  variable: '--font-source-serif',
});

export default function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={sourceSerif.variable}>{children}</div>;
}
