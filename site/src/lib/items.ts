// What an item's pages need beyond the data file: its URL and wording, its
// photos (or the drawn placeholders), its 3D shape and proportions, and its
// catalog card. All of it the app's rules (utils/item3d.py, utils/media.py,
// utils/catalog_card.py), for the formats the showcase has. Build time only.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { imageSizeFromFile } from 'image-size/fromFile';
import type { Item, Media } from '../data/items';

// ---- Where an item lives, and its words (media.media_labels) ----

export const SECTIONS: Record<Media, string> = { book: 'books', video: 'movies', record: 'music' };
export const urlOf = (item: Item) => `/${SECTIONS[item.media]}/${item.slug}/`;

export const LABELS = {
    book: { by: 'by', info: 'Reading Info', status: 'Reading Status', history: 'Reading History',
            about: 'About this Book', publisher: 'Publisher', year: 'Publication Year', length: 'Page Count',
            none: 'Unread', noSessions: 'No reading sessions yet.' },
    video: { by: 'directed by', info: 'Viewing Info', status: 'Watch Status', history: 'Viewing History',
             about: 'About this Movie', publisher: 'Studio', year: 'Release Year', length: 'Runtime',
             none: 'Unwatched', noSessions: 'No viewings yet.' },
    record: { by: 'by', info: 'Listening Info', status: 'Listen Status', history: 'Listening History',
              about: 'About this Album', publisher: 'Label', year: 'Year', length: 'Length',
              none: 'Not listened to', noSessions: 'No listens yet.' },
} as const;

// Each type's statuses (media.STATUSES), after the "none yet" one
export const STATUSES: Record<Media, [string, string][]> = {
    book: [['read', 'Read'], ['want to read', 'Want to Read'], ['currently reading', 'Currently Reading'], ['did not finish', 'Did Not Finish']],
    video: [['watched', 'Watched'], ['want to watch', 'Want to Watch']],
    record: [['listened', 'Listened'], ['want to listen', 'Want to Listen']],
};

// "Book", "VHS", "LP", "CD": the facts' Format line
export const formatName = (item: Item) => item.format ?? 'Book';

// ---- The 3D model (item3d.model) ----

export type Shape = 'book' | 'tape' | 'sleeve' | 'jewel';
export const shapeOf = (item: Item): Shape =>
    item.media === 'book' ? 'book' : item.format === 'VHS' ? 'tape' : item.format === 'CD' ? 'jewel' : 'sleeve';

export type Face = 'front' | 'back' | 'spine' | 'side';
// The faces a shape prints, which get a placeholder until there's a photo.
// A record sleeve's edges are card (CSS); a VHS sleeve's side is its spine.
export const PRINTED: Record<Shape, Face[]> = {
    book: ['front', 'back', 'spine'],
    tape: ['front', 'back', 'spine'],
    sleeve: ['front', 'back'],
    jewel: ['front', 'back', 'spine'],
};

const EXTENSIONS = ['avif', 'webp', 'jpg', 'jpeg', 'png'];
const PUBLIC = join(process.cwd(), 'public');

// A face's photo in public/items/<slug>/, or null
function photo(item: Item, face: Face): string | null {
    for (const ext of EXTENSIONS) {
        const rel = `items/${item.slug}/${face}.${ext}`;
        if (existsSync(join(PUBLIC, rel))) return rel;
    }
    return null;
}

const ratio = async (rel: string) => {
    const { width, height } = await imageSizeFromFile(join(PUBLIC, rel));
    return width && height ? width / height : null;
};

export interface Model {
    shape: Shape;
    faces: Partial<Record<Face, string>>;  // URLs; a face without one is drawn plain
    aspect: number;                        // --a: width / height
    depth: number;                         // --dr: thickness / height
    edge: string;                          // --edge: a sleeve's card, a tape's top ("r g b")
}

