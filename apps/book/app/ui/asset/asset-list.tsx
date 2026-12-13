// A list of assets, each a link to its page with what it is, its file, when it was attached and the folder it is in
// (`folders`: the section's, for their names).
import { type Asset, FORM_NAMES, formOf, sizeInWords } from '../../../lib/book/asset-types';
import { type NamedFolder, folderTrail } from '../../../lib/book/folders';
import { dayFull } from '../../../lib/book/format';
import type { Entry } from '../../../lib/book/views';
import { href } from '../../../lib/routes';
import { Card, CardTitle, Cards } from '../parts/card';
import styles from './asset-list.module.css';
import { AssetTags } from './asset-tags';

export function AssetList({ book, assets, folders = [], tagged }: { book: string; assets: Entry<Asset>[]; folders?: NamedFolder[]; tagged?: string }) {
  return (
    <Cards>
      {assets.map((a) => (
        <Card key={a.id} href={href.asset(book, a.id)}>
          <CardTitle>{a.body.title}</CardTitle>
          {a.body.about && <p className={styles.about}>{a.body.about}</p>}
          <p className={styles.meta}>
            {FORM_NAMES[formOf(a.body)]}{a.body.written || formOf(a.body) === 'prompt' ? '' : ` · ${sizeInWords(a.body.file.size)}`} · {dayFull(a.firstAt.slice(0, 10))}
            {a.body.folder ? ` · ${folderTrail(folders, a.body.folder).map((f) => f.label).join(' / ') || a.body.folder}` : ''}
          </p>
          {tagged !== undefined && <AssetTags book={book} tags={a.body.tags} on={tagged} />}
        </Card>
      ))}
    </Cards>
  );
}
