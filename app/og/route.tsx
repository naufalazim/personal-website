import { ImageResponse } from 'next/og';

export function GET(request: Request) {
  const url = new URL(request.url);
  const title = url.searchParams.get('title') || 'Naufal Azim';

  return new ImageResponse(
    <div tw="flex flex-col w-full h-full justify-between bg-white p-20">
      <div
        tw="flex font-bold tracking-tight text-black"
        style={{ fontSize: title.length > 60 ? 60 : 76, lineHeight: 1.15 }}
      >
        {title}
      </div>
      <div tw="flex text-3xl text-neutral-600">Naufal Azim</div>
    </div>,
    {
      width: 1200,
      height: 630,
    }
  );
}