export async function model(item: Item): Promise<Model> {
    const shape = shapeOf(item);
    const faces: Model['faces'] = {};
    for (const face of PRINTED[shape]) {
        faces[face] = photo(item, face) ? `/${photo(item, face)}` : `/covers/${item.slug}/${face}.svg`;
    }
    // A photo of the right side, or of a sleeve's spine, when there is one
    for (const face of ['side', 'spine'] as Face[]) {
        const rel = photo(item, face);
        if (rel) faces[face] = `/${rel}`;
    }
    // One long side of a tape does for both; a CD's other end is its
    // spine upside down (styles.css turns it)
    if (shape === 'tape' || shape === 'jewel') faces.side ??= faces.spine;

    let aspect = item.aspect, depth = item.depth;
    const front = photo(item, 'front');
    if (front) aspect = (await ratio(front)) ?? aspect;
    const edgePhoto = photo(item, 'spine') ?? photo(item, 'side');
    if (edgePhoto) depth = (await ratio(edgePhoto)) ?? depth;
    return {
        shape, faces,
        aspect: round(aspect), depth: round(Math.min(0.6, Math.max(0.008, depth))),
        edge: rgb(item.colour),
    };
}

const round = (n: number) => Math.round(n * 10000) / 10000;
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(' ');

// The 3D dialog's buttons for a shape (book_detail.html)
export const turns = (m: Model): [number, string][] => ({
    book: [[0, 'Front'], [90, 'Spine'], [180, 'Back']],
    tape: [[0, 'Front'], [90, 'Left'], [180, 'Back'], [270, 'Right']],
    sleeve: m.faces.spine ? [[0, 'Front'], [90, 'Spine'], [180, 'Back']] : [[0, 'Front'], [180, 'Back']],
    jewel: [[0, 'Front'], [90, 'Spine'], [180, 'Back']],
} as Record<Shape, [number, string][]>)[m.shape];

// ---- The catalog card (catalog_card.entry) ----

const ARTICLES = ['the ', 'a ', 'an '];
const filingTitle = (title: string) => {
    const low = title.toLowerCase();
    const article = ARTICLES.find(a => low.startsWith(a));
    return article ? title.slice(article.length) : title;
};
const letters = (text: string) => text.replace(/[^A-Za-z]/g, '');

// "J. K. Rowling" -> "Rowling, J. K."
const inverted = (name: string) => {
    const at = name.lastIndexOf(' ');
    return at < 0 ? name : `${name.slice(at + 1)}, ${name.slice(0, at)}`;
};

// Genre -> class, for the genres the samples have (catalog_card.CLASSES);
// movies and music file by format
const CLASSES: Record<string, string> = { 'Fiction': 'FIC', 'Juvenile Fiction': 'J FIC', 'Young Adult Fiction': 'YA FIC' };
const FORMAT_CLASSES: Record<string, string> = { VHS: 'CART', LP: 'LP', CD: 'CD' };

export interface CatalogEntry {
    callNumber: string[];
    heading: string;          // '' for a title entry (a movie)
    title: string;
    physical: string;
    tracings: string;
    accession: string;
}

export function catalogEntry(item: Item): CatalogEntry {
    const { media } = item;
    // The Cutter: a book's author's surname, an album's artist, a movie's title
    const source = media === 'book' ? inverted(item.creator).split(',')[0]
        : media === 'record' ? filingTitle(item.creator) : filingTitle(item.title);
    const callNumber = [
        media === 'book' ? (CLASSES[item.genre] ?? '') : FORMAT_CLASSES[item.format!],
        letters(source).slice(0, 3).toUpperCase(),
        media === 'video' ? '' : letters(filingTitle(item.title)).slice(0, 1).toLowerCase(),
        String(item.year),
    ].filter(Boolean);
    const by = media === 'video' ? `directed by ${item.creator}` : item.creator;
    const minutes = item.minutes ? ` (${item.minutes} min.)` : '';
    const discs = item.discs && item.discs > 1 ? `${item.discs} sound discs` : '1 sound disc';
    const physical = media === 'book' ? `${item.pages} p.`
        : media === 'video' ? `1 videocartridge${minutes}`
        : item.format === 'CD' ? `${discs}${minutes} : digital ; 4 3/4 in.`
        : `${discs}${minutes} : analog, 33 1/3 rpm ; 12 in.`;
    return {
        callNumber,
        heading: media === 'book' ? inverted(item.creator) : media === 'record' ? item.creator : '',
        title: `${item.title} / ${by}. -- ${item.publisher}, ${item.year}.`,
        physical,
        tracings: media === 'video' ? `1. ${item.genre}.  I. ${item.creator}.` : `1. ${item.genre}.  I. Title.`,
        accession: String(item.accession).padStart(6, '0'),
    };
}

// A date as a library's date stamp prints it: 2026-11-13 -> NOV 13 2026
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const stampDate = (iso?: string) =>
    iso ? `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(8, 10)} ${iso.slice(0, 4)}` : '';
