// One section of documents beside the product: Research, or one the book defined (meeting notes, design, decks).
// Documents are filed in folders, made by naming them, and tagged; the page shows one folder (and what is beneath it)
// and one tag at a time, newest first.
import { notFound } from 'next/navigation';
import { PROMPTS, folderPath, tagOf } from '../../../../lib/book/asset-types';
import { documentsIn, filterDocuments, tagCounts } from '../../../../lib/book/assets';
import { folderTrail, namedFolders } from '../../../../lib/book/folders';
import { sectionNamed } from '../../../../lib/book/sections';
import { loadBook } from '../../../../lib/load';
import { href } from '../../../../lib/routes';
import { isEditor } from '../../../../lib/server/session';
import { AssetList } from '../../../ui/asset/asset-list';
import { AssetTags } from '../../../ui/asset/asset-tags';
import { AttachForm } from '../../../ui/asset/attach-form';
import { Disclosure } from '../../../ui/asset/disclosure';
import { WriteForm } from '../../../ui/asset/write-form';
import { FolderTree } from '../../../ui/asset/folder-tree';
import { BookIcon } from '../../../ui/book-icon';
import { Frame } from '../../../ui/frame';
import { ButtonLink } from '../../../ui/parts/button';
import { Section } from '../../../ui/parts/section';
import { PageHead, Sheet, Split } from '../../../ui/parts/sheet';
import { Meta, TextLink } from '../../../ui/parts/text';

export const dynamic = 'force-dynamic';

export default async function SectionPage({ params, searchParams }: {
  params: Promise<{ book: string; section: string }>; searchParams: Promise<{ folder?: string; tag?: string; attach?: string; write?: string }>;
}) {
  const { book, section: slug } = await params;
  const query = await searchParams;
  const folder = query.folder ? folderPath(query.folder) || undefined : undefined;
  const tag = query.tag ? tagOf(query.tag) || undefined : undefined;
  const { now, asOf } = await loadBook(book);
  const section = sectionNamed(now, slug);
  if (!section) notFound();
  const docs = documentsIn(now, slug);
  const shown = filterDocuments(docs, folder, tag);
  const tags = tagCounts(docs);
  const folders = namedFolders(docs);
  const way = folderTrail(folders, folder);
  const name = way.at(-1)?.label ?? folder?.split('/').at(-1);
  const editor = !asOf && (await isEditor());
  const here = href.section(book, slug, { folder, tag });
  const prompts = slug === PROMPTS;

  const main = (
    <>
      {tag && <Meta>Tagged {tag} · <TextLink href={href.section(book, slug, { folder })}>every tag</TextLink></Meta>}
      {shown.length > 0 ? <AssetList book={book} assets={shown} folders={folders} tagged={tag ?? ''} /> : (
        <Meta>{docs.length ? (prompts ? 'No prompt here.' : 'No document here.') : `Nothing in ${section.title} yet.`}</Meta>
      )}
      {editor && prompts && <Section title="Write"><ButtonLink kind="main" href={href.newPrompt(book, { folder })}>Write a prompt</ButtonLink></Section>}
      {editor && !prompts && (
        <Section title={`Add to ${section.title}`}>
          <Disclosure label="Write a document" open={Boolean(query.write)}><WriteForm book={book} here={here} section={slug} folder={folder} refused={query.write} /></Disclosure>
          <Disclosure label="Attach a file" open={Boolean(query.attach)}><AttachForm book={book} here={here} section={slug} folder={folder} refused={query.attach} /></Disclosure>
        </Section>
      )}
    </>
  );
  const side = (
    <>
      {folders.length > 0 && <Section title={prompts ? 'Problem spaces' : 'Folders'}><FolderTree book={book} section={slug} folders={folders} on={folder} tag={tag} /></Section>}
      {tags.length > 0 && <Section title="Tags"><AssetTags book={book} section={slug} tags={tags.map((t) => t.tag)} on={tag} /></Section>}
    </>
  );
  return (
    <Frame book={book} now={now} trail={[{ label: section.title, to: folder || tag ? href.section(book, slug) : undefined }, ...(folder ? [...way.slice(0, -1).map((f) => ({ label: f.label, to: f.page ? href.asset(book, f.page.id) : href.section(book, slug, { folder: f.path }) })), { label: name ?? folder }] : [])]}>
      <Sheet>
        <PageHead eyebrow={section.title} title={folder ? name : <><BookIcon icon={section.icon} place="page" />{section.title}</>} lede={section.about} />
        <Split main={main} side={side} sideLabel={prompts ? 'Problem spaces and tags' : 'Folders and tags'} />
      </Sheet>
    </Frame>
  );
}
