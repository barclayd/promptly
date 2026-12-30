import { IconArrowRight, IconPlayerPlayFilled } from '@tabler/icons-react';
import { useCallback, useRef, useState } from 'react';
import { FooterSection } from '~/components/landing/footer-section';
import { Navigation } from '~/components/landing/navigation';
import {
  breadcrumbs,
  marketingMeta,
  marketingOrigin,
  publisher,
} from '~/lib/marketing';

const title = 'Promptly in 60 seconds';
const description =
  'Watch a product description prompt become a launch kit. Set up variables, test a reply, publish a version and edit a draft from Claude Code.';
const url = `${marketingOrigin}/demo`;
const media = 'https://media.promptlycms.com/showreel/v1';
const poster = `${media}/reel-poster.jpg`;
const videoUrl = `${media}/reel-1080.mp4`;
const duration = 60;

// Match the shot boundaries in video/src/Showreel.tsx.
const chapters = [
  {
    start: 0,
    name: 'Where prompts live',
    text: '“Every AI feature runs on a prompt. So where do yours live?” Code fragments flash across the screen. “Hard-coded. Copy-pasted. Redeployed for every tweak.” The Promptly logo appears.',
  },
  {
    start: 10,
    name: 'Reuse a snippet',
    text: 'A Brand Voice snippet appears inside a prompt. A composer combines several prompts in one document. A grid shows the same snippet in use across the workspace.',
  },
  {
    start: 20,
    name: 'Set up a prompt',
    text: 'The editor creates Product Description Writer. Its inputs are the product name, audience, features and tone. The schema builder sets the field types. The editor selects Claude and adjusts the temperature.',
  },
  {
    start: 28,
    name: 'Test with sample data',
    text: 'The test panel runs the prompt for an Aurora Smart Desk Lamp. The response describes its adaptive brightness and wireless charging base.',
  },
  {
    start: 32,
    name: 'Publish and compare',
    text: 'Version 2.0.0 goes live. Three columns show versions of the lamp description with changes highlighted.',
  },
  {
    start: 36,
    name: 'Compose a launch kit',
    text: 'The Product Launch Kit composer runs three prompts in parallel for a product page, a launch email and social posts. Each prompt gets a version pin.',
  },
  {
    start: 40,
    name: 'Track usage and edits',
    text: 'A chart shows API calls over time. A search for “product” finds matching prompts. The activity log lists edits by team members. The workspace switches between light and dark mode.',
  },
  {
    start: 48,
    name: 'Connect Claude Code',
    text: 'A terminal connects Claude Code to the Promptly MCP server. The activity feed shows a saved draft of Product Description Writer. “Write. Test. Compose. Ship.” The tour ends with a link to app.promptlycms.com.',
  },
];

const chapterLink = (start: number) => `/demo?t=${start}`;
const timestamp = (start: number) => `0:${String(start).padStart(2, '0')}`;

export const meta = () => [
  ...marketingMeta({
    path: '/demo',
    title: `Prompt CMS demo | ${title}`,
    description,
    image: poster,
  }),
  {
    'script:ld+json': {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'VideoObject',
          name: title,
          description,
          url,
          publisher,
          thumbnailUrl: poster,
          contentUrl: videoUrl,
          uploadDate: '2026-09-27T19:30:49Z',
          duration: `PT${duration}S`,
          inLanguage: 'en',
          transcript: chapters.map(({ text }) => text).join('\n'),
          hasPart: chapters.map(({ name, start }, index) => ({
            '@type': 'Clip',
            name,
            startOffset: start,
            endOffset: chapters[index + 1]?.start ?? duration,
            url: marketingOrigin + chapterLink(start),
          })),
        },
        breadcrumbs([
          { name: publisher.name, item: publisher.url },
          { name: title, item: url },
        ]),
      ],
    },
  },
];

