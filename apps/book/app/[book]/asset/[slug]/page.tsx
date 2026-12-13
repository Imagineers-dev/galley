// One asset: a prompt at its desk, a document written in the book (read as a page of it), slides to present, or any file attached to the
// book. It says where it sits (its feature, or its folder in a section), its tags and the features it informs.
import { notFound } from 'next/navigation';
import { type Asset, FORM_NAMES, attachedBy, formOf, sectionOf, sizeInWords } from '../../../../lib/book/asset-types';
import { documentsIn } from '../../../../lib/book/assets';
import { folderTrail, namedFolders } from '../../../../lib/book/folders';
import { sectionNamed } from '../../../../lib/book/sections';
import { dayFull } from '../../../../lib/book/format';
import { ids } from '../../../../lib/book/types';
import { titleOf } from '../../../../lib/book/views';
import { loadBook } from '../../../../lib/load';
import { href } from '../../../../lib/routes';
import { isEditor } from '../../../../lib/server/session';
import { AssetView } from '../../../ui/asset/asset-view';
import { BookIcon } from '../../../ui/book-icon';
import { AttachForm } from '../../../ui/asset/attach-form';
import { WrittenPage } from '../../../ui/asset/written-page';
import { Desk } from '../../../ui/prompt/desk';
import { AssetTags } from '../../../ui/asset/asset-tags';
import { Frame } from '../../../ui/frame';
import { MoveForm } from '../../../ui/sorting/move-form';
import { books } from '../../../../lib/store/records';
import { Section } from '../../../ui/parts/section';
import { PageHead, Sheet } from '../../../ui/parts/sheet';
import { Meta, TextLink } from '../../../ui/parts/text';

export const dynamic = 'force-dynamic';

export default async function AssetPage({ params, searchParams }: { params: Promise<{ book: string; slug: string }>; searchParams: Promise<{ attach?: string; write?: string }> }) {
  const { book, slug } = await params;
  const { now, asOf } = await loadBook(book);
  const id = ids.asset(slug);
  const record = now.get(id);
  if (!record || record.kind !== 'asset' || record.body.withdrawn) notFound();
  const asset = record.body as Asset;
  const slugIn = sectionOf(asset) ?? '';
  // The folders above it, each by its name and its own page when it has one; a folder's page is not above itself.
  const folders = folderTrail(namedFolders(documentsIn(now, slugIn)), asset.folder).filter((f) => f.page?.id !== id);
  const section = sectionNamed(now, slugIn);
  const trail = asset.feature
    ? [{ label: titleOf(now, asset.feature), to: href.feature(book, asset.feature) }, { label: asset.title }]
    : [{ label: section?.title ?? slugIn, to: href.section(book, slugIn) },
      ...folders.map((f) => ({ label: f.label, to: f.page ? href.asset(book, f.page.id) : href.section(book, slugIn, { folder: f.path }) })),
      { label: asset.title }];
  const here = href.asset(book, id);
  const query = await searchParams;
  // A meeting's transcript: the meeting that points to it, which the editor may move to another book.
  const meeting = [...now.values()].find((r) => r.kind === 'meeting' && r.body.transcript === id && !r.body.withdrawn);
  if (formOf(asset) === 'prompt') {
    return (
      <Frame book={book} now={now} trail={trail}>
        <Sheet><Desk book={book} now={now} record={record} editor={!asOf && (await isEditor())} refused={query.write} /></Sheet>
      </Frame>
    );
  }
  if (asset.written) {
    return (
      <Frame book={book} now={now} trail={trail}>
        <Sheet>
          <PageHead eyebrow={asset.feature ? titleOf(now, asset.feature) : section?.title ?? slugIn} title={<><BookIcon icon={asset.icon} place="page" />{asset.title}</>} lede={asset.about} />
          <WrittenPage book={book} now={now} record={record} section={asset.feature ? undefined : slugIn} editor={!asOf && (await isEditor())} refused={query.write} />
          {meeting && !asOf && (await isEditor()) && <MoveForm book={book} meeting={meeting.id} books={await books()} />}
        </Sheet>
      </Frame>
    );
  }
  return (
    <Frame book={book} now={now} trail={trail}>
      <Sheet>
        <PageHead eyebrow={asset.feature ? FORM_NAMES[formOf(asset)] : `${section?.title ?? slugIn} · ${FORM_NAMES[formOf(asset)]}`} title={<><BookIcon icon={asset.icon} place="page" />{asset.title}</>} lede={asset.about} />
        <AssetView book={book} asset={asset} />
        <Meta>
          {asset.file.name} · {sizeInWords(asset.file.size)} · attached {dayFull(record.firstAt.slice(0, 10))}
          {record.at !== record.firstAt ? `, changed ${dayFull(record.at.slice(0, 10))}` : ''} by {attachedBy(record.by)}
          {' · '}<a href={href.file(book, asset.file.hash)} download={asset.file.name}>Download</a>
        </Meta>
        <AssetTags book={book} section={slugIn} tags={asset.tags} />
        {asset.informs?.length ? (
          <Section title="It informs">
            {asset.informs.map((f) => <p key={f}><TextLink href={href.feature(book, f)}>{titleOf(now, f)}</TextLink></p>)}
          </Section>
        ) : null}
        {(await isEditor()) && !asOf && (
          <Section title="A new version">
            <AttachForm book={book} here={here} asset={id} refused={query.attach} />
          </Section>
        )}
      </Sheet>
    </Frame>
  );
}