const Demo = () => {
  const player = useRef<HTMLVideoElement | null>(null);
  const [current, setCurrent] = useState(0);
  const [failed, setFailed] = useState(false);

  // The CDN may have responded or failed before React hydrated the page.
  const attach = useCallback((video: HTMLVideoElement | null) => {
    player.current = video;
    if (!video) return;
    setFailed(video.networkState === video.NETWORK_NO_SOURCE);
    const seek = () => {
      setFailed(false);
      const time = Number(new URLSearchParams(location.search).get('t'));
      if (time > 0 && time < duration) video.currentTime = time;
    };
    if (video.readyState >= 1) seek();
    else video.addEventListener('loadedmetadata', seek, { once: true });
    return () => video.removeEventListener('loadedmetadata', seek);
  }, []);

  return (
    <>
      <Navigation />
      <main className="mx-auto max-w-7xl px-4 pt-24 pb-16 sm:px-6 sm:pt-28 lg:px-8">
        <header className="mb-6 sm:mb-8">
          <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-5xl">
            {title}
          </h1>
          <p className="mt-3 max-w-2xl text-pretty leading-7 text-muted-foreground sm:text-lg">
            {description}
          </p>
        </header>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-8">
          <div>
            <video
              ref={attach}
              className="aspect-video w-full scroll-mt-20 rounded-xl border bg-black sm:rounded-2xl"
              aria-label={title}
              controls
              playsInline
              preload="metadata"
              poster={poster}
              width={1920}
              height={1080}
              onError={() => setFailed(true)}
              onTimeUpdate={({ currentTarget }) => {
                const chapter = chapters.findLast(
                  ({ start }) => start <= currentTarget.currentTime,
                );
                setCurrent(chapter?.start ?? 0);
              }}
            >
              <source
                src={`${media}/reel-720.mp4`}
                type="video/mp4"
                media="(max-width: 767px)"
              />
              <source
                src={videoUrl}
                type="video/mp4"
                onError={() => setFailed(true)}
              />
              <track
                kind="captions"
                srcLang="en"
                label="English"
                src="/video/promptly-en.vtt"
              />
            </video>
            {failed && (
              <p role="status" className="mt-3 text-sm">
                The video couldn’t load.{' '}
                <a className="underline underline-offset-4" href="#transcript">
                  Read the visual transcript
                </a>
                .
              </p>
            )}
          </div>
          <nav aria-label="Video chapters">
            <h2 className="mb-2 text-lg font-semibold tracking-tight">
              Chapters
            </h2>
            <ol className="divide-y border-y">
              {chapters.map(({ name, start }) => (
                <li key={start}>
                  <a
                    href={chapterLink(start)}
                    aria-current={start === current ? 'time' : undefined}
                    className="flex min-h-11 items-center gap-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground aria-[current=time]:text-indigo-700 xl:min-h-12 dark:aria-[current=time]:text-indigo-300"
                    onClick={(event) => {
                      const video = player.current;
                      if (
                        !video ||
                        event.metaKey ||
                        event.ctrlKey ||
                        event.shiftKey ||
                        event.altKey ||
                        event.button !== 0
                      )
                        return;
                      event.preventDefault();
                      history.replaceState(
                        history.state,
                        '',
                        chapterLink(start),
                      );
                      video.currentTime = start;
                      video.scrollIntoView({ block: 'nearest' });
                      // Native controls remain available if the browser blocks play.
                      void video.play().catch(() => {});
                    }}
                  >
                    <span className="text-xs tabular-nums">
                      {timestamp(start)}
                    </span>
                    {name}
                    {start === current && (
                      <IconPlayerPlayFilled
                        aria-hidden
                        className="ml-auto size-3.5"
                      />
                    )}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </div>
        <div className="mt-10 grid items-start gap-10 border-t pt-8 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-8">
          <section id="transcript" className="max-w-3xl scroll-mt-24">
            <h2 className="text-2xl font-semibold tracking-tight">
              Visual transcript
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              The tour uses on-screen text, music and sound effects. There is no
              narration.
            </p>
            {chapters.map(({ start, text }) => (
              <p
                key={start}
                className="mt-5 flex items-baseline gap-4 leading-7 sm:gap-6"
              >
                <span className="text-sm text-muted-foreground tabular-nums">
                  {timestamp(start)}
                </span>
                {text}
              </p>
            ))}
          </section>
          <aside>
            <h2 className="text-lg font-semibold tracking-tight">
              Try it yourself
            </h2>
            {[
              ['/guides/non-developers-edit-prompts', 'Edit a sample prompt'],
              ['/guides/version-control-ai-prompts', 'Compare prompt versions'],
              ['/guides/claude-code-mcp-prompts', 'Set up Claude Code'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="flex min-h-11 items-center gap-2 text-sm font-medium text-indigo-700 hover:underline dark:text-indigo-300"
              >
                {label}
                <IconArrowRight aria-hidden className="size-4" />
              </a>
            ))}
          </aside>
        </div>
      </main>
      <FooterSection />
    </>
  );
};
export default Demo;
